import { useRef } from 'react'
import {
  ChevronDown,
  Check,
  CloudCheck,
  CloudOff,
  Download,
  FilePlus2,
  GraduationCap,
  GripVertical,
  Hand,
  LoaderCircle,
  MousePointer2,
  MoveUpRight,
  PanelLeftClose,
  Pencil,
  Play,
  Redo2,
  Repeat2,
  RotateCcw,
  ShieldCheck,
  Undo2,
  Upload,
  Accessibility,
  Warehouse,
} from 'lucide-react'
import { Field } from './Fields'
import { examples, demos, example, blank, type Demo, kinds, type Project } from './examples'
import { types } from './icons'
import { decode, download, maxBytes, sizeMessage } from './files'
import { useEditor, choose, history, loadProject, notify, rename, update } from './store'

function replace(project: Project) {
  if (
    !useEditor.getState().dirty ||
    window.confirm('Replace your edited map? Export JSON first if you want a separate copy.')
  )
    loadProject(project)
}
async function importFile(file: File, picker: HTMLInputElement) {
  try {
    if (file.size > maxBytes) throw Error(sizeMessage)
    const text = await file.text()
    // Ignore a late read if the editor has been closed to run a simulation.
    if (picker.isConnected) replace(decode(text))
  } catch (error) {
    if (!picker.isConnected) return
    notify('Import failed. ' + (error instanceof Error ? error.message : 'Cannot read this file.'))
  }
}
export function Toolbar({ simulate }: { simulate: () => void }) {
  const { project, status, past, future } = useEditor()
  const input = useRef<HTMLInputElement>(null)
  const Status = status === 'saved' ? CloudCheck : status === 'pending' ? LoaderCircle : CloudOff
  const message =
    status === 'saved' ? 'Saved locally' : status === 'pending' ? 'Saving…' : 'Save failed'
  return (
    <header>
      <div className="brand">
        <img src="/mark.svg" alt="" />
        WrongTurn
      </div>
      <div className="title-group">
        <div className="project-title">
          <Field key={project.map.mapId} label="Project name" value={project.name} save={rename} />
          <Pencil size={13} />
        </div>
        <label className="demo-picker icon" title="Choose a demo map">
          <ChevronDown />
          <select
            aria-label="Demo map"
            value={project.demo ?? ''}
            onChange={(e) => {
              const key = demos.find((d) => d === e.target.value)
              if (key) replace(example(key))
              if (e.target.value === 'blank') replace(blank())
            }}
          >
            <option disabled value="">
              Choose map
            </option>
            {demos.map((k) => (
              <option key={k} value={k}>
                {examples[k]}
              </option>
            ))}
            <option value="blank">New blank map</option>
          </select>
        </label>
      </div>
      <span role="status" className={'save ' + status} title={message}>
        <Status />
        <span>{message}</span>
      </span>
      <div className="actions">
        <button
          aria-label="Undo"
          className="icon"
          disabled={!past.length}
          title="Undo (Ctrl+Z)"
          onClick={() => history('undo')}
        >
          <Undo2 />
        </button>
        <button
          aria-label="Redo"
          className="icon"
          disabled={!future.length}
          title="Redo (Ctrl+Y)"
          onClick={() => history('redo')}
        >
          <Redo2 />
        </button>
        <i />
        <input
          ref={input}
          hidden
          type="file"
          accept=".json,application/json"
          aria-label="Map file"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void importFile(file, e.currentTarget)
          }}
        />
        <button title="Import JSON" aria-label="Import JSON" onClick={() => input.current?.click()}>
          <Upload />
          <span>Import</span>
        </button>
        <button
          title="Export JSON"
          aria-label="Export JSON"
          onClick={() => {
            try {
              download(useEditor.getState().project)
              update({ dirty: false, notice: 'JSON download requested.' })
            } catch (error) {
              notify(String(error))
            }
          }}
        >
          <Download />
          <span>Export</span>
        </button>
        <button
          aria-label="Validate map"
          title="Validate map"
          onClick={() => update({ panel: 'issues', expanded: true, drawer: undefined, notice: '' })}
        >
          <ShieldCheck />
          <span>Validate map</span>
        </button>
        <button
          className="primary"
          aria-label="Simulate"
          title="Simulate visitors"
          onClick={simulate}
        >
          <Play fill="currentColor" />
          <span>Simulate</span>
        </button>
      </div>
    </header>
  )
}
const icons = { campus: GraduationCap, loop: Repeat2, exhibition: Warehouse, access: Accessibility }
const modes = [
  ['select', 'Select', 'V', MousePointer2],
  ['pan', 'Pan', 'H', Hand],
  ['connect', 'Corridor', 'C', MoveUpRight],
] as const
export function Palette() {
  const { project, tool, drawer } = useEditor()
  function demoButton(k: Demo) {
    const Icon = icons[k]
    return (
      <button key={k} aria-pressed={project.demo === k} onClick={() => replace(example(k))}>
        <Icon />
        {examples[k]}
        {k === project.demo && <Check className="end" />}
      </button>
    )
  }
  return (
    <aside aria-label="Editor tools" className={'palette ' + (drawer === 'tools' ? 'open' : '')}>
      <section>
        <h2>
          Editing tools
          <button
            aria-label="Close tools"
            className="icon narrow-only"
            onClick={() => update({ drawer: undefined })}
          >
            <PanelLeftClose />
          </button>
        </h2>
        {modes.map(([id, name, shortcut, Icon]) => (
          <button key={id} onClick={() => choose(id)} aria-pressed={tool === id}>
            <Icon />
            {name}
            <kbd>{shortcut}</kbd>
          </button>
        ))}
      </section>
      <section>
        <h2>Map elements</h2>
        {kinds.map((k) => {
          const { icon: Icon, color, name } = types[k]
          return (
            <button
              draggable
              key={k}
              title={'Drag or click to place ' + name}
              onClick={() => choose(k)}
              aria-pressed={tool === k}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'copy'
                e.dataTransfer.setData('application/wrongturn', k)
              }}
            >
              <span className="tile" style={{ color }}>
                <Icon />
              </span>
              {name}
              <GripVertical className="end" />
            </button>
          )
        })}
      </section>
      <section className="examples">
        <h2>Example maps</h2>
        {demos.map(demoButton)}
      </section>
      <div className="palette-bottom">
        <button
          disabled={!project.demo}
          onClick={() => project.demo && replace(example(project.demo))}
        >
          <RotateCcw />
          Reset demo
        </button>
        <button onClick={() => replace(blank())}>
          <FilePlus2 />
          New blank map
        </button>
      </div>
    </aside>
  )
}
