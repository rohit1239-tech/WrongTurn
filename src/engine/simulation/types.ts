import type { AccessibilityProfile, NavigationMap, Route } from '../graph/types.ts'

export interface SimulationConfig {
  readonly population: number
  /** null distributes visitors across all entrances. */
  readonly entranceId: string | null
  readonly profile: AccessibilityProfile | 'mixed'
  readonly stepFreePercent: number
  readonly speedMps: number
  readonly variationPercent: number
  readonly arrivals: 'together' | 'gradual' | 'random'
  readonly intervalS: number
  readonly seed: number
}

export type Phase = 'ready' | 'running' | 'paused' | 'completed'
export type FailureStatus =
  'loop-detected' | 'blocked' | 'missing-sign' | 'inaccessible' | 'dead-end' | 'invalid-route'
export type TerminalStatus = 'arrived' | FailureStatus
export type VisitorStatus = 'waiting' | 'walking' | TerminalStatus

export interface Failure {
  readonly status: FailureStatus
  readonly reason: string
  readonly nodeId: string
  readonly signId?: string
  readonly corridorId?: string
  readonly cycle?: Pick<Route, 'nodeIds' | 'corridorIds'>
}

/** One immutable plan per sampled entrance and profile, shared by its visitors. */
export interface Journey {
  readonly nodeIds: readonly string[]
  readonly corridorIds: readonly string[]
  readonly endsM: readonly number[]
  readonly distanceM: number
  readonly shortestM: number | null
  readonly extraM: number | null
  readonly failure: Failure | null
}

export interface Visitor {
  readonly id: number
  readonly entranceId: string
  readonly destinationId: string
  readonly profile: AccessibilityProfile
  readonly speedMps: number
  readonly spawnTick: number
  readonly finishTick: number
  readonly journey: Journey
}

export interface Position {
  readonly status: VisitorStatus
  /** Last node reached, or the assigned entrance while waiting. */
  readonly nodeId: string
  readonly corridorId: string | null
  readonly completedLegs: number
  readonly progress: number
  readonly alongM: number
  readonly distanceM: number
  readonly travelS: number
}

export interface VisitorEvent {
  readonly type: TerminalStatus
  readonly atS: number
  readonly visitorId: number
  readonly nodeId: string
}

export type SimulationEvent =
  | VisitorEvent
  | {
      readonly type: 'started' | 'paused' | 'resumed' | 'completed' | 'reset'
      readonly atS: number
    }

export interface Simulation {
  readonly map: NavigationMap
  readonly config: SimulationConfig
  readonly visitors: readonly Visitor[]
  readonly phase: Phase
  readonly tick: number
  readonly fractionalTick: number
  /** Sorted by terminal time then ID. Only entries before completed are public events. */
  readonly schedule: readonly Visitor[]
  readonly completed: number
  readonly events: readonly SimulationEvent[]
}
