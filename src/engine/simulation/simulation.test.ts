import { describe, expect, it } from 'vitest'
import { example } from '../../editor/examples.ts'
import { lineMap } from '../fixtures/testSupport.ts'
import {
  blockedExhibition,
  disconnectedCampus,
  loopCampus,
  missingSign,
  mixedEntrances,
  parallelCampus,
  perfectCampus,
  stepFreeFailure,
} from '../fixtures/sampleMaps.ts'
import type { NavigationMap } from '../index.ts'
import { seededRandom } from './visitorGenerator.ts'
import {
  advanceSimulation as advance,
  createSimulation,
  defaultConfig,
  elapsedSeconds,
  inspectVisitor,
  pauseSimulation,
  positionAt,
  resetSimulation,
  resumeSimulation,
  simulationMetrics as metrics,
  simulationResults,
  startSimulation,
  ticksPerSecond,
  type Simulation,
  type SimulationConfig,
} from './index.ts'

function line(...lengths: number[]) {
  const map = lineMap(lengths.length + 1)
  return { ...map, corridors: map.corridors.map((c, i) => ({ ...c, lengthM: lengths[i]! })) }
}
function run(map: NavigationMap, options: Partial<SimulationConfig> = {}) {
  return startSimulation(
    createSimulation(map, {
      ...defaultConfig,
      population: 1,
      speedMps: 1,
      variationPercent: 0,
      arrivals: 'together',
      ...options,
    }),
  )
}
function first(s: Simulation) {
  return inspectVisitor(s, s.visitors[0]!)
}

describe('seeded population and snapshots', () => {
  it('locks the generator stream including a zero seed', () => {
    const random = seededRandom(0)
    expect(Array.from({ length: 4 }, () => random() * 2 ** 32)).toEqual([
      1144304738, 1416247, 958946056, 627933444,
    ])
    const a = seededRandom(45),
      b = seededRandom(45)
    for (let i = 0; i < 100; i++) expect(a()).toBe(b())
  })
  it('balances sorted entrance IDs and shuffles an exact rounded profile quota', () => {
    const map = blockedExhibition()
    const settings = {
      population: 7,
      profile: 'mixed',
      stepFreePercent: 37,
      variationPercent: 30,
      arrivals: 'gradual',
      intervalS: 30,
    } as const
    const { visitors } = run(map, settings)
    expect(visitors.map((v) => v.entranceId)).toEqual(['E1', 'E2', 'E1', 'E2', 'E1', 'E2', 'E1'])
    expect(visitors.filter((v) => v.profile === 'stepFree')).toHaveLength(3)
    expect(visitors.map((v) => v.spawnTick / ticksPerSecond)).toEqual([0, 5, 10, 15, 20, 25, 30])
    expect(visitors.every((v) => v.speedMps >= 0.7 && v.speedMps <= 1.3)).toBe(true)
    expect(run({ ...map, nodes: [...map.nodes].reverse() }, settings).visitors).toEqual(visitors)
    expect(
      run(map, { ...settings, entranceId: 'E2' }).visitors.every((v) => v.entranceId === 'E2'),
    ).toBe(true)
    const changed = run(map, { ...settings, arrivals: 'random', profile: 'standard' })
    expect(changed.visitors.map((v) => v.speedMps)).toEqual(visitors.map((v) => v.speedMps))
    expect(changed.visitors.every((v) => v.spawnTick >= 0 && v.spawnTick <= 3e7)).toBe(true)
    expect(changed.visitors[0]!.journey).toBe(changed.visitors[2]!.journey)
    expect(changed.visitors[0]!.journey).not.toBe(changed.visitors[1]!.journey)
  })
  it('detaches and freezes the snapshot, leaving caller input editable', () => {
    const map = perfectCampus(),
      config = { ...defaultConfig }
    const s = createSimulation(map, config)
    expect(s.map).toEqual(map)
    expect(Object.isFrozen(s.map.nodes[0])).toBe(true)
    expect(Object.isFrozen(map.nodes[0])).toBe(false)
    Object.assign(map.corridors[0]!, { blocked: true })
    config.seed = 77
    expect(s.map.corridors[0]!.blocked).toBe(false)
    expect(s.config.seed).toBe(42)
    expect(s.phase).toBe('ready')
    expect(advance(s, 1)).toBe(s)
    expect(first(s)).toMatchObject({ status: 'waiting', visitedNodes: [] })
    expect(metrics(s).counts.waiting).toBe(100)
    expect(() => simulationResults(s)).toThrow('Finish')
  })
  it.each<Partial<SimulationConfig>>([
    { population: 0 },
    { population: 501 },
    { population: 1.2 },
    { speedMps: NaN },
    { speedMps: 0 },
    { variationPercent: 51 },
    { speedMps: Infinity },
    { stepFreePercent: -1 },
    { seed: -1 },
    { seed: 2 ** 32 },
    { seed: 1.5 },
    { intervalS: 0, arrivals: 'random' },
    { intervalS: 86401 },
    { entranceId: 'unknown' },
    { entranceId: 'auditorium' },
    { speedMps: Number.MIN_VALUE },
    { speedMps: Number.MAX_VALUE, population: 100, variationPercent: 50 },
  ])('rejects invalid settings %j', (options) => {
    expect(() => run(perfectCampus(), options)).toThrow(RangeError)
  })
  it('rejects incomplete maps and bad deltas', () => {
    expect(() => run({ ...perfectCampus(), nodes: [], corridors: [], signs: [] })).toThrow(
      'entrance',
    )
    for (const delta of [-1, NaN, Infinity])
      expect(() => advance(run(perfectCampus()), delta)).toThrow(RangeError)
  })
})

