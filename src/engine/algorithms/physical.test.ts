import { it, expect } from 'vitest'
import {
  dijkstra,
  isReachable,
  reachableNodes,
  unreachableEntrances,
  traversable,
  followSigns,
} from '../index.ts'
import {
  mixedEntrances,
  equalCostCampus,
  parallelCampus,
  blockedExhibition,
  stepFreeFailure,
  perfectCampus,
} from '../fixtures/sampleMaps.ts'
import { build, lineMap } from '../fixtures/testSupport.ts'

it('respects direction in both forward and reverse reachability queries', () => {
  const graph = build(mixedEntrances())
  expect(reachableNodes(graph, 'admin')).toEqual(['admin'])
  expect(isReachable(graph, 'admin')).toBe(false)
  expect(isReachable(graph, 'entrance', 'admin')).toBe(true)
  expect(unreachableEntrances(graph)).toEqual(['admin'])
  expect(dijkstra(graph, 'admin')).toEqual({ status: 'unreachable' })
  expect(dijkstra(graph, 'auditorium', 'entrance')).toMatchObject({
    corridorIds: ['walk', 'cafe', 'gate'],
    distanceM: 45,
  })
  expect(reachableNodes(graph, 'missing')).toEqual([])
  expect(dijkstra(graph, 'missing', 'missing')).toEqual({ status: 'unreachable' })
  expect(dijkstra(graph, 'admin', 'admin')).toEqual({
    status: 'reachable',
    nodeIds: ['admin'],
    corridorIds: [],
    distanceM: 0,
  })
})

it('filters closures without removing the sign or the parallel open edge', () => {
  const map = parallelCampus()
  const graph = build(map)
  expect(dijkstra(graph, 'entrance')).toMatchObject({
    distanceM: 39,
    corridorIds: ['passage', 'cafe', 'walk'],
  })
  expect(followSigns(graph, 'entrance')).toMatchObject({
    distanceM: 45,
    corridorIds: ['gate', 'cafe', 'walk'],
  })
  const closed = build({
    ...map,
    corridors: map.corridors.map((e) => ({ ...e, blocked: e.id === 'gate' })),
  })
  expect(dijkstra(closed, 'entrance')).toEqual(dijkstra(graph, 'entrance'))
  expect(followSigns(closed, 'entrance').status).toBe('blocked-corridor')
  expect(traversable(build(blockedExhibition()), 'A').map((a) => a.corridorId)).toEqual([
    'AB',
    'E1A',
  ])
})

it('keeps stairs inaccessible even when the corridor is labeled step-free', () => {
  const map = stepFreeFailure()
  const graph = build({
    ...map,
    corridors: map.corridors.map((e) => ({ ...e, stepFree: true, blocked: e.id === 'lift-link' })),
  })
  expect(isReachable(graph, 'entrance')).toBe(true)
  expect(isReachable(graph, 'entrance', 'auditorium', 'stepFree')).toBe(false)
  expect(unreachableEntrances(graph, 'auditorium', 'stepFree')).toEqual(['entrance'])
  expect(dijkstra(graph, 'entrance', 'auditorium', 'stepFree').status).toBe('unreachable')
  expect(followSigns(graph, 'entrance', { profile: 'stepFree' }).status).toBe('inaccessible-route')
})

it('honors a step-free flag on ordinary junctions with the same shared signage', () => {
  const map = perfectCampus()
  const graph = build({
    ...map,
    corridors: map.corridors.map((e) => ({ ...e, stepFree: e.id !== 'cafe' })),
  })
  expect(dijkstra(graph, 'entrance', 'auditorium', 'stepFree')).toMatchObject({ distanceM: 60 })
  expect(followSigns(graph, 'entrance', { profile: 'stepFree' }).status).toBe('inaccessible-route')
})

it('keeps the first equal-cost predecessor and breaks parallel ties by ordinal ID', () => {
  const map = equalCostCampus()
  const corridors = [...map.corridors, { ...map.corridors[0]!, id: 'A' }]
  const path = {
    status: 'reachable',
    distanceM: 45,
    nodeIds: ['entrance', 'library', 'auditorium'],
    corridorIds: ['A', 'long'],
  }
  expect(dijkstra(build({ ...map, corridors }), 'entrance')).toEqual(path)
  expect(
    dijkstra(
      build({ ...map, corridors: corridors.toReversed(), nodes: map.nodes.toReversed() }),
      'entrance',
    ),
  ).toEqual(path)
})

it('skips stale heap entries and resolves tied frontier nodes by node ID, independent of sign choice', () => {
  const map = perfectCampus()
  const graph = build({
    ...map,
    signs: [],
    corridors: [
      {
        id: 'first',
        a: 'entrance',
        b: 'library',
        lengthM: 1,
        direction: 'forward',
        blocked: false,
        stepFree: true,
      },
      {
        id: 'last',
        a: 'entrance',
        b: 'canteen',
        lengthM: 1,
        direction: 'forward',
        blocked: false,
        stepFree: true,
      },
      ...map.corridors.slice(2).map((e) => ({ ...e, lengthM: 15 })),
      { ...map.corridors[0]!, id: 'early', lengthM: 12 },
    ],
  })
  expect(dijkstra(graph, 'entrance')).toMatchObject({
    distanceM: 16,
    nodeIds: ['entrance', 'canteen', 'auditorium'],
  })
})

it('finishes a long path iteratively including reconstruction and a late cycle', () => {
  const size = 12000
  const map = lineMap(size)
  const graph = build(map)
  expect(reachableNodes(graph, '0')).toHaveLength(size)
  expect(dijkstra(graph, '0')).toMatchObject({ distanceM: size - 1 })
  expect(followSigns(graph, '0')).toMatchObject({ steps: size - 1, status: 'arrived' })
  const loop = build({
    ...map,
    signs: map.signs.map((s, i) => (i === size - 2 ? { ...s, corridorId: 'e' + (size - 3) } : s)),
  })
  expect(followSigns(loop, '0')).toMatchObject({
    steps: size - 1,
    status: 'loop',
    cycle: { nodeIds: ['11997', '11998', '11997'] },
  })
})
