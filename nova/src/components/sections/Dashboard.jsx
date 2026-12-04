import { useState } from 'react'
import Panel, { PanelHeader } from '../ui/Panel'
import SectionHeader from '../ui/SectionHeader'
import StatusPill from '../ui/StatusPill'
import Bars from '../ui/Bars'
import Avatar from '../ui/Avatar'
import { useWorkspace } from '../../store/useWorkspace'
import { useToast } from '../ui/toast/useToast'
import { projectsWithProgress, stats, dailySeries, memberById, openTasks } from '../../store/selectors'
import { formatRelative, formatDate, DAY } from '../../lib/format'

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'at-risk', label: 'At risk' },
  { key: 'done', label: 'Done' },
]

const BAR_TONE = { accent: 'var(--accent)', warn: 'var(--warn)', ok: 'var(--ok)' }

function TaskRow({ task, state, now, onComplete }) {
  const owner = memberById(state, task.assigneeId)
  const due = task.dueAt ? new Date(task.dueAt).getTime() - now : null
  const dueLabel = due == null ? null : due < 0 ? 'overdue' : due < DAY ? 'due today' : `due ${formatDate(task.dueAt)}`
  const dueTone = due != null && due < DAY ? 'text-warn' : 'text-fg-subtle'
  return (
    <li className="rise flex items-center gap-3 px-4 sm:px-5 py-2.5 border-t border-line-soft">
      <button
        onClick={() => onComplete(task)}
        aria-label={`Mark "${task.title}" done`}
        className="w-4 h-4 rounded-full border border-line hover:border-accent-fg hover:bg-accent-soft transition-colors shrink-0 group"
      >
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" className="opacity-0 group-hover:opacity-100" aria-hidden="true">
          <path d="M4.5 8.5L7 11L11.5 5.5" stroke="var(--accent-fg)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <span className="text-[13px] text-fg flex-1 min-w-0 truncate">
        {task.title}
        {task.flagged && <span className="ml-2 font-mono text-[10px] text-warn">flagged</span>}
      </span>
      <span className="font-mono text-[10px] text-fg-subtle hidden sm:inline">{task.status.replace('-', ' ')}</span>
      {dueLabel && <span className={`font-mono text-[10px] ${dueTone} hidden sm:inline`}>{dueLabel}</span>}
      <Avatar member={owner} size="xs" />
    </li>
  )
}

function ProjectRow({ project, state, now, expanded, onToggle, onComplete }) {
  const tasks = state.tasks.filter(t => t.projectId === project.id)
  const done = tasks.filter(t => t.status === 'done').length
  const open = tasks.filter(t => t.status !== 'done')
  return (
    <li>
      <button
        onClick={onToggle}
        aria-expanded={expanded}
        className="w-full text-left px-4 sm:px-5 py-3.5 hover:bg-surface-2 transition-colors"
      >
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-fg flex-1 min-w-0 truncate">{project.name}</span>
          <StatusPill status={project.status} />
          <span className="font-mono text-[11px] text-fg-subtle tabular-nums w-12 text-right">{done}/{tasks.length}</span>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" className={`text-fg-subtle transition-transform ${expanded ? 'rotate-90' : ''}`}>
            <path d="M4 2L8 6L4 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="mt-2.5 h-[3px] bg-surface-2 rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-[width] duration-500 ease-out" style={{ width: `${project.progress}%`, backgroundColor: BAR_TONE[project.tone] ?? BAR_TONE.accent }} />
        </div>
      </button>
      {expanded && (
        <ul className="bg-canvas/40 pb-1">
          {open.length === 0 ? (
            <li className="px-5 py-3 border-t border-line-soft font-mono text-[11px] text-fg-subtle">all {tasks.length} tasks done</li>
          ) : open.map(t => <TaskRow key={t.id} task={t} state={state} now={now} onComplete={onComplete} />)}
        </ul>
      )}
    </li>
  )
}

