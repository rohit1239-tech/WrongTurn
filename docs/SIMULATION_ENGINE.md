# WrongTurn simulation engine

**Milestone 06 · wrongturn-simulation/1** — An agent-based signage navigation simulator for a single active destination. It asks where independent visitors following the posted instructions would walk, when they would reach each location and how much of their successful walking could have been avoided.

These are illustrative assumptions. The model excludes collision avoidance, crowd pressure, queue capacity, interactions between visitors and certified pedestrian safety modelling. A step-free flag is one routing constraint. No result certifies a venue, predicts throughput or replaces an on-site inspection.

## Reproduce a run

1. Use Node 26.x, install dependencies with `npm install`, run `npm run dev` and open the printed URL. Choose **University Campus**. Export any edited map before switching examples.
2. Select **Simulate**. Choose **500**, **All entrances**, **Standard**, **1.4 m/s**, **15%** variation, **Gradual**, **40 s**, seed **42**. Select **20×** and **Run simulation**.
3. Pause, zoom or pan, and select a marker or open **Visitors**. The selected visitor’s completed path and current segment are highlighted. Use **Back to statistics** to clear the selection. Resume.
4. At completion, open **How it’s calculated**. Expect 500 arrivals, 52,000 m walked, 42,000 m optimal and 10,000 m extra. **Export JSON** saves the run. **Replay** uses the same settings. **Run new seed** generates a new unsigned seed and starts again. **Reset** clears progress and returns to the editable settings for this map.
5. **Exit simulation** returns to the editor. Choose **Infinite Loop**. For an easy timing check, use one visitor, 1 m/s, 0% variation and **Together**. The visitor reaches Library at 10 s and Canteen at 25 s. The loop registers at 40 s, on returning to Library. Select the event for the witness. Try **Blocked Exhibition** with both entrances and **Accessibility Challenge** with a mixed population.
6. On a narrow screen use the settings drawer, then the **Statistics**, **Visitor** or **Results** button. Close the drawer with its close button or Escape. Use the visitor range selector to jump directly to any page. The list and failure buttons also work without pointing at a moving marker.

## Module boundary

The [public simulation entry point](../src/engine/simulation/index.ts) exposes ordinary TypeScript data and functions. It has no browser clock, DOM, React, store or renderer dependency. The [editor](MAP_EDITOR.md) owns the map. A simulation validates a complete schema 1 map, reconstructs its known fields, freezes a detached copy in authored order and builds the [navigation graph](NAVIGATION_ENGINE.md). The original project, local draft, selection and undo history stay outside the run.

A simulation is created in `ready`. Starting processes time-zero events. Advancing is allowed only in `running`. Pausing freezes the clock and resuming keeps its fractional remainder. The final event moves the run to `completed`. Reset returns to `ready` with the same immutable plans and a reset event at zero. The UI can change assumptions before starting a fresh run. Editing requires exiting simulation. Unmounting the workspace cancels the animation callback and removes its listeners. A late map import cannot replace the snapshot.

### Programmatic replay

Use the exported map and configuration together. From the repository root on Node 26, a completed result saved as `run.json` can be replayed with the following PowerShell command. To use a different location, append a quoted path after the final dash. For the [retained browser result](../evidence/simulation/campus-500.json), append `'evidence/simulation/campus-500.json'`.

```powershell
@'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createSimulation, startSimulation, advanceSimulation, simulationResults } from './src/engine/simulation/index.ts'
const saved = JSON.parse(readFileSync(process.argv[2] ?? 'run.json', 'utf8'))
const ready = createSimulation(saved.map, saved.config)
const end = advanceSimulation(startSimulation(ready), Number.MAX_VALUE)
assert.deepEqual(simulationResults(end), saved)
console.log('Reproduced', saved.summary.population, 'visitors')
'@ | node --input-type=module -
```

The large finite advance consumes all scheduled events and clamps at the last one. For intermediate positions call `advanceSimulation(running, seconds)`, then `inspectVisitor(state, state.visitors[0])` or `simulationMetrics(state)`. A result file is distinct from the editor’s map import format. The map object inside it is reusable. Keep the JSON local when it contains private locations or labels.

## Inputs and deterministic generation

All fields of `SimulationConfig` are serializable. Initial values are in [visitorGenerator.ts](../src/engine/simulation/visitorGenerator.ts). The editor supplies the initially selected profile. Population, arrival pattern, profile mix, variation and speed are operator assumptions.

