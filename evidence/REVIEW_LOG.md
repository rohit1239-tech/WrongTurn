# Codex review log

Use one copy per actual review. A review request alone does not establish that a review happened. Preserve the original finding separately from the engineer's assessment and verification.

## Milestone 04.1

**Review of Milestone 04 before correction.** Both `main` and `feat/navigation-engine` pointed to `40ea7ae`. The independent read-only [skill invocation](SKILL_USAGE.md#milestone-041) inspected 11 tracked changes and 19 untracked files. Committed and staged differences were empty. The review covered engine code, fixtures, tests, benchmark and evidence. The prompt requested severity, source locations, triggers, corrections and regression checks. The implementation and review were separate sessions.

The reviewer inspected instructions, scripts, contracts and Git state, compared the worked JSON fixture, observed all 16 routes and ran the long-distance probe. The reviewer reported no high-severity findings. The reviewer skipped Vitest, coverage, benchmarks and browser checks. Local verification below was performed separately.

| Finding | Severity and original location | Prior review observation | Engineering disposition |
| --- | --- | --- | --- |
| 04.1-A | Medium · `src/engine/navigation/analyzeRoute.ts:38–51` | 30,000 links of 0.1 m produced a 2999.999999998367 m baseline. A signed 4500 m walk incorrectly failed the 1.5× policy. The review suggested accounting for accumulation error and checking a real overrun. | Accepted. A new Vitest regression failed before production edits. Compensated sums and per-route allowances now accept equality and flag 4500.00000001 m and 4500.01 m. |
| 04.1-B | Low · `src/engine/navigation/route.test.ts:263–296` | The four-configuration test could miss an incorrect cycle, intermediate path or partial distance when the terminal status stayed the same. | Accepted as a test gap. Independently traced both entrances on the documented map and checked exact signed and physical witnesses for all 16 cases. No incorrect exhibition result was observed. |

**Implementation self-review on 2026-12-20 IST.** Checked strict relaxation, heap ordering, stale entries, first-predecessor ties, input isolation, closure and accessibility rules, overflow and metric normalization. The initial correction still misclassified 0.81 + 0.06 m against 0.58 m. A failing regression led to separate allowances for the two routes. The [numerical tests](../src/engine/navigation/numerical.test.ts) and [exhibition tests](../src/engine/navigation/route.test.ts) passed in the [complete verification](ENGINE_VERIFICATION.md#milestone-041). Both findings have local corrections. The next entry records the subsequent independent audit.

## Milestone 04.2

**Independent review of the 04.1 working tree.** The [read-only audit](SKILL_USAGE.md#milestone-042) confirmed the 4500 m equality correction, genuine overruns and all 16 exhibition witnesses. It found two new defects on accepted inputs despite passing checks. Locations below refer to that pre-fix snapshot.

| ID | Severity and location | Reproduction and effect | Disposition |
| --- | --- | --- | --- |
| WT-041-01 | Medium · `algorithms/dijkstra.ts:81–87`, `navigation/analyzeRoute.ts:54–67` | A competing direct corridor was shorter than the chain in both decimal and binary cases. Rounded relaxation discarded it. Re-summing only the selected route missed a genuine detour. | Accepted. Use exact costs for relaxation, queue ordering and stale entries. Both regressions now select the direct alternative and flag the signed walk. |
| WT-041-02 | Low · `navigation/analyzeRoute.ts:64` | With a minimum positive baseline and a signed 4 m walk, division before scaling returned 0% instead of 25 minimum units. | Accepted. Scale the bounded baseline first. The regression now returns 1.24e-322%. |

**Correction self-review.** Checked order independence, ties including distinct costs with identical reported metres, blocked alternatives, input immutability, subnormal arithmetic and the unchanged sign rules. See [failed assertions and measured reruns](ENGINE_VERIFICATION.md#milestone-042). No remaining blocking defect was reproduced. The additional integer work and finite precision of public numbers are non-blocking limitations. A separate post-04.2 review has not occurred.

## Blank review record

| Field | Record |
| --- | --- |
| Review ID, date and lifecycle stage | |
| Work item and related requirement | |
| Reviewed base and head, or exact local diff reference | |
| Scope, exclusions and requested checks | |
| Codex review prompt and output references | |
| Actual model and effort or linked model journal entry | |
| Checks the reviewer actually performed | |
| Review summary and residual risks | |

### Findings

| ID | Severity | File and location | Reported issue and impact | Reproduction or supporting evidence | Engineer disposition and rationale |
| --- | --- | --- | --- | --- | --- |

Use an explicit disposition such as accepted, disputed, deferred or needs investigation. For a review reporting no findings, record its actual scope and gaps. Leave the table empty.

### Corrections and verification

| Finding ID | Correction or reason left open | Change reference | Regression check and input | Observed result and evidence | Status and follow-up |
| --- | --- | --- | --- | --- | --- |

Record the failing behavior before the change where possible. Link the actual rerun and any subsequent review. Keep unresolved items visible in the [daily log](DEVELOPMENT_LOG.md).
