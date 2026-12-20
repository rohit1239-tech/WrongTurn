# 001 · When 4500 m should pass

Milestone 04.1 · 2026-12-20 IST · Local work on `feat/navigation-engine` based on `40ea7ae`

[Milestone 04.2](#milestone-042) follows up on this correction with competing routes and efficiency underflow.

## 1. Engineering context

WrongTurn compares the shortest eligible physical route with the walk dictated by posted signs. [Requirement F06](../../docs/PRODUCT_REQUIREMENTS.md) calls for a result per entrance and travel profile. A signed walk may be up to 1.5 times the eligible distance. A false rejection could cause an organizer to investigate or replace a valid sign.

## 2. What the original suite missed

[Milestone 04](../ENGINE_VERIFICATION.md) passed 66 engine tests in four files. Short decimal examples exercised equality and excess. The 12,000-node line used whole metres. Neither tested a long fractional sum at the policy boundary. The exhibition test checked the two baselines and terminal statuses across all settings, with detailed assertions for only some paths.

## 3. Custom Codex skill

A separate read-only Codex conversation invoked `$wrongturn-quality-audit`, confirmed discovery and read the repository instructions. It checked the uncommitted engine, including untracked files, compared the worked JSON and probed route behavior. The [skill journal](../SKILL_USAGE.md#milestone-041) records the invocation, retry and checks omitted from that session.

## 4. Discovery

The [prior review](../REVIEW_LOG.md#milestone-041) reported a medium-severity false detour in `analyzeRoute` and a low-severity gap in the exhibition assertions. The numerical defect was reproducible. The second finding concerned a regression that could evade detection. The audit observed no wrong exhibition path.

## 5. Minimal reproduction of the audit input

The [test](../../src/engine/navigation/numerical.test.ts) uses the existing [line fixture](../../src/engine/fixtures/testSupport.ts). Start from `lineMap(30_001)` with entrance `0`, destination `30000` and profile `standard`. Set every consecutive corridor `e0` through `e29999` to 0.1 m. Add one 4500 m corridor `direct` from start to destination. All corridors are open, bidirectional and step-free. Keep only sign `s0`, pointing to `direct` for `30000`. Call `analyzeRoute(graph, '0')` with default options.

The physical optimum is 30,000 × 0.1 = 3000 m. The sign takes one step of 4500 m. Both routes reach the destination and equality must pass. Run `npm run test:engine -- numerical.test.ts -t "accepts 4500"` to select this case.

## 6. Regression before production edits

The first `npm run test:engine -- numerical.test.ts` contained one case. Both distance assertions passed. The flag assertion failed at the original line 21. Vitest reported one failed file and one failed test.

```text
AssertionError: expected true to be false // Object.is equality
- Expected
+ Received

- false
+ true
```

## 7. Root cause

In [analyzeRoute.ts](../../src/engine/navigation/analyzeRoute.ts), originally lines 38–51, the comparison used the accumulated binary floating-point distance. Repeated addition gave 2999.999999998367 m. Multiplication by 1.5 yielded 4499.999999997551 m. The apparent excess of 2.4492692318744957e-9 m exceeded the fixed 1e-9 m cap. The route and sign choices were correct.

[Dijkstra](../../src/engine/algorithms/dijkstra.ts) compares raw distance then node ID, rejects stale entries by exact comparison and replaces a predecessor only on strict improvement. Sorted corridor IDs settle parallel ties. [Sign following](../../src/engine/navigation/followSigns.ts) independently adds only traversed edges. Neither algorithm needs a fuzzy ordering.

## 8. Alternatives considered

| Option | Assessment |
| --- | --- |
| Exact comparisons throughout | Appropriate for heap entries and strict relaxation. The raw policy threshold already failed on the audit input. |
| Larger fixed tolerance | A fixed metre value cannot adapt to both very small and very large inputs. |
| Remove the cap alone | The old step-scaled allowance would grow to about 3e-8 m here. It would accept the genuine 4500.00000001 m overrun. |
| Integer distance units | Useful for bounded test oracles. A fixed unit would quantize valid fractional metres and change the import contract. |
| Round intermediate distances | Could erase a representable improvement and change the chosen path. Display rounding stays with the caller. |
| Re-sum selected corridors | Recovers low-order contributions without changing either traversal or introducing a dependency. |

## 9. Selected correction

Only `analyzeRoute` changed in production. It uses Neumaier compensated summation on the two completed paths for derived metrics. Raw public distances remain available. The extra pass takes linear time in the witness lengths and constant working space.

A first attempt allowed for rounding on just one side. A deterministic probe found another equality case. The regression for 0.81 + 0.06 m against 0.58 m failed with the same boolean mismatch. The 04.1 [comparison rule](../../docs/NAVIGATION_ENGINE.md#distance-and-comparison) gives each fractional route an allowance of machine epsilon times its compensated length. Whole-metre paths sum exactly within the graph bound. Their allowance is zero.

For signed length A and physical length B, the comparison uses 2(A − B) − B with allowances weighted by 2 and 3. This avoids rounding 1.5 × `Number.MIN_VALUE` up to twice that value. Nonpositive or negligible extra distance gives zero detour and full efficiency. Invalid lengths are rejected at import. A detour percentage too large to represent remains null.

## 10. Measured before and after

The physical distance field stayed at 2999.999999998367 m in all four direct probes.

| Signed length (m) | Original flag | Final flag | Final detour |
| ---: | --- | --- | ---: |
| 3000 | false | false | 0% |
| 4500 | true | false | 50% |
| 4500.00000001 | true | true | 50.00000000033333% |
| 4500.01 | true | true | 50.00033333333334% |

At 4500 m, extra distance changed from 1500.000000001633 to 1500 m. Efficiency changed from 66.66666666663038% to 66.66666666666666%. At 3000 m, the former 1.6329977370332927e-9 m excess disappeared.

## 11. Exhibition coverage

The [16 named cases](../../src/engine/navigation/route.test.ts) use the [published map](../../docs/GRAPH_MODEL.md#worked-map). AD is closed. E1 reaches D physically via A and B in 4 + 6 + 8 = 18 m. E2 reaches D via B in 4 + 8 = 12 m. Both profiles can use every open edge.

| Sign changes | Signed walk from E1 | Signed walk from E2 |
| --- | --- | --- |
| None | E1 → A, blocked at A after 4 m | E2 → B → A, blocked at A after 10 m |
| Only sA | E1 → A → B → A, 16 m, cycle A → B → A | E2 → B → A → B, 16 m, cycle B → A → B |
| Only sB | E1 → A, blocked at A after 4 m | E2 → B → D, arrived in 12 m |
| Both | E1 → A → B → D, arrived in 18 m | E2 → B → D, arrived in 12 m |

Each row runs from both entrances under standard and step-free travel. Expectations cover both reachability flags, status, target, node and corridor order, sign IDs including blocked attempts, completed steps, distances, failure location, cycle and metrics. Successful routes have zero detour and 100% efficiency. Failed walks retain partial distance and null comparison fields.

## 12. Actual verification

[Complete local results](../ENGINE_VERIFICATION.md#milestone-041) include every command, test file, failure and benchmark median. The engine and coverage runs each passed 98 tests in five files. The combined check passed lint, formatting, TypeScript, 100 Vitest tests in six files and the production build. Chromium passed two cases. V8 reported 100% statements, 99.62% branches, 100% functions and 100% lines.

Four seeded properties ran 950 cases. The [graph oracle](../../src/engine/properties.test.ts) sums integer decimetres and checks both profiles. The new numerical property constructs exact integer costs before conversion to six decimal scales, testing equality and one-unit changes on either side. No failing random seed was observed.

## 13. Remaining limitations

Binary floating-point cannot recover precision absent from imported numbers. Raw path ordering can distinguish mathematically equal decimal totals. A fractional difference inside the documented comparison allowance can normalize to equality. The benchmark times indexing, BFS and Dijkstra only. The browser checks exercise the existing workspace. The subsequent local re-audit is recorded below. No hosted run is claimed.

## 14. Lessons learned

Combine long paths with fractional inputs in the same regression. Check a genuine overrun beside every equality example. A terminal status alone cannot explain which sign failed or show where a loop began. Preserve the failed assertion so the next review can verify what changed.

## 15. Competition evidence

| [Judging category](../README.md#judging-categories) | Evidence and scope |
| --- | --- |
| Lifecycle Coverage and Depth | [Daily log](../DEVELOPMENT_LOG.md), review, reproduction, correction and reruns. Shipping remains outside this work. |
| Codex Capability Use and Fit | A repository skill surfaced a missed case, now executable as a regression. |
| Model and Reasoning-Effort Discipline | The skill journal distinguishes the interrupted attempt from the completed medium-effort review. Correction-session settings are unrecorded. |
| Working Result and Engineering Craft | Exact witnesses, integer references, failure output, build, coverage and measured benchmarks. |
| Problem Worth Solving and Originality | The synthetic example shows why a valid posted route could be flagged for unnecessary repair. Field impact remains unmeasured. |

## Milestone 04.2

**2026-12-20 IST · Choosing the correct route before scoring it.** The subsequent [independent skill audit](../SKILL_USAGE.md#milestone-042) confirmed both original corrections. It also found two new defects on the uncommitted 04.1 engine. The results in sections 1–15 describe the earlier implementation.

### WT-041-01 · A third route changes the decision

The original two-route case tests equality. Adding an unsigned 2999.999999999 m corridor gives a shorter physical route. Naive addition made the 30,000-link chain appear shorter still at 2999.999999998367 m. Dijkstra discarded the correct alternative. Compensation on the selected path then used 3000 m and incorrectly accepted the 4500 m sign.

The reviewer isolated the error with exactly representable inputs. Let L = 2⁴⁷ m. A chain beginning with L followed by 32 links of 1/64 m totals L + 0.5. Each small addition rounds away individually. The alternative costs L + 0.25. The sign costs 1.5 × (L + 0.5), or 0.375 m above the true limit. Reversing the chain lengths or blocking its first edge changed the old verdict.

**Decision.** Preserve every accepted length. A fixed millimetre grid would discard supported differences. A tolerance in the heap could erase strict improvements and make ordering inconsistent. Summing the winning path more accurately comes too late. Instead, [distance conversion](../../src/engine/graph/distance.ts) represents each finite positive JavaScript number as an integer count of 2⁻¹⁰⁷⁴ m units. The graph bounds each sum to 1127 bits. Dijkstra uses these exact costs for relaxation, heap priority and stale-entry checks. Equal costs retain the existing deterministic tie rules.

Both traversals convert the total back to a number once. This also prevents a signed walk from reporting different distances when the same lengths appear in reverse order. The original chain now reports 3000 m. The three-route cases both select the shorter direct corridor and flag the sign, including after closing the chain.

### WT-041-02 · Preserve a representable percentage

For baseline `Number.MIN_VALUE` and signed distance 4 m, dividing first produced zero. The correct efficiency is 25 minimum units. Scaling the baseline by 100 before division gives 1.24e-322%. The length bound makes this multiplication safe. If even the final percentage is too small to represent it can round to zero. An overflowing detour percentage remains null.

### Verification and trade-offs

All three new regressions failed before production edits and passed afterward. [Measured verification](../ENGINE_VERIFICATION.md#milestone-042) includes 106 engine tests, 108 total Vitest tests, 2 browser tests, coverage, benchmark medians and independent arithmetic checks. These are local implementation checks. A new independent audit of 04.2 has not occurred.

The exact ordering is relative to the binary input values. Public distances can still round to the same number, and the [derived metric allowances](../../docs/NAVIGATION_ENGINE.md#distance-and-comparison) still apply. Internal integers cost more time and memory. They never enter serialized maps or results. The earlier two-route property now has a companion that varies a competing physical alternative independently of the signed route.
