const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

function Digit({ d }: { d: number }) {
  return (
    <span className="inline-block overflow-hidden align-baseline" style={{ height: '1em', lineHeight: 1 }}>
      <span className="roll block" style={{ transform: `translateY(-${d}em)` }}>
        {DIGITS.map(n => <span key={n} className="block" style={{ height: '1em', lineHeight: 1 }}>{n}</span>)}
      </span>
    </span>
  )
}

/** A number whose digits roll into place when it changes. Non-digits (%, h, .) render inline. */
export default function RollingNumber({ value, className = '' }: { value: number | string; className?: string }) {
  const str = String(value)
  const chars = str.split('')
  return (
    <span className={`inline-flex items-baseline tabular-nums ${className}`}>
      {/* The real value, for copy-paste and screen readers. */}
      <span className="sr-only">{str}</span>
      {/* The animated strip: every digit 0–9 per column, hidden from both. */}
      <span aria-hidden="true" className="inline-flex items-baseline select-none">
        {chars.map((ch, i) =>
          /\d/.test(ch)
            ? <Digit key={`d${chars.length - i}`} d={Number(ch)} />
            : <span key={`c${chars.length - i}`}>{ch}</span>,
        )}
      </span>
    </span>
  )
}
