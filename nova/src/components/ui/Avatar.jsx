const TONES = {
  accent: 'bg-accent-soft text-accent-fg',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  neutral: 'bg-surface-2 text-fg-muted',
  nova: 'bg-accent text-white',
}

const SIZES = {
  xs: 'w-6 h-6 text-[9px]',
  sm: 'w-6 h-6 text-[10px]',
  md: 'w-8 h-8 text-xs',
  lg: 'w-9 h-9 text-xs',
}

export default function Avatar({ member, size = 'md', className = '' }) {
  return (
    <div
      className={`${SIZES[size]} rounded-full ${TONES[member.tone] ?? TONES.neutral} flex items-center justify-center font-bold shrink-0 ${className}`}
      aria-hidden="true"
    >
      {member.initials}
    </div>
  )
}
