# Daily engineering log

## 2026-12-20 IST · Milestone 02 · Application initialization and engineering foundation

**Build and Test.** Started on a clean `feat/project-initialization` at `2483150`. Windows PowerShell, Node 26.14.0, npm 11.21.3. Model and reasoning effort await user confirmation.

Initialized the existing root with npm and pinned direct versions in [package.json](../package.json). Selected React and React DOM 19.3.1, strict TypeScript 6.0.3, Vite 8.4.4 and Tailwind 4.3.5 via the Vite plugin. Installed React Flow 13.1.0, Zustand 5.1.0, Lucide 1.94.0, clsx 2.1.1 and tailwind-merge 3.7.3. Added flat ESLint with Hooks checks, Prettier, Vitest with jsdom and Testing Library, and Playwright Chromium.

Built the responsive temporary workspace with a labeled static network, development indicator and planned capabilities. Shared the source alias across TypeScript, Vite and Vitest. Preserved Markdown formatting. Reserved the engine directory without implementing routing.

| Action | Observed result |
| --- | --- |
| `npm install` and `npx playwright install chromium` | Installed dependencies and browser with registry/download access outside the offline sandbox. npm reported zero vulnerabilities. |
| `npm run format`, `npm run format:check`, `npm run lint` | Formatted source and configuration. Formatting and lint checks passed. |
| `npm run typecheck`, `npm run build` | Initially caught a missing expected value in the Playwright error assertion. Both passed after correction. |
| `npm run test`, `npm run test:watch -- --watch` | Sandbox worker creation failed with spawn EPERM. With permission, both component tests passed in single-run and watch mode. Observed a successful rerun. Made watch explicit in the script. |
| `npm run dev`, `npm run preview -- --port 4174` | Chromium loaded both servers with HTTP 200. Inspected the rendered preview and stopped both servers. |
| `npm run test:e2e` | First attempt hit Vite's concurrent dev server lock. Changed the harness to build and serve a production preview. Both Chromium cases passed at 390 and 1440 px without console errors, page errors or horizontal overflow. Node reported conflicting terminal color variables. |
| `npm run check` | Passed lint, formatting, TypeScript, both component tests and production build after the configuration change. |

**Remaining work.** Implement the worked graph fixture, domain invariants and signed-walk tests next. Editor, simulation, repair, automation and release work remain planned.

## 2026-12-20 IST · Milestone 03 · CI and Codex review infrastructure

**Test, Review, Document and Automate.** Started from clean `feat/project-initialization` at `43b521b`. Added three GitHub Actions jobs, pinned action revisions, review and issue templates, contribution and CI guides, a repository audit skill and blank automation and skill journals. Updated review rules and Playwright configuration. The browser job consumes the build artifact to avoid rebuilding. No UI source, test assertions or dependencies changed.

