# WrongTurn CI

[WrongTurn CI](../.github/workflows/ci.yml) defines continuous integration. It runs on pull requests targeting main, pushes to main and manual dispatch. Manual dispatch requires the workflow on the default branch. A push to a feature branch without a matching pull request does not trigger it.

## Jobs and artifacts

Each job uses ubuntu-latest, [Node 26 LTS](https://github.com/nodejs/Release#release-schedule), the npm download cache and a clean `npm ci`. Official actions are pinned to release commits. The workflow grants read access to repository contents and disables persisted checkout credentials. No project secrets are required. Superseded runs of the same workflow, event and ref are cancelled.

| Job | Timeout | Responsibility |
| --- | --- | --- |
| Code Quality | 10 min | Run lint, typecheck and format:check independently of the build job. |
| Unit Tests and Production Build | 15 min | Run Vitest once, build, check for a nonempty dist/index.html and retain production-build for 3 days. |
| Browser Tests | 20 min | After build success, download that run's production-build into dist, install Chromium with system dependencies and run the existing browser tests. |

The browser job runs `npx playwright install --with-deps chromium` on Linux. It sets `WRONGTURN_PREBUILT=1` for the test step only. Playwright starts Vite preview on 127.0.0.1 port 4173. The usual local path rebuilds first. CI rejects focused tests and writes an HTML report without opening it.

## Diagnose a failure

- Start with the earliest failing step. A skipped browser job after a build failure provides no browser verdict.
- For installation issues, compare Node and the committed lockfile with the failing checkout. Reproduce using [the local checks](CONTRIBUTING.md#local-checks). For quality failures run the failing npm script separately.
- For preview failures, verify the build artifact and port availability. For failed tests, download browser-failure within 7 days. Inspect the HTML report, retained traces and failure screenshots where generated. Failures before tests start may leave no report. Review diagnostics for private data before sharing.
- Record run URL, tested SHA, observed result and any rerun separately in the [automation log](../evidence/AUTOMATION_LOG.md). A local validation cannot establish hosted success.

## Limits and future work

The workflow checks Chromium only. It does not deploy, enforce branch protection, invoke Codex or schedule simulations. After the graph engine and replay format exist, plan a bounded scheduled sweep over seeded sign reversals, missing directions and closures. Preserve the smallest synthetic failing input, versions, seed, edits and trace for deterministic replay.
