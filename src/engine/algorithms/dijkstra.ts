import { lookup, traversable, type NavigationGraph } from '../graph/adjacency.ts'
import { distanceUnits, metresFromUnits } from '../graph/distance.ts'
import type { AccessibilityProfile, ShortestPath } from '../graph/types.ts'

interface Entry {
  node: string
  distance: bigint
}

function before(a: Entry, b: Entry) {
  return a.distance < b.distance || (a.distance === b.distance && a.node < b.node)
}

// Entries are immutable snapshots. A shorter discovery pushes a new entry.
class MinHeap {
  private readonly items: Entry[] = []

  push(entry: Entry) {
    const heap = this.items
    let index = heap.length
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2)
      const above = heap[parent]!
      if (!before(entry, above)) break
      heap[index] = above
      index = parent
    }
    heap[index] = entry
  }

  pop(): Entry | undefined {
    const heap = this.items
    const first = heap[0]
    const tail = heap.pop()
    if (!tail || !heap.length) return first
    let index = 0
    while (index * 2 + 1 < heap.length) {
      let child = index * 2 + 1
      const right = heap[child + 1]
      if (right && before(right, heap[child]!)) child++
      if (!before(heap[child]!, tail)) break
      heap[index] = heap[child]!
      index = child
    }
    heap[index] = tail
    return first
  }
}

export function dijkstra(
  graph: NavigationGraph,
  startId: string,
  destinationId = graph.activeDestination,
  profile: AccessibilityProfile = 'standard',
): ShortestPath {
  if (!lookup(graph.nodes, startId) || !lookup(graph.nodes, destinationId))
    return { status: 'unreachable' }
  const best = new Map([[startId, 0n]])
  const previous = new Map<string, { from: string; corridorId: string }>()
  const pending = new MinHeap()
  pending.push({ node: startId, distance: 0n })
  for (let current = pending.pop(); current; current = pending.pop()) {
    const { node, distance } = current
    if (distance !== best.get(node)) continue
    if (node === destinationId) {
      const nodeIds = [node]
      const corridorIds: string[] = []
      let cursor = node
      while (cursor !== startId) {
        const step = previous.get(cursor)!
        nodeIds.push(step.from)
        corridorIds.push(step.corridorId)
        cursor = step.from
      }
      return {
        status: 'reachable',
        nodeIds: nodeIds.reverse(),
        corridorIds: corridorIds.reverse(),
        distanceM: metresFromUnits(distance),
      }
    }
    for (const { to, corridorId } of traversable(graph, node, profile)) {
      const next = distance + distanceUnits(graph.corridors[corridorId]!.lengthM)
      // Keep the first predecessor on ties. Outgoing arcs are sorted by corridor ID.
      const known = best.get(to)
      if (known !== undefined && next >= known) continue
      best.set(to, next)
      previous.set(to, { from: node, corridorId })
      pending.push({ node: to, distance: next })
    }
  }
  return { status: 'unreachable' }
}
