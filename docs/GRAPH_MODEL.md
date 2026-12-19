# Graph model and correctness contract

**Proposed v1 semantics.** This is a specification for future implementation. The [requirements](PRODUCT_REQUIREMENTS.md) define product acceptance. The [architecture](ARCHITECTURE.md) describes the engine boundary.

## Two different questions

1. **Can a person get there?** Physical space is an undirected weighted graph. Filter its corridors for the travel profile. Find the shortest eligible distance to the active destination.
2. **Where will the signs take them?** For that destination the signs define a partial function from each location to at most one neighbor. Follow the function until arrival, a stop or a repeated node.

A corridor can exist without an instruction. An instruction can point at a closed corridor. Keeping both facts allows the audit to explain a broken route.

## Map and invariants

| Object | Fields and meaning |
| --- | --- |
| Map | `schemaVersion` is 1. `mapId` identifies the venue map. `revision` is a nonnegative integer for identifying saved edits. `activeDestination` references one destination. `requiredProfiles` contains `standard` and optionally `stepFree`. |
| Node | Unique `id`, nonblank `label`, `kind` of `entrance`, `junction` or `destination`, and finite `x`, `y` in floor-plan units. Positive x points right and positive y down. Coordinates affect display and printed orientation only. |
| Entrance | A starting node. Require at least one. An entrance visited mid-route follows the same sign rules as a junction. |
| Destination | At least one must exist. The active one absorbs visitors immediately. Inactive destinations act as ordinary waypoints for the active target. |
| Corridor (edge) | Unique `id`, distinct endpoint IDs `a` and `b`, positive integer `lengthM` in metres, and explicit booleans `blocked` and `stepFree`. Each unordered endpoint pair occurs at most once. |
| Directional sign | Unique `id`, source `at`, target destination `forDestination`, current neighbor `to` and optional alternate neighbor `reverseTo`. At most one sign per (source, target destination). Without an alternate the sign is fixed. |

