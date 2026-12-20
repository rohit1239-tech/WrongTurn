import type { Coordinates } from '@/engine'

/** Shared centreline for SVG edges, directional signs and visitor interpolation. */
export function corridorCurve(a: Coordinates, b: Coordinates, offset: number) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const length = Math.hypot(dx, dy)
  const ox = (-dy / (length || 1)) * offset,
    oy = (dx / (length || 1)) * offset
  const control = { x: (a.x + b.x) / 2 + 2 * ox, y: (a.y + b.y) / 2 + 2 * oy }
  const path = 'M ' + a.x + ' ' + a.y + ' Q ' + control.x + ' ' + control.y + ' ' + b.x + ' ' + b.y
  return { a, b, dx, dy, length, ox, oy, control, path }
}

export type Curve = ReturnType<typeof corridorCurve>

export function pointOnCurve({ a, dx, dy, ox, oy }: Curve, t: number) {
  const factor = 4 * t * (1 - t)
  const slope = 4 * (1 - 2 * t)
  return {
    x: a.x + dx * t + ox * factor,
    y: a.y + dy * t + oy * factor,
    angle: Math.atan2(dy + slope * oy, dx + slope * ox),
  }
}

export function signParameter(curve: Curve, reverse: boolean) {
  const t = curve.length < 170 ? 0.265 : 0.29
  return reverse ? 1 - t : t
}

// During a run leave the centreline clear. Use the tangent normal so diagonal
// pills and arrows have the same clearance as horizontal and vertical ones.
export function offsetAnnotation(curve: Curve, t: number, clearance: number) {
  const point = pointOnCurve(curve, t)
  const x = Math.sin(point.angle),
    y = -Math.cos(point.angle)
  const side = Math.abs(y) < 0.25 ? (x >= 0 ? 1 : -1) : y <= 0 ? 1 : -1
  return { ...point, x: point.x + side * clearance * x, y: point.y + side * clearance * y }
}

export function instructionPoint(curve: Curve, reverse: boolean) {
  return offsetAnnotation(curve, signParameter(curve, reverse), 23)
}
