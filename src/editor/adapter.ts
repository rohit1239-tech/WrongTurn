import type { Node, Edge } from '@xyflow/react'
import type { NavigationMap, NavigationNode, Coordinates, Corridor, RouteAnalysis } from '@/engine'
import { failures } from './analysis'
import type { Selection, Layers } from './store'

export type Place = Node<
  { node: NavigationNode; failure: boolean; related: boolean; labelSide: string },
  'place'
>
export type Link = Edge<
  {
    corridor: Corridor
    physical: boolean
    signage: boolean
    failure: boolean
    related: boolean
    a: Coordinates
    b: Coordinates
    offset: number
    simulating: boolean
    signA: boolean
    signB: boolean
  },
  'corridor'
>
// A quarter turn in narrow portrait view keeps long maps readable without editing geometry.
export function projectPoint(p: Coordinates, portrait: boolean): Coordinates {
  return portrait ? { x: -p.y, y: p.x } : p
}
export function domainPoint(p: Coordinates, portrait: boolean): Coordinates {
  return portrait ? { x: p.y, y: -p.x } : p
}
export function toCanvas(
  map: NavigationMap,
  selection: Selection,
  layers: Layers,
  report?: RouteAnalysis,
  drag = new Map<string, Coordinates>(),
  portrait = false,
  simulating = false,
) {
  const error = failures(map, report)
  const physical = new Set(
    report?.shortest.status === 'reachable' ? report.shortest.corridorIds : [],
  )
  const signed = new Set(report?.navigation.corridorIds)
  const signs = new Map(
    map.signs
      .filter((s) => s.forDestination === map.activeDestination)
      .map((s) => [s.at, s.corridorId]),
  )
  const positions = new Map<string, Coordinates>()
  const adjacent = new Set<string>()
  const neighbors = new Map<string, Coordinates[]>()
  for (const n of map.nodes) {
    positions.set(n.id, drag.get(n.id) ?? projectPoint({ x: n.x, y: n.y }, portrait))
    neighbors.set(n.id, [])
  }
  const pairs = new Map<string, string[]>()
  function pair(c: Corridor) {
    return [c.a, c.b].sort().join(' ')
  }
  for (const c of map.corridors) {
    neighbors.get(c.a)!.push(positions.get(c.b)!)
    neighbors.get(c.b)!.push(positions.get(c.a)!)
    if (selection.edges.includes(c.id)) {
      adjacent.add(c.a)
      adjacent.add(c.b)
    }
    const key = pair(c)
    if (!pairs.has(key)) pairs.set(key, [])
    pairs.get(key)!.push(c.id)
  }
  const nodes: Place[] = map.nodes.map((node) => {
    const { id } = node
    const position = positions.get(id)!
    const links = neighbors.get(id)!
    const below = links.find(
      (p) => p.y > position.y + 48 && Math.abs(p.x - position.x) < 1.6 * (p.y - position.y),
    )
    const vertical = links.some(
      (p) => Math.abs(p.x - position.x) < 30 && Math.abs(p.y - position.y) > 48,
    )
    const labelSide = vertical
      ? links.length === 2 && links.every((p) => Math.abs(p.x - position.x) < 30)
        ? 'offset'
        : links.length === 2 && links.some((p) => p.x - position.x > 45)
          ? 'before'
          : 'beside'
      : !below
        ? 'bottom'
        : !links.some((p) => p.y < position.y - 48)
          ? 'top'
          : below.x > position.x
            ? 'left'
            : 'right'
    const failure = layers.failures && error.nodes.includes(id)
    return {
      id,
      position,
      type: 'place',
      zIndex: 2,
      width: 48,
      height: 48,
      measured: { width: 48, height: 48 },
      selected: selection.nodes.includes(id),
      dragging: drag.has(id),
      ariaLabel: node.label + ', ' + node.kind + (failure ? ', navigation failure' : ''),
      data: { node, labelSide, failure, related: adjacent.has(id) },
    }
  })
  const edges: Link[] = map.corridors.map((c) => {
    const { id, a, b } = c
    const group = pairs.get(pair(c))!
    const offset = (group.indexOf(id) - (group.length - 1) / 2) * 48 * (a < b ? 1 : -1)
    const failure = layers.failures && error.edges.includes(id)
    return {
      id,
      type: 'corridor',
      source: a,
      target: b,
      sourceHandle: 'right',
      targetHandle: 'left',
      selected: selection.edges.includes(id),
      ariaLabel:
        'Corridor ' +
        id +
        ', ' +
        c.lengthM +
        ' metres' +
        (c.blocked ? ', blocked' : '') +
        (failure ? ', navigation failure' : ''),
      data: {
        corridor: c,
        simulating,
        physical: layers.physical && physical.has(id),
        signage: layers.signage && signed.has(id),
        failure,
        related: selection.nodes.includes(a) || selection.nodes.includes(b),
        a: positions.get(a)!,
        b: positions.get(b)!,
        offset,
        signA: signs.get(a) === id,
        signB: signs.get(b) === id,
      },
    }
  })
  return { nodes, edges }
}
export function mergeSelection(
  current: string[],
  changes: readonly { id: string; selected: boolean }[],
) {
  const ids = new Set(current)
  for (const change of changes) {
    if (change.selected) ids.add(change.id)
    else ids.delete(change.id)
  }
  return [...ids]
}
