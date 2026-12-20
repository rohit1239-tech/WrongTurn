# WrongTurn map editor

Run `npm run dev` from the project root after [setup](../README.md#run-locally). The workspace opens your saved project or University Campus on a first visit. The examples are synthetic.

## Reproduce and correct a loop

1. Choose **Infinite Loop** in Example maps or use the chevron beside the project name. Export any edits you want to keep before confirming replacement.
2. The physical route to Auditorium is 45 m. Posted directions lead from Main Gate to Library, Canteen and back to Library. The red cycle contains Library, Canteen and corridor `cafe`. The approach from Main Gate sits outside the cycle.
3. Choose **Validate map**. There is one loop issue per required profile. Select a row to focus Canteen. The signed distance and efficiency are unavailable because the visitor never arrived.
4. In **Directional sign**, keep Auditorium as the intended destination. Change **Outgoing corridor** from Library (`cafe`) to Auditorium (`walk`). Both profiles now arrive. **Route details** shows 45 m for each path and 100% efficiency.
5. Choose **Undo** to restore the incorrect sign. **Redo** restores the correction. **Reset demo** reloads an example and clears its history.

## Draw and inspect

- Choose **New blank map**. Drag elements onto the grid or pick a type and click a position. Keyboard users can activate **Place near center**, then enter **X** and **Y**. Press Enter or leave a field to apply it. Escape discards a field draft.
- Use **Corridor** and click two different nodes in order. You can also drag a handle between nodes or select a node, choose **Connect to** and activate **Add corridor**. Parallel links keep separate IDs and can be selected through **Find element**.
- New corridors start at **10 m**, open, step-free and bidirectional. Set the real distance in the inspector. Only a finite positive number within the [engine bound](NAVIGATION_ENGINE.md) is accepted. Dragging changes coordinates only. One-way travel follows source to target. A white triangle marks the physical direction.
- Select a node, choose an intended destination and choose an outgoing corridor. A violet circled chevron shows the instruction for the **active** destination. Each node can have a separate sign per other destination. **Remove sign** lets you reproduce missing instructions. Where a fixture supplies an alternate, choosing it swaps the primary and alternate.
- A blocked corridor stays visible with a red dashed line. Its signs stay configured. A step-free visitor also avoids stairs and non-step-free corridors. The outgoing list identifies blocked or restricted choices. A one-way change that invalidates a sign is rejected until the instruction is changed or removed.
- Confirmed deletion removes selected nodes, incident or selected corridors and dependent signs. If only an alternate disappears, the primary remains. A deleted active destination falls back to another destination if present. Undo restores the entire edit.
- Pan by dragging the background and zoom with the wheel or toolbar. The percentage resets zoom to 100%. **Fit view** frames the map. The grid control toggles a 20-unit snap. In narrow portrait windows the drawing turns a quarter turn. X and Y always refer to the saved map.

## Read the engine results

Clear the selection for route settings and layer switches. Choose an entrance, the active destination and one of the map's required profiles. **Physical shortest** shows the cyan baseline. **Signage route** shows the violet dashed walk. A shared link uses both markings. **Navigation failures** highlights the failed instruction or exact cycle. Turning this layer off leaves physical closures visible.

The route panel describes the selected entrance and profile. The issue counts include **every** required entrance and profile for the active destination. A different profile can fail while the selected walk arrives. A physically unreachable destination and a stopped walk can each produce an error. An excessive detour is a warning. Select an issue to inspect its location and advice. An incomplete map has structural instructions instead of a route.

The editor displays up to four significant digits for measurements. The distance field and JSON preserve the engine value. A dash means a complete distance or efficiency is unavailable. A stopped walk can still show partial metres or a cycle. Efficiency compares the shortest distance to the completed signed distance.

| Example | What to inspect |
| --- | --- |
| University Campus | 84 m physically shortest, 104 m following signs, 80.77% efficiency |
| Infinite Loop | A repeated instruction despite a viable route |
| Blocked Exhibition | Two entrances and an alternative route. Redirect Atrium to Seminar Hall first, then Lobby to Atrium. |
| Accessibility Challenge | Standard visitors arrive in 20 m. The step-free baseline is 35 m but the Library sign directs visitors to stairs. |

## Keyboard controls

| Key | Action |
| --- | --- |
| V, H, C | Select, pan, connect corridors |
| Ctrl or Command + Z | Undo |
| Ctrl or Command + Y, or Shift + Ctrl or Command + Z | Redo |
| Delete or Backspace | Request deletion of the selection |
| Escape | Clear selection or cancel the active tool |
| Shift, Ctrl or Command + click | Add or remove individual selections |
| Tab and Enter | Reach and activate labelled controls |

Editing shortcuts stay local to text fields and selectors. On small screens use **Open tools** and **Open inspector**. **Find element** and the route buttons give text access to nodes and corridors.

## Storage and files

One browser-local slot, `wrongturn.editor.v1`, saves the project after 350 ms without a committed change, with a flush on page hide. Check **Saved locally** before relying on reload. A failed read falls back to a sample and reports the failure. If a write fails, export a complete map before leaving. Browser data can be cleared and tabs share a slot. There is no account or server copy.

**Export JSON** writes the [schema v1 map](GRAPH_MODEL.md) with a project name. The file keeps active destination, required profiles, geometry, corridor IDs and lengths, closures, sign placements and alternate instructions. History, zoom, tool selection and the original demo association stay out of the export. Only local storage can hold an unfinished map without its entrance or destination.

**Import JSON** checks size, parses the object, validates it with the engine and applies editor bounds before replacement. Failures leave the current map and history in place. Text is rendered as text. A file with incorrect visitor directions is useful and can be imported if its references are structurally valid.

| Editor limit | Value |
| --- | --- |
| JSON size | 1 MiB |
| Nodes / corridors / signs | 250 / 500 / 500 |
| Coordinates | −100000 to 100000 per axis |
| Node labels and project name | 80 characters |
| IDs | Up to 100 ASCII letters, digits, dots, colons, underscores or hyphens |

## Implementation and scope

Zustand holds a single immutable project, 50 undo steps, redo, selection and UI settings. A new edit clears redo. React Flow owns the viewport. The [adapter](../src/editor/adapter.ts) derives the drawing from the project, temporary drag positions and the selected report. Movement commits once at drag end. The [analysis module](../src/editor/analysis.ts) builds a validated graph on a map change and calls the public engine for each required route. Sign options come from outgoing arcs. Traversability determines availability. No shortest-path decision changes the posted signs.

Analysis currently runs on the main thread. Large maps, many parallel links or closely spaced labels may require zooming or repositioning. A single active destination is evaluated at a time. **Simulate** opens [crowd playback](SIMULATION_ENGINE.md) for a structurally valid map, including one with broken signage. The editor profile supplies the initial simulation profile. An incomplete draft can open the settings but must be completed before starting. The project and undo history remain in memory with editing locked until **Exit simulation**. Automatic repair, printable reports and cross-device synchronization remain outside the editor. See the [verification record](../evidence/EDITOR_VERIFICATION.md) for observed coverage and remaining gaps.
