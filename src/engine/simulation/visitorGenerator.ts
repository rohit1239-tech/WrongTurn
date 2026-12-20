import type { AccessibilityProfile } from '../graph/types.ts'
import type { SimulationConfig } from './types.ts'

export const ticksPerSecond = 1_000_000
export const defaultConfig: SimulationConfig = Object.freeze({
  population: 100,
  entranceId: null,
  profile: 'standard',
  stepFreePercent: 25,
  speedMps: 1.4,
  variationPercent: 15,
  arrivals: 'gradual',
  intervalS: 40,
  seed: 42,
})

function within(n: number, min: number, max: number) {
  return Number.isFinite(n) && n >= min && n <= max
}

export function configurationError(config: SimulationConfig): string | null {
  if (!config || !Number.isInteger(config.population) || !within(config.population, 1, 500))
    return 'Choose a whole population from 1 to 500.'
  if (!Number.isInteger(config.seed) || !within(config.seed, 0, 0xffffffff))
    return 'Enter a whole seed from 0 to 4294967295.'
  if (
    !['standard', 'stepFree', 'mixed'].includes(config.profile) ||
    !within(config.stepFreePercent, 0, 100)
  )
    return 'Choose a profile and a step-free share from 0 to 100%.'
  if (
    !Number.isFinite(config.speedMps) ||
    config.speedMps <= 0 ||
    !within(config.variationPercent, 0, 50)
  )
    return 'Use a positive speed and variation from 0 to 50%.'
  if (
    !['together', 'gradual', 'random'].includes(config.arrivals) ||
    !within(config.intervalS, 0, 86400) ||
    (config.arrivals !== 'together' && config.intervalS < 0.001)
  )
    return 'Use an arrival window of 0.001 to 86400 seconds.'
  return null
}

// Mulberry32. Wrap the state on every draw, including for seed zero.
export function seededRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let x = Math.imul(state ^ (state >>> 15), state | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 0x100000000
  }
}

export function generateVisitors(config: SimulationConfig, entrances: readonly string[]) {
  const { population, profile, stepFreePercent, seed, arrivals, intervalS } = config
  const count =
    profile === 'mixed'
      ? Math.round((population * stepFreePercent) / 100)
      : profile === 'stepFree'
        ? population
        : 0
  const mix = seededRandom(seed)
  const arrival = seededRandom(seed ^ 0x73a68213)
  const variation = seededRandom(seed ^ 0x316bc573)
  const profiles = Array.from<unknown, AccessibilityProfile>({ length: population }, (_, i) =>
    i < count ? 'stepFree' : 'standard',
  )
  // Shuffle assignments without changing the exact quota or coupling them to speeds.
  for (let i = profiles.length - 1; i > 0; i--) {
    const j = Math.floor(mix() * (i + 1))
    const current = profiles[i]!
    profiles[i] = profiles[j]!
    profiles[j] = current
  }
  return profiles.map((profile, i) => {
    const fraction =
      arrivals === 'together'
        ? 0
        : arrivals === 'random'
          ? arrival()
          : i / Math.max(1, population - 1)
    const speedMps = config.speedMps * (1 + (2 * variation() - 1) * (config.variationPercent / 100))
    if (!Number.isFinite(speedMps) || speedMps <= 0)
      throw new RangeError('Use a less extreme walking speed.')
    return {
      id: i + 1,
      entranceId: entrances[i % entrances.length]!,
      profile,
      speedMps,
      spawnTick: Math.round(fraction * intervalS * ticksPerSecond),
    }
  })
}
