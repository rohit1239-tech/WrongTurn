# Contributing to WrongTurn

Use Node 26.x and npm at the repository root. Read [AGENTS.md](../AGENTS.md) and the relevant product contract. Use synthetic maps and redact logs before sharing them.

## Local checks

Start in a fresh checkout. Run the following in order to reproduce the main CI checks locally. The Chromium installation here assumes a desktop with the required system libraries.

```powershell
npm ci
npx playwright install chromium
npm run check
npm run test:e2e
```

Use `npm run dev` while editing. Leave port 4173 free for Playwright. The local browser command builds and starts its own preview. See [CI details](CI_CD.md) for the Linux installation and build handoff.

Add a focused Vitest regression case for a behavior change. Use Playwright for browser journeys and inspect keyboard operation for UI changes. Include a minimal map, seed and expected trace for navigation failures. Describe blocked or skipped checks honestly.

## Branches and pull requests

1. Start from current main. Use a short branch such as `feat/map-import`, `fix/blocked-route`, `ci/browser-checks` or `docs/replay-guide`.
2. Keep changes focused. Use imperative commit subjects in the form `type(scope): summary`, for example `test(graph): cover missing signs`. The scope is optional.
3. Review the complete diff, including new files. Open a pull request targeting main. Fill in the template, link actual evidence and state any limitations.
4. Inspect the three checks and address review findings with a reproducer and rerun. Record the real outcome before merging.

## Requesting review

For a local review, ask Codex to review the branch against main plus uncommitted changes, with findings ordered by severity. If [Codex GitHub review](https://developers.openai.com/codex/integrations/github/) is enabled for this repository, comment `@codex review` on the pull request. Record actual findings in the [review log](../evidence/REVIEW_LOG.md).

For a repeatable audit, open the repository in Codex and request:

```text
$wrongturn-quality-audit Review main...HEAD and my working tree. Report findings without editing files.
```

If the skill is unavailable, reopen the repository session and check the [skill file](../.agents/skills/wrongturn-quality-audit/SKILL.md). Record only real invocations in the [skill journal](../evidence/SKILL_USAGE.md).
