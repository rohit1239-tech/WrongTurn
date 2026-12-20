import { useMemo, useEffect, lazy, Suspense, useState } from 'react'
import { X } from 'lucide-react'
import { Palette, Toolbar } from './editor/Toolbar'
import Canvas from './editor/Canvas'
import Inspector from './editor/Inspector'
import Diagnostics from './editor/Diagnostics'
import { inspect } from './editor/analysis'
import { choose, deleteSelection, history, update, useEditor } from './editor/store'
import { persist } from './editor/files'

const SimulationWorkspace = lazy(() => import('./features/simulation/Workspace'))

function shortcuts(e: KeyboardEvent) {
  if (
    e.defaultPrevented ||
    (e.target instanceof HTMLElement && e.target.closest('input,select,textarea,[contenteditable]'))
  )
    return
  const key = e.key.toLowerCase()
  if (e.ctrlKey || e.metaKey) {
    if (key === 'z' || key === 'y') {
      e.preventDefault()
      history(key === 'y' || e.shiftKey ? 'redo' : 'undo')
    }
    return
  }
  if (e.altKey) return
  if (key === 'escape') choose('select')
  if (key === 'delete' || key === 'backspace') {
    e.preventDefault()
    deleteSelection()
  }
  if (key === 'v') choose('select')
  if (key === 'h') choose('pan')
  if (key === 'c') choose('connect')
}
export default function App() {
  const { project, start, profile, status, drawer, notice } = useEditor()
  const [simulating, setSimulating] = useState(false)
  const analysis = useMemo(() => inspect(project.map), [project.map])
  const report = analysis.routes.get(start + ' ' + profile)
  useEffect(() => {
    if (simulating) return
    window.addEventListener('keydown', shortcuts)
    return () => window.removeEventListener('keydown', shortcuts)
  }, [simulating])
  useEffect(() => {
    if (status !== 'pending') return
    function save() {
      update({ status: persist(project) ? 'saved' : 'failed' })
    }
    const timer = setTimeout(save, 350)
    window.addEventListener('pagehide', save)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pagehide', save)
    }
  }, [project, status])
  if (simulating)
    return (
      <Suspense fallback={<div role="status">Opening simulation…</div>}>
        <SimulationWorkspace
          project={project}
          profile={profile}
          exit={() => setSimulating(false)}
        />
      </Suspense>
    )
  return (
    <main aria-label="Navigation workspace">
      <Toolbar
        simulate={() => {
          update({ drawer: undefined, notice: '' })
          setSimulating(true)
        }}
      />
      {drawer && (
        <button
          className={'backdrop ' + drawer}
          aria-label="Close drawer"
          onClick={() => update({ drawer: undefined })}
        />
      )}
      <Palette />
      <div className="center">
        <Canvas report={report} />
        <Diagnostics analysis={analysis} report={report} />
      </div>
      <Inspector analysis={analysis} report={report} />
      {notice && (
        <div role="alert" className="notice">
          {notice}
          <button
            className="icon"
            aria-label="Dismiss message"
            onClick={() => update({ notice: '' })}
          >
            <X />
          </button>
        </div>
      )}
    </main>
  )
}
