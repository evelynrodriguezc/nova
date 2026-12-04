import Card from './Card'
import Sparkline from './Sparkline'
import { useCountUp } from '../../lib/useCountUp'

export default function StatCard({
  label,
  to,
  decimals = 0,
  format = String,
  change,
  changeType = 'positive',
  sparkline,
  color = 'var(--fg)',
  started = false,
}) {
  const count = useCountUp(to, started, { duration: 1400, decimals })
  const displayValue = format(started ? count : to)

  return (
    <Card className="p-4 sm:p-5">
      <p className="text-xs font-medium text-fg-muted mb-3">{label}</p>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-2xl font-bold text-fg tracking-tight leading-none tabular-nums">
            {displayValue}
          </p>
          {change && (
            <p
              className={`text-xs mt-2 font-medium transition-opacity duration-500 ${changeType === 'positive' ? 'text-ok' : 'text-danger'} ${started ? 'opacity-100' : 'opacity-0'}`}
              style={{ transitionDelay: '0.8s' }}
            >
              {changeType === 'positive' ? '↑' : '↓'} {change}
            </p>
          )}
        </div>
        {sparkline && (
          <div className="hidden sm:block">
            <Sparkline data={sparkline} color={color} started={started} />
          </div>
        )}
      </div>
    </Card>
  )
}
