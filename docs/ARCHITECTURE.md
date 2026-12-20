# WrongTurn architecture

**Milestone 06.** The React [map editor](MAP_EDITOR.md) and [live simulation](SIMULATION_ENGINE.md) use the same [navigation engine](NAVIGATION_ENGINE.md). Everything runs locally. The worker, printable reports and repair modules below remain proposals. See the [decision records](DECISIONS.md) and [graph contract](GRAPH_MODEL.md).

## Engine boundary today

Callers pass untrusted map data through `validateGraph`, `createGraph` or `parseGraphJson`. Only a successful graph result is ready to query. The map is the editable document. The graph is a detached, read-only, JSON-compatible snapshot with sorted outgoing arcs, node and corridor lookups, and instructions indexed by destination and placement. Rebuild it after an edit.

```mermaid
flowchart LR
    Raw[Map data] --> Check[Validate and index]
    Check --> Issues[Structural issues]
    Check --> Physical[Nodes and corridors]
    Check --> Signs[Posted instructions]
    Physical --> BFS[Reachability]
    Physical --> Shortest[Dijkstra]
    Physical --> Walk[Follow signs]
    Signs --> Walk
    Shortest --> Compare[Route analysis]
    Walk --> Compare
```

The walk and shortest-path modules operate independently. They share direction and eligibility rules. Analysis compares their separate results for the same snapshot, destination and profile. The public entry point is `src/engine/index.ts`. Local maps, sets and the heap stay inside their operations. No DOM, UI store, browser timer, network or renderer is involved.

## Current editing path

1. `src/editor/store.ts` applies a command to an immutable project containing one domain map. Validate references and numerical bounds before committing. Partially built drafts may lack an entrance or destination. Undo and redo restore snapshots. Replacing a project resets history and selection.
2. `src/editor/analysis.ts` calls `createGraph` on a committed map, then `analyzeRoute` for each entrance and required profile. A failed graph construction yields structural issues and no route metrics. The selected report supplies overlay IDs, including exact loop members. The inspector reads outgoing arcs and uses `traversable` for availability.
3. `src/editor/adapter.ts` projects domain entities, selected IDs and the active report into controlled React Flow elements. `Canvas.tsx` owns the temporary drag positions. React Flow owns the viewport. Only a completed drag changes the project. Pixel coordinates never set corridor lengths.
4. `src/editor/files.ts` validates versioned imports before replacement. A debounced local snapshot may include an incomplete draft. Public downloads require a structurally valid map. Navigation failures are valid test inputs.

## Current simulation path

```mermaid
flowchart LR
    Editor[React Flow and Zustand] -->|Validated map| Input[Frozen snapshot and configuration]
    Input --> Routes[Cached analysis by entrance and profile]
    Input --> Visitors[Seeded visitor assignments]
    Routes --> Clock[Terminal schedule and physical progress]
    Visitors --> Clock
    Browser[Playback controller] -->|Elapsed seconds| Clock
    Clock -->|Frame| View[Canvas 2D]
    Editor -->|Geometry and viewport| View
    Clock -->|Throttled updates| UI[Statistics, events and inspection]
    Clock -->|Completed run| Output[Local JSON export]
```

1. **Start.** The toolbar opens a lazy-loaded workspace. The editor store retains the map and history. The simulation has no editing commands. A late file read is ignored when its editor input has unmounted. Validation reports an incomplete draft without mutating it.
2. **Compute.** `src/engine/simulation/` uses ordinary TypeScript. Each visitor references a shared journey. The sign-following trace determines motion. Dijkstra supplies a comparison for the same profile. Absolute cumulative distances let one update cross many corridors and stop at the exact scheduled terminal tick. No browser APIs enter these decisions.
3. **Present.** `src/features/simulation/usePlayback.ts` schedules one animation callback while visible and running. The render subscriber receives current frames. React receives a summary snapshot about every 100 ms plus state transitions. `src/editor/geometry.ts` supplies the quadratic used by the SVG and the Canvas 2D layer. Hit tests use the actual painted screen coordinates. A keyboard-accessible list provides the same selection.
4. **Finish.** A snapshot, configuration, summary and failure records can be downloaded at completion. Reset discards runtime progress. Exiting unmounts the renderer and returns to the original project. The local draft never contains visitor state.

