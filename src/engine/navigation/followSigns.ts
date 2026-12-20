import {
  accessible,
  lookup,
  otherEnd,
  traversable,
  type NavigationGraph,
} from '../graph/adjacency.ts'
import { distanceUnits, metresFromUnits } from '../graph/distance.ts'
import type { NavigationFailure, NavigationOptions, NavigationResult } from '../graph/types.ts'

export function followSigns(
  graph: NavigationGraph,
  startId: string,
  options: NavigationOptions = {},
): NavigationResult {
  const { destinationId = graph.activeDestination, profile = 'standard', maxSteps } = options
  const nodeIds: string[] = []
  const corridorIds: string[] = []
  const signIds: string[] = []
  let distance = 0n
  let node = startId
  function trace() {
    return {
      startId,
      destinationId,
      nodeIds,
      corridorIds,
      signIds,
      distanceM: metresFromUnits(distance),
      steps: corridorIds.length,
    }
  }
  function stop(status: Exclude<NavigationFailure, 'loop'>, message: string): NavigationResult {
    return { ...trace(), status, message, failureNodeId: node }
  }
  if (lookup(graph.nodes, startId)?.kind !== 'entrance')
    return stop('invalid-start', 'Start must be an existing entrance.')
  nodeIds.push(node)
  if (lookup(graph.nodes, destinationId)?.kind !== 'destination')
    return stop('invalid-destination', 'Target must be an existing destination.')
  const signs = lookup(graph.signsByDestination, destinationId)
  const firstVisit = new Map<string, number>()
  while (node !== destinationId) {
    // All moves require a sign. Neither the incoming edge nor the step budget selects an exit.
    const index = firstVisit.get(node)
    if (index !== undefined)
      return {
        ...trace(),
        status: 'loop',
        failureNodeId: node,
        message: `Repeated instruction at ${node}.`,
        cycle: { nodeIds: nodeIds.slice(index), corridorIds: corridorIds.slice(index) },
      }
    if (
      maxSteps !== undefined &&
      (!Number.isSafeInteger(maxSteps) || corridorIds.length >= maxSteps)
    ) {
      return stop('step-limit-exceeded', 'No further steps allowed by the supplied limit.')
    }
    firstVisit.set(node, corridorIds.length)
    const sign = signs && lookup(signs, node)
    if (!sign) {
      const previous = nodeIds.at(-2)
      const onward = traversable(graph, node, profile).some((arc) => arc.to !== previous)
      return onward
        ? stop('missing-sign', `No sign for ${destinationId} at ${node}.`)
        : stop('dead-end', `No eligible onward corridor at ${node}.`)
    }
    signIds.push(sign.id)
    const edge = lookup(graph.corridors, sign.corridorId)
    const next = edge && otherEnd(edge, node)
    if (
      sign.at !== node ||
      sign.forDestination !== destinationId ||
      !edge ||
      next === undefined ||
      !lookup(graph.nodes, next)
    ) {
      return stop('invalid-sign', `Sign ${sign.id} does not select a valid outgoing corridor.`)
    }
    if (edge.blocked)
      return stop('blocked-corridor', `Sign ${sign.id} points to closed corridor ${edge.id}.`)
    if (!accessible(graph, edge, profile))
      return stop('inaccessible-route', `Corridor ${edge.id} does not support step-free travel.`)
    corridorIds.push(edge.id)
    distance += distanceUnits(edge.lengthM)
    node = next
    nodeIds.push(node)
  }
  return { ...trace(), status: 'arrived', failureNodeId: null, message: null }
}
