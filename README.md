# WrongTurn

**Unit test the real world.**

WrongTurn is a planned open-source tool for checking the signs that guide people through a venue. An organizer will be able to sketch a floor, follow a visitor's route from each entrance, close a corridor, and work out which signs to change before the doors open.

**Status — Milestone 03 · Review and Automate.** The React workspace shows a static sample network and planned tools. Component and Chromium checks cover the screen. [WrongTurn CI](docs/CI_CD.md) is configured for GitHub Actions. See the [contribution guide](docs/CONTRIBUTING.md) for local checks and Codex review. Map editing, routing, simulation, repair and deployment remain planned.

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
| `npm run test` | Run Vitest and Testing Library once in jsdom |
| `npm run test:watch` | Rerun affected component tests on edits |
| `npm run test:e2e` | Build and run Chromium against a temporary preview on port 4173. Stop any existing preview first. |
| `npm run format` | Apply Prettier to project code and configuration |
| `npm run format:check` | Check formatting without writing |
| `npm run check` | Run lint, formatting check, types, unit tests and build. Run browser tests separately. |

## Project structure

- `src/main.tsx` mounts `src/App.tsx`. The sample SVG lives in `src/components/Network.tsx`.
- `src/styles/` contains Tailwind CSS and workspace styling. `public/` contains the brand mark.
- `src/engine/` is reserved for the future UI-independent graph engine.
- `src/test/` sets up component tests beside the source. `tests/e2e/` contains Playwright journeys.
- `docs/` contains the product and engineering plan. `evidence/` holds the journals.

## The problem

A route can exist on a floor plan while every sign sends visitors toward a closed door. A shortest-path search can tell an organizer that the room is reachable. It cannot, on its own, tell them where a person following the posted signs will end up.

WrongTurn will compare those two routes and show the first point of failure. The goal is to give a small team a repair it can explain, check and carry out on site.

## A planned walkthrough

Two entrances feed junctions A and B. A points down a closed corridor to the hall. B points back to A. The corridor from B to the hall is open.

1. Run visitors from both entrances. Both groups stop at A.
2. Verify that the hall is physically reachable from both entrances.
3. Turn B toward the hall **first**, then turn A toward B. Turning A first would create an A → B → A loop.
4. Replay both routes and print the two changes in order.

The [worked map and repair argument](docs/GRAPH_MODEL.md#worked-map) give the inputs and expected outcomes for a future regression test.

## Planned capabilities

| Area | Intended result |
| --- | --- |
| Map editing | Place, connect and move entrances, junctions and destinations on one floor. Configure signs, closures and an optional floor-plan image. |
| Simulation | Play, pause, reset and vary the speed of a seeded crowd. Each visitor follows local instructions. |
| Validation | Explain loops, missing signs, blocked directions, excessive detours and reachability for standard and optional step-free travel. |
| Repair | Minimize flips across all required routes for up to 12 reversible signs. Independently check the result and rehearse the installation order. Label larger searches heuristic. |
| Chaos Mode | Reverse or remove signs, block corridors or change the destination. Save a seeded failure for replay. |
| Field kit | Export a map as JSON, import it again, and produce printable directions, an audit and an ordered volunteer sheet. |
| Automation | Schedule seeded navigation cases and preserve failures for regression tests and Codex review. |

## Proposed design

The app uses React, strict TypeScript, Vite and Tailwind CSS. React Flow and Zustand are installed for future map editing and scenario state. A TypeScript Web Worker will run a UI-independent navigation engine. PixiJS and pdf-lib are deferred until crowd rendering and field documents are implemented. Vercel deployment remains planned.

The MVP covers one active destination, multiple entrances and a target of about 500 visitors. No backend, login or paid AI API is required. WrongTurn is a planning aid. It cannot certify evacuation safety or accessibility. Walk the site and check printed instructions before use.

## Where to start

| Question | Document |
| --- | --- |
| Who needs this, and what would count as success? | [Requirements](docs/PRODUCT_REQUIREMENTS.md) · [Research plan](docs/USER_RESEARCH.md) |
| How should routing and repair work? | [Graph model](docs/GRAPH_MODEL.md) · [Architecture](docs/ARCHITECTURE.md) · [Decisions](docs/DECISIONS.md) |
| What comes first? | [30-day roadmap](docs/ROADMAP.md) · [Repository instructions](AGENTS.md) |
| How will competition work be substantiated? | [Evidence guide](evidence/README.md) · [Model journal](evidence/MODEL_USAGE.md) · [Daily log](evidence/DEVELOPMENT_LOG.md) · [Review log](evidence/REVIEW_LOG.md) |

Next, turn the worked map into an executable graph contract in plain TypeScript.