| Field | Meaning and bound |
| --- | --- |
| `population` | Integer 1–500. Default 100. Presets 10, 50, 100, 250, 500. |
| `entranceId` | One existing entrance, or `null` for all. IDs are sorted by the graph. Visit them round-robin from the first ID, including disconnected starts. The difference in assigned counts is at most one. |
| `profile`, `stepFreePercent` | `standard`, `stepFree` or `mixed`. Mixed uses the nearest whole visitor count to population × share / 100, with half rounded up. The share is 0–100%, initially 25%. |
| `speedMps`, `variationPercent` | A finite positive speed, initially 1.4 m/s. Each visitor keeps one constant speed. The multiplier is 1 + (2u − 1) × variation / 100, with variation in 0–50%, initially 15%. Zero disables variation. Reject a generated speed that is zero or nonfinite. |
| `arrivals`, `intervalS` | Together spawns at zero. Gradual spans the interval evenly, including both endpoints for two or more visitors. One gradual visitor spawns at zero. Random uses a seeded uniform draw per visitor, rounded to a clock tick. The window is 0.001–86,400 s, initially 40 s. Together ignores the window and also accepts zero. |
| `seed` | Unsigned 32-bit integer, initially 42. Seed zero is valid. |
| Destination | Always the snapshot’s active destination. A schema 1 node has one kind. A destination cannot also be the entrance. An attempt to select it as a start is rejected. |
| Playback | A UI setting of 0.5×, 1×, 2×, 5×, 10× or 20×. It changes wall-time scheduling only. |

Generator `mulberry32/1` uses three deterministic streams. The profile stream starts at the seed and applies a Fisher–Yates shuffle to the exact quota. Arrival and speed streams start at the seed XOR `0x73a68213` and `0x316bc573`, respectively. The generated unit values are in [0, 1). Visitors have one-based integer IDs in generation order. Changing one random assumption leaves the other streams unchanged. Generating a new seed is a browser action outside deterministic execution. A change of seed can have no visible effect if all random variations are disabled.

## Routes, movement and termination

[createSimulation](../src/engine/simulation/createSimulation.ts) calls `analyzeRoute` once per sampled entrance and traversal profile. Visitors share an immutable journey, including the ordered signed corridor IDs, node IDs, cumulative physical metres and reference distance. Dijkstra supplies the comparison only. The signed trace determines all movement, including returning along the same corridor, taking a parallel link and stopping at a closed or inaccessible instruction.

