import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import {
  ArrowLeft,
  Gauge,
  LockKeyhole,
  PanelRight,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  X,
} from 'lucide-react'
import Canvas from '@/editor/Canvas'
import type { Project } from '@/editor/examples'
import { validateGraph, type AccessibilityProfile, type NavigationMap } from '@/engine'
import {
  configurationError,
  createSimulation,
  defaultConfig,
  pauseSimulation,
  resetSimulation,
  resumeSimulation,
  simulationMetrics,
  startSimulation,
  type SimulationConfig,
} from '@/engine/simulation'
import { CrowdLayer } from './rendering/CrowdLayer'
import { usePlayback, rates, type Frames } from './usePlayback'
import { freshSeed, percent, time } from './format'
import { Settings } from './Settings'
import { Statistics, VisitorDetails } from './Details'
import { Timeline, type Panel } from './Timeline'
import './simulation.css'

const compactQuery = window.matchMedia('(max-width: 900px)')
function subscribe(callback: () => void) {
  compactQuery.addEventListener('change', callback)
  return () => compactQuery.removeEventListener('change', callback)
}

const MapView = memo(function MapView({
  map,
  frames,
  selected,
  select,
}: {
  map: NavigationMap
  frames: Frames
  selected: number | null
  select: (id: number | null) => void
}) {
  return (
    <Canvas
      simulation={{
        map,
        overlay: (network) => (
          <>
            <CrowdLayer network={network} frames={frames} selected={selected} select={select} />
            {!map.nodes.length && (
              <div className="blank">
                <strong>Map incomplete</strong>Return to the editor to add an entrance and a
                destination.
              </div>
            )}
          </>
        ),
      }}
    />
  )
})

