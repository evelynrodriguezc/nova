/** Bar chart of counts per day, drawn open on the page: no track, hairline baseline, rounded tops. */
export default function Bars({ data, labels, height = 80 }) {
  const max = Math.max(1, ...data)
  const n = data.length
  const slot = 100
  const gap = 34
  const W = slot * n
  const barW = slot - gap

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true" style={{ display: 'block' }}>
        <line x1="0" y1={height - 0.5} x2={W} y2={height - 0.5} stroke="var(--line)" strokeWidth="1" />
        {data.map((v, i) => {
          const h = v === 0 ? 2 : Math.max(3, (v / max) * (height - 6))
          const last = i === n - 1
          return (
            <rect
              key={i}
              className="bar-grow"
              x={i * slot + gap / 2}
              y={height - h}
              width={barW}
              height={h}
              rx="1.5"
              fill="var(--accent-fg)"
              fillOpacity={last ? 1 : v === 0 ? 0.18 : 0.42}
            >
              <title>{`${labels?.[i] ?? i}: ${v}`}</title>
            </rect>
          )
        })}
      </svg>
      {labels && (
        <div className="flex justify-between mt-2 font-mono text-[11px] text-fg-subtle">
          {labels.map((l, i) => <span key={i} className="flex-1 text-center">{l}</span>)}
        </div>
      )}
    </div>
  )
}
