# Graph model and correctness contract

**Schema 1 · implemented in Milestone 04.** See the [public API](NAVIGATION_ENGINE.md), [requirements](PRODUCT_REQUIREMENTS.md) and [architecture](ARCHITECTURE.md). See the [implemented crowd model](SIMULATION_ENGINE.md) and the proposed repair model below.

## Two different questions

1. **Can a person get there?** Physical space is a weighted graph. Each corridor contributes one directed arc or a pair of opposite arcs. Keep only eligible arcs for the travel profile. BFS answers reachability. Dijkstra finds the shortest available route in metres.
2. **Where will the signs take them?** For a given destination the signs define a partial function from locations to outgoing corridor IDs. Follow the function until arrival, a stop or a repeated node.

A corridor can exist without an instruction. An instruction can point at a closed corridor. Keeping both facts allows the audit to explain a broken route.

## Map and invariants

| Object | Fields and meaning |
| --- | --- |
| Map | `schemaVersion` is 1. `mapId` identifies the map. `revision` is a nonnegative safe integer. `activeDestination` references one destination. `requiredProfiles` contains `standard` once and optionally `stepFree` once. |
| Node | Unique `id`, nonblank `label`, `kind` and finite `x`, `y` in floor-plan units. Positive x points right and positive y down. Coordinates never determine distance. |
| Node kinds | Require at least one `entrance` and one `destination`. The chosen destination absorbs the visitor immediately. Other destinations, entrances in transit, `junction`, `waypoint`, `stairs` and `elevator` use the same instruction rule. |
| Corridor | Unique `id`, distinct endpoint IDs `a` and `b`, positive finite `lengthM` in metres, explicit booleans `blocked` and `stepFree`. Direction `forward` permits a → b. Direction `both` also permits b → a. Parallel corridors have different IDs. |
| Sign | Unique `id`, placement `at`, target `forDestination`, selected `corridorId` and optional `reverseCorridorId`. At most one sign per placement and target. Without an alternate the sign is fixed. |

