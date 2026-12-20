# Architecture decisions

The initial decisions describe the proposed MVP. Subsequent records identify adopted choices and superseded assumptions. Preserve the original rationale when changing direction.

## ADR-001 — Static browser client

**Context.** Organizers should be able to try a map without creating an account or uploading a venue layout.

**Choice.** Use a Vite-built static application, initially hosted on Vercel, with explicit local JSON import and export. Keep the floor-plan image in memory and outside the map file. No backend, sign-in or runtime AI service.

**Alternatives.** A server-backed project store would enable collaboration. A desktop app would offer richer filesystem integration. Both increase the delivery and privacy burden for the first release.

**Consequence.** Edits can be lost on reload. Explain the save boundary and warn about unsaved changes. Revisit persistence if local file exchange prevents actual adoption.

## ADR-002 — Typed, controlled map editor

**Context.** Users need an editable node graph with forms for real-world attributes.

**Choice.** Use React, strict TypeScript, Tailwind CSS, React Flow (`@xyflow/react`) and Zustand. Store the domain map once and derive display nodes and edges. Keep keyboard forms and readable summaries alongside direct manipulation.

**Alternatives.** A custom canvas editor needs its own hit testing and interaction model. Component state alone would be simpler for an early form, but editor, controls and report previews need a shared scenario.

**Consequence.** The adapter must translate UI actions into safe domain edits. If the form and canvas can disagree, fix ownership before adding store layers. Measure interaction at the target map size.

## ADR-003 — Physical graph and separate sign policy

**Updated 2026-12-20.** ADR-008 supersedes the undirected-only assumption and defines the implemented sign format.

**Context.** A reachable destination can still be impossible to find using the posted directions.

**Choice.** Use positive-length undirected corridors and a single destination-specific successor per signed node. Compute physical baselines with Dijkstra's algorithm. Walk instructions with repeat detection. Adopt a provisional 1.5× detour limit and check step-free travel separately when required.

**Alternatives.** Shortest-route visitors hide signage mistakes. A probabilistic or approach-dependent model could capture uncertainty but would need additional evidence and different loop semantics.

**Consequence.** Exact route checks are explainable. Interview participants about ambiguous decisions, one-way circulation and acceptable detours before treating these assumptions as settled.

## ADR-004 — Reproducible worker simulation