See [ADR-010](DECISIONS.md#adr-010--event-based-simulation-and-canvas-2d) and [local measurements](../evidence/SIMULATION_VERIFICATION.md) for the renderer and threading choice.

## Proposed layout

Create a directory only when its first working slice needs it.

```text
src/
  engine/       map types, invariants, distances, walks, simulation, chaos, repair
  worker/       message types, scheduling, cancellation and run isolation
  state/        scenario edits, selection, revision and result acceptance
  editor/       React Flow adapters, keyboard controls and property forms
  features/simulation/  playback, panels, Canvas 2D scene and viewport projection
  reports/      printable signs, audits and volunteer sheets
  io/           JSON parsing, version checks and local file handling
  app/          React composition, workflow controls and accessible summaries
tests/
  fixtures/     small synthetic maps, expected traces and replay inputs
  e2e/          Playwright journeys
.github/workflows/   change checks and scheduled cases
```

Keep unit tests near the domain modules. Keep an independent small-case oracle in test code. Avoid creating a package per algorithm. Vite will bundle the client and worker. Strict TypeScript applies at both boundaries. Tailwind CSS handles layout and visible interaction states.

## Responsibility and state ownership

| Owner | Authoritative data | Boundary |
| --- | --- | --- |
| Domain engine | Rules for maps, routes, seeds, ticks and repairs | Pure calculations or state transitions over explicit input. No UI types, browser clocks, files or worker globals. |
| Editor store | Current map, history and transient editor selections | Convert editor actions into validated domain edits. Keep one canonical map. Derive React Flow nodes and edges from it. |
| Local I/O | Untrusted files and serialization | Check size and shape before constructing a map. Validate domain invariants before atomic replacement. Keep the optional image local and release its object URL when replaced. |
| Simulation workspace | Per-run configuration, frame stream and selected visitor | Publish sampled views and clean up animation, visibility and input listeners on exit. |
| Worker adapter (planned) | Private snapshot, job ID, tick counter and current visitor state | Batch compute work, honor cancellation, send compact frames and structured results. Never edit the working map. |
| Presentation | Viewport, focus, animation interpolation and human-readable explanations | Keep per-frame positions outside React state. Offer keyboard forms for placement, movement and connections as well as dragging. |
| Reports (planned) | A fixed export input | Compose a PDF from the same accepted audit, original map and proposed changes shown on screen. Avoid running a second solver during export. |

**Drafts and complete maps.** Allow an empty editor draft and show what is missing. Enforce valid references as users connect nodes. Require an entrance, a selected destination and the remaining [map invariants](GRAPH_MODEL.md#map-and-invariants) before running, repairing or exporting. Missing signs and blocked routes remain diagnosable. Warn about unsaved edits before replacing a draft or leaving the page.

Do not mirror the full visitor array into Zustand on each tick. Keep aggregate counts and selected traces available at a lower update rate. Use a bounded live status region for meaningful changes such as pause, completion and detected issues. Avoid announcing individual frames.

## Proposed worker workflow for future repair jobs

```mermaid
sequenceDiagram
    participant UI as Editor
    participant S as Scenario store
    participant W as Worker
    participant E as Engine
    UI->>S: Commit a validated edit
    S->>S: Invalidate prior results and advance generation
    S->>W: Start job with snapshot and run settings
    W->>E: Index map and audit all departures
    E-->>W: Distances and signed traces
    W-->>S: Audit with generation and job ID
    loop While playing
        W->>E: Advance fixed logical ticks
        E-->>W: Visitor state changes
        W-->>UI: Tagged frame for overlay
    end
    UI->>S: Request repair of current scenario
    S->>W: Pause playback and search on snapshot
    W->>E: Search then independently replay and check order
    E-->>W: Plan or explicit failure
    W-->>S: Tagged result
    S->>S: Accept only a matching current job
    S-->>UI: Enable eligible exports
```

1. **Edit.** Validate each edit against the draft rules. A committed map change, including a destination switch or a chaos edit, increments the saved map's revision, advances a local generation and clears dependent results. An import preserves its file revision but always advances the local generation. Pan, zoom and selection do not change the map.
2. **Run.** Send a structured-clone snapshot with generation, unique job ID, settings and engine version. Check both identifiers on every response, including frames, errors and completion. A reset or restart replaces the job ID. Retain results only for matching inputs.
3. **Play.** If future measurements justify moving simulation to a worker, preserve the event clock and tagged immutable inputs. The UI can skip frames without changing the route decisions or final outcomes.
4. **Search.** Pause the simulation before a repair to avoid competing jobs. Yield between bounded batches so cancellation messages can be processed. On failure or cancellation keep the map editable and discard partial recommendations. Restart a failed worker from the retained input only on request.
5. **Export or apply.** Present original and proposed routes side by side. Capture the current input and checked plan together for export. Confirm the input still matches before offering the download. Applying the plan creates one new revision, invalidates the old advice and triggers a fresh audit. Allow export of the current audit even when no repair exists.

## Algorithm choices

| Problem | First choice | Trade-off |
| --- | --- | --- |
| Physical reachability | Forward BFS, or one reverse BFS for all unreachable entrances | Reverse only eligible directed arcs. Preserve parallel corridors by ID. |
| Weighted baseline | Forward Dijkstra per route with a binary min-heap | Returns an ordered witness. A future bulk audit could share a distance table by searching reversed arcs per profile. |
| Signed behavior | Direct walk with a first-visit index | Gives an actionable cycle witness. Only deterministic, memoryless directions support this proof. |
| Crowd | Balanced entrances, seeded assignments and a physical event clock | Repeats the same local rules for many visitors. Crowd density is illustrative and cannot establish throughput. |
| Exact repair | Subsets by increasing flip count through 12 reversible signs | Auditable lower-cost elimination. Cost grows exponentially. Keep physical distances outside the candidate loop. |
| Larger maps | Deterministic limited search on singles and pairs | Easy to bound and explain. Can miss feasible plans. Show the heuristic label and limit. |
| Installation | Order by remaining hops on final routes and replay every prefix | Exploits one outgoing direction per location. Retest the argument if profiles can use different signs. |

The [graph model](GRAPH_MODEL.md#repair-objective-and-search) defines feasibility, tie-breaking, proof conditions, the independent verifier and failure statuses. Keep the direct verifier simple. Introduce memoization in candidate scoring only when the direct implementation has an oracle and profiling justifies it.

## Performance and verification strategy

- Profile indexed graph construction, route caching, logical advance, marker drawing and interaction separately. Measure serialization and repair when introducing worker jobs. The proposed [measurement protocol](PRODUCT_REQUIREMENTS.md#proposed-success-measures) includes a reference fixture and control latency.
- Keep graph construction and route search outside drawing. If using a worker later, send only visitor IDs, progress and statuses. Retain the newest drawable frame under load. Consider transferable buffers only if copying is a measured bottleneck. Do not add a worker pool before measuring cancellation and responsiveness.
- Keep immutable job inputs and bounded histories. Limit import bytes, graph counts and image dimensions before expensive processing. Select and document concrete limits from device trials before release.
- Separate Node engine tests from jsdom component tests. The engine suite checks seeded small graphs against an independent Bellman–Ford reference and stresses long walks. Playwright verifies editing, playback, inspection and local exports. Add worker and repair journeys when those modules exist.
- GitHub Actions runs both Vitest projects on changes. Keep the [engine benchmark](../tests/benchmark.engine.ts) separate from CI pass criteria. Scheduled simulation testing and deployment remain planned.

## Five largest engineering risks

This is a design assessment. Likelihood and impact have not been measured.

| Priority | Failure and consequence | Earliest meaningful check and mitigation |
| --- | --- | --- |
| 1 | **Wrong routing assumptions.** Real signs may depend on the approach direction or be unreadable from one side. A single-successor audit could give false confidence. | Ask organizers to reconstruct a turn. Walk the worked routes from both gates. Expose the assumption, review map-relative arrows on site and flag unsupported situations. |
| 2 | **False repair guarantees.** Shared bugs in scoring and replay could approve a nonminimal plan or create a loop during installation. | Compare tiny maps with an independent oracle. Mutate valid plans, replay all prefixes and withhold instructions on disagreement. |
| 3 | **Stale or irreproducible output.** An edit, reset or late frame could combine two scenarios in one field sheet. | Test out-of-order replies and identical revision imports. Bind results to input generation and job, capture seeds and keep export inputs frozen. |
| 4 | **Unresponsive editor or drift.** Search batches, visitor copies or a misaligned overlay could make the 500-visitor view unusable. | Prototype cancellation, zoom and pan early. Measure the full 12-sign case separately from animation and cut drawing frequency first. |
| 5 | **Solo delivery scope.** Combining a graph editor, simulation, solver, accessible forms, PDFs and automation leaves little integration time. | Gate each week on a usable slice. Keep the fixture working end to end, defer cosmetic polish and deeper heuristic search, and protect the release buffer. |

The main simplification is to audit deterministic paths independently of animated attendance. If interviews contradict the local sign model, revisit that choice before extending the renderer or optimizing search.
