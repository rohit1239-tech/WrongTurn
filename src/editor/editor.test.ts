import { beforeEach, describe, expect, it, vi } from 'vitest'
import { validateGraph } from '@/engine'
import { domainPoint, projectPoint, toCanvas, mergeSelection } from './adapter'
import { failures, inspect } from './analysis'
import { blank, demos, example } from './examples'
import { decode, encode, limits, maxBytes, persist, restore, storageKey } from './files'
import {
  addNode,
  connect,
  deletion,
  edgeSelection,
  empty,
  history,
  historyLimit,
  labelNode,
  loadProject,
  move,
  nodeSelection,
  patchCorridor,
  rename,
  setDestination,
  setSign,
  useEditor,
} from './store'

const state = useEditor.getState
const map = () => state().project.map
const route = () => inspect(map()).routes.get(state().start + ' ' + state().profile)!
beforeEach(() => {
  localStorage.clear()
  loadProject(example('campus'))
})

describe('engine and presentation boundary', () => {
  it.each(demos)('validates %s for every entrance and required profile', (demo) => {
    const { map } = example(demo)
    const { routes, graph } = inspect(map)
    expect(graph).toBeDefined()
    expect(routes.size).toBe(
      map.requiredProfiles.length * map.nodes.filter((n) => n.kind === 'entrance').length,
    )
  })
  it('displays both real routes and keeps transient coordinates out of the project', () => {
    const report = route()
    expect(report.shortestDistanceM).toBe(84)
    expect(report.actualDistanceM).toBe(104)
    expect(report.efficiencyPercent).toBeCloseTo(80.769)
    const point = { x: 6, y: 15 }
    const { nodes, edges } = toCanvas(
      map(),
      nodeSelection('entrance'),
      state().layers,
      report,
      new Map([['entrance', point]]),
    )
    expect(nodes[0]).toMatchObject({ id: 'entrance', selected: true, position: point })
    expect(edges[0]?.data).toMatchObject({
      physical: true,
      signage: true,
      signA: true,
      signB: false,
      a: point,
    })
    expect(edges.find((e) => e.id === 'cafe')?.data).toMatchObject({
      physical: false,
      signage: true,
    })
    expect(map().nodes[0]?.x).toBe(0)
    expect(state().past).toHaveLength(0)
  })
  it('round trips portrait drag coordinates without rotating the saved map', () => {
    const point = { x: 141.5, y: -38 }
    expect(projectPoint(point, true)).toEqual({ x: 38, y: 141.5 })
    expect(domainPoint(projectPoint(point, true), true)).toEqual(point)
    const { nodes } = toCanvas(map(), empty, state().layers, route(), new Map(), true)
    const library = nodes.find((n) => n.id === 'library')!
    expect(library.position).toEqual({ x: 164, y: 270 })
    expect(library.data.node).toMatchObject({ x: 270, y: -164 })
  })
  it('highlights only the cycle and removes the overlay after manual correction', () => {
    loadProject(example('loop'))
    expect(failures(map(), route())).toEqual({
      nodes: ['library', 'canteen', 'library'],
      edges: ['cafe', 'cafe'],
    })
    const { nodes, edges } = toCanvas(map(), empty, state().layers, route())
    expect(nodes.filter((n) => n.data.failure).map((n) => n.id)).toEqual(['library', 'canteen'])
    expect(edges.filter((c) => c.data?.failure).map((c) => c.id)).toEqual(['cafe'])
    expect(
      toCanvas(map(), empty, { ...state().layers, failures: false }, route()).edges.some(
        (c) => c.data?.failure,
      ),
    ).toBe(false)
    setSign('canteen', 'auditorium', 'walk')
    expect(route().actualDistanceM).toBe(45)
    expect(inspect(map()).issues).toEqual([])
    history('undo')
    expect(route().failureReason).toBe('loop')
    history('redo')
    expect(route().failureReason).toBeNull()
  })
  it('separates accessible and unrestricted profiles', () => {
    const { routes, issues } = inspect(example('access').map)
    expect(routes.get('entrance stepFree')).toMatchObject({
      physicalReachable: true,
      shortestDistanceM: 35,
      actualDistanceM: null,
      failureReason: 'inaccessible-route',
    })
    expect(routes.get('entrance standard')?.actualDistanceM).toBe(20)
    expect(issues).toHaveLength(1)
  })
  it('reports a warning for a signed detour above the engine threshold', () => {
    patchCorridor('south', { lengthM: 90 })
    expect(inspect(map()).issues.map((i) => i.severity)).toEqual(['warning', 'warning'])
  })
})

