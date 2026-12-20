# Deterministic navigation engine

The engine answers two questions about one fixed venue snapshot. **Dijkstra** finds the shortest route someone could take. **Follow signs** records the path someone would take by reading the posted directions. Changing only the signs leaves the physical result unchanged.

## Use the engine

Import the [public entry point](../src/engine/index.ts). The [fixture factories](../src/engine/fixtures/sampleMaps.ts) return fresh synthetic maps. This example can run in a TypeScript module at the repository root with Node 26.

```ts
import { analyzeRoute, createGraph } from './src/engine/index.ts'
import { inefficientCampus } from './src/engine/fixtures/sampleMaps.ts'

const result = createGraph(inefficientCampus())
if (result.ok) {
  const { graph } = result
  for (const start of graph.entrances) {
    for (const profile of graph.requiredProfiles) {
      console.log(profile, analyzeRoute(graph, start, { profile }))
    }
  }
} else {
  console.log(result.issues)
}
```

The example has a 10 m gate link, a 15 m link to the canteen, a 20 m link from there to the auditorium and a 50 m direct corridor from the library. Its library sign selects the long corridor. These are selected fields from the standard result.

```json
{
  "physicalReachable": true,
  "signageReachable": true,
  "shortestDistanceM": 45,
  "actualDistanceM": 60,
  "extraDistanceM": 15,
  "detourPercent": 33.33333333333333,
  "efficiencyPercent": 75,
  "excessiveDetour": false,
  "failureReason": null
}
```

The shortest path uses gate → cafe → walk. The actual walk uses gate → long. The sign at the library never inspects the baseline.

## Data boundary