The [navigation contract](NAVIGATION_ENGINE.md#visitor-outcomes-in-precedence-order) bounds each walk by the number of nodes. Its attempted final sign is kept separately from completed traversals. The engine records future plans internally. Public inspection, counters, events and error highlights use only the observed prefix. A physical closure remains visible on the underlying map before a visitor encounters it.

| Status | Observation |
| --- | --- |
| `waiting` | The visitor has not entered. No visited nodes, elapsed journey time or distance. |
| `walking` | On the assigned corridor from the last reached node. The history contains only fully traversed corridors. |
| `arrived` | Destination reached. The arrival timestamp includes the spawn delay. Journey duration excludes it. |
| `loop-detected` | The first repeated node has just been reached. The repeated traversal counts once. The exact cycle contains the closing node and ordered corridor IDs. |
| `blocked`, `inaccessible` | Stop at the instruction. The attempted corridor contributes no metres. The diagnostic identifies the sign and corridor. |
| `missing-sign`, `dead-end` | Stop at the unsigned location. The navigation engine distinguishes a usable onward option from a dead end. A disconnected destination can still have a nonempty partial walk. |
| `invalid-route` | Defensive terminal mapping for other engine failures. Structural input errors prevent a run. |

Every status below `walking` in the table is terminal. An immediate stop is valid at the spawn tick. A later failure appears only after its approach has been walked. A visitor never retries a blocked sign or accumulates distance after stopping.

## Time and numerical policy

- The [clock](../src/engine/simulation/clock.ts) accepts explicit, finite, nonnegative seconds. One tick is one microsecond. Each advance rounds the new increment plus the carried fractional tick, retaining the signed remainder. Frame partitions need not be whole ticks. At a binary64 rounding boundary two representations of elapsed time can differ by one tick. Terminal times and ordering are computed once from the input.
- Use the [navigation engine’s distance units](NAVIGATION_ENGINE.md#distance-and-comparison) to sum each prefix exactly with respect to its stored binary64 lengths. Round each cumulative distance once to metres. Compute each crossing tick from that cumulative distance divided by speed, rounded to the nearest microsecond. Positive travel takes at least one tick. A run is rejected if any absolute finish tick exceeds `Number.MAX_SAFE_INTEGER` (roughly 285 simulated years). Practical demonstrations should use ordinary pedestrian speeds and venue-scale lengths.
- A positive journey can have multiple crossings in one tick. A length too small to distinguish at the cumulative distance or clock resolution may have no separate on-screen interval. Ordinary time quantization contributes at most half a microsecond, except for the one-tick minimum. Binary64 division and multiplication introduce their usual rounding, especially near the clock limit.
- [Position sampling](../src/engine/simulation/movement.ts) finds the first unfinished crossing by binary search. Compute distance from elapsed travel time × speed, bounded by the current cumulative endpoints. This preserves the remainder when an update spans several edges. At the terminal tick, use the engine’s reported total directly. The final clock always stops at the last scheduled finish, even on a much larger advance.
- The [browser adapter](../src/features/simulation/usePlayback.ts) requests frames only while visible and running. The first frame establishes a time origin. It multiplies subsequent elapsed wall time by the selected rate, capping each wall-time increment at 250 ms before scaling. Resuming, changing rate or returning from a hidden tab establishes a fresh origin. A stalled display can take longer to play a run. It cannot change the logical itinerary.
- Terminal events are sorted by tick then visitor ID. Each becomes visible once. The log retains started, completed and up to 500 individual outcomes, with a bounded history of recent pause/resume actions. The UI groups repeated events at the same node by outcome between control actions. Select a group for a representative visitor or use the paged **Visitors** and **Failures** views. The clock displays tenths of a second. The JSON retains numerical seconds.

## Statistics and impact

[Metrics](../src/engine/simulation/metrics.ts) use the sampled state. Population is conserved at every observation.

| Quantity | Definition |
| --- | --- |
| Configured | Waiting + walking + arrived + all terminal failures |
| Spawned | Configured − waiting |
| Finished | Arrived + all terminal failures |
| Completion | 100 × finished / configured |
| Arrival success | 100 × arrived / configured. A pending journey stays pending. |
| Total walking | Distance so far for all visitors, including unfinished and stopped journeys |
| Failed walks | Only distance actually walked before terminal failures |
| Average travel time and distance | Sum over arrivals divided by arrivals. Travel time excludes waiting. |
| Most frequent failure | Terminal failure status with the highest count. Ties retain the first status to reach that count in visitor ID order. |
| Extra walking | Sum of each arrival’s engine-reported excess over its own physically shortest eligible route |
| Avoidable percentage | 100 × collective extra / successful actual walking |
| Detour percentage | 100 × collective extra / successful shortest walking |

Successful impact and averages are unavailable until at least one visitor arrives. The UI uses a dash or an explanation. JSON uses `null`. Shortest references can be unavailable on a disconnected map. The existing navigation allowance applies to each arrival’s derived extra distance. It never changes the path choice. Totals sum the reported per-visitor binary64 distances in exact integer units before converting back to metres. A nonrepresentable percentage is unavailable.

### Independent campus check

The editor’s University Campus differs from the four-node algorithm fixture. Every path uses the 12 m entry and the 10 m finish. The three simple branches cost the following.

| Branch | Calculation in metres | Sum |
| --- | --- | ---: |
| Library and Academic Block | 12 + 18 + 28 + 16 + 10 | 84 |
| Central Quad | 12 + 32 + 36 + 10 | 90 |
| Canteen and Student Hub, selected by the signs | 12 + 24 + 36 + 22 + 10 | 104 |

All links are open and step-free on this example. The signed sequence is `gate → cafe → south → walk → finish`. At 500 arrivals the physical total is 42,000 m, the actual total is 52,000 m and the excess is 10,000 m. The same excess is 19.23% of actual walking and 23.81% of the shortest total. These are fixture expectations. The interface derives the figures from the run. A high arrival rate cannot replace an audit of all required entrance/profile pairs.

## Rendering and accessibility

React Flow controls pan, zoom and fit. [Shared geometry](../src/editor/geometry.ts) defines the exact SVG quadratic, midpoint, tangent and sign positions. A [projection](../src/features/simulation/rendering/projection.ts) uses 128 chords to approximate the inverse arc-length mapping for a curved edge. The final position is evaluated on the quadratic. Reversing travel reverses the arc fraction. A zero-length drawing stays at its node and still takes the configured physical time. The portrait projection applies to both map and markers.

A single Canvas 2D layer draws at up to 2× device scaling. Cyan circles and violet diamonds distinguish profile while walking. Grey waiting, green arrival, red cycle and orange stopped markers use status glyphs and counts. Nearby visitors use small deterministic display offsets. Coincident constant-speed walkers share a count badge, split cyan/violet for a mixed group. A click uses the last painted screen positions. **Visitors** provides individual access even when markers overlap. Reduced motion groups walkers at their last reached node and updates completed segments without continuous travel animation.

The selected visitor’s observed prefix is highlighted. The first witnessed cycle highlights its exact nodes and links. A blocked or inaccessible instruction marks its source, sign and attempted link. A missing instruction marks the stopping node. All highlights are visual only. On dense drawings, extremely short links, coincident nodes and overlapping labels can still require zoom, the text inspector or repositioning in the editor.

## Result format and checks

`simulationResults` only accepts a completed run. The envelope contains `schemaVersion: 1`, `engineVersion`, `generator`, `ticksPerSecond`, `config` including seed, `map`, `summary` and `failures`. Each failure records the visitor ID, entrance, profile, terminal timestamp, partial distance, node, explanation and relevant instruction or cycle. There are no frame arrays or browser timestamps. Pausing, selection and playback speed do not enter the result.

Run `npm run test:simulation` for the Node suite, `npm run test` for all unit and component tests and `npm run test:e2e` for the Chromium journeys. Optional local benchmarks are `npm run benchmark:simulation` and `npm run benchmark:simulation:browser`. See [verification and limitations](../evidence/SIMULATION_VERIFICATION.md) and [ADR-010](DECISIONS.md#adr-010--event-based-simulation-and-canvas-2d).
