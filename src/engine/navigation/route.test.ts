import { expect, it } from 'vitest'
import { analyzeRoute, followSigns } from '../index.ts'
import {
  blockedExhibition,
  disconnectedCampus,
  inefficientCampus,
  loopCampus,
  missingSign,
  perfectCampus,
  stepFreeFailure,
} from '../fixtures/sampleMaps.ts'
import { build } from '../fixtures/testSupport.ts'

it('keeps the signed 60 m walk separate from the 45 m physical route', () => {
  const report = analyzeRoute(build(inefficientCampus()), 'entrance')
  expect(report).toMatchObject({
    physicalReachable: true,
    signageReachable: true,
    shortest: {
      status: 'reachable',
      nodeIds: ['entrance', 'library', 'canteen', 'auditorium'],
      corridorIds: ['gate', 'cafe', 'walk'],
      distanceM: 45,
    },
    navigation: {
      status: 'arrived',
      nodeIds: ['entrance', 'library', 'auditorium'],
      corridorIds: ['gate', 'long'],
      signIds: ['s1', 's2'],
      steps: 2,
      distanceM: 60,
    },
    shortestDistanceM: 45,
    actualDistanceM: 60,
    extraDistanceM: 15,
    efficiencyPercent: 75,
    failureReason: null,
    excessiveDetour: false,
  })
  expect(report.detourPercent).toBeCloseTo(33.33, 2)
})

it('reports exactly the Library → Canteen → Library cycle, excluding the prefix', () => {
  const graph = build(loopCampus())
  expect(followSigns(graph, 'entrance')).toMatchObject({
    status: 'loop',
    failureNodeId: 'library',
    nodeIds: ['entrance', 'library', 'canteen', 'library'],
    corridorIds: ['gate', 'cafe', 'cafe'],
    cycle: { nodeIds: ['library', 'canteen', 'library'], corridorIds: ['cafe', 'cafe'] },
    distanceM: 40,
    steps: 3,
  })
})

it('never consults the shortest route when the library sign is absent', () => {
  const graph = build(missingSign())
  expect(analyzeRoute(graph, 'entrance')).toMatchObject({
    physicalReachable: true,
    signageReachable: false,
    shortestDistanceM: 45,
    actualDistanceM: null,
    extraDistanceM: null,
    efficiencyPercent: null,
    detourPercent: null,
    excessiveDetour: null,
    navigation: { status: 'missing-sign', failureNodeId: 'library', steps: 1, distanceM: 10 },
  })
})

it('requires explicit signs even at the gate and never invents an unsigned reversal', () => {
  expect(followSigns(build({ ...perfectCampus(), signs: [] }), 'entrance')).toMatchObject({
    status: 'missing-sign',
    steps: 0,
  })
  expect(analyzeRoute(build(disconnectedCampus()), 'entrance')).toMatchObject({
    physicalReachable: false,
    shortestDistanceM: null,
    actualDistanceM: null,
    failureReason: 'dead-end',
    navigation: { distanceM: 25, steps: 2, failureNodeId: 'canteen' },
  })
})

it('distinguishes an accessible physical detour from a step-free signage failure', () => {
  const graph = build(stepFreeFailure())
  expect(analyzeRoute(graph, 'entrance')).toMatchObject({
    actualDistanceM: 20,
    efficiencyPercent: 100,
  })
  expect(analyzeRoute(graph, 'entrance', { profile: 'stepFree' })).toMatchObject({
    shortestDistanceM: 35,
    actualDistanceM: null,
    failureReason: 'inaccessible-route',
    navigation: {
      failureNodeId: 'library',
      distanceM: 10,
      signIds: ['s1', 's2'],
      corridorIds: ['gate'],
    },
  })
})

it('classifies an invalid start before an invalid target and exposes no bogus ratios', () => {
  const graph = build(perfectCampus())
  expect(followSigns(graph, 'unknown', { destinationId: 'ghost' })).toMatchObject({
    status: 'invalid-start',
    nodeIds: [],
  })
  expect(followSigns(graph, 'entrance', { destinationId: 'library' })).toMatchObject({
    status: 'invalid-destination',
    steps: 0,
  })
  expect(analyzeRoute(graph, 'auditorium')).toMatchObject({
    shortestDistanceM: 0,
    efficiencyPercent: null,
    detourPercent: null,
    failureReason: 'invalid-start',
  })
})

