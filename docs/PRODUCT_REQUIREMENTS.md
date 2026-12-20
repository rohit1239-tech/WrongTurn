# Product requirements

**Planning draft · WrongTurn MVP**

All requirements describe intended behavior. The personas, thresholds and usability goals need validation. See the [research plan](USER_RESEARCH.md) and [graph contract](GRAPH_MODEL.md).

## Problem and outcome

A visitor arriving through a side entrance may follow a perfectly legible sequence of arrows back to the same junction. Closing a corridor after signs are installed can invalidate several routes at once. An organizer needs to find affected entrances, distinguish a physical blockage from a signage error, and tell volunteers what to change in what order.

The desired outcome is a repeatable pre-opening check with a trace for each route and a field sheet tied to the checked map. A failed check should still be useful when no sign change can fix the problem.

## People and jobs

Target users are event organizers, campus teams, exhibition managers and on-site volunteers. Visitors are the people affected by the plan. These proposed personas are **hypotheses**, with no interview evidence yet.

| Hypothetical persona | User story | Decision supported |
| --- | --- | --- |
| Campus event lead | As a lead, I want to draw the important turns over my floor plan so that I can check each gate before registration. | Which routes need a walk-through? |
| Exhibition operations coordinator | As a coordinator, I want to block an aisle and replay the same crowd so that I can see what the closure changes. | Can signs restore access, or must the layout change? |
| Volunteer captain | As a captain, I want the old direction, new direction and installation order at each location so that I can assign unambiguous work. | Where should the team start? |
| First-time student visitor | As a visitor, I want to be able to follow signs from my entrance without knowing the building. | Where would I stop or double back? |
| Campus access coordinator | As a coordinator, I want to check a step-free route separately so that stairs cannot silently count as a usable connection. | Which routes require an alternative? |

## MVP boundary

One floor, one active destination at a time, any number of configured entrances within a small or medium map, and one instruction per location and destination. An organizer may switch between saved destinations. Standard travel is always checked. Step-free travel can be required in addition. Visitors follow the same signs for both profiles.

The repair action is flipping an existing reversible sign between its two configured directions. Adding signs, changing fixed directions, changing corridors and redefining the destination require manual editing. The exact search limit is 12 active reversible signs. Larger searches must disclose their limits.

## Functional requirements and acceptance

