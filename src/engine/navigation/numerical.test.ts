import { expect, it } from 'vitest'
import * as fc from 'fast-check'
import { build, lineMap } from '../fixtures/testSupport.ts'
import { analyzeRoute, dijkstra } from '../index.ts'

function twoRoutes(lengths: number[], lengthM: number, signed: 'direct' | 'chain' = 'direct') {
  const map = lineMap(lengths.length + 1)
  return build({
    ...map,
    corridors: [
      ...map.corridors.map((edge, i) => ({ ...edge, lengthM: lengths[i]! })),
      { ...map.corridors[0]!, id: 'direct', b: map.activeDestination, lengthM },
    ],
    signs: signed === 'chain' ? map.signs : [{ ...map.signs[0]!, corridorId: 'direct' }],
  })
}

const tenths = Array.from({ length: 30_000 }, () => 0.1)

it('accepts 4500 m against 30000 consecutive 0.1 m corridors at exactly 1.5x', () => {
  const result = analyzeRoute(twoRoutes(tenths, 4500), '0')
  expect(result.shortestDistanceM).toBeCloseTo(3000, 8)
  expect(result.actualDistanceM).toBe(4500)
  expect(result.excessiveDetour).toBe(false)
  expect(result.extraDistanceM).toBe(1500)
  expect(result.detourPercent).toBe(50)
  expect(result.efficiencyPercent).toBeCloseTo(200 / 3, 12)
})

it.each([4500.00000001, 4500.01])(
  'still flags a signed distance of %s m above 4500 m',
  (lengthM) => {
    const result = analyzeRoute(twoRoutes(tenths, lengthM), '0')
    expect(result.actualDistanceM).toBe(lengthM)
    expect(result.excessiveDetour).toBe(true)
    expect(result.detourPercent).toBeGreaterThan(50)
  },
)

it('recognizes a 3000 m direct walk as equal to the long fractional route', () => {
  expect(analyzeRoute(twoRoutes(tenths, 3000), '0')).toMatchObject({
    extraDistanceM: 0,
    detourPercent: 0,
    efficiencyPercent: 100,
    excessiveDetour: false,
  })
})

it('sums the signed chain accurately even when the physical route is a single edge', () => {
  const report = analyzeRoute(twoRoutes(tenths, 2000, 'chain'), '0')
  expect(report.shortestDistanceM).toBe(2000)
  expect(report.navigation.steps).toBe(30_000)
  expect(report.extraDistanceM).toBe(1000)
  expect(report.detourPercent).toBe(50)
  expect(report.excessiveDetour).toBe(false)
})

it.each([
  [0.3, 0.45, false],
  [1e-15, 1.500001e-15, true],
  [1e15, 1.5e15, false],
  [1e15, 1.5e15 + 1, true],
  [2e15, 3e15 + 1, true],
  [Number.MIN_VALUE, 2 * Number.MIN_VALUE, true],
] as const)(
  'compares %s m with a signed %s m without a fixed rounding unit',
  (base, signed, expected) => {
    const report = analyzeRoute(twoRoutes([base], signed), '0')
    expect(report.shortestDistanceM).toBe(base)
    expect(report.actualDistanceM).toBe(signed)
    expect(report.excessiveDetour).toBe(expected)
    expect(Number.isFinite(report.detourPercent)).toBe(true)
    expect(Number.isFinite(report.efficiencyPercent)).toBe(true)
  },
)

it('accepts 0.81 + 0.06 m against 0.58 m despite rounding on both sides', () => {
  const report = analyzeRoute(twoRoutes([0.81, 0.06], 0.58, 'chain'), '0')
  expect(report.shortestDistanceM).toBe(0.58)
  expect(report.actualDistanceM).toBeCloseTo(0.87, 14)
  expect(report.excessiveDetour).toBe(false)
})

it('retains a one-metre difference between large integer paths', () => {
  expect(analyzeRoute(twoRoutes([3e15], 3e15 + 1), '0')).toMatchObject({
    extraDistanceM: 1,
    excessiveDetour: false,
  })
})

it('relaxes a later path one representable step shorter but retains the first exact tie', () => {
  const shorter = twoRoutes([0.5, 0.5], 1 + Number.EPSILON)
  expect(dijkstra(shorter, '0')).toEqual({
    status: 'reachable',
    distanceM: 1,
    nodeIds: ['0', '1', '2'],
    corridorIds: ['e0', 'e1'],
  })
  expect(analyzeRoute(shorter, '0').actualDistanceM).toBe(1 + Number.EPSILON)
  expect(dijkstra(twoRoutes([0.5, 0.5], 1), '0')).toEqual({
    status: 'reachable',
    distanceM: 1,
    nodeIds: ['0', '2'],
    corridorIds: ['direct'],
  })
})

