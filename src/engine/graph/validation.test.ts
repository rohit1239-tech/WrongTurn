import { it, expect } from 'vitest'
import { createGraph, validateGraph, parseGraphJson, followSigns, dijkstra } from '../index.ts'
import {
  blockedExhibition,
  disconnectedCampus,
  parallelCampus,
  perfectCampus,
} from '../fixtures/sampleMaps.ts'
import { build } from '../fixtures/testSupport.ts'

const base = perfectCampus()
const badNode = (patch: object) => ({
  nodes: [{ ...base.nodes[0], ...patch }, ...base.nodes.slice(1)],
})
const badEdge = (patch: object) => ({
  corridors: [{ ...base.corridors[0], ...patch }, ...base.corridors.slice(1)],
})
const badSign = (patch: object) => ({
  signs: [{ ...base.signs[0], ...patch }, ...base.signs.slice(1)],
})

it.each([
  ['duplicate-node', { nodes: [...base.nodes, base.nodes[0]] }, 'nodes[4].id'],
  ['duplicate-corridor', { corridors: [...base.corridors, base.corridors[0]] }, 'corridors[4].id'],
  ['duplicate-sign', { signs: [...base.signs, base.signs[0]] }, 'signs[3].id'],
  ['invalid-id', badNode({ id: '' }), 'nodes[0].id'],
  ['invalid-id', badEdge({ id: 12 }), 'corridors[0].id'],
  ['invalid-id', badSign({ id: ' ' }), 'signs[0].id'],
  ['invalid-label', badNode({ label: '  ' }), 'nodes[0].label'],
  ['invalid-kind', badNode({ kind: 'lab' }), 'nodes[0].kind'],
  ['invalid-coordinate', badNode({ x: Infinity }), 'nodes[0].x'],
  ['invalid-coordinate', badNode({ y: NaN }), 'nodes[0].y'],
  ['missing-entrance', badNode({ kind: 'waypoint' }), 'nodes'],
  ['missing-destination', { nodes: base.nodes.slice(0, -1) }, 'nodes'],
  ['invalid-destination', { activeDestination: 'library' }, 'activeDestination'],
  ['missing-endpoint', badEdge({ a: 'absent' }), 'corridors[0].a'],
  ['missing-endpoint', badEdge({ b: null }), 'corridors[0].b'],
  ['self-edge', badEdge({ b: 'entrance' }), 'corridors[0].b'],
  ['invalid-direction', badEdge({ direction: 'backwards' }), 'corridors[0].direction'],
  ['invalid-blocked', badEdge({ blocked: 0 }), 'corridors[0].blocked'],
  ['invalid-accessibility', badEdge({ stepFree: 'true' }), 'corridors[0].stepFree'],
  ['invalid-accessibility', badEdge({ stepFree: undefined }), 'corridors[0].stepFree'],
  ['invalid-sign-node', badSign({ at: 'unknown' }), 'signs[0].at'],
  ['invalid-sign-destination', badSign({ forDestination: 'canteen' }), 'signs[0].forDestination'],
  ['invalid-sign-destination', badSign({ at: 'auditorium' }), 'signs[0].forDestination'],
  ['invalid-sign-corridor', badSign({ corridorId: 42 }), 'signs[0].corridorId'],
  [
    'invalid-sign-corridor',
    badSign({ reverseCorridorId: 'unknown' }),
    'signs[0].reverseCorridorId',
  ],
  ['invalid-sign-direction', badSign({ corridorId: 'walk' }), 'signs[0].corridorId'],
  ['invalid-alternate', badSign({ reverseCorridorId: 'gate' }), 'signs[0].reverseCorridorId'],
  [
    'conflicting-sign',
    { signs: [...base.signs, { ...base.signs[1], id: 'other', corridorId: 'long' }] },
    'signs[3].at',
  ],
  ['unsupported-schema', { schemaVersion: 2 }, 'schemaVersion'],
  ['invalid-id', { mapId: null }, 'mapId'],
  ['invalid-revision', { revision: -1 }, 'revision'],
  ['invalid-profiles', { requiredProfiles: ['stepFree'] }, 'requiredProfiles'],
  ['invalid-profiles', { requiredProfiles: ['standard', 'standard'] }, 'requiredProfiles'],
  ['invalid-collection', { nodes: new Array(100001) }, 'nodes'],
  ['invalid-collection', { signs: {} }, 'signs'],
  ['invalid-entity', { corridors: [null] }, 'corridors[0]'],
] as const)('reports %s with the affected field for case %#', (code, patch, path) => {
  const result = createGraph({ ...base, ...patch })
  expect(result).toMatchObject({
    ok: false,
    issues: expect.arrayContaining([
      expect.objectContaining({ code, path, severity: 'error', message: expect.any(String) }),
    ]),
  })
  expect(result).not.toHaveProperty('graph')
})

