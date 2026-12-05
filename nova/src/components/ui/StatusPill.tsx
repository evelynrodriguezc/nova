import type { ProjectStatus } from '../../store/selectors'

const STYLES: Record<ProjectStatus, { cls: string; label: string }> = {
  'on-track': { cls: 'text-team', label: 'on track' },
  'at-risk': { cls: 'text-accent-fg', label: 'at risk' },
  done: { cls: 'text-fg-subtle', label: 'done' },
}

export default function StatusPill({ status }: { status: ProjectStatus }) {
  const s = STYLES[status]
  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-[12px] ${s.cls}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {s.label}
    </span>
  )
}
