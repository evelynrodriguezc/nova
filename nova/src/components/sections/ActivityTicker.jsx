const ITEMS = [
  { avatar: 'SK', bg: 'bg-accent-soft text-accent-fg', text: 'Sarah K. completed Pricing page copy audit', time: '2m ago' },
  { avatar: 'AI', bg: 'bg-accent text-white', text: 'Nova AI auto-assigned Critical bug #1204 to Priya', time: '34m ago' },
  { avatar: 'PS', bg: 'bg-ok-soft text-ok', text: 'Priya S. merged feat/new-onboarding into main', time: '1h ago' },
  { avatar: 'TL', bg: 'bg-warn-soft text-warn', text: 'Tom L. created workflow Weekly Digest Automation', time: '2h ago' },
  { avatar: 'MR', bg: 'bg-surface-2 text-fg-muted', text: 'Marcus R. commented on Design system v3 spec', time: '3h ago' },
  { avatar: 'AI', bg: 'bg-accent text-white', text: 'Nova AI resolved 3 stalled handoffs across Engineering', time: '4h ago' },
  { avatar: 'AC', bg: 'bg-danger-soft text-danger', text: 'Ana C. shipped API rate limiting to production', time: '5h ago' },
  { avatar: 'SK', bg: 'bg-accent-soft text-accent-fg', text: 'Sarah K. kicked off Sprint 12 — Engineering', time: '6h ago' },
]

const DOUBLED = [...ITEMS, ...ITEMS]

export default function ActivityTicker() {
  return (
    <div className="relative overflow-hidden py-4 border-y border-line transition-colors duration-300">
      <div className="absolute left-0 top-0 bottom-0 w-12 sm:w-24 z-10 pointer-events-none"
        style={{ background: 'linear-gradient(to right, var(--canvas), transparent)' }} />
      <div className="absolute right-0 top-0 bottom-0 w-12 sm:w-24 z-10 pointer-events-none"
        style={{ background: 'linear-gradient(to left, var(--canvas), transparent)' }} />

      <div className="marquee-track">
        {DOUBLED.map((item, i) => (
          <div key={i} className="flex items-center gap-3 px-6 shrink-0">
            <div className={`w-6 h-6 rounded-full ${item.bg} flex items-center justify-center text-[10px] font-bold shrink-0`}>
              {item.avatar}
            </div>
            <span className="text-sm whitespace-nowrap text-fg-muted">{item.text}</span>
            <span className="text-xs whitespace-nowrap text-fg-subtle">{item.time}</span>
            <div className="w-px h-4 mx-3 shrink-0 bg-line" />
          </div>
        ))}
      </div>
    </div>
  )
}