it('keeps malformed coordinates separate from missing nodes and dangling references', () => {
  const result = validateGraph({ ...base, ...badNode({ x: NaN }) })
  expect(result).toMatchObject({
    ok: false,
    issues: [{ code: 'invalid-coordinate', entityId: 'entrance' }],
  })
})

it('rejects invalid and unsafe distances with the corridor ID', () => {
  for (const lengthM of [0, -1, NaN, Infinity, -Infinity, Number.MAX_VALUE, null, '3']) {
    const input = { ...base, ...badEdge({ lengthM }) }
    const result = validateGraph(input)
    expect(createGraph(input)).toEqual(result)
    expect(result).toMatchObject({
      ok: false,
      issues: [{ code: 'invalid-distance', entityId: 'gate', path: 'corridors[0].lengthM' }],
    })
  }
})

it('accepts the documented per-edge limit and rejects a larger sum risk or JSON overflow', () => {
  const limit = Number.MAX_SAFE_INTEGER / base.nodes.length
  expect(createGraph({ ...base, ...badEdge({ lengthM: limit }) }).ok).toBe(true)
  for (const invalid of [String(limit + 1), '1e309']) {
    const json = JSON.stringify(base).replace('"lengthM":10', '"lengthM":' + invalid)
    expect(parseGraphJson(json)).toMatchObject({
      ok: false,
      issues: [{ code: 'invalid-distance', entityId: 'gate' }],
    })
  }
})

it('rejects an incoming one-way edge as either sign option', () => {
  const map = { ...base, ...badEdge({ a: 'library', b: 'entrance', direction: 'forward' }) }
  expect(validateGraph(map)).toMatchObject({
    ok: false,
    issues: [{ code: 'invalid-sign-direction' }],
  })
  const alt = {
    ...base,
    ...badEdge({ direction: 'forward' }),
    signs: [{ ...base.signs[1], reverseCorridorId: 'gate' }],
  }
  expect(validateGraph(alt)).toMatchObject({
    ok: false,
    issues: [{ code: 'invalid-sign-direction', path: 'signs[0].reverseCorridorId' }],
  })
})

it('diagnoses malformed JSON, wrong roots and absent fields without throwing', () => {
  expect(parseGraphJson('{')).toMatchObject({
    ok: false,
    issues: [{ code: 'invalid-json', path: '$' }],
  })
  for (const text of ['null', '[]', 'false', '"map"', '3']) {
    expect(parseGraphJson(text)).toMatchObject({ ok: false, issues: [{ code: 'invalid-map' }] })
  }
  for (const value of [
    {},
    { nodes: [{}], signs: [{ id: 's' }] },
    { nodes: [[]], corridors: [true] },
  ]) {
    expect(createGraph(value).ok).toBe(false)
  }
})

it('keeps broken navigation scenarios structurally valid across JSON round trips', () => {
  for (const map of [blockedExhibition(), disconnectedCampus(), parallelCampus()]) {
    expect(validateGraph(map)).toEqual({ ok: true, map })
    expect(parseGraphJson(JSON.stringify(map))).toEqual({ ok: true, graph: build(map) })
  }
})

it('isolates the snapshot and handles IDs matching inherited object properties', () => {
  const raw = {
    ...base,
    nodes: base.nodes.map((n) => ({ ...n, id: n.id === 'entrance' ? '__proto__' : n.id })),
    corridors: base.corridors.map((e) => ({ ...e, a: e.a === 'entrance' ? '__proto__' : e.a })),
    signs: base.signs.map((s) => ({ ...s, at: s.at === 'entrance' ? '__proto__' : s.at })),
  }
  const graph = build(raw)
  raw.corridors[0]!.blocked = true
  raw.signs[0]!.corridorId = 'ghost'
  raw.nodes[0]!.label = 'replaced'
  expect(graph.nodes['__proto__']?.label).toBe('Main Gate')
  expect(followSigns(JSON.parse(JSON.stringify(graph)), '__proto__').status).toBe('arrived')
  expect(dijkstra(graph, 'constructor').status).toBe('unreachable')
})
