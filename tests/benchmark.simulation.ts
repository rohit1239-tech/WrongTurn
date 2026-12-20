import { cpus, release } from 'node:os'
import { performance } from 'node:perf_hooks'
import {
  advanceSimulation,
  createSimulation,
  defaultConfig,
  positionAt,
  simulationMetrics,
  startSimulation,
} from '../src/engine/simulation/index.ts'
import { simulationFixture } from './simulationFixture.ts'

function measure(task: () => unknown, repetitions = 1) {
  for (let i = 0; i < 10; i++) task()
  const times = Array.from({ length: 51 }, () => {
    const start = performance.now()
    for (let i = 0; i < repetitions; i++) task()
    return (performance.now() - start) / repetitions
  }).sort((a, b) => a - b)
  return { medianMs: times[25]!.toFixed(4), p95Ms: times[48]!.toFixed(4) }
}

const map = simulationFixture()
console.log(process.version, process.platform, process.arch, release(), cpus()[0]?.model)
console.log(
  '100 nodes, 150 corridors, 99 m signed route. 10 warmups, 51 samples. No DOM or painting.',
)
for (const population of [100, 500]) {
  const config = { ...defaultConfig, population, profile: 'mixed', arrivals: 'together' } as const
  const create = () => startSimulation(createSimulation(map, config))
  const initial = create()
  const mid = advanceSimulation(initial, 30)
  const finished = advanceSimulation(mid, 100)
  const result = simulationMetrics(finished)
  if (
    result.counts.arrived !== population ||
    result.totalDistanceM !== 99 * population ||
    simulationMetrics(mid).counts.walking !== population
  )
    throw new Error('Unexpected fixture result')
  let sum = 0
  console.log({
    population,
    prepare: measure(create),
    advanceAndSample: measure(() => {
      const frame = advanceSimulation(mid, 1 / 60)
      for (const visitor of frame.visitors) sum += positionAt(frame, visitor).progress
    }, 20),
    finishBatch: measure(() => advanceSimulation(mid, 100), 10),
    completedMetrics: measure(() => simulationMetrics(finished), 10),
  })
  if (!Number.isFinite(sum)) throw new Error('Invalid progress')
}
