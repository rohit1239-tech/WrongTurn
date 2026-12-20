# Skill usage journal

Copy this entry for each actual invocation. Structural validation alone does not establish execution.

## Milestone 04.1

This entry records the earlier audit of the uncommitted Milestone 04 engine. Recorded on 2026-12-20 IST. The exact invocation timestamp is unrecorded.

| Field | Observation |
| --- | --- |
| Skill and objective | [wrongturn-quality-audit](../.agents/skills/wrongturn-quality-audit/SKILL.md) · Check navigation changes against the graph contract, including untracked files. |
| Invocation | A separate Codex CLI conversation invoked `$wrongturn-quality-audit` in read-only mode with delegation disabled. The prompt asked for confirmation of discovery, severity, locations, triggers, fixes and regression checks. |
| Environment | Codex CLI 0.179.0. The completed review used `gpt-6.3-astra` with medium reasoning. An earlier attempt at xhigh discovered the skill but stopped at a usage limit. |
| Scope | `main` and HEAD at `40ea7ae` with 11 tracked changes and 19 untracked files. The reviewer confirmed discovery and reading of the repository skill. Git status was unchanged after the review. |
| Actual result | The fractional-distance equality probe failed. The reviewer also identified incomplete path assertions in the worked fixture. [Original findings and disposition](REVIEW_LOG.md#milestone-041) |
| Checks omitted in that session | The reviewer left the combined check and browser tests to the parent session and skipped Vitest, coverage and benchmarking during the read-only audit. |
| Follow-up | The correction session reproduced the numerical defect, strengthened all 16 scenarios and ran [local verification](ENGINE_VERIFICATION.md#milestone-041). The [case study](case-studies/001-numerical-correctness.md) distinguishes those results from the prior audit. The next entry records the later independent audit. |

## Milestone 04.2

**Post-04.1 verification audit, recorded 2026-12-20 IST.** The user invoked [`$wrongturn-quality-audit`](../.agents/skills/wrongturn-quality-audit/SKILL.md) to independently challenge the uncommitted navigation engine. The audit read the skill and project instructions, inspected the Git diff and untracked files, ran the five local checks and executed separate counterexamples. Model and effort are unrecorded for this invocation.

- `main` and HEAD were at `40ea7ae` with 13 tracked changes and 21 untracked files. The audit found no changes to the 62 workspace entries compared before and after.
- The original findings were resolved. The audit passed 98 engine tests, 100 Vitest tests overall and 2 browser tests. It checked the published exhibition map, 8192 physical queries and 40,960 signed walks across 4096 four-node configurations.
- The three-route and subnormal probes exposed [WT-041-01 and WT-041-02](REVIEW_LOG.md#milestone-042). The subsequent implementation task reproduced both in Vitest and recorded [corrections and reruns](ENGINE_VERIFICATION.md#milestone-042). These follow-up results are from implementation self-review.

## Blank skill record

| Field | Record |
| --- | --- |
| Date and revision | |
| Skill name | |
| Purpose | |
| Invocation and scope | |
| Actual execution result | |
| Findings and unverified checks | |
| Corrections and follow-up verification | |
| Evidence references | |
