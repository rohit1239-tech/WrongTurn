import { expect, it } from 'vitest'
import { toCanvas } from '@/editor/adapter'
import { corridorCurve, pointOnCurve } from '@/editor/geometry'
import { lineMap } from '@/engine/fixtures/testSupport'
import { alongPath, hitTest, onScreen, parameterAtDistance, projectNetwork } from './projection'

it('maps physical fractions to arc length rather than the quadratic parameter', () => {
  const curve = corridorCurve({ x: 3, y: 7 }, { x: 103, y: 7 }, 80)
  const parameter = parameterAtDistance(curve)
  // Independent high-resolution chord sum from the quadratic control point.
  const sample = (t: number) => ({ x: 3 + 100 * t, y: 7 + 320 * t * (1 - t) })
  function length(t: number) {
    let sum = 0,
      last = sample(0)
    for (let i = 1; i <= 8000; i++) {
      const here = sample((t * i) / 8000)
      sum += Math.hypot(here.x - last.x, here.y - last.y)
      last = here
    }
    return sum
  }
  const total = length(1)
  for (const fraction of [0, 0.1, 0.25, 0.5, 0.8, 1]) {
    const t = parameter(fraction)
    expect(length(t) / total).toBeCloseTo(fraction, 4)
    const p = pointOnCurve(curve, t)
    const expected = sample(t)
    // Different multiplication order in the two quadratic evaluations can cost a few ulps.
    expect(Math.hypot(p.x - expected.x, p.y - expected.y)).toBeLessThan(4 * Number.EPSILON * 100)
  }
})

it('keeps curved parallel IDs, reverse traversal, portrait projection and hit-testing aligned', () => {
  const line = lineMap(2)
  const map = {
    ...line,
    nodes: line.nodes.map((n, i) => ({ ...n, x: 200 * i })),
    corridors: [line.corridors[0]!, { ...line.corridors[0]!, id: 'reverse', a: '1', b: '0' }],
  }
  const network = toCanvas(
    map,
    { nodes: [], edges: [] },
    { failures: false, physical: false, signage: false },
    undefined,
    undefined,
    true,
    true,
  )
  const paths = projectNetwork(network)
  const first = alongPath(paths, 'e0', '0', 0.5)
  const other = alongPath(paths, 'reverse', '0', 0.5)
  expect(first.x).toBeCloseTo(24)
  expect(first.y).toBeCloseTo(100)
  expect(other.x).toBeCloseTo(-24)
  const outbound = alongPath(paths, 'e0', '0', 0.3)
  const inbound = alongPath(paths, 'e0', '1', 0.7)
  expect(outbound.x).toBeCloseTo(inbound.x)
  expect(outbound.y).toBeCloseTo(inbound.y)
  expect(Math.abs(outbound.angle - inbound.angle)).toBeCloseTo(Math.PI)
  const view = { x: 130, y: -30, zoom: 1.5 }
  const hits = [
    { ...onScreen(first, view), radius: 4, visitorId: 1 },
    { ...onScreen(other, view), radius: 4, visitorId: 2 },
  ]
  expect(hitTest(hits, 166, 120)).toBe(1)
  expect(hitTest(hits, 94, 121)).toBe(2)
  expect(hitTest(hits, 130, 120)).toBeUndefined()
})

it('keeps coincident endpoint coordinates finite in both directions', () => {
  const at = { x: 12, y: -9 }
  const curve = corridorCurve(at, at, 24)
  for (const f of [0, 0.2, 0.7, 1]) {
    const p = pointOnCurve(curve, parameterAtDistance(curve)(f))
    expect(p).toMatchObject(at)
    expect(Number.isFinite(p.angle)).toBe(true)
  }
})
