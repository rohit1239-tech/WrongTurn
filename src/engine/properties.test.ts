import { expect, it } from 'vitest'
import * as fc from 'fast-check'
import {
  analyzeRoute,
  dijkstra,
  followSigns,
  isReachable,
  reachableNodes,
  unreachableEntrances,
  validateGraph,
  type AccessibilityProfile,
  type Corridor,
  type NavigationMap,
  type Route,
  type ShortestPath,
} from './index.ts'
import { build, lineMap } from './fixtures/testSupport.ts'

const cases = fc.integer({ min: 2, max: 8 }).chain((size) => {
  const index = fc.integer({ min: 0, max: size - 1 })
  const edge = fc.record({
    from: index,
    offset: fc.integer({ min: 1, max: size - 1 }),
    metres: fc.integer({ min: 1, max: 200 }),
    oneWay: fc.boolean(),
    closed: fc.integer({ min: 0, max: 4 }),
    stepFree: fc.boolean(),
  })
  return fc
    .record({
      edges: fc.array(edge, { minLength: 1, maxLength: 24 }),
      choices: fc.array(fc.integer({ min: 0, max: 16 }), { minLength: size, maxLength: size }),
      stairs: fc.option(fc.integer({ min: 1, max: Math.max(1, size - 2) })),
      block: fc.nat(),
      extra: edge,
    })
    .map(({ edges, choices, stairs, block, extra }) => {
      const map = lineMap(size)
      const nodes = map.nodes.map((n, i) =>
        i === stairs && i !== size - 1 ? { ...n, kind: 'stairs' as const } : n,
      )
      const corridors: Corridor[] = edges.map(
        ({ from, offset, metres, oneWay, closed, stepFree }, i) => ({
          id: 'edge-' + i,
          a: String(from),
          b: String((from + offset) % size),
          lengthM: metres / 10,
          direction: oneWay ? 'forward' : 'both',
          blocked: closed === 0,
          stepFree,
        }),
      )
      const signs = map.signs.flatMap((s, i) => {
        const options = corridors.filter(
          (e) => e.a === s.at || (e.b === s.at && e.direction === 'both'),
        )
        const choice = choices[i]!
        if (!options.length || choice === 0) return []
        return [{ ...s, corridorId: options[choice % options.length]!.id }]
      })
      const added: Corridor = {
        id: 'new',
        a: String(extra.from),
        b: String((extra.from + extra.offset) % size),
        lengthM: extra.metres / 10,
        blocked: false,
        stepFree: true,
        direction: 'both',
      }
      return { map: { ...map, nodes, corridors, signs }, block: block % corridors.length, added }
    })
})

// Independent Bellman-Ford oracle on raw corridors. No production edge helpers or indexes.
function reference(map: NavigationMap, profile: AccessibilityProfile) {
  const stairs = new Set(map.nodes.filter((n) => n.kind === 'stairs').map((n) => n.id))
  const distances = new Map([['0', 0]])
  function relax(a: string, b: string, weight: number) {
    const candidate = (distances.get(a) ?? Infinity) + weight
    if (candidate < (distances.get(b) ?? Infinity)) distances.set(b, candidate)
  }
  for (let pass = 1; pass < map.nodes.length; pass++) {
    for (const { a, b, lengthM, direction, blocked, stepFree } of map.corridors) {
      if (blocked || (profile === 'stepFree' && (!stepFree || stairs.has(a) || stairs.has(b))))
        continue
      // This generator emits whole decimetres. Add them exactly in the oracle.
      const decimetres = Math.round(lengthM * 10)
      relax(a, b, decimetres)
      if (direction === 'both') relax(b, a, decimetres)
    }
  }
  return distances
}

function assertWalk(map: NavigationMap, profile: AccessibilityProfile, route: Route) {
  expect(route.nodeIds[0]).toBe('0')
  expect(route.nodeIds.length).toBe(route.corridorIds.length + 1)
  // Generated edges are in [0.1, 20] m. Scaling by 2^56 makes every
  // imported binary value integral, independently of the engine's encoding.
  const scale = 2 ** 56
  let total = 0n
  for (const [i, id] of route.corridorIds.entries()) {
    const edge = map.corridors.find((e) => e.id === id)!
    const a = route.nodeIds[i],
      b = route.nodeIds[i + 1]
    expect(edge.blocked).toBe(false)
    expect(
      (edge.a === a && edge.b === b) || (edge.direction === 'both' && edge.a === b && edge.b === a),
    ).toBe(true)
    if (profile === 'stepFree') {
      expect(edge.stepFree).toBe(true)
      expect(map.nodes.some((n) => n.kind === 'stairs' && (n.id === a || n.id === b))).toBe(false)
    }
    total += BigInt(edge.lengthM * scale)
  }
  expect(route.distanceM).toBe(Number(total) / scale)
}
function distance(path: ShortestPath) {
  return path.status === 'reachable' ? path.distanceM : Infinity
}

