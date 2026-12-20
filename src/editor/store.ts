import { create } from 'zustand'
import {
  validateGraph,
  type NavigationMap,
  type Corridor,
  type Coordinates,
  type DirectionalSign,
  type AccessibilityProfile,
} from '@/engine'
import { example, type Kind, type Project } from './examples'
import { checkBounds, isDraftIssue, restore } from './files'

export type Selection = { nodes: string[]; edges: string[] }
export type Tool = 'select' | 'pan' | 'connect' | Kind
export type Layers = { physical: boolean; signage: boolean; failures: boolean }
export const historyLimit = 50
export const empty: Selection = { nodes: [], edges: [] }
export const nodeSelection = (id: string) => ({ nodes: [id], edges: [] })
export const edgeSelection = (id: string) => ({ nodes: [], edges: [id] })
type State = {
  project: Project
  past: Project[]
  future: Project[]
  dirty: boolean
  status: 'saved' | 'pending' | 'failed'
  selection: Selection
  tool: Tool
  from?: string
  start: string
  profile: AccessibilityProfile
  layers: Layers
  drawer?: 'tools' | 'inspector'
  panel: 'routes' | 'issues'
  expanded: boolean
  snap: boolean
  wide: boolean
  notice: string
  focus?: Selection
  loadId: number
}

function initial(project: Project): State {
  return {
    project,
    past: [],
    future: [],
    dirty: false,
    status: 'pending',
    selection: empty,
    tool: 'select',
    from: undefined,
    start: project.map.nodes.find((n) => n.kind === 'entrance')?.id ?? '',
    profile:
      project.demo === 'access' && project.map.requiredProfiles.includes('stepFree')
        ? 'stepFree'
        : 'standard',
    layers: { physical: true, signage: true, failures: true },
    drawer: undefined,
    panel: 'routes',
    expanded: true,
    snap: false,
    wide: false,
    notice: '',
    focus: undefined,
    loadId: 0,
  }
}

export const useEditor = create<State>(() => {
  const { project, status } = restore()
  const original = project.demo ? example(project.demo) : undefined
  return {
    ...initial(project),
    status,
    dirty:
      status === 'saved' &&
      (project.name !== original?.name || project.map.revision !== original.map.revision),
    notice:
      status === 'failed'
        ? 'Local map unavailable. Loaded a sample. Export changes to keep a copy.'
        : '',
  }
})
const get = useEditor.getState
export const update = useEditor.setState
export const notify = (notice: string) => update({ notice })
export function loadProject(project: Project) {
  update({ ...initial(project), loadId: get().loadId + 1, snap: get().snap })
}
export function choose(tool: Tool) {
  update({ tool, from: undefined, selection: empty, drawer: undefined, notice: '' })
}
export function select(selection = empty, focus = false) {
  update({
    selection,
    ...(focus
      ? {
          focus: { ...selection },
          drawer: 'inspector',
          tool: 'select',
          from: undefined,
          wide: false,
        }
      : {}),
  })
}
function apply(project: Project, past: Project[], future: Project[], selection: Selection) {
  const { start } = get()
  update({
    project,
    past,
    future,
    selection,
    dirty: true,
    status: 'pending',
    tool: 'select',
    from: undefined,
    notice: '',
    start: project.map.nodes.some((n) => n.kind === 'entrance' && n.id === start)
      ? start
      : (project.map.nodes.find((n) => n.kind === 'entrance')?.id ?? ''),
  })
}
function edit(map: NavigationMap, selection = get().selection, name = get().project.name) {
  const { project, past } = get()
  const result = validateGraph(map)
  if (!result.ok) {
    const problem = result.issues.find((i) => !isDraftIssue(i))
    if (problem) {
      notify(
        problem.code === 'invalid-sign-direction'
          ? 'A sign uses the reverse direction. Change or remove that instruction before making this corridor one-way.'
          : problem.message,
      )
      return false
    }
  }
  try {
    checkBounds(map)
  } catch (error) {
    notify(String(error))
    return false
  }
  const revision = Math.min(project.map.revision + 1, Number.MAX_SAFE_INTEGER)
  apply(
    { ...project, name, map: { ...map, revision } },
    [...past.slice(1 - historyLimit), project],
    [],
    selection,
  )
  return true
}

