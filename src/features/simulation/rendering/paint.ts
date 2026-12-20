import { instructionPoint } from '@/editor/geometry'
import type { Coordinates } from '@/engine'
import {
  positionAt,
  type Failure,
  type Simulation,
  type VisitorStatus,
  type Visitor,
  type Position,
} from '@/engine/simulation'
import { alongPath, onScreen, type Hit, type Projection, type View } from './projection'

const cyan = '#4ae7ff',
  violet = '#c3a6ff',
  red = '#ff666f',
  amber = '#ffad55',
  ink = '#08111e'
function colour(status: VisitorStatus, stepFree: boolean) {
  if (status === 'walking') return stepFree ? violet : cyan
  if (status === 'waiting') return '#b0bbcd'
  if (status === 'arrived') return '#49e7ae'
  return status === 'loop-detected' ? red : amber
}

type Context = CanvasRenderingContext2D
interface Marker extends Coordinates {
  status: VisitorStatus
  visitorId: number
  count: number
  stepFree: boolean
  angle?: number
  mixed?: boolean
}

function ring(ctx: Context, p: Coordinates, r: number, color: string, line: number) {
  ctx.beginPath()
  ctx.arc(p.x, p.y, r, 0, 2 * Math.PI)
  ctx.strokeStyle = color
  ctx.lineWidth = line
  ctx.stroke()
}

function marker(ctx: Context, dot: Marker, zoom: number, selected: boolean, arrows: boolean): Hit {
  const { x, y, status, visitorId, count, angle, stepFree } = dot
  const color = colour(status, stepFree)
  const r = selected ? 6 : Math.min(5.5, Math.max(2.4, 3.35 * Math.sqrt(zoom)))
  const badge = count > 1 || status !== 'walking'
  if (badge) {
    const glyph =
      status === 'arrived' ? '✓' : status === 'walking' ? '›' : status === 'waiting' ? '◷' : '!'
    const text = glyph + (count > 1 ? ' ' + count : '')
    const width = count > 1 ? 22 + String(count).length * 7 : 19
    ctx.beginPath()
    ctx.roundRect(x - width / 2, y - 10, width, 20, 9)
    if (dot.mixed && status === 'walking') {
      const fill = ctx.createLinearGradient(x - width / 2, y, x + width / 2, y)
      fill.addColorStop(0.5, cyan)
      fill.addColorStop(0.5, violet)
      ctx.fillStyle = fill
    } else ctx.fillStyle = color
    ctx.fill()
    ctx.strokeStyle = selected ? '#fff' : ink
    ctx.lineWidth = selected ? 2.5 : 1.5
    ctx.stroke()
    ctx.fillStyle = ink
    ctx.font = 'bold 12px "Segoe UI", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, x, y)
    return { visitorId, x, y, radius: width / 2 }
  }
  if (selected) {
    ring(ctx, dot, 10, ink, 4)
    ring(ctx, dot, 10, 'white', 2)
  }
  ctx.beginPath()
  if (stepFree) {
    ctx.moveTo(x, y - r * 1.3)
    ctx.lineTo(x + r * 1.3, y)
    ctx.lineTo(x, y + r * 1.3)
    ctx.lineTo(x - r * 1.3, y)
    ctx.closePath()
  } else ctx.arc(x, y, r, 0, 2 * Math.PI)
  ctx.fillStyle = color
  ctx.fill()
  ctx.strokeStyle = ink
  ctx.lineWidth = 0.9
  ctx.stroke()
  if (angle !== undefined && (selected || arrows)) {
    const dx = Math.cos(angle),
      dy = Math.sin(angle)
    const a = selected ? 13 : r + 2
    ctx.beginPath()
    ctx.moveTo(x + dx * (a + 4), y + dy * (a + 4))
    ctx.lineTo(x + dx * a + 3 * dy, y + dy * a - 3 * dx)
    ctx.lineTo(x + dx * a - 3 * dy, y + dy * a + 3 * dx)
    ctx.closePath()
    ctx.fillStyle = selected ? '#fff' : color
    ctx.fill()
  }
  return { visitorId, x, y, radius: r + 2 }
}

// A prefix of a quadratic is itself a quadratic. Split it at the exact marker.
function stroke(
  ctx: Context,
  projection: Projection,
  view: View,
  id: string,
  color: string,
  width: number,
  from?: string,
  fraction = 1,
) {
  const { curve, corridor } = projection.paths.get(id)!
  const reverse = from === corridor.b
  const first = reverse ? curve.b : curve.a
  const last = reverse ? curve.a : curve.b
  const point = from === undefined ? undefined : alongPath(projection, id, from, fraction)
  const end = point ?? last
  const t = point ? (reverse ? 1 - point.t : point.t) : 1
  const a = onScreen(first, view),
    b = onScreen(end, view),
    c = onScreen(curve.control, view)
  ctx.beginPath()
  ctx.moveTo(a.x, a.y)
  ctx.quadraticCurveTo(a.x + (c.x - a.x) * t, a.y + (c.y - a.y) * t, b.x, b.y)
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke()
}

