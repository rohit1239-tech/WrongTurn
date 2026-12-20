import { otherEnd } from './adjacency.ts'
import type {
  AccessibilityProfile,
  Corridor,
  DirectionalSign,
  NavigationNode,
  ValidationIssue,
  ValidationResult,
} from './types.ts'

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function identifier(value: unknown): value is string {
  return typeof value === 'string' && /^[!-~]+$/.test(value)
}
function kindOfNode(value: unknown): value is NavigationNode['kind'] {
  return (
    value === 'entrance' ||
    value === 'junction' ||
    value === 'destination' ||
    value === 'waypoint' ||
    value === 'stairs' ||
    value === 'elevator'
  )
}
function profiles(value: unknown): value is AccessibilityProfile[] {
  return (
    Array.isArray(value) &&
    (value.length === 1 || value.length === 2) &&
    value.includes('standard') &&
    (value.length === 1 || value.includes('stepFree'))
  )
}
function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

// Reconstruct the known fields so extensions and aliases from the input cannot leak into a snapshot.
export function validateGraph(input: unknown): ValidationResult {
  const issues: ValidationIssue[] = []
  function report(code: ValidationIssue['code'], path: string, message: string, entityId?: string) {
    issues.push({ code, path, message, severity: 'error', ...(entityId ? { entityId } : {}) })
  }
  if (!record(input)) {
    report('invalid-map', '$', 'Expected a navigation map object.')
    return { ok: false, issues }
  }
  const { schemaVersion, mapId, revision, activeDestination, requiredProfiles } = input
  if (schemaVersion !== 1)
    report('unsupported-schema', 'schemaVersion', 'Expected schema version 1.')
  if (!identifier(mapId))
    report('invalid-id', 'mapId', 'Expected a nonempty printable ASCII map ID without spaces.')
  if (!finite(revision) || !Number.isSafeInteger(revision) || revision < 0)
    report('invalid-revision', 'revision', 'Expected a nonnegative safe integer.')
  if (!profiles(requiredProfiles))
    report(
      'invalid-profiles',
      'requiredProfiles',
      'Include standard once and optionally stepFree once.',
    )

  const entries = (
    name: 'nodes' | 'corridors' | 'signs',
    duplicate: ValidationIssue['code'],
    visit: (row: Record<string, unknown>, id: string, path: string) => void,
  ) => {
    const list: unknown = input[name]
    const seen = new Set<string>()
    if (!Array.isArray(list) || list.length > 100_000) {
      report('invalid-collection', name, 'Expected an array of at most 100,000 entries.')
      return seen
    }
    for (let i = 0; i < list.length; i++) {
      const row: unknown = list[i]
      const path = `${name}[${i}]`
      if (!record(row)) {
        report('invalid-entity', path, 'Expected an object.')
        continue
      }
      if (!identifier(row.id)) {
        report('invalid-id', path + '.id', 'Expected a printable ASCII ID without spaces.')
        continue
      }
      if (seen.has(row.id)) {
        report(duplicate, path + '.id', 'ID must be unique in this collection.', row.id)
        continue
      }
      seen.add(row.id)
      visit(row, row.id, path)
    }
    return seen
  }

  const nodeList: NavigationNode[] = []
  const kinds = new Map<string, NavigationNode['kind']>()
  const nodeIds = entries('nodes', 'duplicate-node', ({ kind, label, x, y }, id, path) => {
    if (!kindOfNode(kind)) report('invalid-kind', path + '.kind', 'Unsupported node kind.', id)
    else kinds.set(id, kind)
    if (typeof label !== 'string' || !label.trim())
      report('invalid-label', path + '.label', 'A nonblank label is required.', id)
    if (!finite(x)) report('invalid-coordinate', path + '.x', 'Expected a finite x coordinate.', id)
    if (!finite(y)) report('invalid-coordinate', path + '.y', 'Expected a finite y coordinate.', id)
    if (kindOfNode(kind) && typeof label === 'string' && finite(x) && finite(y))
      nodeList.push({ id, label, kind, x, y })
  })
  const presentKinds = new Set(kinds.values())
  if (!presentKinds.has('entrance')) report('missing-entrance', 'nodes', 'Add an entrance.')
  if (!presentKinds.has('destination')) report('missing-destination', 'nodes', 'Add a destination.')
  if (!identifier(activeDestination) || kinds.get(activeDestination) !== 'destination') {
    report('invalid-destination', 'activeDestination', 'Select an existing destination.')
  }

  const corridors = new Map<string, Corridor>()
  // Bound sums for any simple path plus the edge closing a cycle.
  const maxLength = Number.MAX_SAFE_INTEGER / Math.max(1, nodeIds.size)
  const corridorIds = entries(
    'corridors',
    'duplicate-corridor',
    ({ a, b, lengthM, direction, blocked, stepFree }, id, path) => {
      if (!identifier(a) || !nodeIds.has(a))
        report('missing-endpoint', path + '.a', 'Unknown source node.', id)
      if (!identifier(b) || !nodeIds.has(b))
        report('missing-endpoint', path + '.b', 'Unknown target node.', id)
      if (a === b && identifier(a)) report('self-edge', path + '.b', 'Endpoints must differ.', id)
      if (!finite(lengthM) || lengthM <= 0 || lengthM > maxLength)
        report(
          'invalid-distance',
          path + '.lengthM',
          `Expected a finite length above zero and at most ${maxLength} metres.`,
          id,
        )
      if (direction !== 'both' && direction !== 'forward')
        report('invalid-direction', path + '.direction', 'Expected both or forward.', id)
      if (typeof blocked !== 'boolean')
        report('invalid-blocked', path + '.blocked', 'Expected a boolean closure flag.', id)
      if (typeof stepFree !== 'boolean')
        report(
          'invalid-accessibility',
          path + '.stepFree',
          'Expected a boolean step-free flag.',
          id,
        )
      if (
        identifier(a) &&
        identifier(b) &&
        finite(lengthM) &&
        (direction === 'both' || direction === 'forward') &&
        typeof blocked === 'boolean' &&
        typeof stepFree === 'boolean'
      ) {
        corridors.set(id, { id, a, b, lengthM, direction, blocked, stepFree })
      }
    },
  )

  const signs: DirectionalSign[] = []
  const placements = new Set<string>()
  entries(
    'signs',
    'duplicate-sign',
    ({ at, forDestination, corridorId, reverseCorridorId }, id, path) => {
      if (!identifier(at) || !nodeIds.has(at))
        report('invalid-sign-node', path + '.at', 'Unknown sign placement.', id)
      if (
        !identifier(forDestination) ||
        kinds.get(forDestination) !== 'destination' ||
        at === forDestination
      ) {
        report(
          'invalid-sign-destination',
          path + '.forDestination',
          'Select a destination different from the sign location.',
          id,
        )
      }
      if (!identifier(at) || !identifier(forDestination)) return
      const placement = JSON.stringify([at, forDestination])
      if (placements.has(placement))
        report(
          'conflicting-sign',
          path + '.at',
          'Only one instruction per node and destination is allowed.',
          id,
        )
      placements.add(placement)
      function checkOption(value: unknown, field: string, source: string) {
        if (!identifier(value) || !corridorIds.has(value)) {
          report('invalid-sign-corridor', path + '.' + field, 'Unknown corridor.', id)
          return
        }
        // An existing malformed corridor has its own issue. Avoid a misleading dangling reference.
        const edge = corridors.get(value)
        if (edge && otherEnd(edge, source) === undefined)
          report(
            'invalid-sign-direction',
            path + '.' + field,
            'Corridor must be outgoing at the sign.',
            id,
          )
      }
      checkOption(corridorId, 'corridorId', at)
      if (reverseCorridorId !== undefined) {
        checkOption(reverseCorridorId, 'reverseCorridorId', at)
        if (reverseCorridorId === corridorId)
          report(
            'invalid-alternate',
            path + '.reverseCorridorId',
            'Use two different corridor IDs.',
            id,
          )
      }
      if (identifier(corridorId))
        signs.push({
          id,
          at,
          forDestination,
          corridorId,
          ...(identifier(reverseCorridorId) ? { reverseCorridorId } : {}),
        })
    },
  )

  if (
    issues.length ||
    !identifier(mapId) ||
    !finite(revision) ||
    !identifier(activeDestination) ||
    !profiles(requiredProfiles)
  )
    return { ok: false, issues }
  return {
    ok: true,
    map: {
      schemaVersion: 1,
      mapId,
      revision,
      activeDestination,
      requiredProfiles: [...requiredProfiles],
      nodes: nodeList,
      corridors: [...corridors.values()],
      signs,
    },
  }
}
