import { createElement } from 'react'
import { BaseEdge, Handle, Position, type EdgeProps, type NodeProps } from '@xyflow/react'
import { CircleAlert } from 'lucide-react'
import { clsx } from 'clsx'
import { placeIcon, types } from '@/editor/icons'
import {
  corridorCurve,
  pointOnCurve,
  signParameter,
  offsetAnnotation,
  instructionPoint,
} from '@/editor/geometry'
import { measurement } from '@/editor/analysis'
import type { Place, Link } from '@/editor/adapter'

export function PlaceNode({ data, selected }: NodeProps<Place>) {
  const { node, failure, related } = data
  const Icon = placeIcon(node)
  return (
    <div
      className={clsx('place', node.kind, {
        failure,
        selected,
        related,
        landmark: Icon !== types[node.kind].icon,
      })}
      title={node.label + ' · ' + types[node.kind].name}
    >
      <div className="symbol" style={{ color: types[node.kind].color }}>
        {createElement(Icon, { size: 24, strokeWidth: 2.1 })}
      </div>
      {Object.values(Position).map((p) => (
        <Handle id={p} key={p} type="source" position={p} />
      ))}
      {failure && <CircleAlert className="failure-icon" size={17} />}
      <span className={'place-label label-' + data.labelSide}>{node.label}</span>
    </div>
  )
}

export function CorridorEdge({ data, selected }: EdgeProps<Link>) {
  if (!data) return null
  const { corridor: c, physical, signage, signA, signB, offset, a, b, failure, related } = data
  const { simulating } = data
  const curve = corridorCurve(a, b, offset)
  const { path } = curve
  const label = measurement(c.lengthM) + ' m'
  const width = Math.max(label.length * 8 + 12, 46)
  const center = pointOnCurve(curve, 0.5)
  const clearance =
    17 + (Math.abs(Math.sin(center.angle)) * width) / 2 + Math.abs(Math.cos(center.angle)) * 12
  const { x: labelX, y: labelY } = simulating ? offsetAnnotation(curve, 0.5, clearance) : center
  function arrow(t: number, reverse = false, oneWay = false) {
    const anchor = pointOnCurve(curve, t)
    const p = simulating && !oneWay ? instructionPoint(curve, reverse) : anchor
    const angle = (p.angle * 180) / Math.PI + (reverse ? 180 : 0)
    return (
      <g>
        {p !== anchor && (
          <line className="sign-post" x1={anchor.x} y1={anchor.y} x2={p.x} y2={p.y} />
        )}
        <g
          transform={'translate(' + p.x + ' ' + p.y + ') rotate(' + angle + ')'}
          className={oneWay ? 'direction' : 'instruction'}
        >
          {oneWay ? (
            <path d="M -6 -6 L 6 0 L -6 6 Z" />
          ) : (
            <>
              <circle r="10" />
              <path d="M-2 -4 L2 0 L-2 4" />
            </>
          )}
        </g>
      </g>
    )
  }
  return (
    <g
      className={clsx('link', {
        selected,
        physical,
        signage,
        failure,
        related,
        blocked: c.blocked,
      })}
    >
      <path className="underlay" d={path} />
      <BaseEdge path={path} interactionWidth={22} />
      {signage && physical && !failure && <path className="second-route" d={path} />}
      {signA && arrow(signParameter(curve, false))}
      {signB && arrow(signParameter(curve, true), true)}
      {c.direction === 'forward' && arrow(0.75, false, true)}
      <g className="distance" transform={'translate(' + labelX + ' ' + labelY + ')'}>
        <rect x={-width / 2} y={-12} width={width} height={24} rx={6} />
        <text textAnchor="middle" y={4.6}>
          {label}
        </text>
      </g>
    </g>
  )
}
