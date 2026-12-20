import { corridorCurve, pointOnCurve, type Curve } from '@/editor/geometry'
import type { Network } from '@/editor/Canvas'
import type { Coordinates } from '@/engine'

export function parameterAtDistance(curve: Curve) {
  if ((!curve.ox && !curve.oy) || curve.length === 0) return (fraction: number) => fraction
  // Invert cumulative arc length once per curve. Evaluate the exact quadratic
  // at the resulting parameter so the marker always stays on the SVG path.
  const steps = 128
  const lengths = [0]
  let last = curve.a,
    total = 0
  for (let i = 1; i <= steps; i++) {
    const p = pointOnCurve(curve, i / steps)
    total += Math.hypot(p.x - last.x, p.y - last.y)
    lengths.push(total)
    last = p
  }
  return (fraction: number) => {
    const target = total * fraction
    let lo = 0,
      hi = steps
    while (hi - lo > 1) {
      const middle = (lo + hi) >>> 1
      if (lengths[middle]! < target) lo = middle
      else hi = middle
    }
    const length = lengths[hi]! - lengths[lo]!
    return (lo + (length ? (target - lengths[lo]!) / length : 0)) / steps
  }
}

export function projectNetwork({ nodes, edges }: Network) {
  const places = new Map(nodes.map((n) => [n.id, { ...n.position, side: n.data.labelSide }]))
  const paths = new Map(
    edges.map(({ id, data }) => {
      const { a, b, corridor, offset } = data!
      const curve = corridorCurve(a, b, offset)
      const parameter = parameterAtDistance(curve)
      return [id, { curve, corridor, parameter }]
    }),
  )
  return { places, paths }
}

export type Projection = ReturnType<typeof projectNetwork>
export type View = Coordinates & { zoom: number }

export function onScreen(p: Coordinates, view: View) {
  return { x: view.x + p.x * view.zoom, y: view.y + p.y * view.zoom }
}

export function alongPath(projection: Projection, edgeId: string, from: string, progress: number) {
  const { curve, corridor, parameter } = projection.paths.get(edgeId)!
  const reversed = from === corridor.b
  const t = parameter(reversed ? 1 - progress : progress)
  const p = pointOnCurve(curve, t)
  return { ...p, angle: reversed ? p.angle + Math.PI : p.angle, t, reversed }
}

export type Hit = Coordinates & { visitorId: number; radius: number }

export function hitTest(hits: readonly Hit[], x: number, y: number) {
  let closest: number | undefined,
    distance = Infinity
  for (let i = hits.length - 1; i >= 0; i--) {
    const hit = hits[i]!
    const d = Math.hypot(hit.x - x, hit.y - y)
    if (d <= hit.radius + 4 && d < distance) {
      distance = d
      closest = hit.visitorId
    }
  }
  return closest
}