| Local check | Observed result |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run test`, `npm run format:check`, `npm run build` | Baseline passed on Windows. Two component tests passed. |
| `npm run check` | Passed with the workflow, templates and browser configuration present. Verified a nonempty dist/index.html. |
| `npm run test:e2e` | Both Chromium cases passed at 390 and 1440 px. Repeated with CI=true and WRONGTURN_PREBUILT=1. Both passed again and the HTML report was present. Terminal color warning only. |
| Configuration validation | actionlint 1.7.12 exited 0. Parsed YAML for all three issue forms and workflow. Verified npm script references, ignore rules and local link targets. No common credential patterns detected. Git reported Windows line-ending warnings. |
| Installation and skill checks | Isolated npm ci dry run accepted the lockfile. The bundled skill validator accepted the structure. |

**Remaining verification.** No hosted run, artifact transfer, GitHub form rendering, Codex review or skill invocation was observed. Record real results in the [automation log](AUTOMATION_LOG.md), [review log](REVIEW_LOG.md) and [skill journal](SKILL_USAGE.md) when available. Scheduled chaos testing awaits the graph engine.

## 2026-12-20 IST · Milestone 04 · Deterministic navigation graph engine

**Build, Test, Review and Document.** Started from clean `feat/navigation-engine` at `40ea7ae`. Implemented graph import validation, deterministic adjacency, iterative BFS, heap-based Dijkstra, sign-only walking and route comparisons. Added ten independent fixture factories, seeded checks, V8 coverage and a repeatable benchmark. Node runs engine tests separately from the existing jsdom project.

The [graph contract](../docs/GRAPH_MODEL.md) now distinguishes one-way and parallel corridors by ID. A visitor requires an explicit instruction before each move. A sign toward a closure remains part of the map. The [API guide](../docs/NAVIGATION_ENGINE.md) explains failure precedence, termination and metric availability.

The first test run failed to import the absent engine entry point. Later failing assertions exposed an incorrect dangling-reference diagnostic and a false fractional detour. Corrected both, addressed strict typing and fast-check import issues, and aligned Windows line endings with the existing Prettier configuration. Reviewed the working tree, algorithm boundaries, tests, evidence and documentation against the repository quality audit instructions.

| Verification | Observed result |
| --- | --- |
| `npm run test:engine` and `npm run test:coverage` | 66 passed in each run. Engine coverage reached 100% statements, functions and lines, and 99.62% branches. |
| `npm run benchmark:engine` | Measured construction, BFS and Dijkstra at 100, 1,000 and 5,000 nodes. |
| `npm run check` and `npm run test:e2e` | Quality checks, 68 Vitest tests, production build and 2 Chromium cases passed. |

See [engine verification](ENGINE_VERIFICATION.md) for seeds, actual timings, regressions and limitations. Next, connect a read-only map view to the engine. No editor, simulation or repair implementation is included here.

## 2026-12-20 IST · Milestone 04.1 · Navigation engine audit corrections

**Review, Build, Test and Document.** Continued the uncommitted Milestone 04 tree on `feat/navigation-engine` at `40ea7ae`. The [previous skill audit](SKILL_USAGE.md#milestone-041) raised two findings against the detour policy and the worked example. Reproduced the false 4500 m failure in Vitest before editing production code. The relevant requirement is [F06 and the equality rule](../docs/PRODUCT_REQUIREMENTS.md).

Changed only [route analysis](../src/engine/navigation/analyzeRoute.ts) in production. Compensated sums on the selected routes preserve the original routing decisions and raw distances. A second decimal counterexample during self-review required accounting for rounding on both paths. The exact integer comparison remains available for whole-metre inputs. Added an integer reference for fractional costs and 16 named exhibition cases. Corrected the TypeScript inference error on the empty list of flips.

[Local verification](ENGINE_VERIFICATION.md#milestone-041) passed 98 engine tests, 100 tests including the UI, the production build and 2 Chromium tests. Coverage and benchmark results are recorded there. The [case study](case-studies/001-numerical-correctness.md) includes the failed runs and design alternatives. The implementation session's model and effort are unrecorded. A separate independent re-audit is the next review step.

## 2026-12-20 IST · Milestone 04.2 · Numerical route selection

**Review, Build, Test and Document.** Preserved the uncommitted 04.1 tree on `feat/navigation-engine` at `40ea7ae`. The [post-correction audit](SKILL_USAGE.md#milestone-042) found WT-041-01 and WT-041-02. Three new regressions failed on the original code. The first two showed how a rounded path cost could defeat the F06 detour check. The third exposed early underflow.

Dijkstra and sign following now add exact units of the stored binary lengths and round the reported total once. Efficiency scales the baseline before division. The [contract](../docs/NAVIGATION_ENGINE.md#distance-and-comparison) explains the change to reported distances and the [case study](case-studies/001-numerical-correctness.md#milestone-042) records alternatives and limits. No API shape, schema, UI or dependency changed.

[Verification](ENGINE_VERIFICATION.md#milestone-042) passed 106 engine tests, 108 tests overall, the production build and both Chromium checks. The 5000-node Dijkstra median rose to 6.0387 ms in this run. The [review record](REVIEW_LOG.md#milestone-042) separates prior findings from local self-review. Implementation model and effort are unrecorded. Ready for pull request review.

## 2026-12-20 IST · Milestone 05 · Interactive map editor

**Build, Test and Document.** Started from a clean `feat/interactive-map-editor` at `bfa36e1`. Replaced the static screen with the [editor](../docs/MAP_EDITOR.md), four synthetic examples, editable nodes, corridors and signs, live route diagnostics, local drafts and JSON file handling. The existing engine, engine tests and dependencies stayed unchanged.

Kept one project in Zustand and derived the canvas and route reports from it. A transient drag becomes one committed action. The [decision record](../docs/DECISIONS.md#adr-009--editable-drafts-and-live-route-verification) describes why closed instructions remain editable. Browser inspection caught clipped endpoint labels, a covered exhibition gate, phone layout overlap and lost movement at the start of a drag. Corrected these and rechecked the result.

[Local verification](EDITOR_VERIFICATION.md) passed all eight requested commands, 134 Vitest cases and 12 production Chromium journeys. The record includes the earlier failures, screenshot inventory, build warnings and remaining accessibility and performance checks. Implementation model selection and effort are unrecorded. No independent review, commit, push, pull request or deployment took place during this milestone.

## 2026-12-20 IST · Milestone 06 · Live crowd simulation

**WT-06 · Build, Test and Document.** Started from a clean `feat/crowd-simulation` at `6c0bdaf`. Added [seeded simulation](../docs/SIMULATION_ENGINE.md) for 1–500 visitors on a frozen editor map. The existing navigation engine supplies each signed journey and its physical reference. A single Canvas 2D overlay shares geometry with React Flow. [ADR-010](../docs/DECISIONS.md#adr-010--event-based-simulation-and-canvas-2d) records the rendering and clock choices.

[Local verification](SIMULATION_VERIFICATION.md) passed all nine requested commands, 176 Vitest tests and 26 Chromium journeys. The [saved campus result](simulation/campus-500.json) replayed exactly in Node. Its 500 arrivals walked 52 km against 42 km optimal. Independent schedule comparisons matched on 100 seeds across each of four maps. Browser checks exposed overlaid badges, label collisions and a pan gesture timing issue in a test. The verification record includes corrections, reruns, screenshots, performance samples and measurement limits.

Codex assisted with implementation and local verification. The selected model and effort are unrecorded. No independent review, commit, push, pull request or deployment took place for WT-06.

## Reusable template

Copy this section for each actual workday. Keep planned work separate from observed outcomes. Link to the [model journal](MODEL_USAGE.md), [review log](REVIEW_LOG.md) and [roadmap](../docs/ROADMAP.md) as applicable.

## Day ___ · Date ___ · Time zone ___

- **Work item and lifecycle stage**
- **Goal and requirement**
- **Starting revision or workspace state**
- **Planned acceptance check**
- **Work actually completed**
- **Decision, alternatives and rationale**
- **Unexpected behavior, failed approaches or scope changes**
- **Model usage and review references**

### Verification

| Input, environment and version | Command or manual action | Expected | Observed | Outcome and evidence link |
| --- | --- | --- | --- | --- |

Record skipped checks and reasons. For randomized failures retain the starting map, seed, generator and engine versions, run settings and ordered edits. For measurements include units, trial count, browser and hardware.

### End of day

- **Artifacts, commits or deployment references that exist**
- **Remaining issues and risks**
- **Lessons learned**
- **Next smallest step and exit check**
