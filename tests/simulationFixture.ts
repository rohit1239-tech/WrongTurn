import { lineMap } from '../src/engine/fixtures/testSupport.ts'
import type { NavigationMap } from '../src/engine/index.ts'

// A serpentine, signed spine and 51 slightly more expensive forward shortcuts.
export function simulationFixture(): NavigationMap {
  const map = lineMap(100)
  const shortcuts = Array.from({ length: 51 }, (_, i) => ({
    id: 'skip' + i,
    a: String(i),
    b: String(i + 10),
    lengthM: 11,
    direction: 'forward' as const,
    blocked: false,
    stepFree: true,
  }))
  return {
    ...map,
    mapId: 'crowd-benchmark',
    nodes: map.nodes.map((n, i) => {
      const y = Math.floor(i / 10)
      return { ...n, x: (y % 2 === 0 ? i % 10 : 9 - (i % 10)) * 150, y: y * 125 }
    }),
    corridors: [...map.corridors, ...shortcuts],
  }
}
