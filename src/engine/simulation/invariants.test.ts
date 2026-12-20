import { expect, it } from 'vitest'
import * as fc from 'fast-check'
import { lineMap } from '../fixtures/testSupport.ts'
import {
  blockedExhibition,
  loopCampus,
  mixedEntrances,
  stepFreeFailure,
} from '../fixtures/sampleMaps.ts'
import {
  advanceSimulation,
  createSimulation,
  defaultConfig,
  inspectVisitor,
  positionAt,
  simulationMetrics,
  simulationResults,
  startSimulation,
  type Simulation,
} from './index.ts'

it('matches a metre-by-metre reference on arbitrary signed lines, including reversed endpoints', () => {
  fc.assert(
    fc.property(
      fc.array(fc.record({ lengthM: fc.integer({ min: 1, max: 100 }), reverse: fc.boolean() }), {
        minLength: 1,
        maxLength: 40,
      }),
      fc.integer({ min: 1, max: 10 }),
      fc.integer({ min: 0, max: 1000 }),
      (legs, speedMps, seconds) => {
        const map = lineMap(legs.length + 1)
        const corridors = map.corridors.map((c, i) => {
          const { lengthM, reverse } = legs[i]!
          return { ...c, lengthM, ...(reverse && { a: c.b, b: c.a }) }
        })
        const run = startSimulation(
          createSimulation(
            { ...map, corridors },
            {
              ...defaultConfig,
              population: 1,
              speedMps,
              variationPercent: 0,
              arrivals: 'together',
            },
          ),
        )
        const current = inspectVisitor(advanceSimulation(run, seconds), run.visitors[0]!)
        let left = seconds * speedMps,
          i = 0
        while (i < legs.length && left >= legs[i]!.lengthM) left -= legs[i++]!.lengthM
        expect(current.completedLegs).toBe(i)
        expect(current.corridorId).toBe(corridors[i]?.id ?? null)
        expect(current.distanceM).toBe(
          Math.min(
            seconds * speedMps,
            legs.reduce((total, v) => total + v.lengthM, 0),
          ),
        )
        expect(current.alongM).toBe(i === legs.length ? 0 : left)
        expect(current.status).toBe(i === legs.length ? 'arrived' : 'walking')
      },
    ),
    { seed: 60317, numRuns: 200 },
  )
})

it('preserves population, bounds and event order during randomized schedules and 100 seeded replays', () => {
  fc.assert(
    fc.property(
      fc.constantFrom(blockedExhibition(), loopCampus(), stepFreeFailure(), mixedEntrances()),
      fc.integer({ min: 0, max: 0xffffffff }),
      fc.integer({ min: 1, max: 500 }),
      fc.integer({ min: 0, max: 100 }),
      fc.array(fc.integer({ min: 1, max: 15000 }), { minLength: 2, maxLength: 12 }),
      (map, seed, population, stepFreePercent, frames) => {
        const config = {
          ...defaultConfig,
          seed,
          population,
          stepFreePercent,
          profile: 'mixed',
          arrivals: 'random',
          variationPercent: 50,
        } as const
        const start = () => startSimulation(createSimulation(map, config))
        const initial = start()
        let run: Simulation = initial,
          totalMs = 0
        for (const ms of frames) {
          totalMs += ms
          run = advanceSimulation(run, ms / 1000)
          const summary = simulationMetrics(run)
          const { counts, completed, spawned, failed } = summary
          expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(population)
          expect(counts.waiting + counts.walking + counts.arrived + failed).toBe(population)
          expect(completed).toBe(run.completed)
          expect(spawned).toBe(counts.walking + completed)
          expect(
            run.visitors.every((v) => {
              const p = positionAt(run, v)
              return (
                p.progress >= 0 &&
                p.progress <= 1 &&
                p.distanceM >= 0 &&
                p.distanceM <= v.journey.distanceM &&
                Number.isFinite(p.travelS)
              )
            }),
          ).toBe(true)
          expect(simulationMetrics(advanceSimulation(initial, totalMs / 1000))).toEqual(summary)
        }
        const end = advanceSimulation(run, 200)
        const replay = advanceSimulation(start(), 200)
        expect(end.completed).toBe(population)
        expect(end.events).toEqual(replay.events)
        expect(simulationResults(end)).toEqual(simulationResults(replay))
      },
    ),
    { seed: 60921, numRuns: 100 },
  )
})
