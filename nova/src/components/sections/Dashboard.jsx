import { useState } from 'react'
import SectionHeader from '../ui/SectionHeader'
import StatusPill from '../ui/StatusPill'
import Avatar from '../ui/Avatar'
import { useWorkspace } from '../../store/useWorkspace'
import { projectsWithProgress, memberById, openTasks } from '../../store/selectors'
import { formatRelative, formatDate, DAY } from '../../lib/format'
import { useAnimatedNumber, useFlash } from '../../lib/useAnimatedNumber'

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'at-risk', label: 'At risk' },
  { key: 'done', label: 'Done' },
]

const BAR = { 'on-track': 'var(--team)', 'at-risk': 'var(--accent-fg)', done: 'var(--fg-subtle)' }

function TaskRow({ task, state, now, completing, onComplete }) {
  const owner = memberById(state, task.assigneeId)
  const due = task.dueAt ? new Date(task.dueAt).getTime() - now : null
  const dueLabel = due == null ? null : due < 0 ? 'overdue' : due < DAY ? 'due today' : `due ${formatDate(task.dueAt)}`
  const dueTone = due != null && due < DAY ? 'text-accent-fg' : 'text-fg-subtle'
  const on = completing === task.id
  return (
    <li className="row-wrap" data-leaving={on && task.status === 'done' ? 'true' : undefined}>
      <div>
        <div className="flex items-center gap-3 py-2.5 pl-1 sm:pl-2">
          <button
            onClick={() => onComplete(task)}
            aria-label={`Mark "${task.title}" done`}
            className={`w-[18px] h-[18px] rounded-full border transition-all duration-200 shrink-0 flex items-center justify-center active:scale-90 ${on ? 'bg-accent border-accent' : 'border-fg-subtle/60 hover:border-accent-fg'}`}
            style={{ transitionTimingFunction: 'var(--settle)' }}
          >
            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
              <path d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="check-draw" data-on={on ? 'true' : 'false'} />
            </svg>
          </button>
          <span className="strike text-[14px] text-fg flex-1 min-w-0 truncate" data-on={on ? 'true' : 'false'}>
            {task.title}
            {task.flagged && <span className="ml-2 font-mono text-[12px] text-accent-fg">flagged</span>}
          </span>
          <span className="font-mono text-[12px] text-fg-subtle hidden sm:inline">{task.status.replace('-', ' ')}</span>
          {dueLabel && <span className={`font-mono text-[12px] ${dueTone} hidden sm:inline`}>{dueLabel}</span>}
          <Avatar member={owner} size="xs" />
        </div>
      </div>
    </li>
  )
}

function ProjectRow({ project, state, now, expanded, onToggle, completing, onComplete }) {
  const tasks = state.tasks.filter(t => t.projectId === project.id)
  const done = tasks.filter(t => t.status === 'done').length
  const open = tasks.filter(t => t.status !== 'done')
  const owners = [...new Set(open.map(t => t.assigneeId))].slice(0, 4).map(id => memberById(state, id))
  const pct = useAnimatedNumber(project.progress)
  const flash = useFlash(project.progress)

  return (
    <li className="border-b border-line">
      <button onClick={onToggle} aria-expanded={expanded} className="w-full text-left py-7 group">
        <div className="flex items-start sm:items-center gap-4">
          <div className="flex-1 min-w-0">
            <p className="font-display text-[22px] sm:text-[24px] font-semibold tracking-[-0.015em] leading-tight text-fg transition-transform duration-150 group-hover:translate-x-0.5">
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
              <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${project.progress}%`, backgroundColor: BAR[project.status], transitionTimingFunction: 'var(--arrive)', transitionDelay: '120ms' }} />
            </div>
          </div>
          <div className="flex items-center gap-4 shrink-0 pt-1">
            <StatusPill status={project.status} />
            <span className={`num text-[34px] text-fg w-16 text-right ${flash}`}>{pct}<span className="text-[16px] text-fg-subtle">%</span></span>
            <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true" className={`text-fg-subtle transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`}>
              <path d="M4 2L8 6L4 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </button>

      <div className="expand" data-open={expanded ? 'true' : 'false'} inert={!expanded}>
        <div>
          <ul className="pb-5 -mt-2 divide-y divide-line-soft border-t border-line-soft">
            {open.length === 0 ? (
              <li className="py-3 font-mono text-[12px] text-fg-subtle">all {tasks.length} tasks done</li>
            ) : open.map(t => <TaskRow key={t.id} task={t} state={state} now={now} completing={completing} onComplete={onComplete} />)}
          </ul>
        </div>
      </div>
    </li>
  )
}

export default function Dashboard() {
  const { state, act, now } = useWorkspace()
  const [filter, setFilter] = useState('all')
  const [expanded, setExpanded] = useState(() => state.projects[0]?.id ?? null)
  const [completing, setCompleting] = useState(null)

  const projects = projectsWithProgress(state, now).filter(p =>
    filter === 'all' ? true : filter === 'active' ? p.status !== 'done' : p.status === filter,
  )
  const doneCount = state.tasks.filter(t => t.status === 'done').length
  const lastUpdate = state.events[0]?.at

  const complete = (task) => {
    if (completing) return
    setCompleting(task.id)
    setTimeout(() => {
      act({ type: 'task/complete', id: task.id }, `Completed ${task.title}`)
      setTimeout(() => setCompleting(null), 350)
    }, 520)
  }

  return (
    <section id="projects" className="py-10 sm:py-14 px-5 sm:px-6 border-b border-line">
      <div className="max-w-6xl mx-auto">
        <SectionHeader
          index="01"
          title="What's moving, what's stuck"
          lede="Tick a task. Every number on the page moves."
          meta={`${doneCount} done · ${openTasks(state).length} open · updated ${lastUpdate ? formatRelative(lastUpdate, now) : '—'}`}
        />

        <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
          <p className="font-mono text-[12px] text-fg-subtle">{projects.length} {projects.length === 1 ? 'project' : 'projects'}</p>
          <div className="flex items-center gap-5" role="group" aria-label="Filter projects">
            {FILTERS.map(f => (
              <button key={f.key} onClick={() => setFilter(f.key)} aria-pressed={filter === f.key} data-on={filter === f.key}
                className={`link-draw font-mono text-[12px] transition-colors ${filter === f.key ? 'text-fg' : 'text-fg-subtle hover:text-fg'}`}>
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <ul>
          {projects.length === 0 && <li className="py-10 text-center font-mono text-[12px] text-fg-subtle">no projects match</li>}
          {projects.map(p => (
            <ProjectRow key={p.id} project={p} state={state} now={now} expanded={expanded === p.id}
              onToggle={() => setExpanded(expanded === p.id ? null : p.id)} completing={completing} onComplete={complete} />
          ))}
        </ul>
      </div>
    </section>
  )
}
