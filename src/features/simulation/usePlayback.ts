import { useEffect, useState } from 'react'
import { advanceSimulation, type Simulation } from '@/engine/simulation'

export const rates = [0.5, 1, 2, 5, 10, 20] as const

// One frame stream per mounted workspace. Canvas subscribers see every frame,
// while React reads a decimated snapshot plus immediate control transitions.
function createFrames() {
  let current: Simulation | null = null
  const listeners = new Set<() => void>()
  return {
    read: () => current,
    publish(next: Simulation) {
      current = next
      for (const paint of listeners) paint()
    },
    subscribe(paint: () => void) {
      listeners.add(paint)
      return () => {
        listeners.delete(paint)
      }
    },
  }
}
export type Frames = Pick<ReturnType<typeof createFrames>, 'read' | 'subscribe'>

export function usePlayback() {
  const [frames] = useState(createFrames)
  const [view, setView] = useState<Simulation | null>(null)
  const [rate, setRate] = useState<number>(2)
  const playing = view?.phase === 'running'
  function show(next: Simulation) {
    frames.publish(next)
    setView(next)
  }
  useEffect(() => {
    if (!playing) return
    let last: number | undefined
    let reported = 0
    let id = 0
    function step(now: number) {
      const run = frames.read()
      if (!run || run.phase !== 'running' || document.hidden) return
      const ms = last === undefined ? 0 : Math.max(0, Math.min(now - last, 250))
      last = now
      const next = advanceSimulation(run, (ms * rate) / 1000)
      frames.publish(next)
      if (now - reported >= 100 || next.phase === 'completed') {
        reported = now
        setView(next)
      }
      if (next.phase === 'running') id = requestAnimationFrame(step)
    }
    function visibility() {
      cancelAnimationFrame(id)
      last = undefined
      if (!document.hidden) id = requestAnimationFrame(step)
    }
    document.addEventListener('visibilitychange', visibility)
    visibility()
    return () => {
      cancelAnimationFrame(id)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [playing, frames, rate])
  return { frames, run: view, show, rate, setRate }
}
