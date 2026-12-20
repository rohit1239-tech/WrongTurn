import { createGraph, type NavigationMap } from '../index.ts'

export function build(map: NavigationMap) {
  const result = createGraph(map)
  if (!result.ok) throw new Error(JSON.stringify(result.issues))
  return result.graph
}

export function lineMap(size: number): NavigationMap {
  const destination = String(size - 1)
  return {
    schemaVersion: 1,
    mapId: 'line',
    revision: 1,
    activeDestination: destination,
    requiredProfiles: ['standard'],
    nodes: Array.from({ length: size }, (_, i) => ({
      id: String(i),
      kind: i === 0 ? 'entrance' : i === size - 1 ? 'destination' : 'waypoint',
      label: 'Point ' + i,
      x: i,
      y: 0,
    })),
    corridors: Array.from({ length: size - 1 }, (_, i) => ({
      id: 'e' + i,
      a: String(i),
      b: String(i + 1),
      lengthM: 1,
      direction: 'both',
      blocked: false,
      stepFree: true,
    })),
    signs: Array.from({ length: size - 1 }, (_, i) => ({
      id: 's' + i,
      at: String(i),
      forDestination: destination,
      corridorId: 'e' + i,
    })),
  }
}