describe('movement on the signed route', () => {
  it.each([20, 40])(
    'walks %i m at one metre per second regardless of screen geometry',
    (length) => {
      const map = line(length)
      const s = run({ ...map, nodes: map.nodes.map((n) => ({ ...n, x: 0, y: 0 })) })
      expect(first(advance(s, length - 0.000001)).status).toBe('walking')
      expect(first(advance(s, length))).toMatchObject({
        status: 'arrived',
        distanceM: length,
        travelS: length,
        arrivalS: length,
      })
      expect(first(advance(run(map, { speedMps: 2 }), length))).toMatchObject({
        travelS: length / 2,
        arrivalS: length / 2,
      })
    },
  )
  it('preserves residual distance at boundaries and across multiple transitions', () => {
    const s = run(line(10, 15, 5, 20))
    expect(first(advance(s, 10))).toMatchObject({ nodeId: '1', corridorId: 'e1', alongM: 0 })
    expect(first(advance(s, 12))).toMatchObject({
      nodeId: '1',
      corridorId: 'e1',
      alongM: 2,
      distanceM: 12,
      visitedNodes: ['0', '1'],
      traversedCorridors: ['e0'],
    })
    expect(first(advance(s, 35))).toMatchObject({
      nodeId: '3',
      corridorId: 'e3',
      alongM: 5,
      progress: 0.25,
    })
    expect(first(advance(s, 500))).toMatchObject({ status: 'arrived', distanceM: 50, travelS: 50 })
  })
  it('keeps tiny fractional legs finite and never signals a future stop at spawn', () => {
    const s = run(line(Number.MIN_VALUE, 0.1, 0.2))
    expect(first(s)).toMatchObject({ status: 'walking', progress: 0 })
    expect(first(advance(s, 0.1))).toMatchObject({ corridorId: 'e2', alongM: 0 })
    expect(first(advance(s, 0.3))).toMatchObject({ status: 'arrived', travelS: 0.3 })
    const tiny = run(line(Number.MIN_VALUE))
    expect(first(tiny).status).toBe('walking')
    expect(first(advance(tiny, 0.000001)).arrivalS).toBe(0.000001)
  })
  it('travels the signed parallel corridor and follows a forward-only sign', () => {
    const map = parallelCampus()
    const s = run({ ...map, corridors: map.corridors.map((c) => ({ ...c, direction: 'forward' })) })
    expect(first(advance(s, 4))).toMatchObject({ corridorId: 'gate', alongM: 4, shortestM: 39 })
    expect(first(advance(s, 45))).toMatchObject({ status: 'arrived', distanceM: 45 })
  })
  it('walks back through the same link before witnessing a repeated node', () => {
    const s = run(loopCampus())
    const returning = advance(s, 30)
    expect(first(returning)).toMatchObject({
      nodeId: 'canteen',
      corridorId: 'cafe',
      alongM: 5,
      failure: null,
    })
    const before = advance(s, 39.999999)
    expect(metrics(before).failed).toBe(0)
    expect(before.events).toEqual([{ type: 'started', atS: 0 }])
    const end = advance(s, 40)
    expect(first(end)).toMatchObject({
      status: 'loop-detected',
      distanceM: 40,
      nodeId: 'library',
      traversedCorridors: ['gate', 'cafe', 'cafe'],
      failure: {
        cycle: { nodeIds: ['library', 'canteen', 'library'], corridorIds: ['cafe', 'cafe'] },
      },
    })
    expect(end.events.slice(1)).toEqual([
      { type: 'loop-detected', atS: 40, nodeId: 'library', visitorId: 1 },
      { type: 'completed', atS: 40 },
    ])
    expect(advance(end, 20)).toBe(end)
  })
  it('stops before the closed corridor, preserving the actual instruction', () => {
    const s = run(blockedExhibition(), { population: 2 })
    const atFour = advance(s, 4)
    expect(first(atFour)).toMatchObject({
      status: 'blocked',
      nodeId: 'A',
      distanceM: 4,
      failure: { signId: 'sA', corridorId: 'AD' },
    })
    expect(metrics(atFour)).toMatchObject({
      failed: 1,
      completed: 1,
      counts: { walking: 1, blocked: 1 },
      totalDistanceM: 8,
      failedDistanceM: 4,
      successful: null,
    })
    const end = advance(s, 10)
    expect(metrics(end)).toMatchObject({ failed: 2, topFailure: 'blocked', totalDistanceM: 14 })
    expect(simulationResults(end).failures[1]).toMatchObject({
      visitorId: 2,
      distanceM: 10,
      atS: 10,
    })
  })
  it('keeps failed and unfinished trips out of successful averages and impact', () => {
    const s = run(stepFreeFailure(), { population: 10, profile: 'mixed', stepFreePercent: 30 })
    expect(metrics(advance(s, 10))).toMatchObject({
      counts: { inaccessible: 3, walking: 7 },
      successful: null,
    })
    const end = advance(s, 20)
    expect(metrics(end)).toMatchObject({
      successPercent: 70,
      completionPercent: 100,
      totalDistanceM: 170,
      failedDistanceM: 30,
      successful: { averageTimeS: 20, averageDistanceM: 20, optimalM: 140, extraM: 0 },
    })
    expect(simulationResults(end).failures[0]).toMatchObject({
      status: 'inaccessible',
      nodeId: 'library',
      corridorId: 'flight',
    })
  })
  it('distinguishes missing signs from a disconnected dead end and immediate failure', () => {
    expect(first(advance(run(missingSign()), 10))).toMatchObject({
      status: 'missing-sign',
      shortestM: 45,
      nodeId: 'library',
    })
    expect(first(advance(run(disconnectedCampus()), 25))).toMatchObject({
      status: 'dead-end',
      shortestM: null,
      nodeId: 'canteen',
    })
    const s = run(mixedEntrances(), { entranceId: 'admin' })
    expect(s.phase).toBe('completed')
    expect(first(s)).toMatchObject({ status: 'dead-end', travelS: 0, distanceM: 0 })
  })
})

