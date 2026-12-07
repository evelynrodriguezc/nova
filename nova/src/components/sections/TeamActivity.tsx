import { useState } from 'react'
import SectionHeader from '../ui/SectionHeader'
import Star from '../ui/Star'
import Segmented from '../ui/Segmented'
import RollingNumber from '../ui/RollingNumber'
import { useWorkspace } from '../../store/useWorkspace'
import { recentEvents, memberById, memberLoad } from '../../store/selectors'
import { formatRelative } from '../../lib/format'
import { useFlash } from '../../lib/useAnimatedNumber'
import type { Member, Workspace, WorkspaceEvent } from '../../types'

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'ai', label: 'Nova' },
  { key: 'team', label: 'Team' },
  { key: 'github', label: 'GitHub' },
] as const satisfies { key: string; label: string }[]
type Filter = (typeof FILTERS)[number]['key']

/** Nova's own actions, live GitHub, and everything the team did (tasks, code, comments, automations). */
const matches = (filter: Filter, type: string) =>
  filter === 'all' ? true : filter === 'team' ? type !== 'ai' && type !== 'github' : type === filter

function EventRow({ event, state, now, index }: { event: WorkspaceEvent; state: Workspace; now: number; index: number }) {
  const actor = memberById(state, event.actorId)
  const isNova = event.actorId === 'nova'
  return (
    <li className={`rise grid grid-cols-[72px_14px_1fr] ${index >= 4 ? "max-sm:hidden" : ""} sm:grid-cols-[96px_14px_1fr] gap-x-3 sm:gap-x-4 py-2.5 sm:py-3 rounded-xl transition-colors duration-150 hover:bg-surface-2 pr-3`} style={{ '--i': index }}>
      <span className="font-mono text-[12px] text-fg-subtle tabular-nums pt-0.5 text-right">{formatRelative(event.at, now)}</span>
      <span className="relative flex justify-center pt-[6px]">
        {isNova
          ? <Star size={11} className="text-accent-fg relative z-10" />
          : <span className={`w-[7px] h-[7px] rounded-full relative z-10 mt-[2px] ${event.actorId === 'you' ? 'bg-accent-fg' : event.type === 'github' ? 'bg-fg' : 'bg-team'}`} />}
      </span>
      {isNova ? (
        <p className="text-[14px] leading-relaxed text-fg">
          <span className="font-medium text-accent-fg">Nova</span>{' '}
          <span className="text-fg-muted">{event.action}</span>{' '}
          <span className="font-medium">{event.target}</span>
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

function LoadRow({ member, open, max }: { member: Member; open: number; max: number }) {
  const flash = useFlash(open)
  return (
    <li className={`rounded-xl -mx-3 px-3 py-1 ${flash ? 'pulse' : ''}`}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[15px] font-medium text-fg">{member.name} <span className="font-mono text-[12px] font-normal text-fg-subtle ml-1">{member.role}</span></p>
        <span className={`num text-[24px] text-fg ${flash}`}><RollingNumber value={open} /></span>
      </div>
      <div className="h-[6px] bg-surface-2 rounded-full overflow-hidden mt-2.5">
        <div className={`h-full rounded-full transition-[width] duration-700 ${open === max && open > 0 ? 'bg-accent-fg' : 'bg-team'}`}
          style={{ width: `${(open / max) * 100}%`, transitionTimingFunction: 'var(--arrive)' }} />
      </div>
    </li>
  )
}

export default function TeamActivity() {
  const { state, now, github } = useWorkspace()
  const [filter, setFilter] = useState<Filter>('all')
  const events = recentEvents(state, undefined, github).filter(e => matches(filter, e.type)).slice(0, 9)
  const load = memberLoad(state)
  const maxLoad = Math.max(1, ...load.map(l => l.open.length))
  const totalOpen = load.reduce((n, l) => n + l.open.length, 0)

  return (
    <section id="activity" className="py-7 sm:py-24 px-5 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <SectionHeader
          title="Everything that happened, including what Nova did"
          lede="The event log. Your actions land here too."
          meta={github ? `${state.events.length} events · ${github.events.length} live from GitHub` : `${state.events.length} events`}
        />

        <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-x-16 gap-y-10 lg:gap-y-14">
          <div>
            <div className="mb-3 sm:pl-[114px]">
              <Segmented options={FILTERS} value={filter} onChange={setFilter} label="Filter activity" />
            </div>
            <ul className="relative">
              <span aria-hidden="true" className="absolute top-2 bottom-2 left-[78px] sm:left-[102px] w-px bg-line" />
              {events.length === 0 && <li className="py-10 pl-[87px] sm:pl-[114px] font-mono text-[12px] text-fg-subtle">nothing here yet</li>}
              {events.map((e, i) => <EventRow key={e.id} event={e} state={state} now={now} index={i} />)}
            </ul>
          </div>

          {/* Phones skip the bars: the Overloaded owner rule already says who carries too much. */}
          <div className="max-sm:hidden">
            <div className="flex items-baseline justify-between mb-4 sm:mb-5">
              <p className="font-mono text-[12px] text-fg-subtle">open tasks per person</p>
              <p className="font-mono text-[12px] text-fg-subtle tabular-nums">{totalOpen} total</p>
            </div>
            <ul className="space-y-3.5 sm:space-y-5">
              {load.map(({ member, open }) => <LoadRow key={member.id} member={member} open={open.length} max={maxLoad} />)}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
