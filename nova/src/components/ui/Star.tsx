/** Nova's mark, same concave four-point star as the favicon. `idle` turns slowly; `pulse` changes → one half-turn. */
interface StarProps { size?: number; className?: string; idle?: boolean; pulse?: number }

export default function Star({ size = 14, className = '', idle = false, pulse }: StarProps) {
  return (
    <span className={`inline-flex shrink-0 ${idle ? 'star-idle' : ''} ${className}`} style={{ width: size, height: size }}>
      <svg key={pulse} width={size} height={size} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" className={pulse != null ? 'star-check' : ''}>
        <path d="M16 1.5C16.6 10.2 21.8 15.4 30.5 16C21.8 16.6 16.6 21.8 16 30.5C15.4 21.8 10.2 16.6 1.5 16C10.2 15.4 15.4 10.2 16 1.5Z" />
      </svg>
    </span>
  )
}
