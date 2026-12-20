import { useMemo, useState } from 'react'
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock3,
  Users,
} from 'lucide-react'
import {
  visitorStatus,
  type Simulation,
  type SimulationEvent,
  type VisitorEvent,
} from '@/engine/simulation'
import { labels, nodeLabel, time, visitorName } from './format'

interface Batch {
  event: SimulationEvent
  count: number
  lastS: number
}

// Group at the same location between control actions. Keep the individual
// terminal timestamps in the run for exact inspection and export.
function batches(events: readonly SimulationEvent[]) {
  const list: Batch[] = []
  let grouped = new Map<string, Batch>()
  for (const event of events) {
    const row = { event, count: 1, lastS: event.atS }
    if (!('visitorId' in event)) {
      grouped = new Map()
      list.push(row)
      continue
    }
    const key = event.type + ' ' + event.nodeId
    const prior = grouped.get(key)
    if (prior) {
      prior.count++
      prior.lastS = event.atS
    } else {
      grouped.set(key, row)
      list.push(row)
    }
  }
  return list.reverse()
}

export type Panel = 'events' | 'visitors' | 'failures'
interface Props {
  run: Simulation | null
  failed: number
  panel: Panel
  setPanel: (value: Panel) => void
  selected: number | null
  select: (id: number) => void
}

function EventRow({ row, run, select }: { row: Batch; run: Simulation; select: Props['select'] }) {
  const { event, lastS, count } = row
  const timeLabel = time(event.atS) + (event.atS !== lastS ? ' – ' + time(lastS) : '')
  if (!('visitorId' in event))
    return (
      <div className="sim-event">
        <time>{timeLabel}</time>
        <Clock3 />
        {labels[event.type]}
      </div>
    )
  const visitor: VisitorEvent = event
  const arrived = event.type === 'arrived'
  return (
    <button className={'sim-event ' + event.type} onClick={() => select(visitor.visitorId)}>
      <time>{timeLabel}</time>
      {arrived ? <CircleCheck /> : <CircleAlert />}
      <strong>{labels[event.type]}</strong>
      <span>{nodeLabel(run.map, event.nodeId)}</span>
      <b>{count > 1 ? count + ' visitors' : visitorName(event.visitorId)}</b>
      <ChevronRight />
    </button>
  )
}

function Visitors({
  run,
  select,
  selected,
  failures,
}: {
  run: Simulation
  select: Props['select']
  selected: number | null
  failures: boolean
}) {
  const [page, setPage] = useState(0)
  const pageSize = 8
  // Stable chronological order for failures even as new visitors stop.
  const visitors = failures
    ? run.schedule.slice(0, run.completed).filter((v) => v.journey.failure)
    : run.visitors
  if (!visitors.length) return <p className="sim-empty">No failures recorded.</p>
  const start = page * pageSize
  return (
    <div className="sim-roster">
      <div className="sim-pages">
        <button
          className="icon"
          aria-label="Previous visitors"
          disabled={!page}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft />
        </button>
        <select
          aria-label={failures ? 'Failure range' : 'Visitor range'}
          value={page}
          onChange={(e) => setPage(Number(e.target.value))}
        >
          {Array.from({ length: Math.ceil(visitors.length / pageSize) }, (_, i) => (
            <option key={i} value={i}>
              {i * pageSize + 1}–{Math.min((i + 1) * pageSize, visitors.length)} of{' '}
              {visitors.length}
            </option>
          ))}
        </select>
        <button
          className="icon"
          aria-label="Next visitors"
          disabled={start + pageSize >= visitors.length}
          onClick={() => setPage(page + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="sim-people">
        {visitors.slice(start, start + pageSize).map((visitor) => {
          const status = visitorStatus(run, visitor)
          return (
            <button
              key={visitor.id}
              aria-pressed={selected === visitor.id}
              onClick={() => select(visitor.id)}
            >
              {visitorName(visitor.id)}
              <span className={status}>{labels[status]}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function Timeline({ run, failed, panel, setPanel, selected, select }: Props) {
  const events = useMemo(() => batches(run?.events ?? []), [run?.events])
  const started = run && run.phase !== 'ready'
  return (
    <section className="sim-timeline" aria-label="Simulation details">
      <div className="sim-tabs" role="group" aria-label="Simulation views">
        <button aria-pressed={panel === 'events'} onClick={() => setPanel('events')}>
          <Activity />
          Events
        </button>
        <button
          disabled={!started}
          aria-pressed={panel === 'visitors'}
          onClick={() => setPanel('visitors')}
        >
          <Users />
          Visitors
        </button>
        <button
          disabled={!started}
          aria-pressed={panel === 'failures'}
          onClick={() => setPanel('failures')}
        >
          <CircleAlert />
          Failures <span>{failed}</span>
        </button>
        <div className="sim-legend" aria-label="Visitor marker legend">
          <span className="walking">Walking</span>
          <span className="step-free">Step-free</span>
          <span className="arrived">Arrived</span>
          <span className="loop-detected">Loop</span>
          <span className="blocked">Stopped</span>
          <span>Waiting</span>
        </div>
      </div>
      <div className="sim-stream" key={panel}>
        {panel === 'events' || !started ? (
          events.length && run ? (
            events.map((row, i) => (
              <EventRow key={events.length - i} row={row} run={run} select={select} />
            ))
          ) : (
            <div className="sim-empty">
              <Activity />
              <span>
                Run the simulation, then select a visitor or an event to inspect the journey.
              </span>
            </div>
          )
        ) : (
          <Visitors run={run} select={select} selected={selected} failures={panel === 'failures'} />
        )}
      </div>
    </section>
  )
}
