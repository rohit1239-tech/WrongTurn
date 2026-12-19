# WrongTurn

**Unit test the real world.**

WrongTurn is a planned open-source tool for checking the signs that guide people through a venue. An organizer will be able to sketch a floor, follow a visitor's route from each entrance, close a corridor, and work out which signs to change before the doors open.

**Status — Understand and Plan.** This repository contains design documents and blank evidence templates. There is no runnable application, dependency manifest, test suite, automation or deployment yet. All product behavior below is proposed.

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
| Automation | Run checks on changes, schedule seeded cases and preserve failures for regression tests and Codex review. |

## Proposed design

A browser app built with React, strict TypeScript, Vite, Tailwind CSS and React Flow will edit the map. Zustand will hold the working scenario. A TypeScript Web Worker will run a UI-independent navigation engine. PixiJS will draw the crowd, and pdf-lib will prepare field documents. Vitest, Playwright, ESLint, Prettier, GitHub Actions and Vercel are planned for verification and delivery.

The MVP covers one active destination, multiple entrances and a target of about 500 visitors. No backend, login or paid AI API is required. WrongTurn is a planning aid. It cannot certify evacuation safety or accessibility. Walk the site and check printed instructions before use.

## Where to start

| Question | Document |
| --- | --- |
| Who needs this, and what would count as success? | [Requirements](docs/PRODUCT_REQUIREMENTS.md) · [Research plan](docs/USER_RESEARCH.md) |
| How should routing and repair work? | [Graph model](docs/GRAPH_MODEL.md) · [Architecture](docs/ARCHITECTURE.md) · [Decisions](docs/DECISIONS.md) |
| What comes first? | [30-day roadmap](docs/ROADMAP.md) · [Repository instructions](AGENTS.md) |
| How will competition work be substantiated? | [Evidence guide](evidence/README.md) · [Model journal](evidence/MODEL_USAGE.md) · [Daily log](evidence/DEVELOPMENT_LOG.md) · [Review log](evidence/REVIEW_LOG.md) |

The first implementation milestone is an executable check of the worked map in plain TypeScript. Setup and run commands belong here once verified in this repository.
