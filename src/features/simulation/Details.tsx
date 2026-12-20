import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ChartNoAxesColumn,
  ChevronsRight,
  CircleAlert,
  Download,
  Dices,
  Footprints,
  Info,
  UserRound,
} from 'lucide-react'
import {
  ticksPerSecond,
  inspectVisitor,
  simulationResults,
  type Simulation,
  type SimulationMetrics,
  type Visitor,
} from '@/engine/simulation'
import { labels, metres, nodeLabel, number, percent, visitorName } from './format'

function downloadResults(run: Simulation) {
  const text = JSON.stringify(simulationResults(run), null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'wrongturn-results-' + run.config.seed + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Metric({ label, value, tone }: { label: string; value: number | string; tone?: string }) {
  return (
    <div className={'sim-metric ' + (tone ?? '')}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function Impact({ metrics }: { metrics: SimulationMetrics }) {
  const s = metrics.successful
  return (
    <section className="impact">
      <h3>
        <Footprints />
        Walking impact
      </h3>
      {s ? (
        <>
          <div className="impact-line">
            <strong>{s.extraM >= 1000 ? number(s.extraM / 1000) + ' km' : metres(s.extraM)}</strong>{' '}
            extra walking
          </div>
          <p>{percent(s.avoidablePercent)} of successful walking distance was avoidable.</p>
          <details>
            <summary>How it’s calculated</summary>
            <dl>
              <Metric label="Successful distance" value={metres(s.actualM)} />
              <Metric label="Shortest total" value={metres(s.optimalM)} />
              <Metric label="Extra walking" value={metres(s.extraM)} />
              <Metric label="Avoidable · extra / actual" value={percent(s.avoidablePercent)} />
              <Metric label="Detour · extra / shortest" value={percent(s.detourPercent)} />
            </dl>
            <p>
              Sum of each arrival’s signed distance minus the shortest eligible route from that
              entrance, for that profile. Failed and unfinished trips are excluded.
            </p>
          </details>
        </>
      ) : (
        <p>Unavailable until a visitor arrives. Stopped journeys are counted separately.</p>
      )}
    </section>
  )
}

export function Statistics({
  run,
  metrics,
  problem,
  inspectFailures,
  newSeed,
}: {
  run: Simulation
  metrics: SimulationMetrics
  problem: string | null
  inspectFailures: (visitorId: number) => void
  newSeed: () => void
}) {
  const done = run.phase === 'completed'
  const { counts, population, failed, successful: s, topFailure } = metrics
  const representative =
    topFailure &&
    run.schedule.slice(0, run.completed).find((v) => v.journey.failure?.status === topFailure)
  const witness = representative?.journey.failure
  return (
    <div className="sim-statistics">
      <section>
        <h2>
          {done ? <ChartNoAxesColumn /> : <Activity />}
          {done ? 'Run summary' : 'Live statistics'}
        </h2>
        <div className={failed && !counts.arrived ? 'sim-success no-arrivals' : 'sim-success'}>
          <strong>{percent(metrics.successPercent)}</strong>
          <span>
            arrival success
            <small>
              {counts.arrived} of {population} visitors
            </small>
          </span>
        </div>
        <div className="sim-track" aria-hidden="true">
          <i className="arrived" style={{ width: metrics.successPercent + '%' }} />
          <i className="walking" style={{ width: (counts.walking * 100) / population + '%' }} />
          <i className="blocked" style={{ width: (failed * 100) / population + '%' }} />
        </div>
        <dl className="sim-counts">
          <Metric label="Waiting" value={counts.waiting} />
          <Metric label="Walking" value={counts.walking} tone="walking" />
          <Metric label="Arrived" value={counts.arrived} tone="arrived" />
          <Metric label="Failed" value={failed} tone={failed ? 'blocked' : ''} />
        </dl>
        <p className="sim-fine">
          {population} configured · {metrics.spawned} spawned · {metrics.completed} finished
        </p>
      </section>
      <Impact metrics={metrics} />
      <section>
        <h3>
          <Activity />
          Journey metrics
        </h3>
        <dl>
          <Metric label="Simulated duration" value={number(metrics.elapsedS) + ' s'} />
          <Metric label="Total walking" value={metres(metrics.totalDistanceM)} />
          <Metric label="Failed walks" value={metres(metrics.failedDistanceM)} />
          <Metric
            label="Avg. travel time · arrivals"
            value={s ? number(s.averageTimeS) + ' s' : '—'}
          />
          <Metric label="Avg. distance · arrivals" value={metres(s?.averageDistanceM)} />
        </dl>
      </section>
      <section>
        <h3>
          <CircleAlert />
          Navigation failures
          {representative && (
            <button
              aria-label="Inspect failures"
              className="sim-return end"
              onClick={() => inspectFailures(representative.id)}
            >
              Inspect <ChevronsRight />
            </button>
          )}
        </h3>
        {topFailure && (
          <p className="sim-top-failure">
            Most frequent · {labels[topFailure]} ({counts[topFailure]})
          </p>
        )}
        {witness && (
          <p className="sim-witness" aria-live="polite">
            {witness.cycle
              ? witness.cycle.nodeIds.map((id) => nodeLabel(run.map, id)).join(' → ')
              : nodeLabel(run.map, witness.nodeId) +
                (witness.signId
                  ? ' · sign ' + witness.signId + ' → ' + witness.corridorId
                  : ' · ' + witness.reason)}
          </p>
        )}
        <dl className="sim-counts sim-failures">
          <Metric
            label="Loops"
            value={counts['loop-detected']}
            tone={counts['loop-detected'] ? 'loop-detected' : ''}
          />
          <Metric label="Blocked" value={counts.blocked} />
          <Metric label="Missing signs" value={counts['missing-sign']} />
          <Metric label="Accessibility" value={counts.inaccessible} />
          <Metric label="Other" value={counts['dead-end'] + counts['invalid-route']} />
        </dl>
      </section>
      <p className="sim-note">
        Seed {run.config.seed} · {run.config.speedMps} m/s ±{run.config.variationPercent}% ·{' '}
        {run.config.arrivals} arrivals
      </p>
      {done && (
        <div className="sim-result-actions">
          {problem && (
            <p role="alert" className="sim-error">
              {problem}
            </p>
          )}
          <button
            className="sim-outline"
            aria-label="Run with new seed"
            title="Run with new seed"
            onClick={newSeed}
          >
            <Dices />
            Run new seed
          </button>
          <button
            className="sim-outline"
            aria-label="Export results JSON"
            title="Export results JSON"
            onClick={() => downloadResults(run)}
          >
            <Download />
            Export JSON
          </button>
        </div>
      )}
    </div>
  )
}

export function VisitorDetails({
  run,
  visitor,
  clear,
}: {
  run: Simulation
  visitor: Visitor
  clear: () => void
}) {
  const p = inspectVisitor(run, visitor)
  const label = (id: string) => nodeLabel(run.map, id)
  const { failure } = p
  return (
    <div className="visitor-details">
      <section>
        <button className="sim-return" aria-label="Clear visitor selection" onClick={clear}>
          <ArrowLeft />
          Back to {run.phase === 'completed' ? 'results' : 'statistics'}
        </button>
        <h3>
          <UserRound />
          {visitorName(p.id)}{' '}
          <span className={'visitor-state ' + p.status}>{labels[p.status]}</span>
        </h3>
        <dl>
          <Metric label="Entrance" value={label(p.entranceId)} />
          <Metric label="Destination" value={label(p.destinationId)} />
          <Metric label="Profile" value={p.profile === 'stepFree' ? 'Step-free' : 'Standard'} />
          <Metric label="Speed" value={number(p.speedMps) + ' m/s'} />
          <Metric label="Entrance time" value={number(p.spawnS) + ' s'} />
          {p.corridorId ? (
            <Metric label="Corridor" value={p.corridorId + ' · ' + metres(p.alongM)} />
          ) : (
            <Metric
              label={p.status === 'waiting' ? 'Waiting at' : 'Location'}
              value={label(p.nodeId)}
            />
          )}
          <Metric label="Walked" value={metres(p.distanceM)} />
          <Metric label="Travel time" value={number(p.travelS) + ' s'} />
          {p.arrivalS !== null && <Metric label="Arrived at" value={number(p.arrivalS) + ' s'} />}
          {failure && (
            <Metric label="Stopped at" value={number(visitor.finishTick / ticksPerSecond) + ' s'} />
          )}
          <Metric label="Shortest route" value={metres(p.shortestM)} />
        </dl>
      </section>
      {failure && (
        <section className="visitor-failure">
          <h3>
            <CircleAlert />
            {labels[failure.status]}
          </h3>
          <p>{failure.reason}</p>
          {failure.cycle && <strong>{failure.cycle.nodeIds.map(label).join(' → ')}</strong>}
          {failure.signId && (
            <strong>
              Sign {failure.signId} · corridor {failure.corridorId}
            </strong>
          )}
        </section>
      )}
      <section>
        <h3>
          <Info />
          Route so far
        </h3>
        {p.status === 'waiting' ? (
          <p>Waiting to enter.</p>
        ) : (
          <ol className="visitor-trace">
            {p.visitedNodes.map((id, i) => (
              <li key={i}>
                <span>
                  {label(id)} <small>{id}</small>
                </span>
                {p.traversedCorridors[i] && (
                  <small>
                    <ArrowDown />
                    {p.traversedCorridors[i]}
                  </small>
                )}
              </li>
            ))}
            {p.corridorId && (
              <li className="walking">
                On {p.corridorId} · {percent(p.progress * 100)}
              </li>
            )}
          </ol>
        )}
      </section>
    </div>
  )
}
