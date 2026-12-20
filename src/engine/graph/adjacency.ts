import type { AccessibilityProfile, Corridor, DirectionalSign, NavigationNode } from './types.ts'

export interface Arc {
  readonly to: string
  readonly corridorId: string
}

export type Index<T> = Readonly<Record<string, T>>

export interface NavigationGraph {
  readonly mapId: string
  readonly revision: number
  readonly activeDestination: string
  readonly requiredProfiles: readonly AccessibilityProfile[]
  readonly entrances: readonly string[]
  readonly nodes: Index<NavigationNode>
  readonly corridors: Index<Corridor>
  readonly outgoing: Index<readonly Arc[]>
  readonly signsByDestination: Index<Index<DirectionalSign>>
}

// The graph may have passed through JSON and IDs can equal Object prototype names.
export function lookup<T>(index: Index<T>, id: string): T | undefined {
  return Object.hasOwn(index, id) ? index[id] : undefined
}

export function otherEnd(edge: Corridor, from: string): string | undefined {
  if (edge.a === from) return edge.b
  if (edge.direction === 'both' && edge.b === from) return edge.a
  return undefined
}

export function accessible(graph: NavigationGraph, edge: Corridor, profile: AccessibilityProfile) {
  return (
    profile === 'standard' ||
    (edge.stepFree &&
      graph.nodes[edge.a]?.kind !== 'stairs' &&
      graph.nodes[edge.b]?.kind !== 'stairs')
  )
}

export function buildAdjacency(corridors: readonly Corridor[]): Index<readonly Arc[]> {
  const lists = new Map<string, Arc[]>()
  function append(from: string, to: string, corridorId: string) {
    const arcs = lists.get(from) ?? []
    arcs.push({ to, corridorId })
    lists.set(from, arcs)
  }
  for (const edge of corridors) {
    append(edge.a, edge.b, edge.id)
    if (edge.direction === 'both') append(edge.b, edge.a, edge.id)
  }
  return Object.fromEntries(lists)
}

export function traversable(
  graph: NavigationGraph,
  from: string,
  profile: AccessibilityProfile = 'standard',
): Arc[] {
  return (lookup(graph.outgoing, from) ?? []).filter(({ corridorId }) => {
    const edge = graph.corridors[corridorId]
    return edge && !edge.blocked && accessible(graph, edge, profile)
  })
}
