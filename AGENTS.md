# Working on WrongTurn

Read the [requirements](docs/PRODUCT_REQUIREMENTS.md), [graph contract](docs/GRAPH_MODEL.md) and relevant [roadmap milestone](docs/ROADMAP.md) before editing. The application foundation includes a static workspace. Check the actual tree and current request before assuming any feature exists.

## Verified workflow

- Use Node 26.x and npm in the repository root. Run `npm install` for dependencies and `npm run dev` for local development.
- Use `npm run test` for one pass or `npm run test:watch` during edits. Keep component tests in `src/` and Chromium tests in `tests/e2e/`.
- Run `npm run check` before handoff. It includes `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test` and `npm run build`. Use `npm run format` to apply Prettier. Review the diff afterward.
- For UI changes, install Chromium with `npx playwright install chromium` and run `npm run test:e2e` separately. It starts a production preview on port 4173. Stop any manual `npm run preview` first.

## Keep changes focused

- Preserve unrelated user work. Inspect the diff before and after your change. Keep each milestone independently reviewable.
- Use strict TypeScript, explicit domain types, narrow boundary checks and pure functions where practical. Avoid implicit units, unchecked casts, new dependencies without a concrete need and speculative frameworks.
- Keep graph, validation, simulation and repair logic independent of React, Zustand, PixiJS, DOM and worker APIs. Pass serializable data across the worker boundary. Keep renderers read-only with respect to simulation.
- Model physical corridors separately from destination-specific instructions. The visitor's only routing input is the current sign. Use shortest paths for diagnosis and scoring only.
- Stay browser-first. No backend, authentication, remote map upload or paid AI dependency in the MVP.

## Protect correctness

- Treat imports as untrusted. Reject malformed graphs atomically. Preserve valid broken scenarios such as missing signs and closures for diagnosis.
- Validate every entrance and required profile. Return a witness path or explicit failure. Bound walks and test cycles, ties, disconnected components, closures, inactive signs, step-free restrictions and the detour boundary.
- State the repair cost and search space. Claim optimality only with a verified feasible plan and proof that cheaper candidates were eliminated. Cross-check small cases against an independent exhaustive oracle. Replay all installation prefixes. Never silently upgrade a heuristic or partial result.
- Fix input order, random generator version, seed and logical ticks. Keep wall time and unseeded randomness out of engine decisions. Save minimal failing input, scenario edits, seed, settings and versions before fixing a randomized failure.
- Invalidate stale runs, repairs and exports on scenario changes. Ignore late worker messages.

## Code Review Rules

- Lead with actionable correctness findings. Give severity, file and line, trigger, impact and a regression check. Separate verified defects from open questions.
- Apply the correctness rules above. Look for shortest-path leakage into signage, invalid imports mutating state, nondeterministic replay and repairs accepted without independent verification.
- Check strict TypeScript boundaries, main-thread performance, accessible keyboard and text alternatives, and missing regression cases.
- Trace workflow triggers, permissions, script names, artifact paths and failure propagation. Match evidence to the exact command, revision and observed outcome.

## Verify and document

- Add focused Vitest cases for changed domain behavior and a regression for each bug. Add Playwright coverage for changed journeys. Check keyboard access, visible focus, accessible names, text alternatives to canvas state, non-color cues and reduced motion.
- Use the checks actually available for the affected scope. Inspect scripts before running them. Record commands, environment, outcomes, failures and skipped checks with reasons. **Document a command as working only after running it successfully in this repository.**
- Check privacy and stale state in the diff. Request Codex review on consequential changes and record only reviews that occurred.
- Keep the README status, requirements, graph examples, decisions and roadmap consistent with changes. Explain changes to public formats, determinism or guarantees.
- Follow the [evidence guide](evidence/README.md). Preserve actual outcomes, including failed attempts. Mark unknown model settings as unknown. Redact secrets and private venue or participant details. Never invent measurements, interviews, screenshots, commits or reviews.
