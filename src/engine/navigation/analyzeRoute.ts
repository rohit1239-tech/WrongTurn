import { dijkstra } from '../algorithms/dijkstra.ts'
import type { NavigationGraph } from '../graph/adjacency.ts'
import type { NavigationOptions, Route, RouteAnalysis } from '../graph/types.ts'
import { followSigns } from './followSigns.ts'

// Only derived metrics use a rounding allowance. Whole-metre paths sum
// exactly under the import bound.
function allowance(graph: NavigationGraph, route: Route) {
  return route.corridorIds.every((id) => Number.isInteger(graph.corridors[id]!.lengthM))
    ? 0
    : Number.EPSILON * route.distanceM
}

export function analyzeRoute(
  graph: NavigationGraph,
  startId: string,
  options: NavigationOptions = {},
): RouteAnalysis {
  const shortest = dijkstra(graph, startId, options.destinationId, options.profile)
  const navigation = followSigns(graph, startId, options)
  const shortestDistanceM = shortest.status === 'reachable' ? shortest.distanceM : null
  const actualDistanceM = navigation.status === 'arrived' ? navigation.distanceM : null
  const report: RouteAnalysis = {
    shortest,
    navigation,
    physicalReachable: shortestDistanceM !== null,
    signageReachable: actualDistanceM !== null,
    shortestDistanceM,
    actualDistanceM,
    extraDistanceM: null,
    detourPercent: null,
    efficiencyPercent: null,
    excessiveDetour: null,
    failureReason: navigation.status === 'arrived' ? null : navigation.status,
  }
  if (
    navigation.status !== 'arrived' ||
    shortest.status !== 'reachable' ||
    shortest.distanceM === 0 ||
    navigation.distanceM === 0
  )
    return report
  const actual = navigation.distanceM
  const baseline = shortest.distanceM
  const walkError = allowance(graph, navigation)
  const pathError = allowance(graph, shortest)
  const difference = actual - baseline
  const extra = difference <= walkError + pathError ? 0 : difference
  const detour = (extra / baseline) * 100
  return {
    ...report,
    extraDistanceM: extra,
    detourPercent: Number.isFinite(detour) ? detour : null,
    // The baseline is below 2^53 m, so scaling by 100 is safe and avoids
    // underflow of the unscaled ratio for a representable percentage.
    efficiencyPercent: extra === 0 ? 100 : (100 * baseline) / actual,
    // 2(A - B) > B avoids rounding 1.5B on subnormals. The comparison
    // contains two copies of the walk and three of the physical distance.
    excessiveDetour: 2 * extra - baseline > 2 * walkError + 3 * pathError,
  }
}
