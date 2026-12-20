# Milestone 05 · Interactive map editor verification

**2026-12-20 IST.** Local, uncommitted work on `feat/interactive-map-editor`, based on `bfa36e1`. Windows PowerShell, Node 26.14.0, npm 11.21.3, Vitest 5.1.2, Vite 8.4.4, Playwright 1.66.1 and Chromium 161.0.8219.4. The starting branch was clean. Model selection and reasoning effort were not recorded. This record covers local verification. No CI result, independent review, deployment or participant feedback is claimed.

## What changed

- Replaced the temporary screen with a controlled React Flow editor, a Zustand project store and [four example maps](../docs/MAP_EDITOR.md). Six node types support placement, selection, movement and labelled property editing. Corridors support parallel links, direction, distance, closures and step-free flags.
- Integrated the existing engine through its public entry point. Each committed map produces structural validation and, when complete, an analysis for each required entrance and profile. Route overlays, issue navigation and sign choices use those results. The engine and its tests were unchanged.
- Added bounded undo and redo, dependency-aware deletion, a debounced browser-local draft, versioned export and validation before replacement.
- Added [editor tests](../src/editor/editor.test.ts), [component tests](../src/App.test.tsx) and [production browser journeys](../tests/e2e/workspace.spec.ts). Component tests isolate the inspector and toolbar from the canvas. Playwright exercises the actual drawing and interaction layer.

## Final local results

| Command | Observed result |
| --- | --- |
| `npm run lint` | Passed with the repository's zero-warning ESLint setting |
| `npm run typecheck` | Passed |
| `npm run test` | 134 passed across 7 files, including 28 editor and component cases |
| `npm run test:engine` | 106 passed across 5 files |
| `npm run test:coverage` | Engine only. 315/315 statements, 277/278 branches (99.64%), 49/49 functions and 282/282 lines. Remaining branch reported at `graph/createGraph.ts` line 8. |
| `npm run build` | Passed. Main JS 534.16 kB minified and 176.57 kB gzip. |
| `npm run check` | Passed lint, format check, type check, 134 tests and build |
| `npm run test:e2e` | 12/12 passed in Chromium against a fresh production preview on port 4173 |

Vite warned about a chunk above 500 kB and preservation of the dependency directive `"use no memo"` in `react-compiler-runtime`. The browser runner also reported conflicting color-output environment variables. No build threshold was changed.

## Browser and accessibility observations

Ran Vite locally on 127.0.0.1 port 5173. Captured and inspected Chromium screenshots before and after layout refinements. The final campus checks found the page dimensions equal to each viewport. The default route panel fit without vertical scrolling at these four sizes. The production tests checked endpoint and landmark label bounds, document dimensions and startup errors.

| Viewport | Observed |
| --- | --- |
| 1920 × 1080 | Both panels, route overlays, controls, mini-map and metrics visible |
| 1366 × 768 | Both panels fit. Entrance and destination labels stay inside the map. |
| 1024 × 768 | Tools available through a drawer. Inspector and map share the width. |
| 390 × 844 | Two toolbar rows, two drawers, portrait projection and a wrapping signed path. A placed waypoint retained its domain coordinates on desktop reload. |

Final PNGs are local, ignored artifacts in `evidence/private/editor/`. The four campus files use `campus-WIDTHxHEIGHT.png`. The additional captures are `loop-1366x768.png`, `exhibition-1366x768.png` and `access-1366x768.png`. They are excluded from the Git change.

- **Campus.** Observed the 84 m physical route, 104 m signed route and 80.77% efficiency. Dragging a connection handle between the gate and West Junction added a parallel 10 m link, reducing the baseline to 82 m. The signed route retained its original corridor.
- **Loop.** Library → Canteen → Library was highlighted, with the approach excluded. The diagnosis appeared for both profiles. Selecting the issue and changing the Canteen sign to `walk` cleared both errors. The completed routes measured 45 m. Undo restored the loop and redo cleared it again.
- **Closures and profiles.** Editing an 8.25 m signed link, blocking it and reloading preserved the failure. The exhibition exposed a blocked instruction for both entrances. The accessibility example changed from a step-free failure to arrival when switched to standard travel.
- **Files.** Downloaded a real exhibition export, loaded a blank map and reimported the bytes. An incompatible replacement left the exhibition active. Unit checks also covered malformed JSON, limits, corrupt storage, simulated quota failure, partial drafts and round trips of all four maps.
- **Keyboard and alternatives.** Exercised Tab focus, Enter placement, snapping, multi-select, Escape, Delete confirmation, undo, redo, cancellation of map replacement and panel collapse. Used labelled inputs and switches, the element picker and issue buttons. Inspected focus styling, text outcomes, warning and failure icons, dashed versus solid paths and directional symbols. The keyboard journey ran with reduced motion emulated. No screen-reader session, formal WCAG assessment or physical touchscreen test was performed.

## Failures found and corrected

1. During migration, TypeScript reported the temporary screen's stale default import. Replacing that screen fixed it. ESLint flagged dynamic component creation in the landmark renderer. Rendering icons from the existing registry resolved the check.
2. The first canvas fit treated a fractional padding number as pixels. End labels clipped, a junction obscured an arrow and the mobile route text overlapped. Percentage padding, geometry-aware labels, a portrait projection and wrapping steps fixed those cases. The exhibition's east gate initially sat behind the mini-map. Moving both gates onto the junction row exposed it.
3. React Flow warned about unmeasured drag nodes. The adapter now supplies the fixed dimensions. A pointer movement of 40 × 50 pixels initially moved the node only 35 pixels horizontally. With the drag threshold set to zero, the same check moved it 40 × 50 pixels. The production test checks the final pointer-to-node offset and one-step undo.
4. The first browser suite passed 5/9. Three exact visibility ratios were just below 1, and a text assertion omitted the unit in `82 m`. An intermediate run passed 7/11. Immediate bounding-box checks could read the pre-fit transform. The final assertions retry the actual canvas bounds and check for clipped label text. They use the displayed measurement with its unit. The final suite also added the portrait round trip.

## Limits

The editor evaluates one destination at a time on the main thread. Import and editing limits are documented in the [editor guide](../docs/MAP_EDITOR.md). Stress performance at the maximum entity counts remains unmeasured. Dense or overlapping user layouts can need manual adjustment. Browser-local storage has one slot. Testing covered Chromium on Windows. Cross-browser and assistive-technology validation remain open.
