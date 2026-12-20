import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useViewport,
  type OnNodesChange,
  type OnEdgesChange,
} from '@xyflow/react'
import { Grid2x2, Maximize, Minus, Plus, Scan, Minimize, PanelLeft, PanelRight } from 'lucide-react'
import type { Coordinates, RouteAnalysis, NavigationMap } from '@/engine'
import { PlaceNode, CorridorEdge } from '@/components/Network'
import { domainPoint, mergeSelection, toCanvas, type Place, type Link } from './adapter'
import {
  empty,
  addNode,
  choose,
  connect,
  move,
  nodeSelection,
  select,
  update,
  useEditor,
} from './store'
import { kinds } from './examples'
import { types } from './icons'

const nodeTypes = { place: PlaceNode }
const edgeTypes = { corridor: CorridorEdge }
const landscapeFit = { padding: { x: '7%', y: '15%' }, maxZoom: 1.4 } as const
const portraitFit = { padding: { x: '25%', y: '12%' }, maxZoom: 1.1 } as const
const snapGrid: [number, number] = [20, 20]
const origin: [number, number] = [0.5, 0.5]
function Zoom({ portrait }: { portrait: boolean }) {
  const fitOptions = portrait ? portraitFit : landscapeFit
  const flow = useReactFlow()
  const { zoom } = useViewport()
  return (
    <div className="float-bar zoom">
      <button aria-label="Zoom out" title="Zoom out" onClick={() => flow.zoomOut()}>
        <Minus />
      </button>
      <button className="percentage" title="Reset zoom" onClick={() => flow.zoomTo(1)}>
        {Math.round(zoom * 100)}%
      </button>
      <button aria-label="Zoom in" title="Zoom in" onClick={() => flow.zoomIn()}>
        <Plus />
      </button>
      <i />
      <button aria-label="Fit view" title="Fit view" onClick={() => flow.fitView(fitOptions)}>
        <Scan />
      </button>
    </div>
  )
}