function Drawer({
  children,
  close,
  action,
}: {
  children: ReactNode
  close: () => void
  action: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  return (
    <dialog className="sim-drawer" aria-label="Simulation panel" ref={dialog} onCancel={close}>
      <div className="sim-drawer-header">
        <button className="icon" aria-label="Close simulation panel" onClick={close}>
          <X />
        </button>
        {action}
      </div>
      {children}
    </dialog>
  )
}

const phaseNames = { ready: 'Ready', running: 'Running', paused: 'Paused', completed: 'Completed' }

export default function SimulationWorkspace({
  project,
  profile,
  exit,
}: {
  project: Project
  profile: AccessibilityProfile
  exit: () => void
}) {
  const compact = useSyncExternalStore(subscribe, () => compactQuery.matches)
  const [showPanel, setShowPanel] = useState(compact)
  const [config, setConfig] = useState<SimulationConfig>({ ...defaultConfig, profile })
  const [panel, setPanel] = useState<Panel>('events')
  const [selected, setSelected] = useState<number | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const { run, frames, show, rate, setRate } = usePlayback()
  const phase = run?.phase ?? 'ready'
  const setup = phase === 'ready',
    done = phase === 'completed'
  const map = run?.map ?? project.map
  const structuralError = useMemo(() => {
    const checked = validateGraph(project.map)
    return checked.ok ? null : 'Return to editing. ' + checked.issues[0]!.message
  }, [project.map])
  const error = problem ?? structuralError ?? configurationError(config)
  const stats = useMemo(() => run && simulationMetrics(run), [run])
  const visitor = run && selected !== null ? run.visitors[selected - 1] : null
  const select = useCallback((id: number | null) => {
    setSelected(id)
    setShowPanel(id !== null)
  }, [])
  function settings(patch: Partial<SimulationConfig>) {
    setProblem(null)
    setConfig({ ...config, ...patch })
  }
  function clear() {
    setProblem(null)
    setSelected(null)
    setPanel('events')
  }
  function start(next: SimulationConfig) {
    try {
      const initial = createSimulation(project.map, next)
      clear()
      setConfig(next)
      const started = startSimulation(initial)
      show(started)
      setShowPanel(false)
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'This simulation could not start.')
      setShowPanel(true)
    }
  }
  function reset() {
    clear()
    show(resetSimulation(frames.read()!))
    setShowPanel(true)
  }
  function play() {
    const live = frames.read()
    if (!live || live.phase === 'ready') start(config)
    else if (live.phase === 'running') show(pauseSimulation(live))
    else if (live.phase === 'paused') {
      show(resumeSimulation(live))
      setShowPanel(false)
    } else start(live.config)
  }
  function failures(visitorId: number) {
    setPanel('failures')
    select(visitorId)
  }
  const action = (
    <button className="primary sim-play" disabled={setup && !!error} onClick={play}>
      {phase === 'running' ? (
        <Pause fill="currentColor" />
      ) : done ? (
        <RotateCw />
      ) : (
        <Play fill="currentColor" />
      )}
      {setup ? 'Run simulation' : phase === 'running' ? 'Pause' : done ? 'Replay' : 'Resume'}
    </button>
  )
  const sidebar = setup ? (
    <Settings map={map} config={config} error={error} update={settings} />
  ) : (
    run &&
    stats &&
    (visitor ? (
      <VisitorDetails run={run} visitor={visitor} clear={() => setSelected(null)} />
    ) : (
      <Statistics
        run={run}
        metrics={stats}
        problem={problem}
        inspectFailures={failures}
        newSeed={() => start({ ...config, seed: freshSeed(config.seed) })}
      />
    ))
  )
  const progress = stats?.completionPercent ?? 0
  return (
    <main className="simulation" aria-label="Simulation workspace">
      <header>
        <div className="brand">
          <img src="/mark.svg" alt="" />
          WrongTurn
        </div>
        <strong className="sim-project" title={project.name}>
          {project.name}
        </strong>
        <span className="sim-lock">
          <LockKeyhole />
          Editing locked
        </span>
        <div className="sim-actions">
          <button onClick={exit} aria-label="Exit simulation">
            <ArrowLeft />
            Exit<span> simulation</span>
          </button>
          {!setup && (
            <button title="Reset simulation" aria-label="Reset simulation" onClick={reset}>
              <RotateCcw />
              <span>Reset</span>
            </button>
          )}
          {action}
        </div>
      </header>
      <div className="center">
        <div className="sim-controls">
          <span className={'sim-phase ' + phase} role="status">
            {phaseNames[phase]}
          </span>
          <time aria-label="Simulated elapsed time">{time(stats?.elapsedS ?? 0)}</time>
          <div className="sim-progress">
            <span>
              {stats?.completed ?? 0} /{' '}
              {Number.isFinite(config.population) ? config.population : '—'} finished
            </span>
            <strong>{percent(progress)}</strong>
            <progress max="100" value={progress} aria-label="Visitor completion" />
          </div>
          <div className="sim-speed" role="group" aria-label="Playback speed">
            <Gauge />
            {rates.map((speed) => (
              <button key={speed} aria-pressed={rate === speed} onClick={() => setRate(speed)}>
                {speed}×
              </button>
            ))}
          </div>
          {compact && (
            <button className="sim-open" onClick={() => setShowPanel(true)}>
              <PanelRight />
              {setup ? 'Settings' : visitor ? 'Visitor' : done ? 'Results' : 'Statistics'}
            </button>
          )}
        </div>
        <MapView map={map} frames={frames} selected={selected} select={select} />
        <Timeline
          run={run}
          failed={stats?.failed ?? 0}
          panel={panel}
          setPanel={setPanel}
          selected={selected}
          select={select}
        />
      </div>
      {compact ? (
        showPanel && (
          <Drawer action={action} close={() => setShowPanel(false)}>
            {sidebar}
          </Drawer>
        )
      ) : (
        <aside
          key={visitor?.id ?? (setup ? 'setup' : 'run')}
          className="sim-side"
          aria-label="Simulation panel"
        >
          {sidebar}
        </aside>
      )}
    </main>
  )
}
