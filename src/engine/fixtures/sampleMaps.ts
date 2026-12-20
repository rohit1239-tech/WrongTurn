import type { Corridor, DirectionalSign, NavigationMap, NavigationNode } from '../graph/types.ts'

function node(
  id: string,
  label: string,
  kind: NavigationNode['kind'],
  x: number,
  y: number,
): NavigationNode {
  return { id, label, kind, x, y }
}

function corridor(
  id: string,
  a: string,
  b: string,
  lengthM: number,
  options: Partial<Pick<Corridor, 'direction' | 'blocked' | 'stepFree'>> = {},
): Corridor {
  return { id, a, b, lengthM, direction: 'both', blocked: false, stepFree: true, ...options }
}

function sign(
  id: string,
  at: string,
  corridorId: string,
  forDestination = 'auditorium',
): DirectionalSign {
  return { id, at, forDestination, corridorId }
}

/** Main Gate → Library → Canteen → Auditorium. Both routes cost 45 m. */
export function perfectCampus(): NavigationMap {
  return {
    schemaVersion: 1,
    mapId: 'campus',
    revision: 1,
    activeDestination: 'auditorium',
    requiredProfiles: ['standard', 'stepFree'],
    nodes: [
      node('entrance', 'Main Gate', 'entrance', 0, 0),
      node('library', 'Library', 'junction', 1, 0),
      node('canteen', 'Canteen', 'waypoint', 1, 1),
      node('auditorium', 'Auditorium', 'destination', 2, 0),
    ],
    corridors: [
      corridor('gate', 'entrance', 'library', 10),
      corridor('cafe', 'library', 'canteen', 15),
      corridor('walk', 'canteen', 'auditorium', 20),
      corridor('long', 'library', 'auditorium', 50),
    ],
    signs: [
      sign('s1', 'entrance', 'gate'),
      sign('s2', 'library', 'cafe'),
      sign('s3', 'canteen', 'walk'),
    ],
  }
}

/** The Canteen sign sends visitors back to the Library. The first repeat occurs at 40 m. */
export function loopCampus(): NavigationMap {
  const map = perfectCampus()
  return {
    ...map,
    mapId: 'campus-loop',
    signs: map.signs.map((s) => (s.at === 'canteen' ? { ...s, corridorId: 'cafe' } : s)),
  }
}

/** Library sign bypasses the canteen. The visitor walks 60 m instead of 45 m. */
export function inefficientCampus(): NavigationMap {
  const map = perfectCampus()
  return {
    ...map,
    mapId: 'campus-detour',
    signs: map.signs.map((s) => (s.at === 'library' ? { ...s, corridorId: 'long' } : s)),
  }
}

/** The visitor stops at Library after 10 m. */
export function missingSign(): NavigationMap {
  const map = perfectCampus()
  return { ...map, mapId: 'missing-sign', signs: map.signs.filter((s) => s.at !== 'library') }
}

/** Auditorium is isolated. The unsigned Canteen has no onward exit. */
export function disconnectedCampus(): NavigationMap {
  const map = perfectCampus()
  return {
    ...map,
    mapId: 'isolated',
    corridors: map.corridors.filter((e) => e.b !== 'auditorium'),
    signs: map.signs.filter((s) => s.at !== 'canteen'),
  }
}

/** The short link uses stairs. Step-free visitors could take the lift but the sign points to stairs. */
export function stepFreeFailure(): NavigationMap {
  const map = perfectCampus()
  return {
    ...map,
    mapId: 'access',
    nodes: [
      ...map.nodes.filter((n) => n.id !== 'canteen'),
      node('stairs', 'Library stairs', 'stairs', 1, 1),
      node('lift', 'Computer Science Block lift', 'elevator', 2, 1),
    ],
    corridors: [
      corridor('gate', 'entrance', 'library', 10),
      corridor('flight', 'library', 'stairs', 5, { stepFree: false }),
      corridor('landing', 'stairs', 'auditorium', 5),
      corridor('lift-link', 'library', 'lift', 15),
      corridor('lift-exit', 'lift', 'auditorium', 10),
    ],
    signs: [
      sign('s1', 'entrance', 'gate'),
      sign('s2', 'library', 'flight'),
      sign('s3', 'stairs', 'landing'),
      sign('s4', 'lift', 'lift-exit'),
    ],
  }
}

/** Main Gate succeeds. The one-way exit prevents entry from the Administration Block. */
export function mixedEntrances(): NavigationMap {
  const map = perfectCampus()
  return {
    ...map,
    mapId: 'two-gates',
    nodes: [...map.nodes, node('admin', 'Administration Block', 'entrance', 3, 1)],
    corridors: [
      ...map.corridors,
      corridor('exit', 'library', 'admin', 10, { direction: 'forward' }),
    ],
  }
}

/** Two 45 m routes. First discovery keeps the direct Library → Auditorium link. */
export function equalCostCampus(): NavigationMap {
  const map = perfectCampus()
  return {
    ...map,
    mapId: 'equal',
    corridors: map.corridors.map((e) => (e.id === 'long' ? { ...e, lengthM: 35 } : e)),
  }
}

/** Between identical endpoints, visitors take the 10 m signed corridor over the 4 m passage. */
export function parallelCampus(): NavigationMap {
  const map = perfectCampus()
  return {
    ...map,
    mapId: 'parallel',
    corridors: [...map.corridors, corridor('passage', 'entrance', 'library', 4)],
  }
}

/** Both entrances reach the blocked AD sign. B then A is the safe manual flip order in GRAPH_MODEL. */
export function blockedExhibition(): NavigationMap {
  return {
    schemaVersion: 1,
    mapId: 'hall-demo',
    revision: 1,
    activeDestination: 'D',
    requiredProfiles: ['standard', 'stepFree'],
    nodes: [
      node('E1', 'West gate', 'entrance', 0, 4),
      node('E2', 'East gate', 'entrance', 14, 4),
      node('A', 'Lobby', 'junction', 4, 4),
      node('B', 'Atrium', 'junction', 10, 4),
      node('D', 'Seminar Hall', 'destination', 7, 0),
    ],
    corridors: [
      corridor('E1A', 'E1', 'A', 4),
      corridor('E2B', 'E2', 'B', 4),
      corridor('AB', 'A', 'B', 6),
      corridor('AD', 'A', 'D', 6, { blocked: true }),
      corridor('BD', 'B', 'D', 8),
    ],
    signs: [
      sign('s1', 'E1', 'E1A', 'D'),
      sign('s2', 'E2', 'E2B', 'D'),
      { ...sign('sA', 'A', 'AD', 'D'), reverseCorridorId: 'AB' },
      { ...sign('sB', 'B', 'AB', 'D'), reverseCorridorId: 'BD' },
    ],
  }
}
