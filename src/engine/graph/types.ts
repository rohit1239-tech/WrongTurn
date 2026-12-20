export interface Coordinates {
  readonly x: number
  readonly y: number
}

export type AccessibilityProfile = 'standard' | 'stepFree'

export interface NavigationNode extends Coordinates {
  readonly id: string
  readonly label: string
  readonly kind: 'entrance' | 'junction' | 'destination' | 'waypoint' | 'stairs' | 'elevator'
}

export interface Corridor {
  readonly id: string
  readonly a: string
  readonly b: string
  /** Forward means a to b only. */
  readonly direction: 'forward' | 'both'
  readonly lengthM: number
  readonly blocked: boolean
  readonly stepFree: boolean
}

export interface DirectionalSign {
  readonly id: string
  readonly at: string
  readonly forDestination: string
  readonly corridorId: string
  readonly reverseCorridorId?: string
}

export interface NavigationMap {
  readonly schemaVersion: 1
  readonly mapId: string
  readonly revision: number
  readonly activeDestination: string
  readonly requiredProfiles: readonly AccessibilityProfile[]
  readonly nodes: readonly NavigationNode[]
  readonly corridors: readonly Corridor[]
  readonly signs: readonly DirectionalSign[]
}

export interface ValidationIssue {
  code:
    | 'invalid-json'
    | 'invalid-map'
    | 'unsupported-schema'
    | 'invalid-revision'
    | 'invalid-profiles'
    | 'invalid-collection'
    | 'invalid-entity'
    | 'invalid-id'
    | 'duplicate-node'
    | 'duplicate-corridor'
    | 'duplicate-sign'
    | 'invalid-label'
    | 'invalid-kind'
    | 'invalid-coordinate'
    | 'missing-entrance'
    | 'missing-destination'
    | 'invalid-destination'
    | 'missing-endpoint'
    | 'self-edge'
    | 'invalid-distance'
    | 'invalid-direction'
    | 'invalid-blocked'
    | 'invalid-accessibility'
    | 'invalid-sign-node'
    | 'invalid-sign-destination'
    | 'invalid-sign-corridor'
    | 'invalid-sign-direction'
    | 'invalid-alternate'
    | 'conflicting-sign'
  severity: 'error'
  message: string
  path: string
  entityId?: string
}

export type InvalidGraph = { ok: false; issues: ValidationIssue[] }
export type ValidationResult = { ok: true; map: NavigationMap } | InvalidGraph

export interface Route {
  nodeIds: string[]
  corridorIds: string[]
  distanceM: number
}
export type ShortestPath = ({ status: 'reachable' } & Route) | { status: 'unreachable' }

export interface NavigationOptions {
  destinationId?: string
  profile?: AccessibilityProfile
  maxSteps?: number
}

export type NavigationFailure =
  | 'loop'
  | 'missing-sign'
  | 'blocked-corridor'
  | 'invalid-sign'
  | 'inaccessible-route'
  | 'dead-end'
  | 'invalid-start'
  | 'invalid-destination'
  | 'step-limit-exceeded'

export type NavigationResult = Route & {
  startId: string
  destinationId: string
  signIds: string[]
  steps: number
} & (
    | { status: 'arrived'; failureNodeId: null; message: null }
    | ({ failureNodeId: string; message: string } & (
        | { status: 'loop'; cycle: Pick<Route, 'nodeIds' | 'corridorIds'> }
        | { status: Exclude<NavigationFailure, 'loop'> }
      ))
  )

export interface RouteAnalysis {
  shortest: ShortestPath
  navigation: NavigationResult
  physicalReachable: boolean
  signageReachable: boolean
  shortestDistanceM: number | null
  actualDistanceM: number | null
  extraDistanceM: number | null
  efficiencyPercent: number | null
  detourPercent: number | null
  excessiveDetour: boolean | null
  failureReason: NavigationFailure | null
}
