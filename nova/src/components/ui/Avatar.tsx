const TONES = {
  team: 'bg-team-soft text-team',
  nova: 'bg-accent text-white',
  you: 'bg-accent-soft text-accent-fg',
}

const SIZES = {
  xs: 'w-6 h-6 text-[10px]',
  md: 'w-8 h-8 text-[11px]',
}

import type { Person } from '../../store/selectors'

interface AvatarProps { member: Person; size?: keyof typeof SIZES; className?: string }

export default function Avatar({ member, size = 'md', className = '' }: AvatarProps) {
  const tone = member.id === 'nova' ? 'nova' : member.id === 'you' ? 'you' : 'team'
  return (
    <span
      className={`${SIZES[size]} rounded-full ${TONES[tone]} inline-flex items-center justify-center font-mono font-medium shrink-0 ${className}`}
      aria-hidden="true"
    >
      {member.initials}
    </span>
  )
}