it('does not follow stale or reversed sign references in a damaged graph snapshot', () => {
  const graph = build(perfectCampus())
  for (const corridorId of ['ghost', 'walk']) {
    const damaged = {
      ...graph,
      signsByDestination: {
        auditorium: {
          entrance: { id: 's', at: 'entrance', forDestination: 'auditorium', corridorId },
        },
      },
    }
    expect(followSigns(damaged, 'entrance')).toMatchObject({
      status: 'invalid-sign',
      failureNodeId: 'entrance',
      steps: 0,
    })
  }
})

it('checks arrival and proven cycles before the step cap but never calls a timeout a loop', () => {
  const graph = build(perfectCampus())
  for (const maxSteps of [0, -1, NaN, 1.5, Infinity])
    expect(followSigns(graph, 'entrance', { maxSteps })).toMatchObject({
      status: 'step-limit-exceeded',
      steps: 0,
    })
  expect(followSigns(graph, 'entrance', { maxSteps: 2 })).toMatchObject({
    status: 'step-limit-exceeded',
    failureNodeId: 'canteen',
    distanceM: 25,
  })
  expect(followSigns(graph, 'entrance', { maxSteps: 3 }).status).toBe('arrived')
  expect(followSigns(build(loopCampus()), 'entrance', { maxSteps: 3 }).status).toBe('loop')
})

it('uses destination-specific instructions and treats inactive destinations as waypoints', () => {
  const map = perfectCampus()
  const graph = build({
    ...map,
    nodes: [...map.nodes, { id: 'hall', kind: 'destination', label: 'Seminar Hall', x: 4, y: 2 }],
    corridors: [
      ...map.corridors,
      {
        id: 'join',
        a: 'auditorium',
        b: 'hall',
        lengthM: 3,
        blocked: false,
        stepFree: true,
        direction: 'forward',
      },
    ],
    signs: [
      ...map.signs,
      ...inefficientCampus().signs.map((s) => ({
        ...s,
        id: 'alt-' + s.id,
        forDestination: 'hall',
      })),
      { id: 'exit', at: 'auditorium', forDestination: 'hall', corridorId: 'join' },
    ],
  })
  expect(followSigns(graph, 'entrance').distanceM).toBe(45)
  expect(followSigns(graph, 'entrance', { destinationId: 'hall' })).toMatchObject({
    status: 'arrived',
    distanceM: 63,
    signIds: ['alt-s1', 'alt-s2', 'exit'],
  })
})

it('handles exact and fractional 1.5x detour boundaries', () => {
  const map = inefficientCampus()
  for (const [direct, excessive] of [
    [0.35, false],
    [0.3501, true],
    [0.34, false],
  ] as const) {
    const lengths: Record<string, number> = { gate: 0.1, cafe: 0.1, walk: 0.1, long: direct }
    const graph = build({
      ...map,
      corridors: map.corridors.map((e) => ({ ...e, lengthM: lengths[e.id]! })),
    })
    expect(analyzeRoute(graph, 'entrance').excessiveDetour).toBe(excessive)
  }
})

it('does not turn a rounding difference into extra walking or a tiny baseline into Infinity', () => {
  const map = perfectCampus()
  const lengths: Record<string, number> = { gate: 0.1, cafe: 0.1, walk: 0.1, long: 0.2 }
  const direct = {
    id: 'direct',
    a: 'entrance',
    b: 'auditorium',
    direction: 'forward' as const,
    blocked: false,
    stepFree: true,
  }
  const compare = (lengthM: number) =>
    analyzeRoute(
      build({
        ...map,
        corridors: [
          ...map.corridors.map((e) => ({ ...e, lengthM: lengths[e.id]! })),
          { ...direct, lengthM },
        ],
      }),
      'entrance',
    )
  expect(compare(0.3)).toMatchObject({
    extraDistanceM: 0,
    efficiencyPercent: 100,
    detourPercent: 0,
  })
  expect(compare(Number.MIN_VALUE)).toMatchObject({ detourPercent: null, excessiveDetour: true })
})

it('uses the entrance as a cycle state and recognizes a repeated index of zero', () => {
  const map = perfectCampus()
  const graph = build({
    ...map,
    signs: map.signs.map((s) => (s.at === 'library' ? { ...s, corridorId: 'gate' } : s)),
  })
  expect(followSigns(graph, 'entrance')).toMatchObject({
    status: 'loop',
    cycle: { nodeIds: ['entrance', 'library', 'entrance'], corridorIds: ['gate', 'gate'] },
  })
})

