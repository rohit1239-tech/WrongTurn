import { createElement } from 'react'
import { BaseEdge, Handle, Position, type EdgeProps, type NodeProps } from '@xyflow/react'
import { CircleAlert } from 'lucide-react'
import { clsx } from 'clsx'
import { placeIcon, types } from '@/editor/icons'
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
  const dx = b.x - a.x,
    dy = b.y - a.y
  const length = Math.hypot(dx, dy) || 1
  const ox = (-dy / length) * offset,
    oy = (dx / length) * offset
  const x = (a.x + b.x) / 2,
    y = (a.y + b.y) / 2
  const path =
    'M ' + a.x + ' ' + a.y + ' Q ' + (x + 2 * ox) + ' ' + (y + 2 * oy) + ' ' + b.x + ' ' + b.y
  const label = measurement(c.lengthM) + ' m'
  const width = Math.max(label.length * 8 + 12, 46)
  function arrow(t: number, reverse = false, oneWay = false) {
    const factor = 4 * t * (1 - t)
    const angle =
      (Math.atan2(dy + 4 * (1 - 2 * t) * oy, dx + 4 * (1 - 2 * t) * ox) * 180) / Math.PI +
      (reverse ? 180 : 0)
    return (
      <g
        transform={
          'translate(' +
          (a.x + dx * t + ox * factor) +
          ' ' +
          (a.y + dy * t + oy * factor) +
          ') rotate(' +
          angle +
          ')'
        }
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
      {signA && arrow(length < 170 ? 0.265 : 0.29)}
      {signB && arrow(length < 170 ? 0.735 : 0.71, true)}
      {c.direction === 'forward' && arrow(0.75, false, true)}
      <g className="distance" transform={'translate(' + (x + ox) + ' ' + (y + oy) + ')'}>
        <rect x={-width / 2} y={-12} width={width} height={24} rx={6} />
        <text textAnchor="middle" y={4.6}>
          {label}
        </text>
      </g>
    </g>
  )
}
