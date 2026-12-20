# Milestone 06 verification · Live crowd simulation

**2026-12-20 IST · WT-06 · F05, N01, N02, N03.** Local working tree on `feat/crowd-simulation` based on `6c0bdaf`. The starting branch was clean. This is implementation and local self-verification. The implementation used Codex. The selected model label and reasoning effort are unrecorded. No remote CI run, independent review, commit, push, pull request or deployment is claimed for this work.

The [engine contract and demo](../docs/SIMULATION_ENGINE.md), [architecture decision](../docs/DECISIONS.md#adr-010--event-based-simulation-and-canvas-2d) and [development log](DEVELOPMENT_LOG.md) describe the scope. The venue maps are synthetic.

## Scope and choices

- The existing navigation engine supplies the signed corridor sequence, exact cycle witness, diagnostic and shortest eligible reference. There is one shared plan per sampled entrance/profile pair. Editing is locked while the simulation is open. Frames and results stay outside the editor store.
- The event clock samples cumulative physical metres and publishes terminal events only when reached. Stable IDs order ties. Independent streams for profile shuffle, spawn and speed enable replay.
- React Flow draws the map. One Canvas 2D overlay shares the quadratic, uses an inverse arc-length table and applies the viewport transform. A paged list, range selector and grouped events support inspection without tracking a moving marker.
- The measured local runs gave no reason to add PixiJS or a worker for these scenes. PixiJS was considered for sprite batching. It was neither installed nor benchmarked. The engine and browser scripts are diagnostic tools outside CI pass criteria.

## Final local verification

| Command | Observed |
| --- | --- |
| `npm run lint` | Passed |
| `npm run typecheck` | Passed |
| `npm run test` | 176/176 Vitest tests in 10 files |
| `npm run test:engine` | 145/145 in 7 files, including simulation |
| `npm run test:simulation` | 39/39 in 2 files |
| `npm run test:coverage` | Passed engine thresholds, 145/145 tests |
| `npm run build` | Passed, production build with Vite 8.4.4 |
| `npm run check` | Passed lint, formatting, type checking, 176 tests and build |
| `npm run test:e2e` | 26/26 in Chromium, 12 existing editor journeys and 14 simulation journeys, 24.2 s |

Test counts overlap. A further stability check against the same build used `WRONGTURN_PREBUILT=1` with `npm run test:e2e -- tests/e2e/simulation.spec.ts --repeat-each=3 --workers=2`. All 42 executions of the 14 simulation tests passed in 39.3 s.

V8 coverage is for engine source only. The simulation row is a subset.

| Scope | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| All included engine files | 99.40% | 98.83% | 100% | 99.77% |
| Simulation engine | 98.41% | 97.36% | 100% | 99.41% |

The production output separated the simulation workspace into 37.34 kB of minified JavaScript (13.39 kB gzip) plus 13.51 kB CSS. The main JavaScript chunk was 537.85 kB (178.23 kB gzip), above Vite’s 500 kB advisory. The bundler also warned about the `use no memo` directive in `react-compiler-runtime`. Playwright reported a terminal colour environment warning. No dependency, CI workflow or quality threshold changed.

## Correctness checks

The [simulation suite](../src/engine/simulation/simulation.test.ts) runs without a browser. Observations from the regression cases follow.

| Input | Checked result |
| --- | --- |
| 20 m and 40 m, 1 m/s | Arrival after 20 s and 40 s respectively. Moving the drawing does not change timing. |
| 10 m then 15 m, 1 m/s | At 12 s the visitor has walked 2 m along the second corridor. One large advance also crosses multiple legs. |
| Infinite Loop, 1 m/s, together | No failure on first reaching Library at 10 s or Canteen at 25 s. The second visit to Library at 40 s produces the cycle Library → Canteen → Library. Both traversals use the same physical link. |
| Varied frame schedules and playback rates | Identical ordered terminal events and final outputs. Pausing freezes the current position. Reset clears the clock, outcomes and selection. |
| Campus, 500 visitors | Counts conserve 500 at each simulated second in the regression. No stopped or unfinished walker contributes to successful impact. |
| Shared signs with profile-dependent shortcuts | The 12 arrivals walk 540 m. Nine have a 39 m alternative and three have a 45 m minimum. Extra walking is 54 m. |
| Decimal and extreme lengths | 500 signed 0.1 + 0.2 m routes versus a 0.3 m reference produce zero extra under the navigation policy. An unrepresentable detour percentage is unavailable. |

Two [fast-check properties](../src/engine/simulation/invariants.test.ts) cover 200 signed lines with independent subtraction of segment lengths (seed 60317) and 100 randomized population, seed, mix and advance schedules over four fixtures (seed 60921). The second compares incremental and one-shot metrics, bounds, event order and replay. These generated cases count as two tests.

I also ran a separate Node comparison for seeds 0–99 on each of the exported campus map and the `loopCampus()`, `blockedExhibition()` and `stepFreeFailure()` fixtures. I used the exported configuration with `profile: 'mixed'`, `arrivals: 'random'` and each seed. For each schedule I constructed a fresh run, stepped by 0.5/60 s or 20/30 s until completion and checked all 500 finishes. All 400 pairs matched by deep equality of the entire ordered event list and exported result. Each schedule produced 50,000 completions per map and respectively 0, 50,000, 50,000 and 12,500 failures. These are logical updates, separate from browser performance measurements.

<details>
<summary>Repeat the 400 schedule comparisons in PowerShell from the repository root</summary>

```powershell
@'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createSimulation, startSimulation, advanceSimulation, simulationResults } from './src/engine/simulation/index.ts'
import { blockedExhibition, stepFreeFailure, loopCampus } from './src/engine/fixtures/sampleMaps.ts'

const file = 'evidence/simulation/campus-500.json'
const { map: campus, config } = JSON.parse(readFileSync(file, 'utf8'))
for (const map of [campus, loopCampus(), blockedExhibition(), stepFreeFailure()]) {
  let failures = 0
  for (let seed = 0; seed < 100; seed++) {
    const settings = { ...config, seed, profile: 'mixed', arrivals: 'random' }
    function execute(dt) {
      let state = startSimulation(createSimulation(map, settings))
      for (let i = 0; state.phase === 'running' && i < 18000; i++) {
        state = advanceSimulation(state, dt)
      }
      assert.equal(state.completed, 500)
      return { events: state.events, result: simulationResults(state) }
    }
    const slow = execute(0.5 / 60)
    assert.deepEqual(slow, execute(20 / 30), map.mapId + ', seed ' + seed)
    failures += slow.result.summary.failed
  }
  console.log(map.mapId, '100 pairs matched, failures per schedule', failures)
}
'@ | node --input-type=module -
```

</details>

### Browser results and walking impact

The [Chromium suite](../tests/e2e/simulation.spec.ts) exercises the production preview. Controlled clocks make timing and playback assertions repeatable. A separate real animation test observes canvas pixel movement, pauses and selects a moving visitor’s last position. Other checks include editor history isolation, a late file read, a missing instruction with a physically reachable destination, synthetic visibility changes, a delayed frame, reduced motion, responsive drawers, curved reverse travel, pan, fit, resizing, coincident badges, downloads and replay.

**University Campus** — The only simple branches have lengths 12 + 18 + 28 + 16 + 10 = 84 m, 12 + 32 + 36 + 10 = 90 m and 12 + 24 + 36 + 22 + 10 = 104 m. The signs choose the third branch. For 500 standard visitors the expected total is 500 × 104 = 52,000 m and the shortest total is 500 × 84 = 42,000 m. The 10,000 m excess is 19.23% of successful walking and 23.81% above the optimum.

I ran this example with all entrances, 1.4 m/s ±15%, gradual arrivals over 40 s, seed 42 and 20× playback. The browser reported 500 arrivals and exactly those distances. The last arrival was at 124.87287 simulated seconds. Mean travel time excluding waiting was 74.513707252 s. I saved the [exported result](simulation/campus-500.json), checked it against the original download after JSON formatting and ran the [Node replay](../docs/SIMULATION_ENGINE.md#programmatic-replay) with `'evidence/simulation/campus-500.json'` as its argument. Deep equality passed for the complete result.

For the other three examples I used 100 visitors together at 1 m/s, zero variation, seed 42 and 20× playback.

| Map | Observed outcome |
| --- | --- |
| Infinite Loop | 100 failed after 40 m each, 4,000 m failed walking. The witness highlights the repeated link and both junctions. |
| Blocked Exhibition | 50 visitors walked 4 m and 50 walked 10 m to Lobby. All stopped at the sign for the closed AD corridor. Total failed walking was 700 m. |
| Accessibility Challenge, mixed 25% step-free | 75 arrived after 20 m and 25 stopped at Library after 10 m. Total walking was 1,750 m including 250 m failed. The alternative step-free route was not silently substituted. |

A separate Tab and Enter pass in Chromium at 1366 × 768 reached Simulate, Run simulation, Pause, Visitors, Visitor 001, Clear visitor selection and Exit simulation. Each focused control was on screen with a 2 px cyan outline. In five additional 500-person sessions, I instrumented the overlay and document visibility handler around speed changes, pause, resume and exit. Each settled 12-frame window had 12 clears and one handler while playing, zero clears and zero handlers while paused or after exit. This checks the observed callback lifecycle only.

### Visual pass

I inspected synthetic projects in isolated Chromium contexts. Controlled browser time was used to capture specific states. I reviewed the 100-person campus, pause, inspector, zoom and the three failure fixtures at 1366 × 768. The 1920 × 1080 view covered the 500-person run, completion and expanded impact. I checked the mixed population at 1024 × 768 and 390 × 844, including portrait placement and the compact drawer. Additional layout probes included widths from 320 through 1920 pixels.

Of 17 final captures, three synthetic screenshots are retained here. Intermediate captures and local test outputs stay ignored.

- [500 walkers on University Campus](simulation/campus-500.png)
- [Completed impact with both denominators](simulation/impact-500.png)
- [Repeated-state witness and failed distance](simulation/loop.png)

## Performance observations

The local host was Windows x64 10.0.26300 on a 12th Gen Intel Core i5-12500H, Node v26.14.0 and npm 11.21.3. Both scripts use a [synthetic route](../tests/simulationFixture.ts) of 99 one-metre links plus 51 forward shortcuts, for 100 nodes and 150 corridors.

### Engine

`npm run benchmark:simulation` ran the [Node benchmark](../tests/benchmark.simulation.ts) without a DOM or renderer. It used mixed profiles with 25% step-free, together, 1.4 m/s ±15%, seed 42. Each operation had 10 warmups and 51 measured samples. Times are median / 95th percentile milliseconds per operation.

| Visitors | Create and start | Advance and sample everyone | Finish outstanding events | Compute completed metrics |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 0.6526 / 1.4738 | 0.0089 / 0.0172 | 0.0034 / 0.0120 | 0.0299 / 0.0411 |
| 500 | 0.6473 / 0.7758 | 0.0640 / 0.0826 | 0.0155 / 0.0244 | 0.1507 / 0.2163 |

A preparation sample creates and starts one run. The other columns average 20 advances of 1/60 s from the same 30 s snapshot, 10 finishes from that snapshot or 10 metric reads of the finished run respectively. Creation includes validation and route analysis. Small differences between population sizes are sensitive to warmup and machine load.

### Browser

`npm run benchmark:simulation:browser` built the app and ran the [production preview benchmark](../tests/benchmark.simulation-browser.ts) in headless Chromium 161.0.8219.4 at 1366 × 768, device scale 1, ordinary motion. Visitors started together, standard profile, 1.4 m/s ±15%, seed 42, 1× playback. The script waited for all visitors to be walking, recorded intervals between actual overlay clears and then checked 20 programmatic pause clicks per case. [Raw samples and environment](simulation/browser-2026-12-20.jsonl) are from the final repeat.

| Scene | Window | Intervals | Draws/s | Interval median / p95 / max, ms | Pause median / p95, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Campus, 100 | 10 s | 599 | 60.00 | 16.6 / 17.8 / 18.5 | 16.6 / 17.6 |
| Campus, 500 | 10 s | 599 | 60.01 | 16.7 / 18.0 / 18.6 | 17.3 / 18.2 |
| Synthetic, 500 | 30 s | 1,791 | 59.74 | 16.7 / 17.8 / 65.2 | 17.0 / 17.8 |

The rate divides interval count by measured time between first and last draw. The browser script uses the upper middle observation for the median and nearest rank for p95. Pause measures from click to the next animation frame at which the paused UI is checked. This measures drawing cadence and control response in one browser session. It cannot establish display presentation rate, physical input latency, low-end hardware performance or a guaranteed frame budget. The longest interval demonstrates that individual stalls can occur.

## Failed attempts and corrections

- Two property tests initially stopped before generation because the fast-check default import was undefined. The namespace import runs both properties. Type checking also caught a possibly undefined value in a callback. The guard now survives the callback boundary.
- A projection assertion required bit equality between independently computed floating-point coordinates. The small rounding difference was below a few machine epsilons at that scale. The new geometry checks use a coordinate tolerance and compare against a separate 8,000-chord reference. Existing test and coverage thresholds were preserved.
- The first layout placed a legend over node labels and the diagonal 24 m label near its sign. Moving the legend into the event header, separating sign and distance offsets and masking highlighted strokes inside node cores improved legibility. Compact toolbar and footer spacing was revised after narrow and short viewport checks.
- With 500 coincident mixed walkers, 25% step-free and no variation, two badges obscured one another. A single split badge now reports 500. A three-node line with the first corridor inaccessible and both signs pointing along it produced overlapping failure badges for 3 stopped and 7 looping visitors. Separate rows now allow both to be selected. Browser regressions cover both cases.
- A distribution selector initially timed out during browser checks. An explicit accessible name removed the ambiguity. A file read begun in the editor can also finish after the user changes modes. The file handler ignores the detached input and the regression checks the frozen project.
- A full Chromium pass had 25 successes and one missed click on a reversed curve immediately after panning. The trace showed the pointer over the drawn visitor. A separate probe recorded React Flow’s drag handler suppressing 6 of 8 immediate follow-up clicks and none of 8 clicks after its timer released capture. The test now starts its second gesture on the next timer turn and also checks that the SVG moved 55 px horizontally and 25 px vertically. The focused `--grep "reversed parallel" --repeat-each=12 --workers=2` run passed 12/12 against the production build. The full rerun passed 26/26.

## Limits

- This is an agent-based signage navigation simulation. Speed, variation, arrivals and profile mix are assumptions. There is no collision avoidance, crowd pressure, queuing or capacity model, and no pedestrian safety certification.
- Each run freezes one active destination. Schema 1 distinguishes entrance and destination kinds and disallows selecting the destination as a start. The clock has microsecond resolution and rejects unsafe finish ticks. Very short segments can share a tick. The browser suspends hidden playback and caps delayed wall frames.
- Sampling visitors cannot establish every required entrance/profile combination. Use the editor’s route audit for that. Zoom, the list or a map layout change can help with tightly clustered nodes, very short corridors and overlapping labels.
- This was a local check on one Windows host in Chromium. No physical phone, other browser engine, screen reader, field trial, prolonged heap profile or worst-case high-entrance graph was verified. There is no independent review of this milestone yet.
