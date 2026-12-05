import { useState } from 'react'
import SectionHeader from '../ui/SectionHeader'
import Star from '../ui/Star'
import { useWorkspace } from '../../store/useWorkspace'
import { recentEvents, memberById, memberLoad } from '../../store/selectors'
import { formatRelative } from '../../lib/format'
import { useFlash } from '../../lib/useAnimatedNumber'

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'ai', label: 'Nova' },
  { key: 'task', label: 'Tasks' },
  { key: 'code', label: 'Code' },
  { key: 'workflow', label: 'Automations' },
]

function EventRow({ event, state, now, index }) {
  const actor = memberById(state, event.actorId)
  const isNova = event.actorId === 'nova'
  return (
    <li className="rise grid grid-cols-[72px_14px_1fr] sm:grid-cols-[96px_14px_1fr] gap-x-3 sm:gap-x-4 py-3" style={{ '--i': index }}>
      <span className="font-mono text-[12px] text-fg-subtle tabular-nums pt-0.5 text-right">{formatRelative(event.at, now)}</span>
      <span className="relative flex justify-center pt-[6px]">
        {isNova
          ? <Star size={11} className="text-accent-fg relative z-10" />
          : <span className={`w-[7px] h-[7px] rounded-full relative z-10 mt-[2px] ${event.actorId === 'you' ? 'bg-accent-fg' : 'bg-team'}`} />}
      </span>
      {isNova ? (
        <p className="voice text-[19px] leading-snug text-fg">
          <span className="text-accent-fg">Nova</span> {event.action} {event.target}
        </p>
      ) : (
        <p className="text-[14px] text-fg leading-relaxed">
          <span className="font-medium">{actor.name}</span>{' '}
          <span className="text-fg-muted">{event.action}</span>{' '}
          <span className="font-medium">{event.target}</span>
        </p>
      )}
    </li>
  )
}

function LoadRow({ member, open, max }) {
  const flash = useFlash(open)
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[15px] font-medium text-fg">{member.name} <span className="font-mono text-[12px] font-normal text-fg-subtle ml-1">{member.role}</span></p>
        <span className={`num text-[24px] text-fg ${flash}`}>{open}</span>
      </div>
      <div className="h-[6px] bg-surface-2 rounded-full overflow-hidden mt-2.5">
        <div className={`h-full rounded-full transition-[width] duration-700 ${open === max && open > 0 ? 'bg-accent-fg' : 'bg-team'}`}
          style={{ width: `${(open / max) * 100}%`, transitionTimingFunction: 'var(--arrive)' }} />
      </div>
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
    <section id="activity" className="py-10 sm:py-14 px-5 sm:px-6 border-b border-line">
      <div className="max-w-6xl mx-auto">
        <SectionHeader
          index="04"
          title="Everything that happened, including what Nova did"
          lede="The event log. Your actions land here too."
          meta={`${state.events.length} events`}
        />

        <div className="grid lg:grid-cols-[1.4fr_1fr] gap-x-16 gap-y-14 border-t border-line pt-6">
          <div>
            <div className="flex items-center gap-5 mb-2 pl-[87px] sm:pl-[114px]" role="group" aria-label="Filter activity">
              {FILTERS.map(f => (
                <button key={f.key} onClick={() => setFilter(f.key)} aria-pressed={filter === f.key} data-on={filter === f.key}
                  className={`link-draw font-mono text-[12px] transition-colors ${filter === f.key ? 'text-fg' : 'text-fg-subtle hover:text-fg'}`}>
                  {f.label}
                </button>
              ))}
            </div>
            <ul className="relative">
              <span aria-hidden="true" className="absolute top-2 bottom-2 left-[78px] sm:left-[102px] w-px bg-line" />
              {events.length === 0 && <li className="py-10 pl-[87px] sm:pl-[114px] font-mono text-[12px] text-fg-subtle">nothing here yet</li>}
              {events.map((e, i) => <EventRow key={e.id} event={e} state={state} now={now} index={i} />)}
            </ul>
          </div>

          <div>
            <div className="flex items-baseline justify-between mb-5">
              <p className="font-mono text-[12px] text-fg-subtle">open tasks per person</p>
              <p className="font-mono text-[12px] text-fg-subtle tabular-nums">{totalOpen} total</p>
            </div>
            <ul className="space-y-5">
              {load.map(({ member, open }) => <LoadRow key={member.id} member={member} open={open.length} max={maxLoad} />)}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
