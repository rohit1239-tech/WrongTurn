# Thirty-day solo roadmap

Day numbers refer to proposed competition days. Record actual work and any changes of scope in the [daily log](../evidence/DEVELOPMENT_LOG.md). Each day has one primary output and a small check that can be repeated later. Review, testing and documentation continue throughout.

## First implementation milestone

**After planning, make the [worked map](GRAPH_MODEL.md#worked-map) executable as a domain test.** Start with strict TypeScript and a minimal Vitest setup. Define and validate the map types, load the fixture and walk one entrance at a time. Check both profiles, the blocked result, a missing sign, the loop after flipping only sA and arrival after both flips. Assert the exact paths and distances. No UI, worker or solver is needed for this milestone.

This gives later work a stable reference and separates mistakes in route semantics from drawing bugs. Days 3–4 cover the milestone. First verify the toolchain in the actual repository and document only commands that worked.

## Days 1–7 · Establish the model

| Day | Stage | Small deliverable | Depends on | Exit check |
| --- | --- | --- | --- | --- |
| 1 | Understand | Frame the problem and prepare a recent-event interview script. | Product brief | Separate known constraints from hypotheses. Identify what would disprove the model. |
| 2 | Plan | Agree on scope, example map, constraints, risks and evidence method. | 1 | Trace all four sign configurations on paper. Record open questions and any real feedback separately. |
| 3 | Build | Set up minimal domain tooling, map types, fixture and import invariants. | 2 | Accept the example and reject a dangling reference, duplicate sign source and invalid length. Record actual commands. |
| 4 | Test | Implement signed walking with path witnesses. | 3 | Meet the first milestone above. Add a case where a physical path exists without a sign. |
| 5 | Build | Add physical baselines by profile and the route audit. | 4 | Check the 18 m and 12 m baselines, a step-only shortcut, disconnection and detour equality versus excess. |
| 6 | Test | Create a small independent reference suite and deterministic case ordering. | 5 | Compare hand-labeled cases, including inactive destinations, tied routes and a disconnected cycle. Save any disagreement. |
| 7 | Automate | Add type, lint, format and domain checks to change-based CI. | 3–6 | Verify locally and inspect a real workflow run when a repository is connected. Record any unverified remote step. |

**Gate A.** The audit explains the difference between an available physical route and a blocked signed route. If this fails, postpone UI work and correct the contract.

## Days 8–14 · Make the audit usable

| Day | Stage | Small deliverable | Depends on | Exit check |
| --- | --- | --- | --- | --- |
| 8 | Build | Create the React/Vite shell, store and read-only React Flow view. | A | Display the fixture and match every displayed ID to the source map. |
| 9 | Build | Support node and corridor editing with labeled keyboard forms. | 8 | Draw the example's physical layout from a blank draft. Move a node without changing route length. Reject a duplicate corridor. |
| 10 | Build | Add signs, closures, profile and destination controls. | 9 | Reproduce the four example states and prevent dangling options after deletion. |
| 11 | Build | Add JSON round-trip and local image controls. | 10 | Reopen an edited map. A bad file leaves it intact. Verify image positioning and exclusion from export. |
| 12 | Build | Connect the audit panel and highlight failed paths. | 5, 10 | Select each entrance by keyboard. Match text, highlighted location and expected diagnosis. |
| 13 | Test | Add a Playwright journey for editing, blocking, auditing and saving. | 11–12 | Reproduce a closure and reopen the same failed scenario through the UI. |
| 14 | Review | Request a Codex review of domain and editor boundaries. Revisit assumptions with available participants. | 13 | Triage findings, reproduce actionable issues and log actual evidence or gaps. |

**Gate B.** A user can draw, break, explain and recover a map without animation. Prioritize the accessible forms and trace over decorative editor work.

## Days 15–21 · Simulate and solve

**Milestone 06 update.** The original day 15–17 implementation ideas below are retained for traceability. [ADR-010](DECISIONS.md#adr-010--event-based-simulation-and-canvas-2d) records the implemented event clock and Canvas 2D layer. A worker and PixiJS remain optional if future measurements justify them. See the [verification record](../evidence/SIMULATION_VERIFICATION.md).

| Day | Stage | Small deliverable | Depends on | Exit check |
| --- | --- | --- | --- | --- |
| 15 | Build | Add seeded starts, spawn ticks and independent visitor state. | A | Repeat a seed and compare visitor IDs, starts, traces and final status against direct walks. |
| 16 | Build | Introduce worker jobs, pause, reset, speed and cancellation. | 15, B | Inject a late message after reset or reimport. Ignore it. Compare outcomes across speeds. |
| 17 | Build | Draw the crowd with PixiJS and display text counts. | 16 | Pan and zoom without positional drift. Check pause and reduced motion. Capture an initial 500-visitor profile. |
| 18 | Build | Implement exact flip enumeration and explicit search outcomes. | A, 16 | Check the example minimum, zero flips, no feasible subset, interruption and the 12-sign boundary. |
| 19 | Test | Implement independent replay and a separate tiny-map exhaustive oracle. | 18 | Compare costs and feasibility. Feed an altered plan to the verifier and require rejection. |
| 20 | Build | Add downstream-first installation order and prefix replay. | 19 | Detect the loop in the wrong order. Verify sB then sA and record the temporary stop at A. |
| 21 | Review | Add bounded larger-case search and request a Codex review of the solver and plan preview. | 20 | A case with 13 active reversible signs never claims optimality. An edit clears the preview. Record actual review findings. |

**Gate C.** Only current, independently verified plans can appear as recommendations. A correct failure report is preferable to an unsupported answer. Keep the heuristic small if time is tight.

## Days 22–30 · Rehearse and deliver

| Day | Stage | Small deliverable | Depends on | Exit check |
| --- | --- | --- | --- | --- |
| 22 | Build | Add manual and seeded chaos edits with restore and replay. | B, 15 | Exercise all four action types, no eligible targets and replay from a clean snapshot. |
| 23 | Build | Produce printable directions and a current-state audit. | B, 21 | Inspect a printed page for direction, orientation, clipping and identifiers. A failed map can still produce an audit. |
| 24 | Build | Generate the ordered volunteer sheet and enable explicit plan application. | C, 23 | Trace each line to the preview. Apply once and audit again. Block stale applications and exports. |
| 25 | Automate | Schedule bounded random cases and draft a reusable Codex replay skill. | 7, 19, 22 | Exercise recovery with a deliberately failing test fixture clearly labeled as a drill. Replay it from saved inputs. Check actual workflow status separately. |
| 26 | Test | Run the full journey, seed suite and performance protocol. | 17, 21–25 | Record actual counts, timing, machine, browser, failures and missing trials against the [targets](PRODUCT_REQUIREMENTS.md#proposed-success-measures). |
| 27 | Review | Check keyboard and screen reader use, conduct any available usability sessions and request final Codex review. | 26 | Triage by impact, verify fixes and explicitly list unevaluated goals. |
| 28 | Document | Prepare the user walkthrough, limitations, setup and contributor instructions. | 27 | Follow the guide in a clean environment. Match feature status and command claims to evidence. Confirm licensing choice before public distribution. |
| 29 | Ship | Build a candidate and prepare a Vercel preview with a synthetic demo. | 28 | Smoke-check load, refresh, worker, file round-trip and PDFs at the preview. Keep a rollback reference. |
| 30 | Ship | Reserve a buffer for blockers, final checks, release and competition evidence. | 29 | Verify the intended release and evidence links. Record the actual release state and remaining limitations. |

## Scope and release decisions

- Revisit the sign model after early interviews. Approach-dependent arrows would change the state space and proof. Document the constraint before extending the editor.
- If timing slips, reduce animation detail, template variety and heuristic breadth first. Protect map round-trip, route explanations, independent verification and accessible controls.
- If the 500-visitor or search target is missed, preserve the measurement, identify the limiting stage and state the observed envelope. Never substitute an animation for exhaustive route checks.
- Treat incorrect field directions, unverified advice, lost maps or unreproducible route results as release blockers. Use day 30 for correction or report the candidate as unreleased.

See the [five engineering risks](ARCHITECTURE.md#five-largest-engineering-risks) and the [competition evidence guide](../evidence/README.md) for the review and delivery handoff.