export function history(direction: 'undo' | 'redo') {
  const { project, past, future } = get()
  const undo = direction === 'undo'
  const next = undo ? past.at(-1) : future.at(-1)
  if (!next) return
  apply(
    next,
    undo ? past.slice(0, -1) : [...past, project],
    undo ? [...future, project] : future.slice(0, -1),
    empty,
  )
}
function nextId(prefix: string, items: readonly { id: string }[]) {
  const ids = new Set(items.map((n) => n.id))
  let i = items.length + 1
  while (ids.has(prefix + '-' + i)) i++
  return prefix + '-' + i
}
export function rename(name: string) {
  if (!name.trim() || name.length > 80) return false
  return name.trim() === get().project.name || edit(get().project.map, get().selection, name.trim())
}
export function setDestination(id: string) {
  const { map } = get().project
  if (map.nodes.some((n) => n.id === id && n.kind === 'destination'))
    edit({ ...map, activeDestination: id })
}
export function addNode(kind: Kind, p: Coordinates) {
  const { map } = get().project
  const id = nextId(kind, map.nodes)
  const label = kind[0]!.toUpperCase() + kind.slice(1) + ' ' + id.split('-')[1]
  const node = { id, label, kind, x: p.x, y: p.y }
  return edit(
    {
      ...map,
      nodes: [...map.nodes, node],
      activeDestination: map.activeDestination || (kind === 'destination' ? id : ''),
    },
    nodeSelection(id),
  )
}
export function move(positions: ReadonlyMap<string, Coordinates>) {
  const { map } = get().project
  const nodes = map.nodes.map((n) => {
    const p = positions.get(n.id)
    return p && (p.x !== n.x || p.y !== n.y) ? { ...n, x: p.x, y: p.y } : n
  })
  if (nodes.some((n, i) => n !== map.nodes[i])) return edit({ ...map, nodes })
  return true
}
export function labelNode(id: string, label: string) {
  const { map } = get().project
  return edit({
    ...map,
    nodes: map.nodes.map((n) => (n.id === id ? { ...n, label: label.trim() } : n)),
  })
}
export function connect(a: string, b: string) {
  const { map } = get().project
  if (a === b) {
    notify('Choose a different node for the other end.')
    return false
  }
  const id = nextId('corridor', map.corridors)
  const corridor: Corridor = {
    id,
    a,
    b,
    lengthM: 10,
    blocked: false,
    stepFree: true,
    direction: 'both',
  }
  return edit({ ...map, corridors: [...map.corridors, corridor] }, edgeSelection(id))
}
export function patchCorridor(
  id: string,
  patch: Partial<Pick<Corridor, 'blocked' | 'lengthM' | 'direction' | 'stepFree'>>,
) {
  const { map } = get().project
  return edit({
    ...map,
    corridors: map.corridors.map((c) => (c.id === id ? { ...c, ...patch } : c)),
  })
}
export function setSign(at: string, forDestination: string, corridorId: string) {
  const { map } = get().project
  const old = map.signs.find((s) => s.at === at && s.forDestination === forDestination)
  const next: DirectionalSign = {
    id: old?.id ?? nextId('sign', map.signs),
    at,
    forDestination,
    corridorId,
    ...(old?.reverseCorridorId
      ? {
          reverseCorridorId:
            old.reverseCorridorId === corridorId ? old.corridorId : old.reverseCorridorId,
        }
      : {}),
  }
  const signs = old
    ? map.signs.flatMap((s) => (s === old ? (corridorId ? [next] : []) : [s]))
    : [...map.signs, next]
  return edit({ ...map, signs })
}
export function deletion(map: NavigationMap, selection: Selection) {
  const removedNodes = new Set(selection.nodes)
  const removedEdges = new Set(selection.edges)
  const nodes = map.nodes.filter((n) => !removedNodes.has(n.id))
  const corridors = map.corridors.filter((c) => {
    if (removedNodes.has(c.a) || removedNodes.has(c.b)) removedEdges.add(c.id)
    return !removedEdges.has(c.id)
  })
  const signs = map.signs.flatMap((s) => {
    if (
      removedNodes.has(s.at) ||
      removedNodes.has(s.forDestination) ||
      removedEdges.has(s.corridorId)
    )
      return []
    if (s.reverseCorridorId && removedEdges.has(s.reverseCorridorId)) {
      const { id, at, forDestination, corridorId } = s
      return [{ id, at, forDestination, corridorId }]
    }
    return [s]
  })
  const activeDestination = removedNodes.has(map.activeDestination)
    ? (nodes.find((n) => n.kind === 'destination')?.id ?? '')
    : map.activeDestination
  return { ...map, nodes, corridors, signs, activeDestination }
}
export function deleteSelection() {
  const {
    project: { map },
    selection,
  } = get()
  if (!selection.nodes.length && !selection.edges.length) return
  const next = deletion(map, selection)
  const summary = [
    map.nodes.length - next.nodes.length + ' nodes',
    map.corridors.length - next.corridors.length + ' corridors',
    map.signs.length - next.signs.length + ' signs',
  ]
  const alternates = map.signs.filter(
    (s) => s.reverseCorridorId && next.signs.some((n) => n.id === s.id && !n.reverseCorridorId),
  ).length
  if (
    window.confirm(
      'Delete ' +
        summary.join(', ') +
        '?' +
        (alternates ? ' This also removes ' + alternates + ' alternate instructions.' : ''),
    )
  ) {
    edit(next, empty)
  }
}
