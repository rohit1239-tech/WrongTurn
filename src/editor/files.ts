import { validateGraph, type NavigationMap, type ValidationIssue } from '@/engine'
import { demos, example, type Project } from './examples'

export const storageKey = 'wrongturn.editor.v1'
export const maxBytes = 1024 * 1024
export const limits = { nodes: 250, corridors: 500, signs: 500, coordinate: 100000 }
export const sizeMessage = 'Choose a JSON file of 1 MiB or less.'
export function isDraftIssue(issue: ValidationIssue) {
  return ['missing-entrance', 'missing-destination', 'invalid-destination'].includes(issue.code)
}
export function checkBounds(map: NavigationMap) {
  if (
    map.nodes.length > limits.nodes ||
    map.corridors.length > limits.corridors ||
    map.signs.length > limits.signs
  )
    throw Error('Editor limit exceeded. Use up to 250 nodes, 500 corridors and 500 signs.')
  if (
    map.nodes.some(
      (n) =>
        Math.abs(n.x) > limits.coordinate ||
        Math.abs(n.y) > limits.coordinate ||
        n.label.length > 80,
    )
  )
    throw Error('Keep node labels within 80 characters and coordinates within ±100000.')
  if (
    [
      map.mapId,
      ...map.nodes.map((n) => n.id),
      ...map.corridors.map((e) => e.id),
      ...map.signs.map((s) => s.id),
    ].some((id) => id.length > 100 || !/^[-a-zA-Z0-9_.:]+$/.test(id))
  )
    throw Error(
      'Use IDs up to 100 characters with letters, digits, dots, colons, underscores or hyphens.',
    )
}
function draftMap(input: unknown): input is NavigationMap {
  if (!input || typeof input !== 'object' || !('activeDestination' in input)) return false
  const result = validateGraph(input)
  return (
    !result.ok &&
    result.issues.every(isDraftIssue) &&
    (result.issues.some((i) => i.code === 'missing-destination')
      ? input.activeDestination === ''
      : !result.issues.some((i) => i.code === 'invalid-destination'))
  )
}

export function decode(text: string, local = false): Project {
  if (new Blob([text]).size > maxBytes) throw Error(sizeMessage)
  let input: unknown
  try {
    input = JSON.parse(text)
  } catch {
    throw Error('Invalid JSON. Check the file syntax.')
  }
  if (!input || typeof input !== 'object') throw Error('Expected a WrongTurn map object.')
  for (const key of ['nodes', 'corridors', 'signs'] as const) {
    const rows = Object.getOwnPropertyDescriptor(input, key)?.value
    if (Array.isArray(rows) && rows.length > limits[key])
      throw Error('Editor limit exceeded. Use at most ' + limits[key] + ' ' + key + '.')
  }
  const checked = validateGraph(input)
  let map: NavigationMap
  if (checked.ok) map = checked.map
  else if (local && draftMap(input)) map = input
  else {
    const first = checked.issues[0]!
    throw Error(first.path + ' — ' + first.message)
  }
  checkBounds(map)
  const name =
    'projectName' in input && typeof input.projectName === 'string' && input.projectName.trim()
      ? input.projectName.trim().slice(0, 80)
      : map.mapId.slice(0, 80)
  const demo =
    local && 'editorDemo' in input ? demos.find((d) => d === input.editorDemo) : undefined
  return { map, name, demo }
}

export function encode(project: Project, local = false) {
  const { map, name, demo } = project
  if (!local && !validateGraph(map).ok) throw Error('Complete the map structure before exporting.')
  checkBounds(map)
  const text = JSON.stringify(
    { ...map, projectName: name, editorDemo: local ? demo : undefined },
    null,
    local ? 0 : 2,
  )
  if (new Blob([text]).size > maxBytes) throw Error(sizeMessage)
  return text
}

export function restore() {
  try {
    const text = localStorage.getItem(storageKey)
    if (text !== null) return { project: decode(text, true), status: 'saved' as const }
  } catch {
    return { project: example('campus'), status: 'failed' as const }
  }
  return { project: example('campus'), status: 'pending' as const }
}
export function persist(project: Project) {
  try {
    localStorage.setItem(storageKey, encode(project, true))
    return true
  } catch {
    return false
  }
}

export function download(project: Project) {
  const url = URL.createObjectURL(new Blob([encode(project)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = (project.name.replace(/[^a-zA-Z0-9_-]+/g, '-') || 'wrongturn') + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
