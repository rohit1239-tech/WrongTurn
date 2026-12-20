import { lookup, traversable, type NavigationGraph } from '../graph/adjacency.ts'
import type { AccessibilityProfile } from '../graph/types.ts'

function bfs(startId: string, neighbors: (node: string) => string[], target?: string): Set<string> {
  const visited = new Set([startId])
  const queue = [startId]
  for (let head = 0; head < queue.length; head++) {
    const node = queue[head]!
    if (node === target) break
    for (const next of neighbors(node)) {
      if (visited.has(next)) continue
      visited.add(next)
      queue.push(next)
    }
  }
  return visited
}

function explore(
  graph: NavigationGraph,
  startId: string,
  profile: AccessibilityProfile,
  target?: string,
) {
  if (!lookup(graph.nodes, startId)) return new Set<string>()
  return bfs(startId, (node) => traversable(graph, node, profile).map((arc) => arc.to), target)
}

export function reachableNodes(
  graph: NavigationGraph,
  startId: string,
  profile: AccessibilityProfile = 'standard',
): string[] {
  return [...explore(graph, startId, profile)]
}

export function isReachable(
  graph: NavigationGraph,
  startId: string,
  destinationId = graph.activeDestination,
  profile: AccessibilityProfile = 'standard',
): boolean {
  return explore(graph, startId, profile, destinationId).has(destinationId)
}

// Reverse only eligible arcs to answer for all entrances with one traversal.
export function unreachableEntrances(
  graph: NavigationGraph,
  destinationId = graph.activeDestination,
  profile: AccessibilityProfile = 'standard',
): string[] {
  const incoming = new Map<string, string[]>()
  for (const node of Object.keys(graph.nodes)) {
    for (const { to } of traversable(graph, node, profile)) {
      const list = incoming.get(to) ?? []
      list.push(node)
      incoming.set(to, list)
    }
  }
  const reachable = bfs(destinationId, (node) => incoming.get(node) ?? [])
  return graph.entrances.filter((id) => !reachable.has(id))
}
