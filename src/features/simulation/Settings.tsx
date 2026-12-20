import { Dice5, Flag, Footprints, Users, Timer, SlidersHorizontal } from 'lucide-react'
import type { NavigationMap } from '@/engine'
import { defaultConfig, type SimulationConfig } from '@/engine/simulation'
import { freshSeed, nodeLabel } from './format'

type NumberKey =
  'seed' | 'population' | 'speedMps' | 'variationPercent' | 'stepFreePercent' | 'intervalS'
type Update = (patch: Partial<SimulationConfig>) => void

export function Settings({
  map,
  config,
  update,
  error,
}: {
  map: NavigationMap
  config: SimulationConfig
  update: Update
  error: string | null
}) {
  const entrances = map.nodes.filter((n) => n.kind === 'entrance')
  const numeric = (
    key: NumberKey,
    label: string,
    min: number,
    max?: number,
    step: number | 'any' = 'any',
  ) => (
    <input
      type="number"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={Number.isFinite(config[key]) ? config[key] : ''}
      onChange={(e) => update({ [key]: e.target.valueAsNumber })}
    />
  )
  return (
    <div className="sim-settings">
      <div className="sim-intro">
        <h2>
          <SlidersHorizontal />
          Simulation settings
        </h2>
        <p>Visitors follow posted signs to the destination.</p>
      </div>
      <section>
        <h3>
          <Users />
          Visitor population
        </h3>
        <div className="sim-segment" role="group" aria-label="Population presets">
          {[10, 50, 100, 250, 500].map((n) => (
            <button
              key={n}
              aria-pressed={config.population === n}
              onClick={() => update({ population: n })}
            >
              {n}
            </button>
          ))}
        </div>
        <label className="sim-inline">
          Custom population {numeric('population', 'Custom population', 1, 500, 1)}
        </label>
        <label className="sim-field">
          Entrance
          <select
            aria-label="Entrance"
            value={config.entranceId ?? ''}
            onChange={(e) => update({ entranceId: e.target.value || null })}
          >
            <option value="">All entrances ({entrances.length})</option>
            {entrances.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label} · {n.id}
              </option>
            ))}
          </select>
        </label>
        <div className="sim-destination">
          <Flag />
          Destination <strong>{nodeLabel(map, map.activeDestination) || 'Unassigned'}</strong>
        </div>
      </section>
      <section>
        <h3>
          <Footprints />
          Walking assumptions
        </h3>
        <div className="sim-segment" role="group" aria-label="Visitor profiles">
          {(
            [
              ['standard', 'Standard'],
              ['stepFree', 'Step-free'],
              ['mixed', 'Mixed'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              aria-pressed={config.profile === key}
              onClick={() =>
                update({
                  profile: key,
                  stepFreePercent:
                    Number.isFinite(config.stepFreePercent) &&
                    config.stepFreePercent >= 0 &&
                    config.stepFreePercent <= 100
                      ? config.stepFreePercent
                      : defaultConfig.stepFreePercent,
                })
              }
            >
              {label}
            </button>
          ))}
        </div>
        {config.profile === 'mixed' && (
          <label className="sim-inline">
            Step-free share (%) {numeric('stepFreePercent', 'Step-free share (%)', 0, 100)}
          </label>
        )}
        <div className="sim-fields">
          <label className="sim-field">
            Speed (m/s){numeric('speedMps', 'Walking speed (m/s)', 0)}
          </label>
          <label className="sim-field">
            Variation (±%){numeric('variationPercent', 'Speed variation (%)', 0, 50)}
          </label>
        </div>
      </section>
      <section>
        <h3>
          <Timer />
          Arrivals &amp; replay
        </h3>
        <div className="sim-fields">
          <label className="sim-field">
            Distribution
            <select
              aria-label="Distribution"
              value={config.arrivals}
              onChange={(e) => {
                const arrivals = (['together', 'gradual', 'random'] as const).find(
                  (a) => a === e.target.value,
                )!
                update({
                  arrivals,
                  intervalS:
                    config.intervalS >= 0.001 && config.intervalS <= 86400
                      ? config.intervalS
                      : defaultConfig.intervalS,
                })
              }}
            >
              <option value="together">Together</option>
              <option value="gradual">Gradual</option>
              <option value="random">Random</option>
            </select>
          </label>
          {config.arrivals !== 'together' && (
            <label className="sim-field">
              Window (s){numeric('intervalS', 'Arrival window (s)', 0.001, 86400)}
            </label>
          )}
        </div>
        <div className="sim-seed">
          <label className="sim-field">
            Random seed {numeric('seed', 'Random seed', 0, 4294967295, 1)}
          </label>
          <button
            aria-label="Generate new seed"
            title="Generate new seed"
            onClick={() => update({ seed: freshSeed(config.seed) })}
          >
            <Dice5 />
          </button>
        </div>
      </section>
      {error && (
        <p className="sim-error" role="alert">
          {error}
        </p>
      )}
      <p className="sim-note">
        Agent-based signage test. Visitors move independently, without queues or collisions.
      </p>
    </div>
  )
}
