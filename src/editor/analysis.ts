import {
  createGraph,
  analyzeRoute,
  type NavigationMap,
  type AccessibilityProfile,
  type NavigationFailure,
  type RouteAnalysis,
} from '@/engine'
import { edgeSelection, nodeSelection, empty, type Selection } from './store'

export const profiles = { standard: 'Standard', stepFree: 'Step-free' }
export const outcomes: Record<NavigationFailure | 'arrived', string> = {
  arrived: 'Arrived',
  loop: 'Loop detected',
  'missing-sign': 'Missing sign',
  'blocked-corridor': 'Blocked corridor',
  'invalid-sign': 'Invalid sign',
  'inaccessible-route': 'Inaccessible route',
  'dead-end': 'Dead end',
  'invalid-start': 'Invalid start',
  'invalid-destination': 'Invalid destination',
  'step-limit-exceeded': 'Step limit reached',
}
const suggestions: Record<NavigationFailure, string> = {
  loop: 'Change a sign in the cycle to point to an exit.',
  'missing-sign': 'Assign a sign for the active destination.',
  'blocked-corridor': 'Reopen this corridor or redirect the sign.',
  'inaccessible-route': 'Choose a step-free exit or check corridor access.',
  'dead-end': 'Connect an open exit and assign a sign.',
  'invalid-sign': 'Choose an outgoing corridor.',
  'invalid-start': 'Select an entrance.',
  'invalid-destination': 'Select a destination.',
  'step-limit-exceeded': 'Check the route length.',
}

export interface Issue {
  code: string
  severity: 'error' | 'warning'
  description: string
  advice: string
  selection: Selection
  start?: string
  profile?: AccessibilityProfile
}
function attemptedEdge(map: NavigationMap, report: RouteAnalysis) {
  const nav = report.navigation
  if (nav.status !== 'blocked-corridor' && nav.status !== 'inaccessible-route') return
  return map.signs.find((s) => s.id === nav.signIds.at(-1))?.corridorId
}
export function failures(map: NavigationMap, report?: RouteAnalysis): Selection {
  const nav = report?.navigation
  if (!report || !nav || nav.status === 'arrived') return empty
  if (nav.status === 'loop') return { nodes: nav.cycle.nodeIds, edges: nav.cycle.corridorIds }
  const edge = attemptedEdge(map, report)
  return { nodes: [nav.failureNodeId], edges: edge ? [edge] : [] }
}
export function inspect(map: NavigationMap) {
  const result = createGraph(map)
  const issues: Issue[] = []
  const routes = new Map<string, RouteAnalysis>()
  if (!result.ok) {
    for (const issue of result.issues) {
      const advice =
        issue.code === 'missing-entrance'
          ? 'Place an entrance from Map elements.'
          : issue.code === 'missing-destination'
            ? 'Place a destination from Map elements.'
            : 'Choose a target in Route settings.'
      issues.push({
        ...issue,
        description: issue.message,
        advice,
        selection: empty,
      })
    }
    return { issues, routes }
  }
  const { graph } = result
  for (const start of graph.entrances) {
    for (const profile of map.requiredProfiles) {
      const report = analyzeRoute(graph, start, { profile })
      routes.set(start + ' ' + profile, report)
      const context = { start, profile }
      const nav = report.navigation
      if (!report.physicalReachable) {
        issues.push({
          ...context,
          severity: 'error',
          code: 'unreachable',
          description: 'No physical route to ' + graph.nodes[map.activeDestination]!.label + '.',
          advice: 'Check connections, closures and directionality.',
          selection: nodeSelection(start),
        })
      }
      if (nav.status !== 'arrived') {
        const edge = attemptedEdge(map, report)
        const cycle = nav.status === 'loop' ? nav.cycle.nodeIds : undefined
        const where = (cycle ?? [nav.failureNodeId])
          .map((id) => graph.nodes[id]?.label ?? id)
          .join(' → ')
        issues.push({
          ...context,
          severity: 'error',
          code: nav.status,
          description: outcomes[nav.status] + ' · ' + where + (edge ? ' (' + edge + ')' : ''),
          advice: suggestions[nav.status],
          selection: edge ? edgeSelection(edge) : nodeSelection(cycle?.at(-2) ?? nav.failureNodeId),
        })
      }
      if (report.excessiveDetour) {
        issues.push({
          ...context,
          severity: 'warning',
          code: 'excessive-detour',
          description: 'Signed route exceeds the shortest by more than 50%.',
          advice: 'Compare both paths and reconsider the signs.',
          selection: nodeSelection(start),
        })
      }
    }
  }
  return { graph, issues, routes }
}
export type Analysis = ReturnType<typeof inspect>
export function measurement(value: number) {
  return Number(value.toPrecision(4)).toString()
}