function showFailure(ctx: Context, projection: Projection, view: View, failure: Failure) {
  const color = failure.cycle ? red : amber
  for (const id of new Set(failure.cycle?.nodeIds ?? [failure.nodeId])) {
    const p = onScreen(projection.places.get(id)!, view)
    ring(ctx, p, Math.max(10, view.zoom * 31), color, 2.5)
  }
  for (const id of new Set(failure.cycle?.corridorIds ?? [])) {
    stroke(ctx, projection, view, id, red + '44', 11)
    stroke(ctx, projection, view, id, red, 3)
  }
  if (failure.corridorId) {
    const id = failure.corridorId
    const { curve, corridor } = projection.paths.get(id)!
    const p = instructionPoint(curve, corridor.b === failure.nodeId)
    ctx.setLineDash([7, 6])
    stroke(ctx, projection, view, id, amber, 3)
    ctx.setLineDash([])
    ring(ctx, onScreen(p, view), Math.max(7, 13 * view.zoom), amber, 2.5)
  }
}

function showSelection(
  ctx: Context,
  projection: Projection,
  view: View,
  visitor: Visitor,
  p: Position,
  reduced: boolean,
) {
  const color = visitor.profile === 'stepFree' ? violet : cyan
  const done = new Set(visitor.journey.corridorIds.slice(0, p.completedLegs))
  for (const id of done) stroke(ctx, projection, view, id, color + 'b0', 5)
  if (p.corridorId && !reduced)
    stroke(ctx, projection, view, p.corridorId, color, 4, p.nodeId, p.progress)
}

export function paintCrowd(
  ctx: Context,
  projection: Projection,
  view: View,
  run: Simulation,
  selected: number | null,
  reduced: boolean,
) {
  const hits: Hit[] = []
  const failures = new Set<Failure>()
  const groups = new Map<string, Marker>()
  const markers: Marker[] = []
  const badgeRows = new Map<string, number>()
  const { zoom } = view
  const spread = run.visitors.length > 50 ? Math.min(10, Math.max(4, 8 * zoom)) : 3
  let focus: Marker | undefined
  for (const visitor of run.visitors) {
    const p = positionAt(run, visitor)
    const { id, profile, journey } = visitor
    if (id === selected) showSelection(ctx, projection, view, visitor, p, reduced)
    if (p.status !== 'walking' && p.status !== 'waiting' && journey.failure)
      failures.add(journey.failure)
    const stepFree = profile === 'stepFree'
    // Exact cohorts share a badge. Near neighbours use stable lanes in screen pixels.
    const moving = p.corridorId && !reduced
    const key = moving
      ? run.config.variationPercent === 0 || p.progress === 0
        ? [p.corridorId, p.nodeId, p.progress].join(' ')
        : null
      : p.status + ' ' + p.nodeId
    const group = key ? groups.get(key) : undefined
    if (group) {
      group.count++
      if (group.stepFree !== stepFree) group.mixed = true
      if (id === selected) group.visitorId = id
      continue
    }
    let dot: Marker
    if (moving) {
      const point = alongPath(projection, p.corridorId!, p.nodeId, p.progress)
      const { angle } = point
      const pos = onScreen(point, view)
      const lane =
        (((id * 0.61803398875) % 1) * 2 - 1) *
        spread *
        Math.min(1, p.progress * 9, (1 - p.progress) * 9)
      dot = {
        visitorId: id,
        count: 1,
        status: p.status,
        stepFree,
        angle,
        x: pos.x - lane * Math.sin(angle),
        y: pos.y + lane * Math.cos(angle),
      }
    } else {
      const place = projection.places.get(p.nodeId)!
      const pos = onScreen(place, view)
      const offset = Math.max(17, zoom * 21)
      const side = place.side === 'beside' ? -1 : 1
      // A step-free stop can share a junction with a later standard loop.
      // Give each observed outcome a separate row and reserve the other side for waiting.
      const waiting = p.status === 'waiting'
      const row = waiting ? 0 : (badgeRows.get(p.nodeId) ?? 0)
      if (!waiting) badgeRows.set(p.nodeId, row + 1)
      const dx = (waiting ? -side : side) * Math.max(24, offset)
      const dy = (place.side === 'top' ? 1 : -1) * (offset + row * 24)
      dot = { visitorId: id, count: 1, status: p.status, stepFree, x: pos.x + dx, y: pos.y + dy }
    }
    if (key) groups.set(key, dot)
    markers.push(dot)
  }
  for (const failure of failures) showFailure(ctx, projection, view, failure)
  // Highlights end at the icon perimeter. Visitors may still pass through a node.
  if (selected !== null || failures.size) {
    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = ink
    ctx.beginPath()
    for (const place of projection.places.values()) {
      const node = onScreen(place, view)
      const radius = zoom * 22
      ctx.moveTo(node.x + radius, node.y)
      ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI)
    }
    ctx.fill()
    ctx.restore()
  }
  if (selected !== null) ctx.globalAlpha = 0.38
  for (const dot of markers) {
    if (dot.visitorId === selected) focus = dot
    else
      hits.push(
        marker(
          ctx,
          dot,
          run.visitors.length >= 250 ? zoom * 0.65 : zoom,
          false,
          run.visitors.length <= 35 && zoom >= 0.75,
        ),
      )
  }
  ctx.globalAlpha = 1
  if (focus) hits.push(marker(ctx, focus, zoom, true, true))
  return hits
}
