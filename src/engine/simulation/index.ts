export type * from './types.ts'
export { defaultConfig, configurationError, ticksPerSecond } from './visitorGenerator.ts'
export { createSimulation } from './createSimulation.ts'
export {
  startSimulation,
  advanceSimulation,
  elapsedSeconds,
  pauseSimulation,
  resumeSimulation,
  resetSimulation,
} from './clock.ts'
export { inspectVisitor, positionAt, visitorStatus } from './movement.ts'
export { simulationMetrics, simulationResults, type SimulationMetrics } from './metrics.ts'
