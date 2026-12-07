import { useState } from 'react'
import SectionHeader from '../ui/SectionHeader'
import StatusPill from '../ui/StatusPill'
import Avatar from '../ui/Avatar'
import Segmented from '../ui/Segmented'
import RollingNumber from '../ui/RollingNumber'
import { useWorkspace } from '../../store/useWorkspace'
import { projectsWithProgress, memberById, openTasks } from '../../store/selectors'
import { formatRelative, formatDate, DAY } from '../../lib/format'
import { useFlash } from '../../lib/useAnimatedNumber'
import { LIMITS } from '../../lib/limits'
import type { ProjectStatus, ProjectView } from '../../store/selectors'
import type { Task, Workspace } from '../../types'

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'at-risk', label: 'At risk' },
  { key: 'done', label: 'Done' },
] as const satisfies { key: string; label: string }[]
type Filter = (typeof FILTERS)[number]['key']

const BAR: Record<ProjectStatus, string> = { 'on-track': 'var(--team)', 'at-risk': 'var(--accent-fg)', done: 'var(--fg-subtle)' }

interface TaskRowProps { task: Task; state: Workspace; now: number; completing: string | null; onComplete: (task: Task) => void }

function TaskRow({ task, state, now, completing, onComplete }: TaskRowProps) {
  const owner = memberById(state, task.assigneeId)
  const due = task.dueAt ? new Date(task.dueAt).getTime() - now : null
  const dueLabel = due == null || !task.dueAt ? null : due < 0 ? 'overdue' : due < DAY ? 'due today' : `due ${formatDate(task.dueAt)}`
  const dueTone = due != null && due < DAY ? 'text-accent-fg' : 'text-fg-subtle'
  const on = completing === task.id
  return (
    <li className="row-wrap" data-leaving={on && task.status === 'done' ? 'true' : undefined}>
      <div>
        <div className="flex items-center gap-3 py-2.5 px-3 rounded-xl transition-colors duration-150 hover:bg-surface-2">
          <button
            onClick={() => onComplete(task)}
            aria-label={`Mark "${task.title}" done`}
            className={`w-[20px] h-[20px] rounded-full border transition-all duration-300 shrink-0 flex items-center justify-center active:scale-90 ${on ? 'bg-accent border-accent scale-110' : 'border-fg-subtle/60 hover:border-accent-fg hover:scale-110'}`}
            style={{ transitionTimingFunction: 'var(--spring)' }}
          >
            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
              <path d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="check-draw" data-on={on ? 'true' : 'false'} />
            </svg>
          </button>
          <span className="strike text-[14px] text-fg flex-1 min-w-0 truncate" data-on={on ? 'true' : 'false'}>
            {task.title}
            {task.flagged && <span className="ml-2 font-mono text-[12px] text-accent-fg">flagged</span>}
          </span>
          {task.ref && <span className="font-mono text-[12px] text-fg-subtle hidden sm:inline">{task.ref}</span>}
          <span className="font-mono text-[12px] text-fg-subtle hidden sm:inline">{task.status.replace('-', ' ')}</span>
          {dueLabel && <span className={`font-mono text-[12px] ${dueTone} hidden sm:inline`}>{dueLabel}</span>}
          <Avatar member={owner} size="xs" />
        </div>
      </div>
    </li>
  )
}

interface ProjectRowProps extends Omit<TaskRowProps, 'task'> { project: ProjectView; expanded: boolean; onToggle: () => void }