const portraitQuery = window.matchMedia('(max-width: 560px) and (orientation: portrait)')
function watchOrientation(refresh: () => void) {
  portraitQuery.addEventListener('change', refresh)
  return () => portraitQuery.removeEventListener('change', refresh)
}
export type Network = ReturnType<typeof toCanvas>
type CanvasProps = {
  report?: RouteAnalysis
  simulation?: { map: NavigationMap; overlay: (network: Network) => ReactNode }
}
function MapCanvas({ report, simulation }: CanvasProps) {
  const {
    project,
    tool: editingTool,
    selection: editingSelection,
    layers,
    from,
    snap,
    wide,
    focus,
  } = useEditor()
  const map = simulation?.map ?? project.map
  const selection = simulation ? empty : editingSelection
  const tool = simulation ? 'pan' : editingTool
  const locked = !!simulation
  const portrait = useSyncExternalStore(watchOrientation, () => portraitQuery.matches)
  const fitOptions = portrait ? portraitFit : landscapeFit
  const [drag, setDrag] = useState(new Map<string, Coordinates>())
  const container = useRef<HTMLDivElement>(null)
  const flow = useReactFlow<Place, Link>()
  const network = useMemo(
    () => toCanvas(map, selection, layers, report, drag, portrait, locked),
    [map, selection, layers, report, drag, portrait, locked],
  )
  const { nodes, edges } = network
  const placing = kinds.find((k) => k === tool)
  useEffect(() => {
    let frame = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => void flow.fitView(fitOptions))
    })
    observer.observe(container.current!)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [flow, fitOptions])
  useEffect(() => {
    if (locked || !focus) return
    const ids = new Set(focus.nodes)
    for (const edge of flow.getEdges())
      if (focus.edges.includes(edge.id)) {
        ids.add(edge.source)
        ids.add(edge.target)
      }
    if (ids.size)
      void flow.fitView({ nodes: [...ids].map((id) => ({ id })), maxZoom: 1.25, padding: '20%' })
  }, [flow, focus, locked])
  const onNodesChange: OnNodesChange<Place> = (changes) => {
    const selected = changes.getByType('select')
    if (selected.length && tool === 'select') {
      const current = useEditor.getState().selection
      select({ ...current, nodes: mergeSelection(current.nodes, selected) })
    }
    const positions = changes.getByType('position')
    if (!positions.length) return
    const next = new Map<string, Coordinates>()
    for (const { position, id } of positions) if (position) next.set(id, position)
    if (positions.some((p) => p.dragging)) setDrag(next)
    else {
      move(new Map(Array.from(next, ([id, p]) => [id, domainPoint(p, portrait)])))
      setDrag(new Map())
    }
  }
  const onEdgesChange: OnEdgesChange<Link> = (changes) => {
    const selected = changes.getByType('select')
    if (selected.length && tool === 'select') {
      const current = useEditor.getState().selection
      select({ ...current, edges: mergeSelection(current.edges, selected) })
    }
  }
  function point(x: number, y: number) {
    const position = domainPoint(flow.screenToFlowPosition({ x, y }), portrait)
    return { x: Math.round(position.x), y: Math.round(position.y) }
  }
  function center() {
    const rect = container.current!.getBoundingClientRect()
    const p = point(rect.left + rect.width / 2, rect.top + rect.height / 2)
    while (map.nodes.some((n) => Math.hypot(n.x - p.x, n.y - p.y) < 75)) p.y += 100
    if (placing && addNode(placing, p)) void flow.fitView(fitOptions)
  }
  return (
    <div
      className={'canvas' + (wide && !locked ? ' wide' : '') + (placing ? ' placing' : '')}
      ref={container}
      role="region"
      aria-label="Interactive map"
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = locked ? 'none' : 'copy'
      }}
      onDrop={(e) => {
        e.preventDefault()
        if (locked) return
        const kind = kinds.find((k) => k === e.dataTransfer.getData('application/wrongturn'))
        if (kind) addNode(kind, point(e.clientX, e.clientY))
      }}
    >
      <ReactFlow<Place, Link>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        zIndexMode="manual"
        forceColorMode="dark"
        fitView
        fitViewOptions={fitOptions}
        minZoom={0.001}
        maxZoom={3}
        nodeOrigin={origin}
        onNodesChange={locked ? undefined : onNodesChange}
        onEdgesChange={locked ? undefined : onEdgesChange}
        nodesFocusable={!locked}
        edgesFocusable={!locked}
        selectionKeyCode={locked ? null : 'Shift'}
        nodeDragThreshold={0}
        nodesDraggable={tool === 'select'}
        nodesConnectable={tool === 'select'}
        elementsSelectable={tool === 'select'}
        connectionMode={ConnectionMode.Loose}
        onConnect={locked ? undefined : ({ source, target }) => connect(source, target)}
        deleteKeyCode={null}
        multiSelectionKeyCode={['Shift', 'Control', 'Meta']}
        snapToGrid={snap}
        snapGrid={snapGrid}
        onNodeClick={(_, n) => {
          if (tool !== 'connect') return
          if (from) connect(from, n.id)
          else update({ from: n.id, selection: nodeSelection(n.id) })
        }}
        onPaneClick={(e) => {
          if (locked) return
          if (placing) addNode(placing, point(e.clientX, e.clientY))
          else if (tool === 'connect') choose('select')
          else select()
        }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          color="#354257"
          gap={20}
          size={1.15}
          bgColor="#0a0f19"
        />
        {!locked && !!nodes.length && (
          <MiniMap<Place>
            pannable
            zoomable
            nodeColor={(n) => types[n.data.node.kind].color}
            nodeBorderRadius={12}
            bgColor="#131c2c"
            maskColor="#05091199"
            maskStrokeColor="#455672"
            maskStrokeWidth={1.5}
            style={{ width: 134, height: 86 }}
          />
        )}
      </ReactFlow>
      {simulation?.overlay(network)}
      <Zoom portrait={portrait} />
      {!locked && (
        <>
          <div className="float-bar canvas-options">
            <button
              className="narrow-only"
              aria-label="Open tools"
              onClick={() => update({ drawer: 'tools' })}
            >
              <PanelLeft />
            </button>
            <button
              aria-pressed={snap}
              aria-label="Snap to grid"
              title="Snap to grid"
              onClick={() => update({ snap: !snap })}
            >
              <Grid2x2 />
            </button>
            <button
              aria-label={wide ? 'Exit expanded view' : 'Expand canvas'}
              title="Toggle expanded view"
              onClick={() => update({ wide: !wide, drawer: undefined })}
            >
              {wide ? <Minimize /> : <Maximize />}
            </button>
            <button
              className="compact-only"
              aria-label="Open inspector"
              onClick={() => update({ drawer: 'inspector' })}
            >
              <PanelRight />
            </button>
          </div>
          {!nodes.length && !placing && (
            <div className="blank">
              <strong>Start your map</strong>
              <span>Choose an entrance and place it on the grid.</span>
              <button onClick={() => choose('entrance')}>Add entrance</button>
            </div>
          )}
          {(placing || tool === 'connect' || tool === 'pan') && (
            <div className="tool-hint">
              {placing
                ? 'Click to place ' + types[placing].name
                : tool === 'pan'
                  ? 'Drag to pan'
                  : from
                    ? 'Choose the end node'
                    : 'Choose a start node'}
              {placing && <button onClick={center}>Place near center</button>}
              <button onClick={() => choose('select')}>Cancel</button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
export default function Canvas(props: CanvasProps) {
  const loadId = useEditor((s) => s.loadId)
  return (
    <ReactFlowProvider key={loadId}>
      <MapCanvas {...props} />
    </ReactFlowProvider>
  )
}