**Superseded for crowd playback by [ADR-010](#adr-010--event-based-simulation-and-canvas-2d).**

**Context.** Changing playback speed or dragging the viewport must not alter which visitors get stuck.

**Choice.** Run plain TypeScript engine transitions in a single Web Worker using fixed ticks, versioned seeds and tagged snapshots. Render positions with a PixiJS overlay. Pause playback for repair searches.

**Alternatives.** Main-thread frame updates reduce messaging but tie expensive work to interaction. A second worker, shared memory or a physics engine adds coordination cost before profiling.

**Consequence.** Serialization and viewport alignment become test obligations. Check replay under different playback rates, pan and zoom. Revisit batching or rendering only after recording timing data.

## ADR-005 — Bounded flip repair with explicit guarantees

**Context.** A volunteer team needs a small, defensible set of changes and a usable installation sequence.

**Choice.** Count flipped active signs. Enumerate subsets by size through 12 reversible signs. Above that, use a bounded heuristic. Reconstruct each proposed plan, independently replay every route, order changes from the destination outward and check each intermediate state.

**Alternatives.** A greedy solver alone cannot justify a minimum. A general optimization solver would add complexity to model a small binary search. Enumerating every installation permutation would waste the single-successor structure.

**Consequence.** The guarantee covers only the configured choices and current constraints. Removing or adding signs is manual. Revisit the objective if interviews establish very different costs by location or a need for uninterrupted operation.

## ADR-006 — Local printable field documents

**Context.** Printed directions and the installer's copy must correspond to the checked scenario.

**Choice.** Generate PDFs in the browser with pdf-lib from a frozen map, audit and verified plan. Include a map reference and orientation cue. Require physical confirmation of arrow direction.

**Alternatives.** Browser print styles simplify a first mockup but make page breaks and repeated sign layouts harder to control. A remote renderer would receive venue data.

**Consequence.** Test clipping, long labels, supported glyphs, page breaks and orientation on paper. Flag unsupported labels before producing misleading output. Keep the on-screen text version usable without PDF access.

## ADR-007 — Layered verification and review

**Context.** A visually convincing animation can hide an incorrect route or an unjustified repair claim.

**Choice.** Plan Vitest for domain and contract checks, Playwright for browser journeys, ESLint and Prettier for consistency, and GitHub Actions for change checks and scheduled seeded testing. Use actual Codex reviews and a small reusable failure-replay skill to support investigation.

**Alternatives.** Browser-only testing is expensive for exhaustive cases. Unit tests alone cannot establish keyboard usability, worker cancellation or the exported user journey. Manual-only reviews leave random regressions difficult to reproduce.

**Consequence.** Keep randomized jobs bounded, preserve seeds and sanitized inputs, and separate tool suggestions from verified fixes. If a check is flaky, record the failure and isolate its cause before relying on it as a gate.

## ADR-008 — Corridor-specific routing and deterministic verification

**Accepted 2026-12-20 · Milestone 04.** The proposed neighbor-based format cannot distinguish a short stairway from a longer accessible ramp joining the same nodes. A one-way corridor permits departure only from its source.

**Choice.** Implement the first schema with explicit corridor direction, positive fractional metres and outgoing corridor IDs for current and alternate instructions. Standard and step-free visitors read the same signs. Require a sign to move even at a sole exit. Without a sign, the previous node only distinguishes an onward choice from a dead end.

**Alternatives.** Automatically choosing a lone corridor would mask absent signs. Picking the cheapest parallel link would give the visitor information the posted sign does not convey. A reverse distance table could accelerate many queries but a forward heap search gives a direct route witness with simple tie rules today.

**Consequence.** A repeated signed node proves a cycle for a fixed snapshot, destination and profile. If an approach later changes the selected exit, expand the cycle key and revisit the installation proof. The old planning JSON requires explicit directions and corridor references. No released file format predates this schema.

**Evidence.** The [engine verification record](../evidence/ENGINE_VERIFICATION.md) covers the four-node regression, worked exhibition, large walks and seeded oracle comparisons.

## ADR-009 — Editable drafts and live route verification

**Accepted 2026-12-20 · Milestone 05.** An organizer needs to build a map incrementally and deliberately reproduce bad directions. A blocked exit can still have a sign pointing to it.

**Choice.** Keep the schema v1 navigation map in a single Zustand project. Derive React Flow elements, engine snapshots and diagnostics. Buffer drag positions locally and commit one history entry on release. Keep 50 undo steps. Project the canvas vertically on narrow portrait screens and invert the transform for edits.

Validate structural constraints on edits. Allow missing entrance and destination fields only while drafting. Offer actual outgoing arcs including closures, and show profile eligibility separately. Reject a one-way change that would invalidate an existing instruction. Confirm deletion and remove dependent references in one transaction.

**Alternatives.** Keeping editable React Flow arrays alongside a separate graph would require synchronized writes and conflict handling. Recomputing distances from drawing coordinates would change the physical baseline whenever a node moved. Automatically redirecting signs would conceal the failures that the product should expose.

**Consequence.** Complete maps can contain loops, missing signs and blocked instructions. Local storage holds one versioned draft and export is an explicit portable snapshot. Synchronous analysis is bounded by editor input limits. Future larger maps need profiling before moving analysis to a worker.

**Evidence.** See the [editor verification record](../evidence/EDITOR_VERIFICATION.md).

## ADR-010 — Event-based simulation and Canvas 2D

**Accepted 2026-12-20 · Milestone 06.** Visitors follow static signs independently. Drawing speed, map scale and playback controls must leave the witnessed routes and collective walking impact reproducible.

**Choice.** Freeze a validated map for a run. Cache the existing navigation analysis for each sampled entrance and profile. Generate independent visitor assignments from versioned seed streams, order terminal events by integer time and ID, and sample physical progress from cumulative signed distances. Stop at the first witnessed failure. Summaries consume completed journeys and keep failed distances separate.

Use a pointer-transparent Canvas 2D overlay on the React Flow workspace. Share the SVG curve and viewport, draw markers outside the component tree and publish throttled statistics. Keep the event clock independent of the animation callback. Cancel playback resources on exit and retain the editable project in Zustand.

**Alternatives.** PixiJS could batch sprites with a GPU renderer. It would add a dependency, a separate renderer lifecycle and device considerations. Canvas 2D handled the measured 500-visitor scenes with no extra dependency. PixiJS was evaluated as a design option only. A worker could help expensive searches, but the measured preparation and per-frame work here did not justify a second scheduling and serialization boundary. Fixed movement steps would add iteration and rounding across long frames. The signed trace already supplies a finite schedule.

**Consequence.** Precomputation depends on fixed signs, physical distances and independent walking speeds. A map change requires a fresh run. Collision avoidance, crowd pressure, queue capacity and certified pedestrian safety modelling are outside this model. Revisit the architecture if interactions between visitors or slower-device profiles change these assumptions.

**Evidence.** [Engine contract](SIMULATION_ENGINE.md) and [local verification](../evidence/SIMULATION_VERIFICATION.md), including separate Node and headless browser timings.