function ProjectRow({ project, state, now, expanded, onToggle, completing, onComplete }: ProjectRowProps) {
  const tasks = state.tasks.filter(t => t.projectId === project.id)
  const done = tasks.filter(t => t.status === 'done').length
  const open = tasks.filter(t => t.status !== 'done')
  const owners = [...new Set(open.map(t => t.assigneeId))].slice(0, 4).map(id => memberById(state, id))
  const flash = useFlash(project.progress)

  return (
    <li className={`rounded-[22px] bg-surface/55 dark:bg-surface/70 transition-colors duration-200 hover:bg-surface has-[[aria-expanded=true]]:bg-surface ${flash ? 'pulse' : ''}`}>
      <button onClick={onToggle} aria-expanded={expanded} className="w-full text-left px-4 sm:px-6 py-4 sm:py-6 group">
        {/* Row 1: name, then percentage + chevron. Row 2: counts, owners, status. */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 items-start">
          <p className="font-display text-[22px] sm:text-[24px] font-semibold tracking-[-0.015em] leading-tight text-fg transition-transform duration-150 group-hover:translate-x-0.5">
            {project.name}
          </p>
          <span className="flex items-center gap-3 shrink-0">
            <span className={`num text-[30px] sm:text-[34px] text-fg whitespace-nowrap ${flash}`}><RollingNumber value={project.progress} /><span className="text-[16px] text-fg-subtle">%</span></span>
            <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true" className={`text-fg-subtle transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`}>
              <path d="M4 2L8 6L4 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-2 font-mono text-[12px] text-fg-subtle tabular-nums">
          <span className="whitespace-nowrap"><span className="text-fg">{done}</span>/{tasks.length} done</span>
          {open.length > 0 && <span className="whitespace-nowrap">{open.length} open</span>}
          {owners.length > 0 && (
            <span className="flex -space-x-1.5">
              {owners.map(o => <Avatar key={o.id} member={o} size="xs" className="ring-2 ring-canvas" />)}
            </span>
          )}
          <span className="ml-auto"><StatusPill status={project.status} /></span>
        </div>
        <div className="h-[6px] bg-surface-2 rounded-full overflow-hidden mt-3 sm:mt-4 max-w-xl">
          <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${project.progress}%`, backgroundColor: BAR[project.status], transitionTimingFunction: 'var(--arrive)', transitionDelay: '120ms' }} />
        </div>
      </button>

      <div className="expand" data-open={expanded ? 'true' : 'false'} inert={!expanded}>
        <div>
          <ul className="px-3 sm:px-4 pb-4 -mt-1 space-y-0.5">
            {open.length === 0 ? (
              <li className="px-3 py-3 font-mono text-[12px] text-fg-subtle">all {tasks.length} tasks done</li>
            ) : <>
              {open.slice(0, LIMITS.projectTasks).map(t => <TaskRow key={t.id} task={t} state={state} now={now} completing={completing} onComplete={onComplete} />)}
              {open.length > LIMITS.projectTasks && <li className="px-3 py-2 font-mono text-[12px] text-fg-subtle">+{open.length - LIMITS.projectTasks} more open · ⌘K finds any task</li>}
            </>}
          </ul>
        </div>
      </div>
    </li>
  )
}

export default function Dashboard() {
  const { state, act, now } = useWorkspace()
  const [filter, setFilter] = useState<Filter>('all')
  const [expanded, setExpanded] = useState<string | null>(() => (window.matchMedia?.("(min-width: 640px)").matches ? state.projects[0]?.id : null) ?? null)
  const [completing, setCompleting] = useState<string | null>(null)

  const projects = projectsWithProgress(state, now).filter(p =>
    filter === 'all' ? true : filter === 'active' ? p.status !== 'done' : p.status === filter,
  )
  const doneCount = state.tasks.filter(t => t.status === 'done').length
  const lastUpdate = state.events[0]?.at

  const complete = (task: Task) => {
    if (completing) return
    setCompleting(task.id)
    setTimeout(() => {
      act({ type: 'task/complete', id: task.id }, `Completed ${task.title}`)
      setTimeout(() => setCompleting(null), 350)
    }, 520)
  }

  return (
    <section id="projects" className="py-7 sm:py-24 px-5 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <SectionHeader
          title="What's moving, what's stuck"
          lede="Tick a task. Every number on the page moves."
          meta={`${doneCount} done · ${openTasks(state).length} open · updated ${lastUpdate ? formatRelative(lastUpdate, now) : 'never'}`}
        />

        <div className="flex items-center justify-between gap-4 mb-4 px-2">
          <p className="font-mono text-[12px] text-fg-subtle whitespace-nowrap">{projects.length} {projects.length === 1 ? 'project' : 'projects'}</p>
          <Segmented options={FILTERS} value={filter} onChange={setFilter} label="Filter projects" />
        </div>
        <ul className="bg-surface-2 rounded-[28px] p-2 space-y-1.5">
          {projects.length === 0 && <li className="py-10 text-center font-mono text-[12px] text-fg-subtle">no projects match</li>}
          {projects.map(p => (
            <ProjectRow key={p.id} project={p} state={state} now={now} expanded={expanded === p.id}
              onToggle={() => setExpanded(expanded === p.id ? null : p.id)} completing={completing} onComplete={complete} />
          ))}
        </ul>
        {state.board?.source === 'linear' && (
          <p className="mt-3 px-2 font-mono text-[12px] text-fg-subtle text-center">
            Tasks read live from a demo Linear workspace<span className="hidden sm:inline"> · </span><br className="sm:hidden" />dates replayed to today
          </p>
        )}
      </div>
    </section>
  )
}
