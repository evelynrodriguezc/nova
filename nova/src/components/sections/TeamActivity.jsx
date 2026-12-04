import { useState } from 'react'
import SectionHeader from '../ui/SectionHeader'
import Star from '../ui/Star'
import { useWorkspace } from '../../store/useWorkspace'
import { recentEvents, memberById, memberLoad } from '../../store/selectors'
import { formatRelative } from '../../lib/format'

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'ai', label: 'Nova' },
  { key: 'task', label: 'Tasks' },
  { key: 'code', label: 'Code' },
  { key: 'workflow', label: 'Automations' },
]

const TONE_DOT = { accent: 'bg-accent-fg', ok: 'bg-ok', warn: 'bg-warn', danger: 'bg-danger', neutral: 'bg-fg-subtle', nova: 'bg-accent-fg' }

function EventRow({ event, state, now }) {
  const actor = memberById(state, event.actorId)
  const isNova = event.actorId === 'nova'
  return (
    <li className="rise grid grid-cols-[72px_14px_1fr] sm:grid-cols-[96px_14px_1fr] gap-x-3 sm:gap-x-4 py-3">
      <span className="font-mono text-[12px] text-fg-subtle tabular-nums pt-0.5 text-right">{formatRelative(event.at, now)}</span>
      <span className="relative flex justify-center pt-[7px]">
        {isNova
          ? <Star size={10} className="text-accent-fg relative z-10" />
          : <span className={`w-[7px] h-[7px] rounded-full ${TONE_DOT[actor.tone] ?? TONE_DOT.neutral} relative z-10 mt-[1px]`} />}
      </span>
      <p className="text-[14px] text-fg leading-relaxed">
        <span className={`font-medium ${isNova ? 'text-accent-fg' : ''}`}>{actor.name}</span>{' '}
        <span className="text-fg-muted">{event.action}</span>{' '}
        <span className="font-medium">{event.target}</span>
      </p>
    </li>
  )
}

export default function TeamActivity() {
  const { state, now } = useWorkspace()
  const [filter, setFilter] = useState('all')
  const events = recentEvents(state).filter(e => filter === 'all' || e.type === filter).slice(0, 9)
  const load = memberLoad(state)
  const maxLoad = Math.max(1, ...load.map(l => l.open.length))
  const totalOpen = load.reduce((n, l) => n + l.open.length, 0)

  return (
    <section id="activity" className="py-16 sm:py-24 px-5 sm:px-6 border-b border-line">
      <div className="max-w-6xl mx-auto">
        <SectionHeader
          index="04"
          label="Activity"
          title="Everything that happened, including what Nova did"
          lede="The event log. Your actions land here too."
          meta={`${state.events.length} events`}
        />

        <div className="grid lg:grid-cols-[1.4fr_1fr] gap-x-16 gap-y-14 border-t border-line pt-6">
          <div>
            <div className="flex items-center gap-4 mb-2 pl-[87px] sm:pl-[114px]" role="group" aria-label="Filter activity">
              {FILTERS.map(f => (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  aria-pressed={filter === f.key}
                  className={`font-mono text-[12px] transition-colors ${filter === f.key ? 'text-fg underline underline-offset-[6px] decoration-accent-fg' : 'text-fg-subtle hover:text-fg'}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <ul className="relative">
              {/* timeline spine */}
              <span aria-hidden="true" className="absolute top-2 bottom-2 left-[78px] sm:left-[102px] w-px bg-line" />
              {events.length === 0 && <li className="py-10 pl-[87px] sm:pl-[114px] font-mono text-[12px] text-fg-subtle">nothing here yet</li>}
              {events.map(e => <EventRow key={e.id} event={e} state={state} now={now} />)}
            </ul>
          </div>

          <div>
            <div className="flex items-baseline justify-between mb-5">
              <p className="font-mono text-[12px] text-fg-subtle">open tasks per person</p>
              <p className="font-mono text-[12px] text-fg-subtle tabular-nums">{totalOpen} total</p>
            </div>
            <ul className="space-y-5">
              {load.map(({ member, open }) => (
                <li key={member.id}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-[15px] font-medium text-fg">{member.name} <span className="font-mono text-[12px] font-normal text-fg-subtle ml-1">{member.role}</span></p>
                    <span className="font-display text-[20px] font-semibold tabular-nums text-fg">{open.length}</span>
                  </div>
                  <div className="h-[6px] bg-surface-2 rounded-full overflow-hidden mt-2.5">
                    <div className={`h-full rounded-full transition-[width] duration-500 ease-out ${open.length === maxLoad && open.length > 0 ? 'bg-accent-fg' : 'bg-fg-subtle'}`} style={{ width: `${(open.length / maxLoad) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