describe('simulation lifecycle, replay and impact', () => {
  it('freezes a paused run, keeps a bounded log and resets without losing the seed', () => {
    const s = run(line(20), { population: 2, arrivals: 'gradual', intervalS: 20 })
    let part = advance(s, 21)
    expect(metrics(part)).toMatchObject({
      spawned: 2,
      completed: 1,
      successPercent: 50,
      successful: { averageTimeS: 20 },
    })
    for (let i = 0; i < 80; i++) {
      const paused = pauseSimulation(part)
      expect(advance(paused, 100)).toBe(paused)
      expect(pauseSimulation(paused)).toBe(paused)
      expect(positionAt(paused, paused.visitors[1]!).alongM).toBe(1)
      part = resumeSimulation(paused)
      expect(resumeSimulation(part)).toBe(part)
    }
    const end = advance(part, 100)
    expect(elapsedSeconds(end)).toBe(40)
    expect(end.events.filter((e) => e.type === 'arrived')).toHaveLength(2)
    expect(end.events.length).toBeLessThanOrEqual(68)
    const ready = resetSimulation(end)
    expect(ready.events).toEqual([{ type: 'reset', atS: 0 }])
    expect(metrics(ready)).toMatchObject({
      elapsedS: 0,
      completed: 0,
      spawned: 0,
      successful: null,
    })
    expect(simulationResults(advance(startSimulation(ready), 40))).toEqual(simulationResults(end))
  })
  it('produces identical ordered events across frame schedules and playback changes', () => {
    const settings = {
      ...defaultConfig,
      profile: 'mixed',
      arrivals: 'random',
      population: 500,
    } as const
    const s = run(stepFreeFailure(), settings)
    const end = advance(s, 1000)
    for (const frames of [
      [1 / 60],
      [0.137, 0.25, 1 / 30],
      [0.5 / 60, 1 / 60, 2 / 60, 5 / 60, 10 / 60, 20 / 60],
    ]) {
      let played = run(stepFreeFailure(), settings)
      for (let i = 0; i < 10000 && played.phase === 'running'; i++)
        played = advance(played, frames[i % frames.length]!)
      expect(played.events).toEqual(end.events)
      expect(simulationResults(played)).toEqual(simulationResults(end))
    }
  })
  it('checks all 500 visitors on every simulated second against the three campus branches', () => {
    const map = example('campus').map
    // Gate + north (18+28+16), centre (32+36) or signed south (24+36+22) + finish.
    const north = 12 + 18 + 28 + 16 + 10,
      centre = 12 + 32 + 36 + 10,
      south = 12 + 24 + 36 + 22 + 10
    let s = run(map, { population: 500, arrivals: 'gradual', intervalS: 499 })
    expect(first(s).shortestM).toBe(Math.min(north, centre, south))
    for (let t = 0; t <= 603; t++) {
      const { counts, failed, completed, population } = metrics(s)
      const waiting = Math.max(499 - t, 0),
        arrived = Math.max(t - south + 1, 0)
      expect([counts.waiting, counts.walking, counts.arrived, failed, completed]).toEqual([
        waiting,
        population - waiting - arrived,
        arrived,
        0,
        arrived,
      ])
      s = advance(s, 1)
    }
    const summary = metrics(s)
    expect(summary).toMatchObject({
      population: 500,
      successPercent: 100,
      totalDistanceM: 52000,
      elapsedS: 603,
      successful: {
        actualM: 52000,
        optimalM: 42000,
        extraM: 10000,
        averageTimeS: 104,
        averageDistanceM: 104,
      },
    })
    expect(summary.successful!.avoidablePercent).toBeCloseTo(19.23, 2)
    expect(summary.successful!.detourPercent).toBeCloseTo(23.81, 2)
    expect(first(s).traversedCorridors).toEqual(['gate', 'cafe', 'south', 'walk', 'finish'])
  })
  it('exports a reproducible JSON result without animation data', () => {
    const end = advance(run(loopCampus(), { population: 3, seed: 21 }), 40)
    const results = simulationResults(end)
    const saved = JSON.parse(JSON.stringify(results))
    expect(saved).toMatchObject({
      schemaVersion: 1,
      config: { seed: 21 },
      map: { mapId: 'campus-loop' },
      summary: { failed: 3 },
    })
    expect(saved.failures.map((f: { visitorId: number }) => f.visitorId)).toEqual([1, 2, 3])
    expect(saved).not.toHaveProperty('visitors')
    expect(
      simulationResults(advance(startSimulation(createSimulation(saved.map, saved.config)), 100)),
    ).toEqual(results)
  })
})