function Figure({ label, value, change, period }) {
  const up = change >= 0
  return (
    <div className="px-4 sm:px-5 py-4">
      <p className="font-mono text-[11px] text-fg-subtle">{label}</p>
      <p className="font-display text-[26px] font-semibold tabular-nums leading-none text-fg mt-2">{value}</p>
      <p className={`font-mono text-[11px] mt-2 tabular-nums ${up ? 'text-ok' : 'text-warn'}`}>
        {up ? '+' : ''}{change}% <span className="text-fg-subtle">{period}</span>
      </p>
    </div>
  )
}

export default function Dashboard() {
  const { state, dispatch, now } = useWorkspace()
  const toast = useToast()
  const [filter, setFilter] = useState('all')
  const [expanded, setExpanded] = useState(() => state.projects[0]?.id ?? null)

  const projects = projectsWithProgress(state, now).filter(p =>
    filter === 'all' ? true : filter === 'active' ? p.status !== 'done' : p.status === filter,
  )
  const s = stats(state, now)
  const completed = state.tasks.filter(t => t.status === 'done').map(t => t.completedAt)
  const series = dailySeries(completed, now, 14)
  const labels = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(now - (13 - i) * DAY)
    return i % 2 === 0 ? d.toLocaleDateString('en-US', { weekday: 'narrow' }) : ''
  })
  const lastUpdate = state.events[0]?.at

  const complete = (task) => {
    dispatch({ type: 'task/complete', id: task.id })
    toast(`Completed: ${task.title}`)
  }

  return (
    <section id="projects" className="py-16 sm:py-20 px-5 sm:px-6 border-b border-line">
      <div className="max-w-6xl mx-auto">
        <SectionHeader
          index="01"
          label="Projects"
          title="What's moving, what's stuck"
          lede="Progress is counted from tasks, status is derived from due dates and flags. Tick a task and every number on this page moves with it."
          meta={`${openTasks(state).length} open · updated ${lastUpdate ? formatRelative(lastUpdate, now) : '—'}`}
        />

        <div className="grid lg:grid-cols-[1.35fr_1fr] gap-4">
          <Panel className="overflow-hidden self-start">
            <PanelHeader>
              <span className="text-sm font-medium text-fg">Projects</span>
              <div className="flex items-center gap-0.5" role="group" aria-label="Filter projects">
                {FILTERS.map(f => (
                  <button
                    key={f.key}
                    onClick={() => setFilter(f.key)}
                    aria-pressed={filter === f.key}
                    className={`px-2 py-1 rounded-sm font-mono text-[11px] transition-colors ${filter === f.key ? 'bg-surface-2 text-fg' : 'text-fg-subtle hover:text-fg'}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </PanelHeader>
            <ul className="divide-y divide-line-soft">
              {projects.length === 0 && (
                <li className="px-5 py-8 text-center font-mono text-[11px] text-fg-subtle">no projects match</li>
              )}
              {projects.map(p => (
                <ProjectRow
                  key={p.id}
                  project={p}
                  state={state}
                  now={now}
                  expanded={expanded === p.id}
                  onToggle={() => setExpanded(expanded === p.id ? null : p.id)}
                  onComplete={complete}
                />
              ))}
            </ul>
          </Panel>

          <div className="flex flex-col gap-4">
            <Panel>
              <PanelHeader>
                <span className="text-sm font-medium text-fg">Tasks completed</span>
                <span className="font-mono text-[11px] text-fg-subtle">last 14 days</span>
              </PanelHeader>
              <div className="px-4 sm:px-5 pt-5 pb-4">
                <Bars data={series} labels={labels} height={110} />
              </div>
            </Panel>

            <Panel className="grid grid-cols-2 divide-x divide-y divide-line-soft [&>*:nth-child(-n+2)]:border-t-0">
              <Figure label="completed" value={s.tasksCompleted.value} change={s.tasksCompleted.change} period="wk" />
              <Figure label="velocity · pts" value={s.velocity.value} change={s.velocity.change} period="wk" />
              <Figure label="suggestions applied" value={s.suggestionsApplied.value} change={s.suggestionsApplied.change} period="wk" />
              <Figure label="hours saved" value={`${s.hoursSaved.value.toFixed(1)}h`} change={s.hoursSaved.change} period="wk" />
            </Panel>
          </div>
        </div>
      </div>
    </section>
  )
}
