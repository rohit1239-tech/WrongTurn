import { useState } from 'react'
import {
  ArrowRight,
  ChevronRight,
  ChevronsRight,
  CircleCheck,
  CircleDot,
  Diamond,
  Lightbulb,
  Milestone,
  PanelRightClose,
  Route,
  Settings2,
  Signpost,
  Trash2,
  Waypoints,
  X,
} from 'lucide-react'
import { traversable, type Corridor, type NavigationNode, type RouteAnalysis } from '@/engine'
import { types } from './icons'
import { profiles, type Analysis } from './analysis'
import { Field, Picker, Toggle } from './Fields'
import {
  connect,
  deleteSelection,
  edgeSelection,
  empty,
  labelNode,
  move,
  nodeSelection,
  patchCorridor,
  select,
  setDestination,
  setSign,
  update,
  useEditor,
  type Layers,
} from './store'

const layerNames = {
  physical: 'Physical shortest',
  signage: 'Signage route',
  failures: 'Navigation failures',
}
function Overview({ report }: { report?: RouteAnalysis }) {
  const {
    project: { map },
    start,
    profile,
    layers,
  } = useEditor()
  const entrances = map.nodes.filter((n) => n.kind === 'entrance')
  const destinations = map.nodes.filter((n) => n.kind === 'destination')
  const counts = [
    [CircleDot, 'Nodes', map.nodes.length],
    [Waypoints, 'Corridors', map.corridors.length],
    [Signpost, 'Signs', map.signs.length],
  ] as const
  return (
    <>
      <section>
        <h2>Map overview</h2>
        <div className="counts">
          {counts.map(([Icon, label, count]) => (
            <div key={label}>
              <Icon />
              <strong>{count}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2>Route settings</h2>
        <Picker
          label="Starting entrance"
          value={start}
          change={(start) => update({ start })}
          disabled={!entrances.length}
        >
          {!entrances.length && <option>Add an entrance</option>}
          {entrances.map((n) => (
            <option key={n.id} value={n.id}>
              {n.label}
            </option>
          ))}
        </Picker>
        <Picker
          label="Active destination"
          value={map.activeDestination}
          change={setDestination}
          disabled={!destinations.length}
        >
          {!destinations.length && <option>Add a destination</option>}
          {destinations.map((n) => (
            <option key={n.id} value={n.id}>
              {n.label}
            </option>
          ))}
        </Picker>
        <Picker
          label="Traversal profile"
          value={profile}
          change={(p) => update({ profile: p === 'stepFree' ? 'stepFree' : 'standard' })}
        >
          {map.requiredProfiles.map((p) => (
            <option value={p} key={p}>
              {profiles[p]}
            </option>
          ))}
        </Picker>
        {report && (
          <div className={'reachability ' + (report.physicalReachable ? 'success' : 'error')}>
            {report.physicalReachable ? <CircleCheck /> : <X />}
            {report.physicalReachable ? 'Physically reachable' : 'No physical route'}
          </div>
        )}
      </section>
      <section>
        <h2>Map layers</h2>
        {(Object.keys(layerNames) as (keyof Layers)[]).map((key) => (
          <Toggle
            key={key}
            label={layerNames[key]}
            checked={layers[key]}
            change={() => update({ layers: { ...layers, [key]: !layers[key] } })}
          >
            <i className={'sample ' + key} />
          </Toggle>
        ))}
        <div className="legend">
          <ChevronsRight />
          Sign instruction
          <ArrowRight />
          One-way
        </div>
      </section>
      <section className="tip">
        <Lightbulb />
        <p>Select an element to edit it. Drag a handle between nodes to connect them.</p>
      </section>
    </>
  )
}

function SignEditor({ node, analysis }: { node: NavigationNode; analysis: Analysis }) {
  const {
    project: { map },
    profile,
  } = useEditor()
  const { graph } = analysis
  const targets = map.nodes.filter((n) => n.kind === 'destination' && n.id !== node.id)
  const [target, change] = useState(map.activeDestination)
  const destination = targets.find((n) => n.id === target)?.id ?? targets[0]?.id
  const options =
    graph && Object.hasOwn(graph.outgoing, node.id) ? (graph.outgoing[node.id] ?? []) : []
  const available = graph ? traversable(graph, node.id, profile) : []
  const sign = map.signs.find((s) => s.at === node.id && s.forDestination === destination)
  return (
    <section>
      <h2>
        <Milestone />
        Directional sign
      </h2>
      {graph && (
        <p>
          {available.length} of {options.length} exits available · {profiles[profile]}
        </p>
      )}
      {!destination ? (
        <p>Add another destination to configure a sign here.</p>
      ) : !graph ? (
        <p>Complete the map structure to enable sign editing.</p>
      ) : (
        <>
          <Picker label="Intended destination" value={destination} change={change}>
            {targets.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </Picker>
          <Picker
            label="Outgoing corridor"
            value={sign?.corridorId ?? ''}
            disabled={!options.length}
            change={(id) => setSign(node.id, destination, id)}
          >
            <option value="" disabled>
              {options.length ? 'No sign' : 'No outgoing corridors'}
            </option>
            {options.map((o) => {
              const c = graph.corridors[o.corridorId]!
              return (
                <option key={c.id} value={c.id}>
                  {graph.nodes[o.to]!.label} · {c.id} · {c.lengthM} m
                  {c.blocked ? ' (blocked)' : !available.includes(o) ? ' (restricted)' : ''}
                </option>
              )
            })}
          </Picker>

          {destination !== map.activeDestination && (
            <p>
              Map arrows show the active destination. Change it in Route settings to view this
              instruction.
            </p>
          )}
          {sign?.reverseCorridorId && (
            <p>Alternate · {sign.reverseCorridorId}. Choosing it swaps the two instructions.</p>
          )}
          {sign && !available.some((a) => a.corridorId === sign.corridorId) && (
            <p className="error">This sign points to a closed or inaccessible exit.</p>
          )}
          {sign && (
            <button className="text-action" onClick={() => setSign(node.id, destination, '')}>
              Remove sign
            </button>
          )}
        </>
      )}
    </section>
  )
}

function NodeDetails({ node, analysis }: { node: NavigationNode; analysis: Analysis }) {
  const { map } = useEditor((s) => s.project)
  const [to, change] = useState('')
  const { id, x, y, kind } = node
  const type = types[kind]
  const adjacent = map.corridors.filter((c) => c.a === id || c.b === id)
  const label = (id: string) => map.nodes.find((n) => n.id === id)?.label
  return (
    <>
      <section>
        <h3 style={{ color: type.color }}>
          <type.icon />
          {type.name}
        </h3>
        <code>ID · {id}</code>
        <Field label="Node name" value={node.label} save={(v) => labelNode(id, v)} />
        <div className="coordinates">
          <Field
            label="X"
            numeric
            value={x}
            save={(v) => move(new Map([[id, { x: Number(v), y }]]))}
          />
          <Field
            label="Y"
            numeric
            value={y}
            save={(v) => move(new Map([[id, { x, y: Number(v) }]]))}
          />
        </div>
      </section>
      <SignEditor node={node} analysis={analysis} />
      <section>
        <h2>Connected corridors · {adjacent.length}</h2>
        {adjacent.map((c) => (
          <button key={c.id} className="connection" onClick={() => select(edgeSelection(c.id))}>
            <span>
              {label(c.a === id ? c.b : c.a)}
              <small>
                {c.id}
                {c.blocked ? ' · blocked' : ''}
              </small>
            </span>
            {c.lengthM} m<ChevronRight />
          </button>
        ))}
        <Picker label="Connect to" value={to} change={change}>
          <option value="">Choose a node</option>
          {map.nodes
            .filter((n) => n.id !== id)
            .map((n) => (
              <option key={n.id} value={n.id}>
                {n.label} · {n.id}
              </option>
            ))}
        </Picker>
        <button className="secondary" disabled={!to} onClick={() => connect(id, to)}>
          Add corridor · 10 m
        </button>
      </section>
    </>
  )
}
function CorridorDetails({ corridor: c }: { corridor: Corridor }) {
  const { map } = useEditor((s) => s.project)
  const source = map.nodes.find((n) => n.id === c.a)!
  const target = map.nodes.find((n) => n.id === c.b)!
  return (
    <>
      <section>
        <h3>
          <Route />
          Corridor
        </h3>
        <code>ID · {c.id}</code>
        <div className="endpoints">
          {[source, target].map((n, i) => (
            <button key={n.id} onClick={() => select(nodeSelection(n.id))}>
              <small>{i ? 'Target' : 'Source'}</small>
              {n.label}
              <ChevronRight />
            </button>
          ))}
        </div>
        <Field
          label="Distance (m)"
          value={c.lengthM}
          numeric
          save={(v) => patchCorridor(c.id, { lengthM: Number(v) })}
        />
        <Picker
          label="Direction"
          value={c.direction}
          change={(v) => patchCorridor(c.id, { direction: v === 'both' ? 'both' : 'forward' })}
        >
          <option value="both">Bidirectional</option>
          <option value="forward">One-way · source to target</option>
        </Picker>
      </section>
      <section>
        <h2>Access</h2>
        <Toggle
          label="Blocked"
          checked={c.blocked}
          change={() => patchCorridor(c.id, { blocked: !c.blocked })}
        />
        <Toggle
          label="Step-free"
          checked={c.stepFree}
          change={() => patchCorridor(c.id, { stepFree: !c.stepFree })}
        />
        {c.blocked && (
          <p className="error">Closed to visitors. Signs pointing here remain in place.</p>
        )}
        {[source, target].some((n) => n.kind === 'stairs') && (
          <p>Stair nodes always exclude step-free travel.</p>
        )}
      </section>
    </>
  )
}

export default function Inspector({
  analysis,
  report,
}: {
  analysis: Analysis
  report?: RouteAnalysis
}) {
  const {
    selection,
    project: { map },
    drawer,
  } = useEditor()
  const count = selection.nodes.length + selection.edges.length
  const node = map.nodes.find((n) => n.id === selection.nodes[0])
  const edge = map.corridors.find((c) => c.id === selection.edges[0])
  const key = count === 1 ? (node ? 'n' + node.id : 'e' + edge?.id) : ''
  return (
    <aside className={'inspector ' + (drawer === 'inspector' ? 'open' : '')} aria-label="Inspector">
      <div className="inspector-heading">
        <Settings2 />
        Inspector
        {!!count && (
          <button
            className="icon"
            title="Clear selection"
            aria-label="Clear selection"
            onClick={() => select(empty)}
          >
            <X />
          </button>
        )}
        <button
          className="icon compact-only"
          aria-label="Close inspector"
          onClick={() => update({ drawer: undefined })}
        >
          <PanelRightClose />
        </button>
      </div>
      <div className="inspector-scroll" key={key}>
        {!count ? (
          <Overview report={report} />
        ) : (
          <>
            {count > 1 ? (
              <section>
                <h3>
                  <Diamond />
                  {count} selected
                </h3>
              </section>
            ) : node ? (
              <NodeDetails node={node} analysis={analysis} />
            ) : edge ? (
              <CorridorDetails corridor={edge} />
            ) : null}
            <section className="delete-row">
              <button className="delete" onClick={deleteSelection}>
                <Trash2 />
                Delete {count > 1 ? 'selection' : node ? 'node' : 'corridor'}
              </button>
            </section>
          </>
        )}
        <section>
          <Picker
            label="Find element"
            value={key}
            change={(v) =>
              select(v[0] === 'n' ? nodeSelection(v.slice(1)) : edgeSelection(v.slice(1)), true)
            }
          >
            <option disabled value="">
              Select a node or corridor
            </option>
            <optgroup label="Nodes">
              {map.nodes.map((n) => (
                <option key={n.id} value={'n' + n.id}>
                  {n.label} · {n.id}
                </option>
              ))}
            </optgroup>
            <optgroup label="Corridors">
              {map.corridors.map((c) => (
                <option key={c.id} value={'e' + c.id}>
                  {c.id} · {c.lengthM} m
                </option>
              ))}
            </optgroup>
          </Picker>
        </section>
      </div>
    </aside>
  )
}
