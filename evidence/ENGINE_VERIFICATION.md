# Engine verification · Milestone 04

Local results from 2026-12-20 IST on `feat/navigation-engine`, starting at `40ea7ae` with the uncommitted engine changes. Windows x64 10.0.26300, Intel Core i5-12500H, Node 26.14.0, npm 11.21.3, Vitest 5.1.2, V8 coverage provider 5.1.2 and fast-check 5.0.1.

## Checks performed

| Command | Observed outcome |
| --- | --- |
| `npm run test:engine` | 66 tests passed across 4 files in the Node project. |
| `npm run test:coverage` | The same 66 tests passed with coverage collection. |
| `npm run benchmark:engine` | Completed all three fixture sizes and validated the physical distance and reachable node count before timing. |
| `npm run check` | ESLint, Prettier, strict TypeScript, 68 Vitest tests in 5 files and the Vite production build passed. The 68 include 66 engine tests and 2 existing component tests. |
| `npm run test:e2e` | 2 Chromium cases passed at 390 px and 1440 px. The runner reported a terminal color setting conflict. |
| `git check-ignore coverage/index.html coverage/coverage-summary.json` | Both generated reports are ignored. |

A standalone strict TypeScript check of `src/engine/index.ts` using `--ignoreConfig --lib es2023` passed without DOM declarations. A Node assertion compared the JSON from [the worked example](../docs/GRAPH_MODEL.md#worked-map) with `blockedExhibition()` and found them equal. Running the example queries directly produced the routes below.

## Engine coverage

V8 report scope is `src/engine/**/*.ts` excluding tests and the fixtures directory. These percentages describe executable engine code. They exclude the UI, benchmark and test helpers.

| Measure | Covered | Percent |
| --- | ---: | ---: |
| Statements | 296 / 296 | 100% |
| Branches | 265 / 266 | 99.62% |
| Functions | 45 / 45 | 100% |
| Lines | 267 / 267 | 100% |

The remaining branch is in the ID comparator in `graph/createGraph.ts`. Duplicate IDs are rejected before sorting.

## Regression evidence

- The independent shortest route was entrance → library → canteen → auditorium, using gate, cafe and walk for 45 m. The posted route was entrance → library → auditorium, using gate and long for 60 m. The extra 15 m produced a 33.33333333333333% detour and 75% efficiency.
- The loop fixture visited entrance → library → canteen → library. The returned cycle was library → canteen → library, using cafe twice. The walk stopped after 3 steps and 40 m.
- The missing sign stopped the visitor after 10 m. Successful distance, extra distance, detour and efficiency were null. The step-free fixture had a 35 m eligible route but the posted flight of stairs stopped the visitor at the library.
- Both profiles and both gates were checked across all four manual sign configurations in the exhibition fixture. The baseline distances were 18 m and 12 m. Changing A alone produced loops. Changing B alone allowed E2 to arrive. Both changes allowed both gates to reach the hall.
- A 12,000-node line completed iterative BFS, path reconstruction and signed walking. Redirecting the penultimate instruction produced the exact cycle 11997 → 11998 → 11997.

### Seeded properties

The [property suite](../src/engine/properties.test.ts) uses a fixed generator and seed per property. Each generated graph has 2–8 nodes and 1–24 corridors before edits. The counts are generated examples within three tests.

| Seed | Cases | Checks |
| ---: | ---: | --- |
| 20261220 | 250 | Both profiles, independent Bellman–Ford distances and reachable sets, valid corridor witnesses, signed-route lower bound, termination, deterministic replay, permutations and immutability |
| 20261221 | 250 | Closing a link cannot shorten the physical optimum. Adding an available link cannot lengthen it. |
| 20261222 | 150 | Arbitrary JSON roots and malformed nested data produce a structured result without throwing. |

No failing fast-check seed was observed. Keep any future failure's seed, shrink path, generator version and minimized map together.

## Benchmark

The [local benchmark](../tests/benchmark.engine.ts) uses a bidirectional chain of 1 m links and forward links spanning seven nodes at 8.5 m. Those links exercise stale heap entries. The start is node 0 and the target is the last node. Each operation uses five warmups and the median of 21 individual samples measured with the Node performance clock.

| Nodes | Corridors | Validate and index (ms) | Full BFS (ms) | Dijkstra with path (ms) |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 192 | 0.1915 | 0.0381 | 0.0844 |
| 1,000 | 1,992 | 1.8270 | 0.2801 | 0.3374 |
| 5,000 | 9,992 | 9.3766 | 0.7219 | 1.4259 |

Fixture generation is outside the timed section. Queries reuse the indexed graph. These are single-machine observations on a sparse synthetic topology. JIT warmup, garbage collection and system load can affect them. They do not measure a browser, a worker boundary, all-entrance audit throughput, crowd rendering or automatic repair. No timing threshold is used in CI.

## Failures and corrections

1. Before implementation, the first engine test run failed to import the missing entry point. No assertions ran. After implementation the three initial regressions passed. Strict TypeScript then caught a lost input narrowing and access to a route field on an unreachable result. Preserved the narrowed input in the callback and checked the result discriminant.
2. The expanded suite returned 58 passes and one failure. A non-finite corridor length also produced an incorrect unknown-corridor issue on its sign. Separated declared IDs from validated records and added the equivalent malformed-coordinate regression for nodes.
3. The first property suite failed during collection because fast-check 5 has no default export. Changed to a namespace import. The existing 59 tests and three properties then passed.
4. A later run returned 64 passes and one failure. Three 0.1 m steps produced 5.551115123125783e-17 m of extra distance compared with a direct 0.3 m link. Normalized derived comparisons within a capped floating-point tolerance while retaining the original sums and strict shortest-path ordering.
5. The first combined check stopped at formatting. Git had checked out 17 files with CRLF while Prettier required LF. Added targeted checkout attributes and ran `npm run format`. The repeated check passed. Git confirmed no content diff for the existing visual interface or e2e test.

The implementation covers deterministic individual walks. It assumes explicit signs and a fixed graph per query. No editor integration, hosted run or remote review is claimed for this milestone.

## Milestone 04.1

Recorded on 2026-12-20 IST in the uncommitted `feat/navigation-engine` working tree based on `40ea7ae`. The Milestone 04 measurements above describe the earlier implementation. These local runs used Windows x64 10.0.26300, Intel Core i5-12500H, Node 26.14.0, npm 11.21.3, Vitest and V8 coverage 5.1.2, fast-check 5.0.1 and Vite 8.4.4.

### Failure and recovery

The [preceding review](REVIEW_LOG.md#milestone-041) reported a false detour at equality and incomplete path checks. Before changing production code, `npm run test:engine -- numerical.test.ts` failed its only test in [numerical.test.ts](../src/engine/navigation/numerical.test.ts). The distance checks passed. The original assertion at line 21 failed with this excerpt.

```text
AssertionError: expected true to be false // Object.is equality
- Expected
+ Received

- false
+ true

 Test Files  1 failed (1)
      Tests  1 failed (1)
```

- The physical chain of 30,000 × 0.1 m summed to 2999.999999998367 m. A direct 4500 m sign exceeded the computed threshold by 2.4492692318744957e-9 m. The old 1e-9 m cap rejected equality.
- Still on the original code, `npm run test:engine -- numerical.test.ts validation.test.ts` gave 51 passes and 4 failures. The additional failures involved equal 3000 m walks, the fractional chain as the signed walk and twice the smallest positive distance. After the first correction all 55 passed.
- The first expanded engine run passed 95 tests. A separate `npm run typecheck` then reported TS2345 in the exhibition table. A typed set handles the empty flip list. The repeat type check passed. The verbose route run passed 29 cases, including 16 named exhibition cases.
- During self-review, `npm run test:engine -- numerical.test.ts -t 0.81` failed the selected test and skipped 13 by filter. A signed 0.81 + 0.06 m against 0.58 m still returned true at equality. Accounting for both paths' rounding and comparing twice the extra distance to the baseline fixed it. The complete numerical file then passed 16/16.
- Repeating the direct probe after the correction preserved both raw distances. The 4500 m result changed from 50.00000000008165% and flagged to 50% and accepted. The signed distances 4500.00000001 m and 4500.01 m remained flagged. The equal 3000 m case returned zero extra and 100% efficiency.

### Final local verification

| Command | Files | Passed | Failed | Additional result |
| --- | ---: | ---: | ---: | --- |
| `npm run test:engine` | 5 | 98 | 0 | Node engine project |
| `npm run test:coverage` | 5 | 98 | 0 | V8 coverage collected |
| `npm run benchmark:engine` | — | — | — | All three fixture checks and timing loops completed |
| `npm run check` | 6 | 100 | 0 | ESLint, Prettier, strict TypeScript, Vitest and Vite production build passed |
| `npm run test:e2e` | 1 | 2 | 0 | Chromium preview at 390 px and 1440 px. Node warned about conflicting terminal color settings. |

The five files under `src/engine/` were `algorithms/physical.test.ts`, `graph/validation.test.ts`, `navigation/numerical.test.ts`, `navigation/route.test.ts` and `properties.test.ts`. The full run added `src/App.test.tsx`. Playwright used `tests/e2e/workspace.spec.ts`. The counts overlap across commands.

V8 measured 305/305 statements (100%), 269/270 branches (99.62%), 46/46 functions (100%) and 276/276 lines (100%) under the original scope. The outstanding branch is still the equal-ID comparator at `graph/createGraph.ts:8`.

The original three seeds and counts above ran again. The Bellman–Ford oracle now accumulates integer decimetres. Returned walks must match independent corridor sums, successful walks cannot be shorter than the optimum and closing a link cannot improve it. Seed `20261223` added 300 comparisons of a chain and a direct link in six decimal scales, with exact integer expectations around 1.5×. This gives 950 generated cases in four properties. No fast-check failure was observed.

### Local benchmark medians

The same [benchmark](../tests/benchmark.engine.ts) used five warmups and 21 timed samples per operation. Values are milliseconds.

| Nodes | Corridors | Validate and index | Full BFS | Dijkstra with path |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 192 | 0.1687 | 0.0375 | 0.0853 |
| 1,000 | 1,992 | 1.8502 | 0.3286 | 0.4315 |
| 5,000 | 9,992 | 9.1973 | 0.7321 | 1.4616 |

The benchmark omits `analyzeRoute`, including its extra pass over successful paths. See the [case study](case-studies/001-numerical-correctness.md) for the reasoning and limitations. The subsequent [independent audit](REVIEW_LOG.md#milestone-042) led to Milestone 04.2.

## Milestone 04.2

2026-12-20 IST · Local, uncommitted `feat/navigation-engine` at `40ea7ae`. Windows x64 10.0.26300, Core i5-12500H, Node 26.14.0, npm 11.21.3, Vitest and V8 coverage 5.1.2, fast-check 5.0.1.

### Reproduction and correction

The [independent audit of 04.1](REVIEW_LOG.md#milestone-042) identified two defects. Before production edits, `npm run test:engine -- numerical.test.ts -t WT-041` exited 1. The signed choices and distances were correct. Both physical searches selected the chain and incorrectly accepted the detour. The efficiency calculation lost a positive percentage. Selected Vitest output follows.

```text
AssertionError: expected 2999.999999998367 to be 2999.999999999 // Object.is equality
AssertionError: expected 140737488355328 to be 140737488355328.25 // Object.is equality
AssertionError: expected false to be true // Object.is equality
AssertionError: expected 'e0' to be 'alternative' // Object.is equality
AssertionError: expected +0 to be 1.24e-322 // Object.is equality
Tests  3 failed | 16 skipped (19)
```

| [Regression](../src/engine/navigation/numerical.test.ts) | Input in metres | Corrected observation |
| --- | --- | --- |
| WT-041-01 decimal | 30,000 links of 0.1, alternative 2999.999999999, signed 4500 | Alternative selected. Detour 50.00000000005001%, flagged. |
| WT-041-01 binary | L = 2⁴⁷, then 32 links of 1/64, alternative L + 0.25, signed 1.5 × (L + 0.5) | Alternative selected at 140737488355328.25 m. Signed distance exceeds the limit by 0.375 m, flagged. |
| WT-041-02 | Baseline `Number.MIN_VALUE`, signed 4 | Efficiency 25 × `Number.MIN_VALUE` (1.24e-322%). Overflowing detour percentage remains null. |

The same filtered command passed all three regressions after the correction. The 16 skipped cases were filtered out. The expanded numerical file passed all 24 tests. Exact costs now drive route selection and final path totals. Efficiency scales the bounded baseline before division. The [case study](case-studies/001-numerical-correctness.md#milestone-042) explains both decisions.

### Verification results

| Command | Observed result |
| --- | --- |
| `npm run test:engine` | 106 passed, 0 failed in 5 files |
| `npm run test:coverage` | 106 passed, 0 failed in 5 files. Statements 315/315 (100%), branches 277/278 (99.64%), functions 49/49 (100%), lines 282/282 (100%). The equal-ID comparator at `graph/createGraph.ts:8` remains uncovered. |
| `npm run benchmark:engine` | All fixture checks passed. Medians below. |
| `npm run check` | ESLint, Prettier, strict TypeScript, 108 Vitest tests in 6 files and Vite production build passed. Includes the 106 engine tests. |
| `npm run test:e2e` | Both Chromium workspace tests passed at 390 px and 1440 px. Only the existing terminal color warning appeared. |

Six properties now run 1250 seeded examples. Seed `20261224` adds 200 three-route comparisons with exact unit counts, reversed order, ties, closures and input isolation. Seed `20261225` adds 100 subnormal percentages with integer expectations. The bounded graph property checks path totals by independently scaling each edge to whole units of 2⁻⁵⁶ m. No random failure was observed.

Additional in-memory self-checks matched Python rational sums for 4504 inputs across binary exponents −1074 through 51. The published JSON matched the exhibition fixture and all 16 frozen-input cases passed. Replaying the earlier four-node enumeration produced no mismatches across 4096 configurations, 8192 physical queries and 40,960 signed walks. These probes ran outside Vitest.

### Benchmark medians in milliseconds

| Nodes | Corridors | Validate and index | Full BFS | Dijkstra with path |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 192 | 0.3352 | 0.0742 | 0.2078 |
| 1,000 | 1,992 | 3.3051 | 0.5143 | 1.1441 |
| 5,000 | 9,992 | 17.7219 | 1.4891 | 6.0387 |

The [same sparse fixture](../tests/benchmark.engine.ts) used five warmups and 21 timed samples per operation. The earlier independent audit measured 1.5137 ms for 5000-node Dijkstra. Exact integer costs add work. These two local runs cannot isolate that cost from system load. Neither run times the entire analysis or browser rendering.
