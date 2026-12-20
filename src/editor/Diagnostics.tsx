import { Fragment } from 'react'
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  CircleX,
  Gauge,
  Route,
  Signpost,
  TriangleAlert,
} from 'lucide-react'
import type { RouteAnalysis } from '@/engine'
import { measurement, outcomes, profiles, type Analysis, type Issue } from './analysis'
import { nodeSelection, select, update, useEditor } from './store'

function RouteDetails({ report }: { report?: RouteAnalysis }) {
  const nodes = useEditor((s) => s.project.map.nodes)
  const stats = [
    [Route, 'Shortest path', report?.shortestDistanceM, 'm'],
    [Signpost, 'Signage route', report?.actualDistanceM, 'm'],
    [Gauge, 'Efficiency', report?.efficiencyPercent, '%'],
  ] as const
  const nav = report?.navigation
  const loop = nav?.status === 'loop'
  const steps = loop ? nav.cycle.nodeIds : nav?.nodeIds
  return (
    <div className="route-details">
      <div className="metrics">
        {stats.map(([Icon, title, value, unit]) => (
          <div key={title}>
            <span>
              <Icon />
              {title}
            </span>
            {value == null ? (
              <strong aria-label="Unavailable">—</strong>
            ) : (
              <strong title={String(value) + unit}>
                {measurement(value)} <small>{unit}</small>
              </strong>
            )}
          </div>
        ))}
      </div>
      {nav ? (
        <div className={'steps ' + (loop ? 'error' : '')}>
          <span>
            {loop
              ? 'Cycle'
              : nav.status === 'arrived'
                ? 'Signed path'
                : 'Stopped at ' + measurement(nav.distanceM) + ' m'}
          </span>
          {steps?.map((id, i) => (
            <Fragment key={i}>
              {i > 0 && <ArrowRight />}
              <button onClick={() => select(nodeSelection(id), true)}>
                {nodes.find((n) => n.id === id)?.label}
              </button>
            </Fragment>
          ))}
        </div>
      ) : (
        <p>Add an entrance and a destination to inspect a route.</p>
      )}
    </div>
  )
}
function IssueList({ analysis }: { analysis: Analysis }) {
  function open(issue: Issue) {
    if (issue.start && issue.profile) update({ start: issue.start, profile: issue.profile })
    select(issue.selection, true)
  }
  return (
    <div className="issues">
      {analysis.issues.length === 0 && (
        <div className="all-clear">
          <CircleCheck />
          <span>
            No navigation issues
            <small>
              All {analysis.routes.size} entrance and profile combinations reach the destination.
            </small>
          </span>
        </div>
      )}
      {analysis.issues.map((issue, i) => {
        const Icon = issue.severity === 'error' ? CircleX : TriangleAlert
        return (
          <button key={i} onClick={() => open(issue)}>
            <Icon className={issue.severity} />
            <span>
              <strong>{issue.description}</strong> <code>{issue.code}</code>
              <small>
                {issue.start && issue.profile && (
                  <>
                    {analysis.graph?.nodes[issue.start]?.label} · {profiles[issue.profile]} ·{' '}
                  </>
                )}
                {issue.advice}
              </small>
            </span>
          </button>
        )
      })}
    </div>
  )
}

export default function Diagnostics({
  analysis,
  report,
}: {
  analysis: Analysis
  report?: RouteAnalysis
}) {
  const { expanded, panel } = useEditor()
  const errors = analysis.issues.filter((i) => i.severity === 'error').length
  const warnings = analysis.issues.length - errors
  const status = report?.navigation.status
  const Chevron = expanded ? ChevronDown : ChevronUp
  return (
    <section
      aria-label="Navigation diagnostics"
      className={'diagnostics ' + (expanded ? 'expanded' : '')}
    >
      <div className="tabs">
        <button
          aria-pressed={panel === 'routes'}
          onClick={() => update({ panel: 'routes', expanded: true })}
        >
          <Route />
          Route details
        </button>
        <button
          aria-pressed={panel === 'issues'}
          onClick={() => update({ panel: 'issues', expanded: true })}
        >
          Diagnostics
          <span className={errors ? 'error' : ''} aria-label={errors + ' errors'}>
            <CircleX />
            {errors}
          </span>
          <span className={warnings ? 'warning' : ''} aria-label={warnings + ' warnings'}>
            <TriangleAlert />
            {warnings}
          </span>
        </button>
        <div role="status" className={'outcome ' + (status === 'arrived' ? 'success' : 'error')}>
          {status === 'arrived' ? <CircleCheck /> : <CircleX />}
          {status ? outcomes[status] : 'Incomplete map'}
        </div>
        <button
          className="icon"
          aria-label={expanded ? 'Collapse diagnostics' : 'Expand diagnostics'}
          aria-expanded={expanded}
          onClick={() => update({ expanded: !expanded })}
        >
          <Chevron />
        </button>
      </div>
      {expanded &&
        (panel === 'routes' ? <RouteDetails report={report} /> : <IssueList analysis={analysis} />)}
    </section>
  )
}
