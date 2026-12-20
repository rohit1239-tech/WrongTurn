# WrongTurn architecture

**Milestone 05.** The React [map editor](MAP_EDITOR.md) calls the [navigation engine](NAVIGATION_ENGINE.md) in the browser. The worker, simulation, printable reports and repair modules below remain planned. See the [decision records](DECISIONS.md) and [graph contract](GRAPH_MODEL.md).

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

## Planned system boundary

Use one static client, one in-memory editor store and one compute worker to start. Keep navigation rules inside a plain TypeScript module that can run in a test process or a worker. No server receives venue data.

```mermaid
flowchart LR
    User[Organizer] --> Editor[React and React Flow]
    Editor -->|Edit commands| Store[Zustand scenario]
    Store -->|Map and selections| Editor
    Files[Local JSON] -->|Checked import| Store
    Store -->|Map export| Files
    Store -->|Frozen request| Worker[TypeScript Web Worker]
    Worker --> Engine[Navigation engine]
    Engine --> Worker
    Worker -->|Progress and results| Store
    Worker -->|Tagged visitor frames| View[PixiJS overlay]
    Store -->|Viewport and controls| View
    Store -->|Current audit and verified plan| Kit[pdf-lib documents]
```

The editor and overlay share a world-to-screen transform. React Flow owns pan, zoom and node interaction. PixiJS draws visitors in a pointer-transparent layer. A text view exposes the same route results without requiring the canvas.

## Proposed layout

Create a directory only when its first working slice needs it.

```text
src/
  engine/       map types, invariants, distances, walks, simulation, chaos, repair
  worker/       message types, scheduling, cancellation and run isolation
  state/        scenario edits, selection, revision and result acceptance
  editor/       React Flow adapters, keyboard controls and property forms
  crowd/        PixiJS scene, viewport transform and interpolation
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
| Editor store | Current map, transient selections, active request, run settings and accepted summaries | Convert editor actions into validated domain edits. Keep one canonical map. Derive React Flow nodes and edges from it. |
| Local I/O | Untrusted files and serialization | Check size and shape before constructing a map. Validate domain invariants before atomic replacement. Keep the optional image local and release its object URL when replaced. |
| Worker adapter | Private snapshot, job ID, tick counter and current visitor state | Batch compute work, honor cancellation, send compact frames and structured results. Never edit the working map. |
| Presentation | Viewport, focus, animation interpolation and human-readable explanations | Keep per-frame positions outside React state. Offer keyboard forms for placement, movement and connections as well as dragging. |
| Reports | A fixed export input | Compose a PDF from the same accepted audit, original map and proposed changes shown on screen. Avoid running a second solver during export. |

**Drafts and complete maps.** Allow an empty editor draft and show what is missing. Enforce valid references as users connect nodes. Require an entrance, a selected destination and the remaining [map invariants](GRAPH_MODEL.md#map-and-invariants) before running, repairing or exporting. Missing signs and blocked routes remain diagnosable. Warn about unsaved edits before replacing a draft or leaving the page.

Do not mirror the full visitor array into Zustand on each tick. Keep aggregate counts and selected traces available at a lower update rate. Use a bounded live status region for meaningful changes such as pause, completion and detected issues. Avoid announcing individual frames.

## A run from edit to export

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
3. **Play.** The worker advances fixed logical ticks. Draw between snapshots without feeding rendering time into the engine. Pause at a tick boundary and acknowledge the final tick. Reset rebuilds from the initial snapshot and seeds. Faster playback may skip drawings, never decisions.
4. **Search.** Pause the simulation before a repair to avoid competing jobs. Yield between bounded batches so cancellation messages can be processed. On failure or cancellation keep the map editable and discard partial recommendations. Restart a failed worker from the retained input only on request.
5. **Export or apply.** Present original and proposed routes side by side. Capture the current input and checked plan together for export. Confirm the input still matches before offering the download. Applying the plan creates one new revision, invalidates the old advice and triggers a fresh audit. Allow export of the current audit even when no repair exists.

## Algorithm choices

| Problem | First choice | Trade-off |
| --- | --- | --- |
| Physical reachability | Forward BFS, or one reverse BFS for all unreachable entrances | Reverse only eligible directed arcs. Preserve parallel corridors by ID. |
| Weighted baseline | Forward Dijkstra per route with a binary min-heap | Returns an ordered witness. A future bulk audit could share a distance table by searching reversed arcs per profile. |
| Signed behavior | Direct walk with a first-visit index | Gives an actionable cycle witness. Only deterministic, memoryless directions support this proof. |
| Crowd | Seeded starts and spawn ticks, fixed progress, independent visitors | Repeats the same local rules for many visitors. Crowd density is illustrative and cannot establish throughput. |
| Exact repair | Subsets by increasing flip count through 12 reversible signs | Auditable lower-cost elimination. Cost grows exponentially. Keep physical distances outside the candidate loop. |
| Larger maps | Deterministic limited search on singles and pairs | Easy to bound and explain. Can miss feasible plans. Show the heuristic label and limit. |
| Installation | Order by remaining hops on final routes and replay every prefix | Exploits one outgoing direction per location. Retest the argument if profiles can use different signs. |

The [graph model](GRAPH_MODEL.md#repair-objective-and-search) defines feasibility, tie-breaking, proof conditions, the independent verifier and failure statuses. Keep the direct verifier simple. Introduce memoization in candidate scoring only when the direct implementation has an oracle and profiling justifies it.

## Performance and verification strategy

- Begin with indexed adjacency and a single worker. Separate timing for serialization, logical ticks, repair, frame delivery and painting. The proposed [measurement protocol](PRODUCT_REQUIREMENTS.md#proposed-success-measures) includes a reference fixture and control latency.
- Reuse sprites and send just visitor IDs, positions or edge progress and statuses. Retain the newest drawable frame under load. Consider transferable buffers only if copying is a measured bottleneck. Do not add a worker pool before measuring cancellation and responsiveness.
- Keep immutable job inputs and bounded histories. Limit import bytes, graph counts and image dimensions before expensive processing. Select and document concrete limits from device trials before release.
- Separate Node engine tests from jsdom component tests. The engine suite checks seeded small graphs against an independent Bellman–Ford reference and stresses long walks. Playwright currently verifies the workspace. Add worker, edit, repair and export journeys when those modules exist.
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