Each row defines a planned acceptance check. The [worked example](GRAPH_MODEL.md#worked-map) supplies the common two-entrance case.

| ID | Requirement | Acceptance check |
| --- | --- | --- |
| F01 | Edit a map | Start an empty draft. Create, label, move and remove nodes. Connect them with corridors and set lengths, closures and step-free eligibility. Moving a node preserves lengths and sign targets. Confirm affected references before deletion. Explain missing prerequisites before running an incomplete draft. |
| F02 | Configure signs and destinations | Assign one outgoing corridor or a reversible pair by corridor ID. Distinguish parallel corridors and reject incoming-only directions. Switching the active destination uses only that destination's signs. |
| F03 | Use an optional background | Load, position, scale and remove a local floor-plan image. With no image, editing and validation still work. Exported map JSON excludes image content and local paths. |
| F04 | Save and recover work | Export a versioned JSON map and reimport it with equivalent topology, coordinates, signs, closures and settings. Explain invalid input without replacing the open map. |
| F05 | Simulate individual visitors | Select a seed and count. Play, pause, resume, change speed and reset. A missing sign stops a visitor even when a short physical route exists. Paused state stays fixed and reset reproduces the original run. |
| F06 | Audit all required routes | Show a result per entrance and required profile even when no simulated visitor samples it. Report physical disconnection, missing instruction, blocked direction, access restriction, loop witness and excessive detour on targeted fixtures. |
| F07 | Repair and explain | On the worked map return the two necessary flips. Report change count, scope, search status and independent replay result. Distinguish an already valid map, physical impossibility, exhausted flip search, budget stop and verification failure. |
| F08 | Order the repair | On the worked map recommend B before A. Recheck every intermediate state for new loops and report any temporary stops. Never publish a failed sequence as verified. |
| F09 | Introduce failures | Reverse a reversible sign, remove a sign, block an open corridor and switch destinations manually. Generate repeatable seeded edits from eligible actions. Restore the original map and replay the recorded edits. Explain when no action is eligible. |
| F10 | Prepare the field kit | Produce PDFs for directions, the audit and the ordered volunteer sheet. Identify the map, revision, destination and profile coverage. Match locations and before/after directions to the verified plan. Allow an audit of failures without a repair. |
| F11 | Protect against stale advice | Edit or import during a run or search. Invalidate outdated results, ignore late responses, and prevent export or application of an obsolete plan. Preview and explicitly apply a verified repair as one map edit. |
| F12 | Support repeatable engineering checks | Plan change-based GitHub Actions checks, scheduled seeded cases with replay artifacts, documented Codex reviews and a reusable repository skill for investigating failures. Demonstrate a saved failure can be replayed before relying on the workflow. |

### What a passing route means

From each entrance, for **every** required profile, an eligible physical path must exist and following posted directions must reach the active destination. A signed walk longer than 1.5 times that profile's shortest eligible distance fails the proposed detour policy. Equality passes. A warning on an unused sign is reported separately. A crowd arrival percentage cannot override a failing route.

### Field output rules

- A printable direction names the current location, destination and next landmark, with an arrow relative to the labeled map orientation. The installer must confirm orientation at the location. Flag ambiguous or coincident points for manual review.
- The audit names the input, scenario, assumptions, affected entrances, traces, physical baselines and outstanding issues. Distinguish the current state from any proposed state and include search limitations.
- The volunteer sheet lists one numbered change per location with landmark labels and IDs, old and new directions, temporary issues and a check-off space. Only offer verified instructions for the current input. Keep a generated sheet identifiable after the map changes.

## Non-functional requirements

| ID | Intent | Proposed verification |
| --- | --- | --- |
| N01 | Determinism | Compare complete logical outcomes and ordered failure edits across identical inputs and versions at different display speeds. Keep presentation timing out of routing. |
| N02 | Responsiveness | Target 500 visitors on a 100-node, 150-corridor fixture. Measure rendering, control latency and exact search separately on a recorded browser and machine. Keep map interaction available during computation. |
| N03 | Inclusive operation | Provide labeled keyboard alternatives to dragging and canvas selection, visible focus, reduced motion, text summaries and non-color status cues. Check the core journey by keyboard and with a screen reader. |
| N04 | Local data | Keep maps, images and reports in the browser unless the operator chooses to export. Require no account, backend or paid model. Inspect network activity during the workflow. |
| N05 | Reliability | Reject invalid imports atomically, support cancellation, and retain an editable scenario after computation errors. Never infer a passing result from missing data. |
| N06 | Maintainability | Keep domain tests runnable without a browser, with a strict type boundary between maps, instructions, simulation and rendering. Record changes to versioned semantics. |

## Proposed success measures

These are targets for future evaluation. [Engine checks and microbenchmarks](../evidence/ENGINE_VERIFICATION.md) cover individual algorithms only. The [simulation verification record](../evidence/SIMULATION_VERIFICATION.md) adds local draw and pause observations. End-to-end displayed frame rate, solver and usability targets remain unevaluated.

- **Correctness** — All curated cases produce the expected per-route status and witness. Exact repairs match an independent oracle on every case in a bounded small-graph suite. Zero unverified plans are offered for installation.
- **Reproducibility** — On 100 recorded seeds, two runs at different playback speeds produce identical logical outcomes and failure edits for each seed and input.
- **Performance** — On the N02 fixture, aim for at least 30 displayed frames per second on average over a 30-second run and a 95th-percentile pause response under 200 ms over 20 trials. Target a full 12-sign search within 5 seconds on the same reference setup. Publish the fixture, environment and raw observations with any claim.
- **Usability** — Aim for at least four of five consenting first-time organizers to find the closure and produce the correct ordered sheet within ten minutes without coaching on a prepared map. Report actual counts and help given. If recruitment falls short, leave the target unevaluated.

## Outside this MVP

Multi-floor routing, multi-destination crowds, independent signs by mobility profile, live tracking, capacity or queue modeling, human behavior prediction, automatic sign installation, 3D views, floor-plan recognition, machine learning, accounts, shared editing and cloud storage are outside scope. A step-free flag models a single corridor constraint. Neither it nor a passing audit establishes regulatory compliance or emergency readiness.
