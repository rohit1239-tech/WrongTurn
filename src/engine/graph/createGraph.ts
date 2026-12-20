import { buildAdjacency, type NavigationGraph } from './adjacency.ts'
import type { DirectionalSign, InvalidGraph } from './types.ts'
import { validateGraph } from './validateGraph.ts'

export type GraphResult = { ok: true; graph: NavigationGraph } | InvalidGraph

function byId(a: { id: string }, b: { id: string }) {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

export function createGraph(input: unknown): GraphResult {
  const result = validateGraph(input)
  if (!result.ok) return result
  const { map } = result
  const nodes = map.nodes.toSorted(byId)
  const corridors = map.corridors.toSorted(byId)
  const signs = new Map<string, Map<string, DirectionalSign>>()
  for (const sign of map.signs.toSorted(byId)) {
    const group = signs.get(sign.forDestination) ?? new Map<string, DirectionalSign>()
    group.set(sign.at, sign)
    signs.set(sign.forDestination, group)
  }
  return {
    ok: true,
    graph: {
      mapId: map.mapId,
      revision: map.revision,
      activeDestination: map.activeDestination,
      requiredProfiles: map.requiredProfiles.toSorted(),
      entrances: nodes.filter((n) => n.kind === 'entrance').map((n) => n.id),
      nodes: Object.fromEntries(nodes.map((n) => [n.id, n])),
      corridors: Object.fromEntries(corridors.map((e) => [e.id, e])),
      outgoing: buildAdjacency(corridors),
      signsByDestination: Object.fromEntries(
        [...signs].map(([id, group]) => [id, Object.fromEntries(group)]),
      ),
    },
  }
}

export function parseGraphJson(json: string): GraphResult {
  let input: unknown
  try {
    input = JSON.parse(json)
  } catch {
    return {
      ok: false,
      issues: [
        {
          code: 'invalid-json',
          severity: 'error',
          path: '$',
          message: 'Could not parse navigation map JSON.',
        },
      ],
    }
  }
  return createGraph(input)
}