it('keeps a zero-length physical query separate from an invalid signed departure', () => {
  expect(analyzeRoute(build(lineMap(2)), '1')).toMatchObject({
    shortest: { status: 'reachable', nodeIds: ['1'], corridorIds: [], distanceM: 0 },
    navigation: { status: 'invalid-start', distanceM: 0 },
    shortestDistanceM: 0,
    actualDistanceM: null,
    extraDistanceM: null,
    detourPercent: null,
    efficiencyPercent: null,
    excessiveDetour: null,
  })
})

it('agrees with exact integer costs around the detour boundary at multiple decimal scales', () => {
  fc.assert(
    fc.property(
      fc.array(fc.integer({ min: 2, max: 200 }), { minLength: 2, maxLength: 60 }),
      fc.constantFrom(10, 100, 1000, 1e6, 1e12, 1e15),
      fc.constantFrom('direct', 'chain'),
      fc.integer({ min: -1, max: 1 }),
      (parts, scale, signed, offset) => {
        // Before conversion to metres the alternatives cost 2n and 3n units.
        // Vary only the direct corridor by one unit in either direction.
        const n = parts.reduce((total, part) => total + part, 0)
        const chain = parts.map((part) => (part * (signed === 'chain' ? 3 : 2)) / scale)
        const direct = (signed === 'direct' ? 3 : 2) * n + offset
        const optimum = signed === 'direct' ? 2 * n : direct
        const walked = signed === 'chain' ? 3 * n : direct
        const report = analyzeRoute(twoRoutes(chain, direct / scale, signed), '0')
        expect(report.navigation.status).toBe('arrived')
        expect(report.shortestDistanceM! * scale).toBeCloseTo(optimum, 8)
        expect(report.actualDistanceM! * scale).toBeCloseTo(walked, 8)
        expect(report.extraDistanceM! * scale).toBeCloseTo(walked - optimum, 8)
        expect(report.detourPercent).toBeCloseTo((100 * (walked - optimum)) / optimum, 10)
        expect(report.efficiencyPercent).toBeCloseTo((100 * optimum) / walked, 10)
        expect(report.excessiveDetour).toBe(signed === 'direct' ? offset > 0 : offset < 0)
      },
    ),
    { seed: 20261223, numRuns: 300 },
  )
})

function competingMap(chain: number[], alternative: number, signed: number) {
  const map = lineMap(chain.length + 1)
  const direct = { ...map.corridors[0]!, b: map.activeDestination }
  return {
    ...map,
    corridors: [
      ...map.corridors.map((edge, i) => ({ ...edge, lengthM: chain[i]! })),
      { ...direct, id: 'alternative', lengthM: alternative },
      { ...direct, id: 'signed', lengthM: signed },
    ],
    signs: [{ ...map.signs[0]!, corridorId: 'signed' }],
  }
}

const large = 2 ** 47
const binaryChain = [large, ...Array.from({ length: 32 }, () => 1 / 64)]

it.each([
  { name: 'decimal', chain: tenths, alternative: 2999.999999999, signed: 4500 },
  { name: 'binary', chain: binaryChain, alternative: large + 0.25, signed: 1.5 * (large + 0.5) },
])(
  'WT-041-01 selects the shorter alternative over the $name chain',
  ({ chain, alternative, signed }) => {
    const report = analyzeRoute(build(competingMap(chain, alternative, signed)), '0')
    expect(report.navigation.corridorIds).toEqual(['signed'])
    expect(report.actualDistanceM).toBe(signed)
    expect(report.shortestDistanceM).toBe(alternative)
    expect(report.excessiveDetour).toBe(true)
    expect(report.shortest).toEqual({
      status: 'reachable',
      nodeIds: ['0', String(chain.length)],
      corridorIds: ['alternative'],
      distanceM: alternative,
    })
  },
)

it('WT-041-02 retains a representable efficiency for the smallest positive baseline', () => {
  const report = analyzeRoute(twoRoutes([Number.MIN_VALUE], 4), '0')
  expect(report.shortestDistanceM).toBe(Number.MIN_VALUE)
  expect(report.actualDistanceM).toBe(4)
  expect(report.detourPercent).toBeNull()
  expect(report.efficiencyPercent).toBe(25 * Number.MIN_VALUE)
})