it('agrees with an independent oracle, obeys physical constraints and terminates for both profiles', () => {
  fc.assert(
    fc.property(cases, ({ map }) => {
      const original = structuredClone(map)
      const graph = build(map)
      const before = structuredClone(graph)
      const reordered = build({
        ...map,
        nodes: map.nodes.toReversed(),
        corridors: map.corridors.toReversed(),
        signs: map.signs.toReversed(),
      })
      for (const profile of ['standard', 'stepFree'] as const) {
        const target = map.activeDestination
        const oracle = reference(map, profile)
        const report = analyzeRoute(graph, '0', { profile })
        const { navigation, shortest } = report
        expect(new Set(reachableNodes(graph, '0', profile))).toEqual(new Set(oracle.keys()))
        expect(isReachable(graph, '0', target, profile)).toBe(shortest.status === 'reachable')
        expect(unreachableEntrances(graph, target, profile)).toEqual(
          oracle.has(target) ? [] : ['0'],
        )
        if (shortest.status === 'reachable') {
          assertWalk(map, profile, shortest)
          expect(shortest.nodeIds.at(-1)).toBe(target)
          expect(shortest.distanceM).toBeCloseTo(oracle.get(target)! / 10, 10)
        } else expect(oracle.has(target)).toBe(false)
        assertWalk(map, profile, navigation)
        expect(navigation.steps).toBeLessThanOrEqual(map.nodes.length)
        for (const [i, id] of navigation.corridorIds.entries()) {
          expect(map.signs.find((s) => s.at === navigation.nodeIds[i])?.corridorId).toBe(id)
        }
        if (navigation.status === 'arrived') {
          expect(navigation.nodeIds.at(-1)).toBe(target)
          expect(navigation.distanceM).toBeGreaterThanOrEqual(distance(shortest))
          const walked = Math.round(navigation.distanceM * 10)
          const optimum = oracle.get(target)!
          expect(walked).toBeGreaterThanOrEqual(optimum)
          expect(report.extraDistanceM).toBeCloseTo((walked - optimum) / 10, 10)
          expect(report.excessiveDetour).toBe(2 * walked > 3 * optimum)
          expect(report.detourPercent).toBeCloseTo((100 * (walked - optimum)) / optimum, 10)
          expect(report.efficiencyPercent).toBeCloseTo((100 * optimum) / walked, 10)
        }
        expect(followSigns(graph, '0', { profile })).toEqual(navigation)
        expect(analyzeRoute(graph, '0', { profile })).toEqual(report)
        expect(analyzeRoute(reordered, '0', { profile })).toEqual(report)
      }
      expect(graph).toEqual(before)
      expect(map).toEqual(original)
    }),
    { seed: 20261220, numRuns: 250 },
  )
})

it('closing a link cannot improve distance and adding one cannot worsen it', () => {
  fc.assert(
    fc.property(cases, ({ map, block, added }) => {
      const closed = build({
        ...map,
        corridors: map.corridors.map((e, i) => (i === block ? { ...e, blocked: true } : e)),
      })
      const extended = build({ ...map, corridors: [...map.corridors, added] })
      const graph = build(map)
      for (const profile of ['standard', 'stepFree'] as const) {
        const target = map.activeDestination
        const original = distance(dijkstra(graph, '0', target, profile))
        expect(distance(dijkstra(closed, '0', target, profile))).toBeGreaterThanOrEqual(original)
        expect(distance(dijkstra(extended, '0', target, profile))).toBeLessThanOrEqual(original)
      }
    }),
    { seed: 20261221, numRuns: 250 },
  )
})

it('diagnoses arbitrary JSON roots and nested records without throwing', () => {
  fc.assert(
    fc.property(fc.jsonValue(), (value) => {
      for (const input of [
        value,
        { ...lineMap(3), nodes: [value], corridors: [value], signs: [value] },
      ]) {
        const result = validateGraph(input)
        if (!result.ok) expect(result.issues.length).toBeGreaterThan(0)
      }
    }),
    { seed: 20261222, numRuns: 150 },
  )
})