- Use nonempty printable ASCII identifiers without whitespace. Compare IDs by ordinal string order. Labels may repeat. IDs are unique within each collection.
- All references must resolve. Both sign options must be distinct outgoing corridors at the placement. They may lead to the same neighbor. A destination cannot have a sign for itself. A future flip swaps the two corridor IDs.
- Standard travel permits all open arcs. Step-free travel also requires `stepFree: true` and excludes corridors touching a stairs node. A lift never overrides an explicit restriction. Both profiles read the same sign.
- Each of the three entity arrays is limited to 100,000 records. Edge length is capped at `Number.MAX_SAFE_INTEGER / nodeCount` metres to keep bounded walk sums within a practical numeric range. Lengths are JavaScript numbers. The engine [sums their binary values exactly](NAVIGATION_ENGINE.md#distance-and-comparison) and returns distances rounded once to a number. Enforce file byte limits separately before parsing when file import is added.
- Duplicates, bad types, self-edges, conflicts and invalid references prevent construction. Disconnected components, blocked sign choices, missing directions and cycles are valid scenarios. Closures preserve sign references.
- Store the source map as JSON. Exclude image bytes, local paths, transient visitors, playback speed and worker state. A revision alone cannot identify different imports. The pre-implementation draft used neighbor IDs. Replace those references with the intended corridor IDs and assign a direction to every corridor. Never guess between parallel edges.

## Worked map

This synthetic fixture describes the situation **after** corridor AD closes. Its starting revision is illustrative.

```json
{
  "schemaVersion": 1,
  "mapId": "hall-demo",
  "revision": 1,
  "activeDestination": "D",
  "requiredProfiles": ["standard", "stepFree"],
  "nodes": [
    { "id": "E1", "kind": "entrance", "label": "West gate", "x": 0, "y": 4 },
    { "id": "E2", "kind": "entrance", "label": "East gate", "x": 14, "y": 4 },
    { "id": "A", "kind": "junction", "label": "Lobby", "x": 4, "y": 4 },
    { "id": "B", "kind": "junction", "label": "Atrium", "x": 10, "y": 4 },
    { "id": "D", "kind": "destination", "label": "Seminar Hall", "x": 7, "y": 0 }
  ],
  "corridors": [
    { "id": "E1A", "a": "E1", "b": "A", "direction": "both", "lengthM": 4, "blocked": false, "stepFree": true },
    { "id": "E2B", "a": "E2", "b": "B", "direction": "both", "lengthM": 4, "blocked": false, "stepFree": true },
    { "id": "AB", "a": "A", "b": "B", "direction": "both", "lengthM": 6, "blocked": false, "stepFree": true },
    { "id": "AD", "a": "A", "b": "D", "direction": "both", "lengthM": 6, "blocked": true, "stepFree": true },
    { "id": "BD", "a": "B", "b": "D", "direction": "both", "lengthM": 8, "blocked": false, "stepFree": true }
  ],
  "signs": [
    { "id": "s1", "at": "E1", "forDestination": "D", "corridorId": "E1A" },
    { "id": "s2", "at": "E2", "forDestination": "D", "corridorId": "E2B" },
    { "id": "sA", "at": "A", "forDestination": "D", "corridorId": "AD", "reverseCorridorId": "AB" },
    { "id": "sB", "at": "B", "forDestination": "D", "corridorId": "AB", "reverseCorridorId": "BD" }
  ]
}
```

### Expected outcomes for the fixture

Both profiles have the same eligible edges. Shortest distances are 18 m from E1 and 12 m from E2. A blocked edge contributes no walked distance.

| Changes relative to input | From E1 | From E2 |
| --- | --- | --- |
| None | E1 → A, blocked at A | E2 → B → A, blocked at A |
| Only sA | E1 → A → B → A, loop | E2 → B → A → B, loop |
| Only sB | E1 → A, blocked at A | E2 → B → D, 12 m |
| Both | E1 → A → B → D, 18 m | E2 → B → D, 12 m |

The four rows exhaust the two binary choices. Only the last satisfies all four entrance/profile pairs. The proposed field sequence is **sB at Atrium, change A to D**, then **sA at Lobby, change D to B**.

## Validation and loop detection

Compute the physical baseline and the signed walk independently. Physical disconnection and a failed instruction can both be reported. Only traversed corridors count toward distance.

```text
walk(graph, entrance, destination, profile, optional limit):
    check the entrance, then the destination
    path = [entrance], edges = [], firstIndex = empty map
    repeat:
        v = last(path)
        if v == destination: return arrived
        if v in firstIndex:
            i = firstIndex[v]
            return loop(path[i:], edges[i:])
        if step budget exhausted: return step-limit-exceeded
        firstIndex[v] = size(edges)
        sign = instructionAt(v, destination)
        if absent:
            if there is an eligible exit to a node other than the previous one:
                return missing-sign
            return dead-end
        record sign ID and resolve its outgoing corridor
        if inconsistent: return invalid-sign
        if closed: return blocked-corridor
        if excluded by profile: return inaccessible-route
        add corridor length, append corridor ID and append next node
```

Even a sole exit requires a sign. A previous node changes only the diagnosis at an unsigned stop. No continuation depends on the incoming direction. A fixed map, target and profile therefore make the first repeated node conclusive evidence of a loop. The closing edge and repeated node are included in the witness. The walk makes at most V moves.

For successful walks, flag distances greater than 1.5 times the eligible baseline with a [small rounding tolerance](NAVIGATION_ENGINE.md#distance-and-comparison). Equality passes. A future map audit should run every required entrance/profile pair and list unused active signs facing closures separately.

## Visitors and replay

**Milestone 06.** The [simulation engine](SIMULATION_ENGINE.md) assigns stable IDs, balances selected entrances in sorted order and generates profiles, speeds and spawn times using separate deterministic streams. It shares the signed trace and eligible physical baseline for each sampled entrance and profile. A physical path never supplies a missing sign. A single run can sample only part of the required audit matrix.

Each simulation uses a detached, frozen schema 1 map. The event clock uses integer microseconds. Progress comes from elapsed travel time, speed and cumulative physical corridor lengths. A repeated node terminates movement at the end of the cycle-closing traversal. Simultaneous terminal events use visitor ID order. Export includes the snapshot, configuration, seed, generator and engine versions, aggregate results and failed journeys. Editing requires exiting the run.

**Planned failure injection.** Chaos selects from a stably sorted list of eligible operations and targets, rebuilt after each edit. Record the actual action, target and before/after values. Replaying the edits must check their preconditions. Changing the destination or graph starts a fresh scenario. Do not reinterpret a partial walk against changed signs.

## Repair objective and search

**Planned.**

A candidate flips a subset of the active destination's reversible signs once each. Cost is the subset size. A feasible candidate passes **every** required departure under the original physical graph and detour policy. No edits to fixed signs, profiles, destination, corridor eligibility or lengths are allowed. Failure to solve with flips says nothing about adding a new sign.

```text
repair(snapshot):
    baselines = eligibleDistancesToDestination(snapshot)
    if any required departure has infinite baseline:
        return physicallyUnreachable(affected departures)
    options = active reversible sign IDs in ordinal order
    exact = size(options) <= 12
    if exact: candidates = all subsets by size, then lexicographic ID list
    else: candidates = sequence starting with the empty set, then bounded singles and pairs
    for changes in candidates:
        if cancelled or interrupted: return incomplete
        candidate = applyFlipsToCopy(snapshot, changes)
        if not fastCheckAllDepartures(candidate, baselines): continue
        used = discardFlipsOutsideFinalRequiredWalks(candidate, changes)
        if exact and used != changes: return verificationError
        changes = used
        final = applyFlipsToCopy(snapshot, changes)
        if not independentReplay(snapshot, final, changes):
            return verificationError
        order = changes sorted by increasing final hops to destination, then sign ID
        if not verifyPrefixes(snapshot, order, final): return verificationError
        if changes is empty: return alreadyValid
        if exact: return optimal(changes, order)
        return heuristic(changes, order, budgetUsed)
    if exact: return noFeasibleFlipSubset
    return searchLimitReached
```

- **Exact proof.** Enumerate by cost. The first verified solution is minimal if the check is sound and complete because all cheaper subsets have failed. At most 4,096 subsets exist at the limit. Retain the counts by cost. An interrupted search cannot establish impossibility. An unused flip in an exact result implies a cheaper solution was overlooked. Treat that, a cheaper oracle result or any verifier disagreement as a defect.
- **Larger cases.** Start with a deterministic budget of candidate evaluations and try single flips, then pairs, prioritizing locations on failed traces with ordinal ties. Report the budget and coverage. This small heuristic can miss a three-flip repair. Never label its result optimal or infer infeasibility from exhaustion.
- **Independent check.** The fast check may memoize terminal outcomes and remaining distances for shared suffixes. The verifier reconstructs the sign changes from the original, checks the exact diff and cost, and walks every departure directly with fresh visited sets and freshly computed physical distances. It must not reuse the optimizer's verdicts or cached routes. Test both against a separate small-graph oracle.
- **Order.** Remove edits outside all final required walks because reverting them cannot change any such walk. On every retained walk, fix the closest changed sign to the destination first. From a sign already changed, all downstream changed signs on its final chain are then installed. A visitor encountering that sign follows the final suffix or stops at an ineligible edge. A walk encountering no changed sign behaves as before. Thus no new loop should arise under the single-successor model.
- **Prefix verification.** Replay each installation step from the original. Compare each departure's cycle with its initial cycle, using the same directed cycle up to rotation. Reject newly looping departures and changed cycles. Record remaining loops, temporary blockages, restrictions, detours and missing directions. Confirm the last state exactly matches the verified final map. Suppress field instructions on any discrepancy. This reasoning assumes stationary signs during each walk and says nothing about people already in transit.

## Complexity and limits

For implemented bounds see [navigation engine complexity](NAVIGATION_ENGINE.md#complexity). A future solver could precompute per-profile baselines on reversed eligible arcs. With K reversible signs, R required departures, V nodes, E corridors and S signs, a simple exact search with direct walks and a fresh graph copy per candidate has an O(2^K (V + E + S + R V)) bound after indexing if it preserves the existing order. Replay F ordered edits with O(F R V) walk work on a private indexed copy.

This model excludes ambiguous arrows, capacity, hesitation, probabilistic choices and interactions between visitors. Introducing approach-dependent decisions would invalidate the node-only cycle proof and require reconsidering the repair order.