it('keeps the cheaper path when the frontier cost and the target round to the same number', () => {
  // From 3, node 1 costs 1 - 2^-55, while destination 0 already costs 1.
  // The next edge leaves a 2^-56 advantage. Rounded priorities would pop 0 first.
  const graph = build(competingMap([2 ** -56, 3 * 2 ** -55, 1 - 2 ** -53], 1, 1.5))
  expect(dijkstra(graph, '3', '0')).toEqual({
    status: 'reachable',
    nodeIds: ['3', '2', '1', '0'],
    corridorIds: ['e2', 'e1', 'e0'],
    distanceM: 1,
  })
})

it('rounds a halfway total to even and retains the smallest contribution above halfway', () => {
  for (const [lengths, expected] of [
    [[1, 2 ** -53], 1],
    [[1, 2 ** -53, Number.MIN_VALUE], 1 + Number.EPSILON],
  ] as const) {
    const result = analyzeRoute(twoRoutes([...lengths], 2, 'chain'), '0')
    expect(result.shortestDistanceM).toBe(expected)
    expect(result.actualDistanceM).toBe(expected)
  }
})

it('selects among three routes by exact cost across scales, order, ties and closures', () => {
  fc.assert(
    fc.property(
      fc.constantFrom(-1021, -100, -51, -12, 0, 20, 47),
      fc.integer({ min: 1, max: 10 }),
      fc.integer({ min: -1, max: 1 }),
      fc.constantFrom(-16, 0, 16),
      (exponent, groups, offset, excess) => {
        // Count units before conversion. Four half-unit edges add two units
        // even when each disappears in naive addition after the large edge.
        const unit = 2 ** (exponent - 52)
        const chainCost = 2 ** 52 + 2 * groups
        const alternative = chainCost + 2 * offset
        const optimum = Math.min(chainCost, alternative)
        const signed = (1.5 * optimum + excess) * unit
        const lengths = [2 ** exponent, ...Array.from({ length: 4 * groups }, () => unit / 2)]
        // The direct edge is discovered first and wins an exact tie.
        const ids = offset <= 0 ? ['alternative'] : lengths.map((_, i) => 'e' + i)
        for (const chain of [lengths, lengths.toReversed()]) {
          const input = competingMap(chain, alternative * unit, signed)
          const original = structuredClone(input)
          const graph = build(input)
          const before = structuredClone(graph)
          const report = analyzeRoute(graph, '0')
          expect(report.shortest).toMatchObject({
            status: 'reachable',
            corridorIds: ids,
            distanceM: optimum * unit,
          })
          expect(report.actualDistanceM).toBe(signed)
          expect(report.excessiveDetour).toBe(excess > 0)
          expect(graph).toEqual(before)
          expect(input).toEqual(original)
          if (offset <= 0) {
            const closed = build({
              ...input,
              corridors: input.corridors.map((edge) => ({ ...edge, blocked: edge.id === 'e0' })),
            })
            expect(analyzeRoute(closed, '0')).toEqual(report)
          }
        }
      },
    ),
    { seed: 20261224, numRuns: 200 },
  )
})

it('retains exact subnormal efficiencies and rounds only an unrepresentable final ratio to zero', () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 1, max: 1024 }),
      fc.constantFrom(2, 4, 5, 10, 20, 25, 50, 100),
      (units, signed) => {
        const result = analyzeRoute(twoRoutes([units * Number.MIN_VALUE], signed), '0')
        // Each denominator divides 100, so the expected count of minimum units is integral.
        expect(result.efficiencyPercent).toBe(units * (100 / signed) * Number.MIN_VALUE)
        expect(result.detourPercent).toBeNull()
      },
    ),
    { seed: 20261225, numRuns: 100 },
  )
  expect(analyzeRoute(twoRoutes([Number.MIN_VALUE], 256), '0').efficiencyPercent).toBe(0)
})

it('rejects invalid lengths in a damaged snapshot before converting them to route costs', () => {
  const graph = build(lineMap(2))
  for (const lengthM of [NaN, Infinity, -Infinity, 0, -1]) {
    const corridors = { e0: { ...graph.corridors.e0!, lengthM } }
    expect(() => analyzeRoute({ ...graph, corridors }, '0')).toThrow(RangeError)
  }
})
