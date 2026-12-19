import { Map, Users, ScanLine, Wrench, Shuffle, Waypoints } from 'lucide-react'
import Network from '@/components/Network'

const capabilities = [
  { name: 'Map Editor', icon: Map, summary: 'Draw corridors, entrances and signs.' },
  { name: 'Crowd Simulation', icon: Users, summary: 'Follow visitors as they read each sign.' },
  { name: 'Navigation Validation', icon: ScanLine, summary: 'Find loops, detours and dead ends.' },
  { name: 'Automatic Repair', icon: Wrench, summary: 'Identify which signs to change first.' },
  { name: 'Chaos Mode', icon: Shuffle, summary: 'Test closures and reversed signs.' },
]

export default function App() {
  return (
    <>
      <header className="border-b border-white/10 bg-[#090d14]">
        <div className="frame flex h-19 items-center justify-between">
          <div className="flex items-center gap-3 text-xl font-bold tracking-tight">
            <img width="34" height="34" src="/mark.svg" alt="" />
            WrongTurn
          </div>
          <span className="flex items-center gap-2 text-sm text-[#34d399]">
            <span className="size-2 rounded-full bg-current" />
            In development
          </span>
        </div>
      </header>
      <main className="frame py-10 lg:py-16" aria-label="Navigation workspace">
        <div className="grid items-center gap-10 lg:grid-cols-[4fr_5fr]">
          <div>
            <p className="eyebrow flex items-center gap-2">
              <Waypoints size={17} aria-hidden="true" />
              Navigation workspace
            </p>
            <h1 className="my-6 text-[clamp(2.7rem,5.3vw,4.9rem)] leading-[1.02] font-semibold tracking-[-0.055em]">
              Unit test the <br />
              <span className="text-accent">real world.</span>
            </h1>
            <p className="max-w-md text-lg leading-relaxed text-muted">
              WrongTurn will help venue teams simulate visitor routes, spot misleading signs and
              plan fixes before the doors open.
            </p>
          </div>
          <Network />
        </div>
        <section aria-labelledby="planned" className="mt-14 lg:mt-20">
          <h2 id="planned" className="mb-5 text-xl font-semibold tracking-tight">
            Planned capabilities
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {capabilities.map(({ name, icon: Icon, summary }) => (
              <li key={name} className="rounded-xl border border-white/8 bg-surface p-5">
                <Icon size={23} aria-hidden="true" className="mb-5 text-accent" />
                <h3 className="font-semibold tracking-tight">{name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{summary}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  )
}
