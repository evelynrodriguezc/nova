/** Tiny area + line chart. `color` is any CSS color, including var(--token). */
export default function Sparkline({ data, color = 'var(--fg)', width = 76, height = 35, started = true, className = '' }) {
  const n = data.length
  const max = Math.max(...data)
  const min = Math.min(...data)
  const range = max - min === 0 ? 1 : max - min
  const pad = 3

  const pts = data.map((v, i) => [
    (i / (n - 1)) * width,
    height - pad - ((v - min) / range) * (height - pad * 2),
  ])

  const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const area = `${line} L${width} ${height} L0 ${height}Z`

  return (
    <svg
      width={width} height={height} viewBox={`0 0 ${width} ${height}`} fill="none"
      aria-hidden="true"
      className={`shrink-0 transition-opacity duration-1000 ${className}`}
      style={{ opacity: started ? 1 : 0 }}
    >
      <path d={area} fill={color} fillOpacity="0.1" />
      <path d={line} stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
