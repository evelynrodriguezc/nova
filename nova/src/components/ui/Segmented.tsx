/** Pill control with a sliding thumb. */
interface SegmentedProps<K extends string> {
  options: { key: K; label: string }[]
  value: K
  onChange: (key: K) => void
  label: string
}

export default function Segmented<K extends string>({ options, value, onChange, label }: SegmentedProps<K>) {
  const n = options.length
  const idx = Math.max(0, options.findIndex(o => o.key === value))
  return (
    <div role="group" aria-label={label} className="relative inline-grid rounded-full bg-surface-2 p-1" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
      <span
        aria-hidden="true"
        className="absolute top-1 bottom-1 rounded-full bg-surface shadow-sm ring-1 ring-line transition-[left] duration-500"
        style={{ width: `calc((100% - 8px) / ${n})`, left: `calc(4px + ${idx} * (100% - 8px) / ${n})`, transitionTimingFunction: 'var(--spring)' }}
      />
      {options.map(o => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          aria-pressed={value === o.key}
          className={`press relative z-10 px-3.5 py-1 rounded-full font-mono text-[12px] whitespace-nowrap transition-colors duration-200 ${value === o.key ? 'text-fg' : 'text-fg-subtle hover:text-fg'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
