import { useLayoutEffect, useMemo, useRef } from 'react'
import { useViewport } from '@xyflow/react'
import type { Network } from '@/editor/Canvas'
import type { Frames } from '../usePlayback'
import { hitTest, projectNetwork, type Hit } from './projection'
import { paintCrowd } from './paint'

export function CrowdLayer({
  network,
  frames,
  selected,
  select,
}: {
  network: Network
  frames: Frames
  selected: number | null
  select: (id: number | null) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const projection = useMemo(() => projectNetwork(network), [network])
  const view = useViewport()
  useLayoutEffect(() => {
    const element = canvas.current!
    const parent = element.parentElement!
    const ctx = element.getContext('2d')
    if (!ctx) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let hits: Hit[] = []
    function paint() {
      ctx!.clearRect(0, 0, element.width, element.height)
      const run = frames.read()
      hits =
        run && run.phase !== 'ready'
          ? paintCrowd(ctx!, projection, view, run, selected, reduced.matches)
          : []
    }
    function resize() {
      const ratio = Math.min(2, window.devicePixelRatio || 1)
      const { clientWidth, clientHeight } = parent
      const width = Math.round(clientWidth * ratio),
        height = Math.round(clientHeight * ratio)
      if (element.width !== width || element.height !== height) {
        element.width = width
        element.height = height
        ctx!.setTransform(ratio, 0, 0, ratio, 0, 0)
      }
      paint()
    }
    function pick(event: MouseEvent) {
      if (!(event.target instanceof Element) || event.target.closest('a,button,.float-bar')) return
      const rect = element.getBoundingClientRect()
      const id = hitTest(hits, event.clientX - rect.left, event.clientY - rect.top)
      if (id !== undefined || selected !== null) select(id ?? null)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(parent)
    resize()
    const unsubscribe = frames.subscribe(paint)
    reduced.addEventListener('change', paint)
    parent.addEventListener('click', pick, true)
    return () => {
      observer.disconnect()
      unsubscribe()
      reduced.removeEventListener('change', paint)
      parent.removeEventListener('click', pick, true)
    }
  }, [frames, projection, view, select, selected])
  return <canvas className="crowd-layer" aria-hidden="true" ref={canvas} />
}
