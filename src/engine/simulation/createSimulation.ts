import {
  analyzeRoute,
  createGraph,
  validateGraph,
  type NavigationGraph,
  type NavigationMap,
} from '../index.ts'
import type { AccessibilityProfile, NavigationFailure } from '../graph/types.ts'
import { distanceUnits, metresFromUnits } from '../graph/distance.ts'
import type { Failure, FailureStatus, Journey, Simulation, SimulationConfig } from './types.ts'
import { configurationError, generateVisitors } from './visitorGenerator.ts'
import { travelTicks } from './movement.ts'

function freeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const part of Object.values(value)) freeze(part)
    Object.freeze(value)
  }
  return value
}

function failureStatus(status: NavigationFailure): FailureStatus {
  switch (status) {
    case 'blocked-corridor':
      return 'blocked'
    case 'inaccessible-route':
      return 'inaccessible'
    case 'loop':
      return 'loop-detected'
    case 'missing-sign':
    case 'dead-end':
      return status
    default:
      return 'invalid-route'
  }
}

function plan(graph: NavigationGraph, start: string, profile: AccessibilityProfile): Journey {
  const { navigation, shortestDistanceM, extraDistanceM } = analyzeRoute(graph, start, { profile })
  let sum = 0n
  const endsM = navigation.corridorIds.map((id) => {
    sum += distanceUnits(graph.corridors[id]!.lengthM)
    return metresFromUnits(sum)
  })
  let failure: Failure | null = null
  if (navigation.status !== 'arrived') {
    const nodeId = navigation.failureNodeId
    const attempted = navigation.signIds[navigation.steps]
    const instruction = attempted
      ? graph.signsByDestination[graph.activeDestination]![nodeId]
      : undefined
    failure = {
      status: failureStatus(navigation.status),
      nodeId,
      reason: navigation.message,
      ...(instruction && { signId: instruction.id, corridorId: instruction.corridorId }),
      ...(navigation.status === 'loop' && { cycle: navigation.cycle }),
    }
  }
  return freeze({
    nodeIds: navigation.nodeIds,
    corridorIds: navigation.corridorIds,
    endsM,
    distanceM: navigation.distanceM,
    shortestM: shortestDistanceM,
    extraM: extraDistanceM,
    failure,
  })
}

export function createSimulation(input: NavigationMap, settings: SimulationConfig): Simulation {
  const error = configurationError(settings)
  if (error) throw new RangeError(error)
  const checked = validateGraph(input)
  if (!checked.ok) throw new RangeError(checked.issues[0]!.message)
  // Keep the authored order of parallel corridors in the drawable, portable snapshot.
  const map = freeze(checked.map)
  const result = createGraph(map)
  if (!result.ok) throw new RangeError(result.issues[0]!.message)
  const { graph } = result
  const {
    population,
    entranceId,
    profile,
    stepFreePercent,
    speedMps,
    variationPercent,
    arrivals,
    intervalS,
    seed,
  } = settings
  if (entranceId !== null && !graph.entrances.includes(entranceId))
    throw new RangeError('Select an existing entrance, distinct from the destination.')
  const config = Object.freeze({
    population,
    entranceId,
    profile,
    stepFreePercent,
    speedMps,
    variationPercent,
    arrivals,
    intervalS,
    seed,
  })
  const entrances = entranceId === null ? graph.entrances : [entranceId]
  const cache = new Map<string, Journey>()
  const visitors = generateVisitors(config, entrances).map((person) => {
    const key = person.profile + ':' + person.entranceId
    if (!cache.has(key)) cache.set(key, plan(graph, person.entranceId, person.profile))
    const journey = cache.get(key)!
    const finishTick = person.spawnTick + travelTicks(journey.distanceM, person.speedMps)
    if (!Number.isSafeInteger(finishTick))
      throw new RangeError(
        'Journey exceeds the simulation clock. Increase the speed or shorten the route.',
      )
    return Object.freeze({ ...person, destinationId: map.activeDestination, journey, finishTick })
  })
  const schedule = visitors.toSorted((a, b) => a.finishTick - b.finishTick || a.id - b.id)
  return {
    map,
    config,
    visitors: Object.freeze(visitors),
    schedule: Object.freeze(schedule),
    phase: 'ready',
    tick: 0,
    fractionalTick: 0,
    completed: 0,
    events: [],
  }
}
