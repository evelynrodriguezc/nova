/** Bar chart of counts per day. Bars animate height on data change. */
export default function Bars({ data, labels, height = 120, highlightLast = true }) {
  const max = Math.max(1, ...data)
  const n = data.length
  const gap = 6
  const W = 100 * n
  const barW = 100 - gap

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true" style={{ display: 'block' }}>
        {data.map((v, i) => {
          const h = Math.max(2, (v / max) * (height - 4))
          const last = highlightLast && i === n - 1
          return (
            <g key={i}>
              <rect x={i * 100 + gap / 2} y={0} width={barW} height={height} fill="var(--surface-2)" />
              <rect
                className="bar-grow"
                x={i * 100 + gap / 2}
                y={height - h}
                width={barW}
                height={h}
                fill={last ? 'var(--accent-fg)' : 'var(--accent)'}
                fillOpacity={last ? 1 : 0.55}
              >
                <title>{`${labels?.[i] ?? i}: ${v}`}</title>
              </rect>
            </g>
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
