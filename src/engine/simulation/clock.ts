import type { Phase, Simulation, SimulationEvent } from './types.ts'
import { ticksPerSecond } from './visitorGenerator.ts'

export function elapsedSeconds(run: Simulation) {
  return run.tick / ticksPerSecond
}

function transition(
  run: Simulation,
  phase: Phase,
  type: 'started' | 'paused' | 'resumed',
): Simulation {
  // Preserve all visitor events and the start, even during repeated pause/resume.
  const events = [...run.events, { type, atS: elapsedSeconds(run) }]
  if (events.length - run.completed > 65) {
    const oldest = events.findIndex((e) => e.type === 'paused' || e.type === 'resumed')
    events.splice(oldest, 1)
  }
  return { ...run, phase, events }
}

export function startSimulation(run: Simulation): Simulation {
  if (run.phase !== 'ready') return run
  return advanceSimulation(transition(run, 'running', 'started'), 0)
}

export function pauseSimulation(run: Simulation) {
  return run.phase === 'running' ? transition(run, 'paused', 'paused') : run
}

export function resumeSimulation(run: Simulation) {
  return run.phase === 'paused' ? transition(run, 'running', 'resumed') : run
}

export function resetSimulation(run: Simulation): Simulation {
  return {
    ...run,
    phase: 'ready',
    tick: 0,
    fractionalTick: 0,
    completed: 0,
    events: [{ type: 'reset', atS: 0 }],
  }
}

export function advanceSimulation(run: Simulation, seconds: number): Simulation {
  if (!Number.isFinite(seconds) || seconds < 0)
    throw new RangeError('Expected finite non-negative elapsed seconds.')
  if (run.phase !== 'running') return run
  const last = run.schedule.at(-1)!.finishTick
  const delta = seconds * ticksPerSecond + run.fractionalTick
  const whole = Math.round(delta)
  const tick = Math.min(last, run.tick + whole)
  const fractionalTick = tick === last ? 0 : delta - whole
  let completed = run.completed
  let events: SimulationEvent[] | undefined
  while (completed < run.schedule.length && run.schedule[completed]!.finishTick <= tick) {
    const visitor = run.schedule[completed++]!
    events ??= [...run.events]
    events.push({
      type: visitor.journey.failure?.status ?? 'arrived',
      atS: visitor.finishTick / ticksPerSecond,
      visitorId: visitor.id,
      nodeId: visitor.journey.nodeIds.at(-1)!,
    })
  }
  const done = completed === run.visitors.length
  if (done) events!.push({ type: 'completed', atS: tick / ticksPerSecond })
  return {
    ...run,
    phase: done ? 'completed' : 'running',
    tick,
    fractionalTick,
    completed,
    events: events ?? run.events,
  }
}
