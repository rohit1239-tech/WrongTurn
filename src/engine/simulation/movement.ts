import type { Simulation, Visitor, Position, VisitorStatus } from './types.ts'
import { ticksPerSecond } from './visitorGenerator.ts'

// Quantize absolute cumulative distances, never each leg independently.
export function travelTicks(metres: number, speedMps: number) {
  return metres === 0 ? 0 : Math.max(1, Math.round((metres / speedMps) * ticksPerSecond))
}

export function visitorStatus(run: Simulation, visitor: Visitor): VisitorStatus {
  if (run.phase === 'ready' || run.tick < visitor.spawnTick) return 'waiting'
  if (run.tick < visitor.finishTick) return 'walking'
  return visitor.journey.failure?.status ?? 'arrived'
}

export function positionAt(run: Simulation, visitor: Visitor): Position {
  const { journey, speedMps, finishTick, spawnTick, entranceId } = visitor
  const status = visitorStatus(run, visitor)
  if (status === 'waiting')
    return {
      status,
      nodeId: entranceId,
      completedLegs: 0,
      corridorId: null,
      progress: 0,
      alongM: 0,
      distanceM: 0,
      travelS: 0,
    }
  const ticks = Math.min(run.tick, finishTick) - spawnTick
  const travelS = ticks / ticksPerSecond
  const { endsM, nodeIds, corridorIds } = journey
  if (status !== 'walking')
    return {
      status,
      nodeId: nodeIds.at(-1)!,
      corridorId: null,
      completedLegs: corridorIds.length,
      progress: 0,
      alongM: 0,
      distanceM: journey.distanceM,
      travelS,
    }
  // Find the first leg that has not ended. This also handles long frames and reversals.
  let low = 0,
    high = endsM.length
  while (low < high) {
    const mid = (low + high) >>> 1
    if (travelTicks(endsM[mid]!, speedMps) <= ticks) low = mid + 1
    else high = mid
  }
  const start = low === 0 ? 0 : endsM[low - 1]!
  const end = endsM[low]!
  const distanceM = Math.max(start, Math.min(end, travelS * speedMps))
  const alongM = distanceM - start
  return {
    status,
    nodeId: nodeIds[low]!,
    corridorId: corridorIds[low]!,
    completedLegs: low,
    progress: alongM / (end - start),
    alongM,
    distanceM,
    travelS,
  }
}

export function inspectVisitor(run: Simulation, visitor: Visitor) {
  const position = positionAt(run, visitor)
  const { journey } = visitor
  const terminal = position.status !== 'waiting' && position.status !== 'walking'
  return {
    ...position,
    id: visitor.id,
    entranceId: visitor.entranceId,
    destinationId: visitor.destinationId,
    profile: visitor.profile,
    speedMps: visitor.speedMps,
    spawnS: visitor.spawnTick / ticksPerSecond,
    shortestM: journey.shortestM,
    failure: terminal ? journey.failure : null,
    arrivalS: position.status === 'arrived' ? visitor.finishTick / ticksPerSecond : null,
    visitedNodes: journey.nodeIds.slice(
      0,
      position.status === 'waiting' ? 0 : position.completedLegs + 1,
    ),
    traversedCorridors: journey.corridorIds.slice(0, position.completedLegs),
  }
}
