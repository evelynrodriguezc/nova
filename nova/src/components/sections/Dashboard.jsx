import { useState } from 'react'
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

const BAR_TONE = { accent: 'var(--accent-fg)', warn: 'var(--warn)', ok: 'var(--ok)' }

function TaskRow({ task, state, now, onComplete }) {
  const owner = memberById(state, task.assigneeId)
  const due = task.dueAt ? new Date(task.dueAt).getTime() - now : null
  const dueLabel = due == null ? null : due < 0 ? 'overdue' : due < DAY ? 'due today' : `due ${formatDate(task.dueAt)}`
  const dueTone = due != null && due < DAY ? 'text-warn' : 'text-fg-subtle'
  return (
    <li className="rise flex items-center gap-3 py-2.5 pl-1 sm:pl-2">
      <button
        onClick={() => onComplete(task)}
        aria-label={`Mark "${task.title}" done`}
        className="w-[18px] h-[18px] rounded-full border border-fg-subtle/60 hover:border-accent-fg hover:bg-accent-soft transition-colors shrink-0 group flex items-center justify-center"
      >
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" className="opacity-0 group-hover:opacity-100" aria-hidden="true">
          <path d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="var(--accent-fg)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <span className="text-[14px] text-fg flex-1 min-w-0 truncate">
        {task.title}
        {task.flagged && <span className="ml-2 font-mono text-[11px] text-warn">flagged</span>}
      </span>
      <span className="font-mono text-[11px] text-fg-subtle hidden sm:inline">{task.status.replace('-', ' ')}</span>
      {dueLabel && <span className={`font-mono text-[11px] ${dueTone} hidden sm:inline`}>{dueLabel}</span>}
      <Avatar member={owner} size="xs" />
    </li>
  )
}

function ProjectRow({ project, state, now, expanded, onToggle, onComplete }) {
  const tasks = state.tasks.filter(t => t.projectId === project.id)
  const done = tasks.filter(t => t.status === 'done').length
  const open = tasks.filter(t => t.status !== 'done')
  const owners = [...new Set(open.map(t => t.assigneeId))].slice(0, 4).map(id => memberById(state, id))

  return (
    <li className="relative">
      <button
        onClick={onToggle}
        aria-expanded={expanded}
        className="w-full text-left py-7 group"
      >
        <div className="flex items-start sm:items-center gap-4">
          <div className="flex-1 min-w-0">
            <p className="font-display text-[22px] sm:text-[24px] font-semibold tracking-[-0.015em] leading-tight text-fg group-hover:text-accent-fg transition-colors">
              {project.name}
            </p>
            <div className="flex items-center gap-3 mt-1.5 font-mono text-[12px] text-fg-subtle tabular-nums">
              <span><span className="text-fg">{done}</span>/{tasks.length} done</span>
              {open.length > 0 && <span>{open.length} open</span>}
              {owners.length > 0 && (
                <span className="flex -space-x-1.5">
                  {owners.map(o => <Avatar key={o.id} member={o} size="xs" className="ring-2 ring-canvas" />)}
                </span>
              )}
            </div>
            <div className="h-[6px] bg-surface-2 rounded-full overflow-hidden mt-4 max-w-xl">
              <div
                className="h-full rounded-full transition-[width] duration-500 ease-out"
                style={{ width: `${project.progress}%`, backgroundColor: BAR_TONE[project.tone] ?? BAR_TONE.accent }}
              />
            </div>
          </div>
          <div className="flex items-center gap-4 shrink-0 pt-1">
            <StatusPill status={project.status} />
            <span className="font-display text-[22px] font-semibold tabular-nums text-fg w-14 text-right">{project.progress}<span className="text-fg-subtle text-[14px]">%</span></span>
            <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true" className={`text-fg-subtle transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`}>
              <path d="M4 2L8 6L4 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </button>

      {expanded && (
        <ul className="pb-5 -mt-2 divide-y divide-line-soft border-t border-line-soft">
          {open.length === 0 ? (
            <li className="py-3 font-mono text-[12px] text-fg-subtle">all {tasks.length} tasks done</li>
          ) : open.map(t => <TaskRow key={t.id} task={t} state={state} now={now} onComplete={onComplete} />)}
        </ul>
      )}

      <div className="absolute left-0 right-0 bottom-0 h-px bg-line" />
    </li>
  )
}

function Figure({ label, value, change, period }) {
  const up = change >= 0
  return (
    <div>
      <p className="font-display text-[40px] sm:text-[46px] font-semibold tabular-nums leading-none tracking-[-0.02em] text-fg">{value}</p>
      <p className="font-mono text-[12px] text-fg-subtle mt-2">
        {label} <span className={`ml-1.5 ${up ? 'text-ok' : 'text-warn'}`}>{up ? '+' : ''}{change}%</span> <span>{period}</span>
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
    return i % 2 === 1 ? d.toLocaleDateString('en-US', { weekday: 'narrow' }) : ''
  })
  const lastUpdate = state.events[0]?.at

  const complete = (task) => {
    dispatch({ type: 'task/complete', id: task.id })
    toast(`Completed: ${task.title}`)
  }

  return (
    <section id="projects" className="py-16 sm:py-24 px-5 sm:px-6 border-b border-line">
      <div className="max-w-6xl mx-auto">
        <SectionHeader
          index="01"
          label="Projects"
          title="What's moving, what's stuck"
          lede="Tick a task. Every number on the page moves."
          meta={`${openTasks(state).length} open · updated ${lastUpdate ? formatRelative(lastUpdate, now) : '—'}`}
        />

        {/* Figures: open strip, no boxes */}
        <div className="flex flex-wrap gap-x-14 gap-y-8 pt-8 border-t border-line">
          <Figure label="completed" value={s.tasksCompleted.value} change={s.tasksCompleted.change} period="wk" />
          <Figure label="velocity · pts" value={s.velocity.value} change={s.velocity.change} period="wk" />
          <Figure label="applied" value={s.suggestionsApplied.value} change={s.suggestionsApplied.change} period="wk" />
          <Figure label="hours saved" value={`${s.hoursSaved.value.toFixed(1)}h`} change={s.hoursSaved.change} period="wk" />
        </div>

        {/* Chart runs the full width under the figures */}
        <div className="mt-10">
          <p className="font-mono text-[12px] text-fg-subtle mb-3">tasks completed · last 14 days</p>
          <Bars data={series} labels={labels} height={72} />
        </div>

        {/* Project list: open rows, progress along the bottom edge */}
        <div className="mt-14 flex items-baseline justify-between gap-4 border-b border-line pb-3">
          <p className="font-mono text-[12px] text-fg-subtle">{projects.length} {projects.length === 1 ? 'project' : 'projects'}</p>
          <div className="flex items-center gap-4" role="group" aria-label="Filter projects">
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
        </div>
        <ul>
          {projects.length === 0 && (
            <li className="py-10 text-center font-mono text-[12px] text-fg-subtle">no projects match</li>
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
      </div>
    </section>
  )
}
