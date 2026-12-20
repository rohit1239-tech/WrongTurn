import { performance } from 'node:perf_hooks'
import { cpus, release } from 'node:os'
import { dijkstra, reachableNodes, type NavigationMap } from '../src/engine/index.ts'
import { build, lineMap } from '../src/engine/fixtures/testSupport.ts'

// A 1 m spine with slightly more expensive forward shortcuts creates stale heap entries.
function synthetic(size: number): NavigationMap {
  const map = lineMap(size)
  const links = Array.from({ length: size - 7 }, (_, i) => ({
    id: 'skip' + i,
    a: String(i),
    b: String(i + 7),
    lengthM: 8.5,
    direction: 'forward' as const,
    blocked: false,
    stepFree: true,
  }))
  return { ...map, corridors: [...map.corridors, ...links] }
}

function medianMs(task: () => unknown) {
  for (let i = 0; i < 5; i++) task()
  const samples = Array.from({ length: 21 }, () => {
    const start = performance.now()
    task()
    return performance.now() - start
  })
  return samples.sort((a, b) => a - b)[10]!.toFixed(4)
}

console.log(process.version, process.platform, process.arch, release(), cpus()[0]?.model)
console.log('Median milliseconds, 5 warmups + 21 samples per operation')
for (const size of [100, 1000, 5000]) {
  const map = synthetic(size)
  const graph = build(map)
  const path = dijkstra(graph, '0')
  if (
    path.status !== 'reachable' ||
    path.distanceM !== size - 1 ||
    reachableNodes(graph, '0').length !== size
  )
    throw new Error('Unexpected benchmark fixture result')
  console.log({
    nodes: size,
    corridors: map.corridors.length,
    construction: medianMs(() => build(map)),
    bfs: medianMs(() => reachableNodes(graph, '0')),
    dijkstra: medianMs(() => dijkstra(graph, '0')),
  })
}
