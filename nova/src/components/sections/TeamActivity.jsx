import { useState } from 'react'
import Panel, { PanelHeader } from '../ui/Panel'
import SectionHeader from '../ui/SectionHeader'
import Avatar from '../ui/Avatar'
import { useWorkspace } from '../../store/useWorkspace'
import { recentEvents, memberById, memberLoad, weeklySummary } from '../../store/selectors'
import { formatRelative } from '../../lib/format'

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'ai', label: 'Nova' },
  { key: 'task', label: 'Tasks' },
  { key: 'code', label: 'Code' },
  { key: 'workflow', label: 'Automations' },
]

const TYPE_LABEL = { task: 'task', comment: 'comment', ai: 'nova', code: 'code', workflow: 'automation', project: 'project' }

function EventRow({ event, state, now }) {
  const actor = memberById(state, event.actorId)
  const isNova = event.actorId === 'nova'
  return (
    <li className="rise flex items-start gap-3 px-4 sm:px-5 py-3">
      <Avatar member={actor} size="md" />
      <div className="flex-1 min-w-0">
        <p className="text-[13px] text-fg leading-snug">
          <span className="font-medium">{actor.name}</span>{' '}
          <span className="text-fg-muted">{event.action}</span>{' '}
          <span className="font-medium">{event.target}</span>
        </p>
        <p className="font-mono text-[10px] text-fg-subtle mt-1">{formatRelative(event.at, now)}</p>
      </div>
      <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded-sm shrink-0 ${isNova ? 'bg-accent-soft text-accent-fg' : 'bg-surface-2 text-fg-muted'}`}>
        {TYPE_LABEL[event.type] ?? event.type}
      </span>
    </li>
  )
}

export default function TeamActivity() {
  const { state, now } = useWorkspace()
  const [filter, setFilter] = useState('all')
  const events = recentEvents(state).filter(e => filter === 'all' || e.type === filter).slice(0, 8)
  const load = memberLoad(state)
  const maxLoad = Math.max(1, ...load.map(l => l.open.length))
  const w = weeklySummary(state, now)

  return (
    <section id="activity" className="py-16 sm:py-20 px-5 sm:px-6 border-b border-line">
      <div className="max-w-6xl mx-auto">
        <SectionHeader
          index="04"
          label="Activity"
          title="Everything that happened, including what Nova did"
          lede="The feed is the event log. Your own actions on this page land here too, with honest timestamps."
          meta={`${state.events.length} events`}
        />

        <div className="grid lg:grid-cols-[1.35fr_1fr] gap-4">
          <Panel className="overflow-hidden self-start">
            <PanelHeader>
              <span className="text-sm font-medium text-fg">Recent</span>
              <div className="flex items-center gap-0.5 overflow-x-auto" role="group" aria-label="Filter activity">
                {FILTERS.map(f => (
                  <button
                    key={f.key}
                    onClick={() => setFilter(f.key)}
                    aria-pressed={filter === f.key}
                    className={`px-2 py-1 rounded-sm font-mono text-[11px] whitespace-nowrap transition-colors ${filter === f.key ? 'bg-surface-2 text-fg' : 'text-fg-subtle hover:text-fg'}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </PanelHeader>
            <ul className="divide-y divide-line-soft">
              {events.length === 0 && <li className="px-5 py-8 text-center font-mono text-[11px] text-fg-subtle">nothing here yet</li>}
              {events.map(e => <EventRow key={e.id} event={e} state={state} now={now} />)}
            </ul>
          </Panel>

          <div className="flex flex-col gap-4">
            <Panel>
              <PanelHeader>
                <span className="text-sm font-medium text-fg">Load</span>
                <span className="font-mono text-[11px] text-fg-subtle">open tasks per person</span>
              </PanelHeader>
              <ul className="px-4 sm:px-5 py-3 space-y-3">
                {load.map(({ member, open }) => (
                  <li key={member.id} className="flex items-center gap-3">
                    <Avatar member={member} size="md" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-[13px] font-medium text-fg truncate">{member.name}</p>
                        <span className="font-mono text-[11px] text-fg-subtle tabular-nums">{open.length}</span>
                      </div>
                      <div className="h-[3px] bg-surface-2 rounded-full overflow-hidden mt-1.5">
                        <div className="h-full bg-accent rounded-full transition-[width] duration-500 ease-out" style={{ width: `${(open.length / maxLoad) * 100}%` }} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel className="grid grid-cols-2 divide-x divide-y divide-line-soft [&>*:nth-child(-n+2)]:border-t-0">
              {[
                ['closed this week', w.doneThisWeek],
                ['automation runs', w.runsThisWeek],
                ['suggestions applied', w.applied],
                ['events logged', state.events.length],
              ].map(([l, v]) => (
                <div key={l} className="px-4 sm:px-5 py-4">
                  <p className="font-mono text-[11px] text-fg-subtle">{l}</p>
                  <p className="font-display text-[24px] font-semibold tabular-nums leading-none text-fg mt-2">{v}</p>
                </div>
              ))}
            </Panel>
          </div>
        </div>
      </div>
    </section>
  )
}
