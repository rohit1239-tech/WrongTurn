# WrongTurn

**Unit test the real world.**

WrongTurn helps venue organizers check the signs that guide visitors. Sketch a map, follow a visitor from each entrance and close a corridor to see where the directions fail.

**Milestone 06 · Live crowd simulation.** Draw a map in the [editor](docs/MAP_EDITOR.md), then select **Simulate** to watch up to 500 independent visitors follow the posted directions. Inspect a stop, replay a seed and export the completed run. The [simulation](docs/SIMULATION_ENGINE.md) uses the [navigation engine](docs/NAVIGATION_ENGINE.md) for every signed route and physical comparison.

See the [simulation checks](evidence/SIMULATION_VERIFICATION.md), [editor checks](evidence/EDITOR_VERIFICATION.md), [CI guide](docs/CI_CD.md) and [contribution guide](docs/CONTRIBUTING.md).

## Run locally

Use Node.js 26.x and npm. The verified Windows environment used Node 26.14.0 and npm 11.21.3. From the repository root in PowerShell, run

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173). Stop the server with Ctrl+C. For browser testing, install Chromium once with `npx playwright install chromium`.

| Command | Purpose |
| --- | --- |
| `npm run build` | Type-check and produce the static site in `dist/` |
| `npm run preview` | Serve the last production build locally |
| `npm run lint` | Check TypeScript and React Hooks with ESLint |
| `npm run typecheck` | Run strict TypeScript checks without emitting files |
| `npm run test` | Run engine tests in Node and component tests in jsdom once |
| `npm run test:engine` | Run engine regressions and seeded graph properties |
| `npm run test:simulation` | Run deterministic visitor, clock, movement, metrics and replay tests in Node |
| `npm run benchmark:simulation` | Measure preparation, movement and aggregation on a synthetic map |
| `npm run benchmark:simulation:browser` | Build and measure headless Chromium draw intervals and pause response locally |
| `npm run test:coverage` | Measure engine code with V8 and write reports under `coverage/` |
| `npm run benchmark:engine` | Measure construction, BFS and Dijkstra on three deterministic sizes |
| `npm run test:watch` | Rerun affected component tests on edits |
| `npm run test:e2e` | Build and run Chromium against a temporary preview on port 4173. Stop any existing preview first. |
| `npm run format` | Apply Prettier to project code and configuration |
| `npm run format:check` | Check formatting without writing |
| `npm run check` | Run lint, formatting check, types, unit tests and build. Run browser tests separately. |

## Project structure

- `src/main.tsx` mounts `src/App.tsx`. `src/editor/` owns editing commands, file handling, live analysis and React Flow adapters. `src/components/Network.tsx` draws nodes and corridors.
- [`src/engine/simulation/`](src/engine/simulation/index.ts) owns the deterministic crowd model. `src/features/simulation/` connects the clock, Canvas 2D overlay, controls, visitor inspector and results.
- `src/styles/` contains Tailwind CSS and workspace styling. `public/` contains the brand mark.
- [`src/engine/`](src/engine/index.ts) exposes graph validation, physical searches and sign-following analysis. [Ten synthetic maps](src/engine/fixtures/sampleMaps.ts) exercise common venue scenarios.
- `src/test/` sets up component tests beside the source. `tests/e2e/` contains Playwright journeys.
- `docs/` contains the product and engineering plan. `evidence/` holds the journals.

## The problem

A route can exist on a floor plan while every sign sends visitors toward a closed door. A shortest-path search can tell an organizer that the room is reachable. It cannot, on its own, tell them where a person following the posted signs will end up.

In the [campus regression](evidence/ENGINE_VERIFICATION.md), the shortest walk is 45 m via the canteen. A sign at the library sends visitors directly to the auditorium for a total of 60 m. The engine reports the extra 15 m, a 33.33% detour and 75% efficiency. A visitor with no sign stops even when the room is physically reachable.

## Try a crowd

1. Choose **University Campus**, then **Simulate**. Select **500** and **Standard**, keep the gradual arrivals, speed variation and seed 42, then select **20×** and **Run simulation**.
2. Pause and choose a marker or use **Visitors**. The inspector shows the route actually walked. Clear the selection and resume. Open **How it’s calculated** in the results.
3. The signed journey is 104 m and the shortest eligible journey is 84 m. For 500 arrivals that gives 52 km walked, 42 km optimal and **10 km extra**. Select **Export JSON** for a reproducible result. **Replay** keeps the seed.
4. Choose **Exit simulation**, load **Infinite Loop**, and run again. The visitor returns to Library after 40 m. Select the failure event to inspect Library → Canteen → Library.

This is an agent-based signage navigation simulator. The settings are illustrative assumptions. It models neither collision avoidance nor crowd pressure, queue capacity or certified pedestrian safety.

## Try the Blocked Exhibition map

Two entrances feed junctions A and B. A points down a closed corridor to the hall. B points back to A. The corridor from B to the hall is open.

1. Load **Blocked Exhibition** and choose **Validate map**. Both entrances lead to a blocked instruction at Lobby (A).
2. Verify that the hall is physically reachable from both entrances.
3. Turn B toward the hall **first**, then turn A toward B. Turning A first would create an A → B → A loop.
4. Clear the selection, switch between the two starting entrances and check both signed routes. Export the corrected JSON.

The [worked map](docs/GRAPH_MODEL.md#worked-map) is covered by [route tests](src/engine/navigation/route.test.ts) for each manual sign configuration and both travel profiles. Automatic repair and printing remain future work.

## Remaining plans

| Area | Intended result |
| --- | --- |
| Map editing | Add an optional floor-plan image. |
| Repair | Minimize flips across all required routes for up to 12 reversible signs. Independently check the result and rehearse the installation order. Label larger searches heuristic. |
| Chaos Mode | Reverse or remove signs, block corridors or change the destination. Save a seeded failure for replay. |
| Field kit | Produce printable directions, an audit and an ordered volunteer sheet. |
| Automation | Schedule seeded navigation cases and preserve failures for regression tests and Codex review. |

## Design

The app uses React, strict TypeScript, Vite and Tailwind CSS. React Flow presents the graph and Zustand manages the editable project. The engine runs locally on the main thread. The Canvas 2D overlay shares React Flow’s curve geometry and viewport. See [the rendering decision](docs/DECISIONS.md#adr-010--event-based-simulation-and-canvas-2d).

The MVP covers one active destination, multiple entrances and 1 to 500 simulated visitors. No backend, login or paid AI API is required. WrongTurn is a planning aid. It cannot certify evacuation safety or accessibility. Walk the site and check printed instructions before use.

## Where to start

| Question | Document |
| --- | --- |
| Who needs this, and what would count as success? | [Requirements](docs/PRODUCT_REQUIREMENTS.md) · [Research plan](docs/USER_RESEARCH.md) |
| How should routing and repair work? | [Graph model](docs/GRAPH_MODEL.md) · [Architecture](docs/ARCHITECTURE.md) · [Decisions](docs/DECISIONS.md) |
| What comes first? | [30-day roadmap](docs/ROADMAP.md) · [Repository instructions](AGENTS.md) |
| How will competition work be substantiated? | [Evidence guide](evidence/README.md) · [Model journal](evidence/MODEL_USAGE.md) · [Daily log](evidence/DEVELOPMENT_LOG.md) · [Review log](evidence/REVIEW_LOG.md) |

Edits save to a single browser-local slot. Export a structurally complete map before replacing it or clearing browser data. See [file limits and shortcuts](docs/MAP_EDITOR.md).
