import type { NavigationMap } from '@/engine'
import type { SimulationEvent, VisitorStatus } from '@/engine/simulation'

export const labels: Record<VisitorStatus | SimulationEvent['type'], string> = {
  waiting: 'Waiting',
  walking: 'Walking',
  arrived: 'Arrived',
  'loop-detected': 'Loop detected',
  blocked: 'Blocked corridor',
  'missing-sign': 'Missing sign',
  inaccessible: 'Step-free access denied',
  'dead-end': 'Dead end',
  'invalid-route': 'Invalid route',
  started: 'Simulation started',
  paused: 'Simulation paused',
  resumed: 'Simulation resumed',
  completed: 'Simulation completed',
  reset: 'Simulation reset',
}

const formatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
export function number(n: number) {
  return (n > 0 && n < 0.005) || n >= 1e12 ? n.toExponential(2) : formatter.format(n)
}
export function metres(n: number | null | undefined) {
  return n == null ? '—' : number(n) + ' m'
}
export function percent(n: number | null | undefined) {
  return n == null ? '—' : number(n) + '%'
}
export function time(s: number) {
  const tenths = Math.floor(s * 10)
  const minutes = Math.floor(tenths / 600)
  return (
    String(minutes).padStart(2, '0') +
    ':' +
    String(Math.floor(tenths / 10) % 60).padStart(2, '0') +
    '.' +
    (tenths % 10)
  )
}
export function visitorName(id: number) {
  return 'Visitor ' + String(id).padStart(3, '0')
}
export function nodeLabel(map: NavigationMap, id: string) {
  return map.nodes.find((n) => n.id === id)?.label ?? id
}
export function freshSeed(current: number) {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0]!
  return seed === current ? (seed + 1) >>> 0 : seed
}