See [the full two-entrance JSON](GRAPH_MODEL.md#worked-map) and [source types](../src/engine/graph/types.ts). An example pair of records from that map follows.

```json
{
  "corridor": { "id": "AD", "a": "A", "b": "D", "direction": "both", "lengthM": 6, "blocked": true, "stepFree": true },
  "sign": { "id": "sA", "at": "A", "forDestination": "D", "corridorId": "AD", "reverseCorridorId": "AB" }
}
```

The closure preserves the sign. The visitor stops at A. The alternate identifies another possible physical instruction for a future manual edit. It is never a fallback.

| Public function | Contract |
| --- | --- |
| `validateGraph(input)` | Accept an unknown value. Return `{ ok: true, map }` with validated fields copied into a fresh document, or `{ ok: false, issues }`. Ignore unknown fields. |
| `createGraph(input)` | Validate and construct a detached, read-only indexed snapshot. Return `{ ok: true, graph }` or the same failure shape. |
| `parseGraphJson(text)` | Parse JSON and build the graph. A syntax error yields an `invalid-json` issue. |
| `traversable(graph, from, profile?)` | Eligible outgoing arcs with `to` and `corridorId`, ordered by corridor ID. |
| `reachableNodes(graph, start, profile?)` | BFS discovery order, including the start. Unknown start yields an empty list. |
| `isReachable(graph, start, target?, profile?)` | Physical path existence. Pass `undefined` for the target to use the active destination. |
| `unreachableEntrances(graph, target?, profile?)` | Sorted entrance IDs without a physical route. |
| `dijkstra(graph, start, target?, profile?)` | `reachable` with ordered `nodeIds`, `corridorIds` and `distanceM`, or `unreachable`. Any two existing nodes are valid endpoints. A node reaches itself in zero metres. Unknown endpoints yield `unreachable`. |
| `followSigns(graph, start, options?)` | An entrance-to-destination navigation result with history, terminal status and diagnostic information. |
| `analyzeRoute(graph, start, options?)` | Both results as `shortest` and `navigation`, with reachability, comparisons and failure reason. |

Queries expect the graph produced by the validated boundary. Never cast arbitrary JSON to a graph. Keep the source map for edits, then rebuild. The graph and results contain plain serializable data. Read-only types do not freeze JavaScript objects at runtime. Do not modify the snapshot during use.

### Structural issue codes

Each issue has severity `error`, a stable code, a path such as `signs[1].corridorId`, a human-readable message and an entity ID where available. One malformed document can produce several issues. No partial graph is returned.

| Scope | Codes |
| --- | --- |
| Document and collections | `invalid-json`, `invalid-map`, `unsupported-schema`, `invalid-revision`, `invalid-profiles`, `invalid-collection`, `invalid-entity`, `invalid-id` |
| Identity | `duplicate-node`, `duplicate-corridor`, `duplicate-sign` |
| Node and target | `invalid-label`, `invalid-kind`, `invalid-coordinate`, `missing-entrance`, `missing-destination`, `invalid-destination` |
| Corridor | `missing-endpoint`, `self-edge`, `invalid-distance`, `invalid-direction`, `invalid-blocked`, `invalid-accessibility` |
| Instruction | `invalid-sign-node`, `invalid-sign-destination`, `invalid-sign-corridor`, `invalid-sign-direction`, `invalid-alternate`, `conflicting-sign` |

## Traversal rules

A `forward` corridor runs from a to b. A `both` corridor supports the reverse as well. Distinct parallel corridors stay distinct. A blocked corridor is excluded from physical searches. The default `standard` profile uses all other corridors. The `stepFree` profile also requires a positive step-free flag and excludes edges with a stairs endpoint. A lift is an ordinary node whose links must be explicitly accessible. This limited model cannot assess actual building compliance.

BFS uses a moving head index and enqueues each node once. The all-entrance query reverses the eligible arcs and walks from the target once. Dijkstra uses a binary min-heap with fresh entries for improvements. It discards stale entries before processing a node. Predecessors retain the exact corridor for iterative route reconstruction.

**Ties.** Compare the exact sum of the stored corridor lengths first, then ordinal node ID. Scan outgoing arcs in ordinal corridor ID order. Only a strictly shorter candidate replaces a predecessor. The first discovered equal-cost predecessor wins, including the lower ID among equally weighted parallel links. The heap, best distances and stale-entry checks use the same order. Two routes can have different costs even when their returned metre values round to the same number.

## Visitor outcomes in precedence order

Options are `{ destinationId?, profile?, maxSteps? }`. A call follows one destination, defaulting to the map's active one. Other destinations are ordinary intermediate locations. All profiles read the same signs.

| Order | Status | Meaning |
| --- | --- | --- |
| 1 | `invalid-start` | Start is missing or is not an entrance. No node visited. |
| 2 | `invalid-destination` | Target is missing or has the wrong kind. The valid entrance is recorded. |
| 3 | `arrived` | Target reached. No further sign is needed. |
| 4 | `loop` | A previously visited node repeats. Return the cycle's ordered node IDs including the repeat and its corridor IDs. |
| 5 | `step-limit-exceeded` | The supplied traversal budget is exhausted. Negative, fractional or unsafe limits allow no moves. Omit the limit for the natural termination bound. |
| 6 | `missing-sign` or `dead-end` | Without a sign, stop even if exactly one onward link exists. With no eligible exit to a node other than the previous one, report a dead end. |
| 7 | `invalid-sign` | A stale snapshot contains an inconsistent placement, target or outgoing corridor. Normal imports reject these references earlier. |
| 8 | `blocked-corridor` | The selected corridor is closed. |
| 9 | `inaccessible-route` | The selected open corridor fails the travel profile. |

Otherwise traverse the selected corridor and repeat from arrival detection. `steps` counts completed traversals. `signIds` includes the last attempted sign even if the visitor stopped there. Failed results retain `distanceM`, `failureNodeId` and a diagnostic `message`. The loop fixture visits entrance → library → canteen → library. Its witness is library → canteen → library, with corridor cafe traversed twice.

Each move depends only on the current node for a fixed graph, profile and destination. Incoming direction affects only the diagnosis of an unsigned stop. A posted instruction can reverse the visitor. The first repeated node proves a loop, and at most V moves are possible before stopping. The budget is an optional early stop.

## Distance and comparison

For successful travel of A metres against a positive baseline B, compute extra distance A − B, detour 100 × (A − B) / B and efficiency 100 × B / A. A walk above 1.5 × B triggers `excessiveDetour`. Arrival and excessive detour are independent facts.

The graph stores finite positive binary64 lengths in metres. Each is an integer multiple of 2⁻¹⁰⁷⁴ m, including subnormals. [Internal distance arithmetic](../src/engine/graph/distance.ts) counts these units with `bigint` during Dijkstra and the signed walk. Only the final total for each path is converted to a JavaScript number, including for partial walks. This keeps the public API and JSON format unchanged. The exact sum is relative to the stored inputs. Decimal precision lost before or during parsing cannot be recovered.

Milestone 04.2 replaces the previous left-to-right route totals and separate compensated metric sums. For example, 30,000 links of 0.1 m now return 3000 m. A signed 4500 m walk passes at 50% detour. If a separate 2999.999999999 m corridor is open, Dijkstra selects it and the same signed walk fails the policy.

For derived metrics, each whole-metre path has zero comparison allowance under the import bound. A path with fractional lengths uses `Number.EPSILON` times the reported total. Let a and b be the allowances for the signed and physical paths. A difference A − B no greater than a + b gives zero extra, zero detour and 100% efficiency.

The flag tests whether twice the extra distance minus B exceeds 2a + 3b. This is the 1.5× boundary with both paths' rounding allowances and avoids rounding half of a subnormal baseline. These allowances never affect routing, heap order or tie breaking.

Efficiency scales B by 100 before dividing by A. A valid path is below 2⁵³ metres, so this multiplication cannot overflow. A representable subnormal percentage survives. If the final percentage is too small to represent, it rounds to zero under ordinary number rounding. An overflowing detour percentage yields null. The caller controls display rounding.

For failures, `actualDistanceM` and all derived metrics are null. Read partial distance from `navigation.distanceM`. A physically unreachable route has a null shortest distance. The physical search can answer queries between ordinary nodes even when the visitor start or target is invalid. Use the navigation status before interpreting a comparison.

## Complexity

Let V, E and S count nodes, corridors and signs. Costs assume bounded IDs and average constant-time lookups. A bidirectional corridor creates two arcs.

| Operation | Time | Additional space |
| --- | --- | --- |
| Validate | O(V + E + S) plus string processing | O(V + E + S) |
| Build sorted indexes | O(V log V + E log E + S log S) | O(V + E + S) |
| Forward BFS | O(V + E) | O(V + maximum outdegree) |
| All-entrance reverse BFS | O(V + E) | O(V + E) |
| Dijkstra with lazy heap entries | O(V + E log(E + 1)) | O(V + E) |
| Signed walk | O(V) plus scanning exits at an unsigned stop | O(V) plus those exits |
| Route analysis | One Dijkstra search, one signed walk and O(V) to check for fractional lengths | O(V + E) |

The graph length bound limits each path cost to 1127 bits. Integer addition and comparison have a higher constant cost than ordinary number arithmetic. The [benchmark record](../evidence/ENGINE_VERIFICATION.md#milestone-042) measures local query times.

## Scope and extensions

The [simulation](SIMULATION_ENGINE.md) caches this analysis per sampled entrance and profile on a frozen map. Single-route analysis recomputes the physical baseline. A bulk audit can later reuse reversed distance tables. An approach-sensitive policy would need a richer loop key. Capacity, sign repairs and human decision errors remain outside this library. See [verification results](../evidence/ENGINE_VERIFICATION.md) for reproducible checks and measurement limits.
