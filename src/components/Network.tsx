import { Layers } from 'lucide-react'

export default function Network() {
  return (
    <figure className="overflow-hidden rounded-2xl border border-white/10 bg-surface">
      <figcaption className="flex items-center gap-2 border-b border-white/10 px-5 py-4 text-sm font-medium">
        <Layers size={16} aria-hidden="true" className="text-muted" />
        Sample network
        <span className="ml-auto font-mono text-xs text-muted">LEVEL 01</span>
      </figcaption>
      <svg
        viewBox="0 0 540 280"
        className="network block w-full"
        role="img"
        aria-label="Sample route from West gate through the lobby and atrium to the hall. The direct corridor to the hall is closed."
      >
        <defs>
          <path
            id="route"
            d="M58 205H161Q175 205 175 191V96Q175 82 189 82H337Q351 82 351 96V153Q351 167 365 167H477"
          />
          <filter id="glow" x="-40%" y="-50%" width="180%" height="200%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>
        <g fill="none" stroke="#40526a" strokeWidth="3" strokeLinejoin="round">
          <path d="M58 205V82H175M175 205H270V167M351 167V234H477V167M351 82H477V167M270 82V36H351V82" />
          <path d="M175 167H351" stroke="#fb9275" strokeDasharray="6 6" />
          <use href="#route" stroke="#22d3ee" strokeWidth="7" opacity=".45" filter="url(#glow)" />
          <use href="#route" stroke="#22d3ee" strokeWidth="4" />
          <path
            stroke="#ecfeff"
            d="m109 199 6 6-6 6m60-78 6-6 6 6m85-57 6 6-6 6m73 34 6 6 6-6m51 39 6 6-6 6"
          />
        </g>
        <g fill="#111827" stroke="#63768f" strokeWidth="3">
          {[
            [58, 82],
            [270, 82],
            [351, 82],
            [477, 82],
            [351, 234],
            [477, 234],
            [175, 167],
            [175, 205],
          ].map(([x, y]) => (
            <circle key={x + '-' + y} cx={x} cy={y} r="6" />
          ))}
          <circle cx="175" cy="82" r="8" stroke="#22d3ee" />
          <circle cx="351" cy="167" r="8" stroke="#22d3ee" />
        </g>
        <circle cx="270" cy="167" r="13" fill="#301e21" stroke="#fb9275" />
        <path d="m265 162 10 10m0-10-10 10" stroke="#fb9275" strokeWidth="3" />
        <circle cx="58" cy="205" r="16" fill="#22d3ee" opacity=".18" />
        <circle cx="58" cy="205" r="9" fill="#22d3ee" />
        <rect
          x="466"
          y="156"
          width="22"
          height="22"
          rx="5"
          fill="#34d399"
          stroke="#0e433e"
          strokeWidth="4"
        />
        <g fill="#f8fafc" textAnchor="middle" fontSize="16" fontWeight="500">
          <text x="66" y="244">
            West gate
          </text>
          <text x="175" y="56">
            Lobby
          </text>
          <text x="400" y="198">
            Atrium
          </text>
          <text x="477" y="140" dx="-29" fill="#34d399">
            Hall
          </text>
        </g>
      </svg>
      <div className="flex flex-wrap gap-5 border-t border-white/10 px-5 py-3 text-xs text-muted">
        <span className="flex items-center gap-2">
          <span className="h-0.5 w-5 bg-accent" />
          Visitor route
        </span>
        <span className="flex items-center gap-2">
          <span className="w-5 border-t-2 border-dashed border-[#fb9275]" />
          Closed corridor
        </span>
      </div>
    </figure>
  )
}
