const STYLES = {
  'on-track': { cls: 'text-ok', label: 'on track' },
  'at-risk': { cls: 'text-warn', label: 'at risk' },
  done: { cls: 'text-fg-subtle', label: 'done' },
}

export default function StatusPill({ status }) {
  const s = STYLES[status] ?? STYLES['on-track']
  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-[11px] ${s.cls}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {s.label}
    </span>
  )
}
