export default function Badge({ children, variant = 'default', className = '' }) {
  const variants = {
    default: 'bg-surface-2 text-fg-muted',
    accent: 'bg-accent-soft text-accent-fg',
    green: 'bg-ok-soft text-ok',
    amber: 'bg-warn-soft text-warn',
    rose: 'bg-danger-soft text-danger',
  }

  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm text-xs font-medium tracking-wide ${variants[variant]} ${className}`}>
      {children}
    </span>
  )
}