describe('editor transactions', () => {
  it('builds a draft, connects nodes and edits an instruction without guessing a route', () => {
    loadProject(blank())
    expect(inspect(map()).routes.size).toBe(0)
    addNode('entrance', { x: 0, y: 10 })
    addNode('destination', { x: 1000, y: 10 })
    const [a, b] = map().nodes.map((n) => n.id) as [string, string]
    expect(route().physicalReachable).toBe(false)
    expect(connect(a, a)).toBe(false)
    connect(a, b)
    const id = map().corridors[0]!.id
    expect(route().shortestDistanceM).toBe(10)
    expect(route().failureReason).toBe('missing-sign')
    patchCorridor(id, { lengthM: 7.25 })
    setSign(a, b, id)
    expect(route().actualDistanceM).toBe(7.25)
    setSign(a, b, '')
    expect(route().failureReason).toBe('missing-sign')
  })
  it('preserves signed closures and rejects incompatible directions and lengths', () => {
    loadProject(example('loop'))
    const before = map()
    for (const lengthM of [-1, 0, NaN, Infinity, Number.MAX_SAFE_INTEGER])
      expect(patchCorridor('gate', { lengthM })).toBe(false)
    expect(patchCorridor('cafe', { direction: 'forward' })).toBe(false)
    expect(map()).toBe(before)
    patchCorridor('gate', { blocked: true })
    expect(map().signs).toEqual(before.signs)
    expect(failures(map(), route()).edges).toEqual(['gate'])
    expect(route().failureReason).toBe('blocked-corridor')
  })
  it('keeps the inactive sign and rejects a self destination', () => {
    addNode('destination', { x: 100, y: 50 })
    const id = map().nodes.at(-1)!.id
    expect(setSign(id, id, 'gate')).toBe(false)
    setSign('entrance', id, 'gate')
    setDestination(id)
    expect(route().failureReason).toBe('missing-sign')
    expect(map().signs.filter((s) => s.at === 'entrance')).toHaveLength(2)
    setDestination('auditorium')
    expect(route().actualDistanceM).toBe(104)
  })
  it('commits a group move once, with metres intact and stable ids', () => {
    const original = map()
    const selected = mergeSelection(
      ['entrance', 'west'],
      [
        { id: 'entrance', selected: false },
        { id: 'east', selected: true },
      ],
    )
    move(new Map(selected.map((id) => [id, { x: 100, y: 50 }])))
    expect(state().past).toHaveLength(1)
    expect(
      map()
        .nodes.filter((n) => n.x === 100)
        .map((n) => n.id),
    ).toEqual(['west', 'east'])
    expect(map().corridors).toEqual(original.corridors)
    history('undo')
    expect(map()).toBe(original)
    labelNode('west', 'New label')
    expect(state().future).toEqual([])
    expect(map().nodes.find((n) => n.id === 'west')?.label).toBe('New label')
  })
  it('bounds history', () => {
    for (let i = 0; i < historyLimit + 7; i++) rename('Project ' + i)
    expect(state().past).toHaveLength(historyLimit)
    for (let i = 0; i < historyLimit + 1; i++) history('undo')
    expect(state().project.name).toBe('Project 6')
  })
  it('distinguishes parallel corridors even when endpoints are reversed', () => {
    connect('west', 'entrance')
    const id = map().corridors.at(-1)!.id
    const { edges } = toCanvas(map(), empty, state().layers, route())
    expect(edges.at(-1)?.data?.offset).not.toBe(0)
    const shortest = route().shortest
    expect(shortest.status === 'reachable' && shortest.corridorIds[0]).toBe(id)
    expect(route().navigation.corridorIds[0]).toBe('gate')
    expect(route().shortestDistanceM).toBe(82)
    expect(deletion(map(), edgeSelection(id)).signs).toEqual(map().signs)
  })
  it('removes incident edges and primary references, and clears deleted alternates', () => {
    const { map } = example('exhibition')
    const withoutA = deletion(map, nodeSelection('A'))
    expect(withoutA.corridors.map((c) => c.id)).toEqual(['E2B', 'BD'])
    expect(withoutA.signs.map((s) => s.id)).toEqual(['s2'])
    const withoutAB = deletion(map, edgeSelection('AB'))
    expect(withoutAB.signs.find((s) => s.id === 'sA')).not.toHaveProperty('reverseCorridorId')
    expect(withoutAB.signs.some((s) => s.id === 'sB')).toBe(false)
    expect(validateGraph(withoutAB).ok).toBe(true)
    const withoutD = deletion(map, nodeSelection('D'))
    expect(withoutD.signs).toEqual([])
    expect(withoutD.activeDestination).toBe('')
  })
  it('swaps a configured alternate when explicitly selected', () => {
    loadProject(example('exhibition'))
    setSign('B', 'D', 'BD')
    expect(map().signs.find((s) => s.id === 'sB')).toMatchObject({
      corridorId: 'BD',
      reverseCorridorId: 'AB',
    })
    expect(inspect(map()).routes.get('E2 standard')?.actualDistanceM).toBe(12)
  })
})

describe('versioned files and local drafts', () => {
  it.each(demos)('round trips %s without UI selection or history', (demo) => {
    const project = example(demo)
    expect(decode(encode(project))).toEqual({ name: project.name, map: project.map })
    expect(persist(project)).toBe(true)
    expect(restore()).toEqual({ status: 'saved', project })
  })
  it('retains empty and partial drafts only in local storage', () => {
    loadProject(blank())
    for (const kind of ['junction', 'destination'] as const) {
      expect(persist(state().project)).toBe(true)
      expect(restore().project.map.nodes).toEqual(map().nodes)
      expect(() => encode(state().project)).toThrow(/structure/)
      addNode(kind, { x: 0, y: 0 })
    }
    expect(() => decode(encode(state().project, true))).toThrow()
  })
  it('rejects unsafe or malformed input before replacing a project', () => {
    const project = state().project
    const huge = Array.from({ length: limits.nodes + 1 }, (_, i) => ({
      ...map().nodes[0],
      id: 'id' + i,
    }))
    for (const text of [
      '{',
      'null',
      'x'.repeat(maxBytes + 1),
      JSON.stringify({ ...map(), schemaVersion: 2 }),
      JSON.stringify({ ...map(), nodes: [...map().nodes, ...huge] }),
      JSON.stringify({ ...map(), signs: [{ ...map().signs[0], corridorId: 'missing' }] }),
      JSON.stringify({ ...map(), mapId: '<script>' }),
    ])
      expect(() => decode(text)).toThrow()
    expect(state().project).toBe(project)
  })
  it('handles unavailable storage and corrupt saves', () => {
    localStorage.setItem(storageKey, '{')
    expect(restore().status).toBe('failed')
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw Error('quota')
    })
    expect(persist(state().project)).toBe(false)
    spy.mockRestore()
    expect(localStorage.getItem(storageKey)).toBe('{')
  })
})