describe('impact uses each eligible reference and the navigation numerical policy', () => {
  it('compares arrivals on a shared sign with their own distinct physical baselines', () => {
    const map = parallelCampus()
    const onlyStandardShortcut = {
      ...map,
      corridors: map.corridors.map((c) => (c.id === 'passage' ? { ...c, stepFree: false } : c)),
    }
    const end = advance(
      run(onlyStandardShortcut, { population: 12, profile: 'mixed', stepFreePercent: 25 }),
      45,
    )
    // All twelve take 10 + 15 + 20. Only nine can use the unsigned 4 m passage.
    expect(metrics(end).successful).toMatchObject({
      actualM: 12 * 45,
      optimalM: 9 * 39 + 3 * 45,
      extraM: 9 * 6,
      avoidablePercent: 10,
    })
    expect(metrics(end).successful!.detourPercent).toBeCloseTo(100 / 9, 10)
  })

  it('keeps per-route rounding allowances when adding 500 decimal walks', () => {
    const map = line(0.1, 0.2)
    const direct = { ...map.corridors[0]!, id: 'direct', b: '2', lengthM: 0.3 }
    const end = advance(
      run({ ...map, corridors: [...map.corridors, direct] }, { population: 500 }),
      0.3,
    )
    expect(first(end).traversedCorridors).toEqual(['e0', 'e1'])
    expect(metrics(end).successful).toMatchObject({
      optimalM: 150,
      extraM: 0,
      detourPercent: 0,
      avoidablePercent: 0,
    })
  })

  it('reports an overflowing detour as unavailable and preserves the reference', () => {
    const map = line(1)
    const shortcut = { ...map.corridors[0]!, id: 'tiny', lengthM: Number.MIN_VALUE }
    const end = advance(run({ ...map, corridors: [...map.corridors, shortcut] }), 1)
    expect(metrics(end).successful).toMatchObject({
      actualM: 1,
      optimalM: Number.MIN_VALUE,
      extraM: 1,
      detourPercent: null,
      avoidablePercent: 100,
    })
  })
})