it('checks closure before accessibility and does not record the attempted corridor as walked', () => {
  const map = stepFreeFailure()
  const graph = build({
    ...map,
    corridors: map.corridors.map((e) => ({ ...e, blocked: e.id === 'flight' })),
  })
  expect(followSigns(graph, 'entrance', { profile: 'stepFree' })).toMatchObject({
    status: 'blocked-corridor',
    corridorIds: ['gate'],
    failureNodeId: 'library',
  })
})

// Hand-traced from GRAPH_MODEL.md. AD is closed, and every open link is step-free.
const physical = {
  E1: { nodeIds: ['E1', 'A', 'B', 'D'], corridorIds: ['E1A', 'AB', 'BD'], distanceM: 18 },
  E2: { nodeIds: ['E2', 'B', 'D'], corridorIds: ['E2B', 'BD'], distanceM: 12 },
}

const blockedE1 = {
  status: 'blocked-corridor',
  nodeIds: ['E1', 'A'],
  corridorIds: ['E1A'],
  signIds: ['s1', 'sA'],
  distanceM: 4,
  failureNodeId: 'A',
}
const blockedE2 = {
  status: 'blocked-corridor',
  nodeIds: ['E2', 'B', 'A'],
  corridorIds: ['E2B', 'AB'],
  signIds: ['s2', 'sB', 'sA'],
  distanceM: 10,
  failureNodeId: 'A',
}
const loopE1 = {
  status: 'loop',
  nodeIds: ['E1', 'A', 'B', 'A'],
  corridorIds: ['E1A', 'AB', 'AB'],
  signIds: ['s1', 'sA', 'sB'],
  distanceM: 16,
  failureNodeId: 'A',
  cycle: { nodeIds: ['A', 'B', 'A'], corridorIds: ['AB', 'AB'] },
}
const loopE2 = {
  status: 'loop',
  nodeIds: ['E2', 'B', 'A', 'B'],
  corridorIds: ['E2B', 'AB', 'AB'],
  signIds: ['s2', 'sB', 'sA'],
  distanceM: 16,
  failureNodeId: 'B',
  cycle: { nodeIds: ['B', 'A', 'B'], corridorIds: ['AB', 'AB'] },
}
const arrivedE1 = {
  ...physical.E1,
  status: 'arrived',
  signIds: ['s1', 'sA', 'sB'],
  failureNodeId: null,
}
const arrivedE2 = {
  ...physical.E2,
  status: 'arrived',
  signIds: ['s2', 'sB'],
  failureNodeId: null,
}

const exhibition = [
  { label: 'unchanged', flips: [], E1: blockedE1, E2: blockedE2 },
  { label: 'only sA', flips: ['sA'], E1: loopE1, E2: loopE2 },
  { label: 'only sB', flips: ['sB'], E1: blockedE1, E2: arrivedE2 },
  { label: 'both flips', flips: ['sA', 'sB'], E1: arrivedE1, E2: arrivedE2 },
]

for (const profile of ['standard', 'stepFree'] as const) {
  for (const startId of ['E1', 'E2'] as const) {
    it.each(exhibition)(`exhibition $label from ${startId} (${profile})`, (scenario) => {
      const map = blockedExhibition()
      const changed = new Set<string>(scenario.flips)
      const graph = build({
        ...map,
        signs: map.signs.map((s) =>
          changed.has(s.id)
            ? { ...s, corridorId: s.reverseCorridorId!, reverseCorridorId: s.corridorId }
            : s,
        ),
      })
      expect(graph.entrances).toEqual(['E1', 'E2'])
      expect(graph.requiredProfiles).toEqual(['standard', 'stepFree'])
      const expected = scenario[startId]
      const arrived = expected.status === 'arrived'
      const report = analyzeRoute(graph, startId, { profile })
      expect(report).toMatchObject({
        physicalReachable: true,
        shortest: { status: 'reachable', ...physical[startId] },
        shortestDistanceM: physical[startId].distanceM,
        signageReachable: arrived,
        navigation: {
          ...expected,
          startId,
          destinationId: 'D',
          steps: expected.corridorIds.length,
        },
        failureReason: arrived ? null : expected.status,
        actualDistanceM: arrived ? expected.distanceM : null,
        extraDistanceM: arrived ? 0 : null,
        detourPercent: arrived ? 0 : null,
        efficiencyPercent: arrived ? 100 : null,
        excessiveDetour: arrived ? false : null,
      })
      if (expected.status !== 'loop') expect(report.navigation).not.toHaveProperty('cycle')
    })
  }
}