- Use stable, nonempty ASCII identifiers and ordinal ID ordering for ties. Labels need not be unique. Display IDs alongside ambiguous labels. IDs are unique within each collection.
- All references must resolve. Both sign options must be distinct physical neighbors of the source. A sign cannot originate at its own target destination. A flip swaps the two options. Never infer the alternate from screen geometry.
- Standard travel allows every open corridor. Step-free travel also requires `stepFree: true` on each traversed corridor. Both profiles read the same instruction. Never guess eligibility from a background image or silently default an unknown value to accessible.
- Reject unknown schema versions, duplicate IDs or profiles, invalid field types, self-edges, parallel edges, invalid references and unsafe numbers. Bound inputs before allocation and ensure simple-path sums and detour comparisons fit safe integer arithmetic. Reject malformed imports with a field path and leave the current map intact.
- Disconnected components, blocked sign choices, absent signs and cycles are valid **scenarios**. Diagnose them after import. A corridor deletion must resolve any signs referring to it, including alternates. A closure preserves those references.
- Persist the map as JSON. Keep image bytes, local paths, transient visitors, playback speed and worker state out of it. Pair a frozen input map with separate run settings and ordered chaos edits for replay. A revision alone cannot identify different imports.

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
    { "id": "D", "kind": "destination", "label": "Hall", "x": 7, "y": 0 }
  ],
  "corridors": [
    { "id": "E1A", "a": "E1", "b": "A", "lengthM": 4, "blocked": false, "stepFree": true },
    { "id": "E2B", "a": "E2", "b": "B", "lengthM": 4, "blocked": false, "stepFree": true },
    { "id": "AB", "a": "A", "b": "B", "lengthM": 6, "blocked": false, "stepFree": true },
    { "id": "AD", "a": "A", "b": "D", "lengthM": 6, "blocked": true, "stepFree": true },
    { "id": "BD", "a": "B", "b": "D", "lengthM": 8, "blocked": false, "stepFree": true }
  ],
  "signs": [
    { "id": "s1", "at": "E1", "forDestination": "D", "to": "A" },
    { "id": "s2", "at": "E2", "forDestination": "D", "to": "B" },
    { "id": "sA", "at": "A", "forDestination": "D", "to": "D", "reverseTo": "B" },
    { "id": "sB", "at": "B", "forDestination": "D", "to": "A", "reverseTo": "D" }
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

Compute physical distances once from the destination with Dijkstra's algorithm per profile. Positive measured lengths make hop count insufficient. An infinite distance means physically unreachable for that profile. Report that fact even if the signed walk also fails. With a finite baseline and a failed walk, include the failing location and attempted direction.

```text
walk(map, entrance, profile):
    v = entrance
    path = []
    firstIndex = empty map
    metres = 0
    repeat:
        if v == map.activeDestination:
            return arrived(path + [v], metres)
        if v in firstIndex:
            return loop(path + [v], path[firstIndex[v]:] + [v], metres)
        firstIndex[v] = size(path)
        append v to path
        sign = instructionAt(v, map.activeDestination)
        if sign is absent: return missing(path, v, metres)
        edge = corridorBetween(v, sign.to)
        if edge.blocked: return blocked(path, edge.id, metres)
        if profile == stepFree and not edge.stepFree:
            return restricted(path, edge.id, metres)
        metres += edge.lengthM
        v = sign.to
```

A fixed map, destination and profile give each node at most one successor. A revisit therefore proves repetition. Check arrival first. A walk traverses at most as many edges as there are nodes before it terminates or repeats. Store the repeated suffix as a loop witness. A mere timeout is never proof of a cycle.

For arrivals, compare `2 × walkedMetres > 3 × shortestMetres` to flag an excessive detour. The proposed ratio is a policy choice. Equality passes. A departure passes only with a finite baseline, arrival and no excessive detour. Audit the Cartesian product of entrances and required profiles, regardless of the crowd sample. Separately flag unused active signs facing a closure as warnings. Unused signs do not add repair obligations.

## Visitors and replay

A visitor record needs an ID, entrance, profile, current node or in-progress corridor with direction and progress, distance traveled, first-visit indices or equivalent trace, and status (waiting, moving, arrived, missing, blocked, restricted or loop). Detour is an audit flag on arrival. A visitor attempts a new instruction only at a node.

Use a fixed logical tick and integer progress units. Record engine and generator versions, separate crowd and chaos seeds, count, spawn rules, tick settings, map snapshot, destination, profiles and ordered edits. Use one versioned deterministic generator per stream with an unsigned 32-bit seed. Choose starts from all required entrance/profile pairs in stable order, including disconnected starts, and randomize spawn ticks. Visitor IDs break simultaneous ties. Playback speed affects scheduling only. Do not draw random values on render, pause or worker message arrival.

Chaos selects from a stably sorted list of eligible operations and targets, rebuilt after each edit. Record the actual action, target and before/after values. Replaying the edits must check their preconditions. Changing the destination or graph starts a fresh scenario. Do not reinterpret a partial walk against changed signs.

## Repair objective and search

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

Let V be nodes, E corridors, S all signs, P profiles (at most two), R required entrance/profile pairs, K active reversible signs, F returned flips and C simulated visitors. Assume indexed neighbor and sign lookups.

| Operation | Proposed bounds |
| --- | --- |
| Index map | O(V + E + S) expected time and space with hash tables, plus sorting for stable order |
| Baselines | O(P (V + E) log V) time with an indexed binary heap, O(E + P V) space including graph and distances |
| Direct walk and audit | O(V) per departure, O(R V) for all traces. Stream traces to reuse O(V) working space per walk. |
| Exact search | At most 2^K candidates. A conservative bound using a fresh copy and direct walks is O(2^K (V + E + S + R V)) after baselines. Iterate subsets without retaining all candidates. |
| Independent check and order | Recompute baselines once for the verifier. Mark final paths and hop counts in O(R V), sort in O(F log F), and replay prefixes in O(F R V) with indexed in-place edits to a private copy. |
| Crowd | Up to O(C V) node visits and trace storage. Animation work also depends on corridor lengths, tick size and playback duration. |

Only complete routes from modeled entrances are covered. The model excludes parallel and one-way corridors, ambiguous arrows, capacity, hesitation, probabilistic choices and interactions between visitors. Introducing history-dependent choices would invalidate the node-only cycle proof and require reconsidering the repair order.
