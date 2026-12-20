import { distanceUnits, metresFromUnits } from '../graph/distance.ts'
import { elapsedSeconds } from './clock.ts'
import { positionAt } from './movement.ts'
import { ticksPerSecond } from './visitorGenerator.ts'
import type { FailureStatus, Simulation, VisitorStatus } from './types.ts'

function units(metres: number) {
  return metres > 0 ? distanceUnits(metres) : 0n
}

function percent(extra: number, base: number) {
  const n = (100 * extra) / base
  return Number.isFinite(n) ? n : null
}

export function simulationMetrics(run: Simulation) {
  const counts: Record<VisitorStatus, number> = {
    waiting: 0,
    walking: 0,
    arrived: 0,
    'loop-detected': 0,
    blocked: 0,
    'missing-sign': 0,
    inaccessible: 0,
    'dead-end': 0,
    'invalid-route': 0,
  }
  let arrived = 0n,
    walking = 0n,
    failed = 0n,
    optimal = 0n,
    extra = 0n,
    travelTicks = 0n
  let topFailure: FailureStatus | null = null
  for (const visitor of run.visitors) {
    const { status, distanceM } = positionAt(run, visitor)
    counts[status]++
    if (status === 'waiting') continue
    if (status === 'walking') walking += units(distanceM)
    else if (status === 'arrived') {
      arrived += units(distanceM)
      optimal += units(visitor.journey.shortestM!)
      extra += units(visitor.journey.extraM!)
      travelTicks += BigInt(visitor.finishTick - visitor.spawnTick)
    } else {
      failed += units(distanceM)
      if (!topFailure || counts[status] > counts[topFailure]) topFailure = status
    }
  }
  const population = run.config.population
  const completed = population - counts.waiting - counts.walking
  const actualM = metresFromUnits(arrived)
  const optimalM = metresFromUnits(optimal)
  const extraM = metresFromUnits(extra)
  return {
    population,
    counts,
    spawned: population - counts.waiting,
    completed,
    failed: completed - counts.arrived,
    topFailure,
    elapsedS: elapsedSeconds(run),
    completionPercent: (100 * completed) / population,
    successPercent: (100 * counts.arrived) / population,
    totalDistanceM: metresFromUnits(arrived + walking + failed),
    failedDistanceM: metresFromUnits(failed),
    successful: counts.arrived
      ? {
          actualM,
          optimalM,
          extraM,
          avoidablePercent: percent(extraM, actualM),
          detourPercent: percent(extraM, optimalM),
          averageTimeS: Number(travelTicks) / counts.arrived / ticksPerSecond,
          averageDistanceM: actualM / counts.arrived,
        }
      : null,
  }
}

export type SimulationMetrics = ReturnType<typeof simulationMetrics>

export function simulationResults(run: Simulation) {
  if (run.phase !== 'completed') throw new Error('Finish the simulation before exporting results.')
  return {
    schemaVersion: 1,
    engineVersion: 'wrongturn-simulation/1',
    generator: 'mulberry32/1',
    ticksPerSecond,
    config: run.config,
    map: run.map,
    summary: simulationMetrics(run),
    failures: run.schedule.flatMap(({ id, entranceId, profile, journey, finishTick }) =>
      journey.failure
        ? [
            {
              visitorId: id,
              entranceId,
              profile,
              atS: finishTick / ticksPerSecond,
              distanceM: journey.distanceM,
              ...journey.failure,
            },
          ]
        : [],
    ),
  }
}
