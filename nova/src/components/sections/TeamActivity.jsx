import { useState } from 'react'
import Badge from '../ui/Badge'
import Card from '../ui/Card'
import { useInView } from '../../lib/useInView'
import { useCountUp } from '../../lib/useCountUp'

const LIVE_ACTIVITY = {
  user: 'Ana C.',
  avatar: 'AC',
  avatarBg: 'bg-danger-soft text-danger',
  action: 'opened pull request',
  target: 'feat/dashboard-export',
  type: 'code',
  time: 'just now',
}

const ACTIVITIES = [
  {
    user: 'Sarah K.',
    avatar: 'SK',
    avatarBg: 'bg-accent-soft text-accent-fg',
    action: 'completed',
    target: 'Pricing page copy audit',
    type: 'task',
    time: '2 min ago',
  },
  {
    user: 'Marcus R.',
    avatar: 'MR',
    avatarBg: 'bg-surface-2 text-fg-muted',
    action: 'commented on',
    target: 'Design system v3 spec',
    type: 'comment',
    time: '18 min ago',
  },
  {
    user: 'Nova AI',
    avatar: 'AI',
    avatarBg: 'bg-accent text-white',
    action: 'auto-assigned',
    target: 'Critical bug #1204 to Priya S.',
    type: 'ai',
    time: '34 min ago',
  },
  {
    user: 'Priya S.',
    avatar: 'PS',
    avatarBg: 'bg-ok-soft text-ok',
    action: 'merged',
    target: 'feat/new-onboarding into main',
    type: 'code',
    time: '1h ago',
  },
  {
    user: 'Tom L.',
    avatar: 'TL',
    avatarBg: 'bg-warn-soft text-warn',
    action: 'created workflow',
    target: 'Weekly Digest Automation',
    type: 'workflow',
    time: '2h ago',
  },
  {
    user: 'Sarah K.',
    avatar: 'SK',
    avatarBg: 'bg-accent-soft text-accent-fg',
    action: 'kicked off',
    target: 'Sprint 12 — Engineering',
    type: 'project',
    time: '3h ago',
  },
]

const TYPE_BADGES = {
  task: { variant: 'green', label: 'Task' },
  comment: { variant: 'default', label: 'Comment' },
  ai: { variant: 'accent', label: 'AI' },
  code: { variant: 'default', label: 'Code' },
  workflow: { variant: 'amber', label: 'Workflow' },
  project: { variant: 'rose', label: 'Project' },
}

const MEMBERS = [
  { name: 'Sarah Kim', role: 'Product Lead', avatar: 'SK', avatarBg: 'bg-accent-soft text-accent-fg', status: 'online', liveStatus: 'offline' },
  { name: 'Marcus Reid', role: 'Design Lead', avatar: 'MR', avatarBg: 'bg-surface-2 text-fg-muted', status: 'online' },
  { name: 'Priya Shetty', role: 'Engineering', avatar: 'PS', avatarBg: 'bg-ok-soft text-ok', status: 'online' },
  { name: 'Tom Liu', role: 'Marketing', avatar: 'TL', avatarBg: 'bg-warn-soft text-warn', status: 'away' },
  { name: 'Ana Costa', role: 'Engineering', avatar: 'AC', avatarBg: 'bg-danger-soft text-danger', status: 'offline', liveStatus: 'online' },
]

const STATUS_DOT = { online: 'bg-ok', away: 'bg-warn', offline: 'bg-line' }
const STATUS_TEXT = { online: 'text-ok', away: 'text-warn', offline: 'text-fg-muted' }

const COLLAB_STATS = [
  { label: 'Messages this week', value: '1,284', animate: 1284 },
  { label: 'Docs co-edited', value: '37' },
  { label: 'Automation runs', value: '214' },
  { label: 'Avg response time', value: '4.2 min' },
]

const ACTIVITY_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'ai', label: 'AI' },
  { key: 'code', label: 'Code' },
  { key: 'task', label: 'Tasks' },
]

function CollabRow({ stat, started }) {
  const count = useCountUp(stat.animate ?? 0, started && !!stat.animate, { duration: 1800 })
  const display = stat.animate ? Math.round(count).toLocaleString() : stat.value
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-fg-muted">{stat.label}</span>
      <span className="text-xs font-semibold text-fg tabular-nums">{display}</span>
    </div>
  )
}

function ActivityRow({ activity, dim, className = '' }) {
  return (
    <div className={`px-6 py-4 flex items-start gap-3 hover:bg-surface-2 transition-colors border-t border-line-soft ${dim ? 'hidden sm:flex' : ''} ${className}`}>
      <div className={`w-8 h-8 rounded-full ${activity.avatarBg} flex items-center justify-center text-xs font-bold shrink-0`}>
        {activity.avatar}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-fg">
          <span className="font-semibold">{activity.user}</span>
          {' '}
          <span className="text-fg-muted">{activity.action}</span>
          {' '}
          <span className="font-medium">{activity.target}</span>
        </p>
        <div className="flex items-center gap-1.5 mt-0.5">
          {activity.time === 'just now' && (
            <span className="w-1.5 h-1.5 rounded-full bg-ok animate-pulse shrink-0" />
          )}
          <p className="text-xs text-fg-muted">{activity.time}</p>
        </div>
      </div>
      <Badge variant={TYPE_BADGES[activity.type].variant}>
        {TYPE_BADGES[activity.type].label}
      </Badge>
    </div>
  )
}

export default function TeamActivity() {
  const [activityFilter, setActivityFilter] = useState('all')
  const [sectionRef, liveShown] = useInView({ rootMargin: '0px 0px -180px 0px', delay: 1700 })

  const visibleActivities = activityFilter === 'all'
    ? ACTIVITIES
    : ACTIVITIES.filter(a => a.type === activityFilter)

  return (
    <section ref={sectionRef} className="py-6 px-5 sm:px-6 pb-16 sm:pb-20">
      <div className="max-w-7xl mx-auto">
        <div className="bg-surface border border-line rounded-3xl p-5 sm:p-8 lg:p-12 shadow-xl shadow-black/5 dark:shadow-none transition-colors duration-300">

          <div className="mb-5 sm:mb-8">
            <p className="text-xs font-semibold text-fg-muted uppercase tracking-widest mb-2">Team Activity</p>
            <h2 className="text-3xl font-bold text-fg tracking-tight">Everything your team shipped today</h2>
            <p className="text-fg-muted mt-2 max-w-lg text-[15px] leading-relaxed">
              See what's shipped, what's blocked, and what Nova handled — without asking anyone.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2 overflow-hidden">
              {/* Filter bar */}
              <div className="px-4 sm:px-6 py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3">
                <div className="flex items-center justify-between sm:justify-start gap-3">
                  <h3 className="text-sm font-semibold text-fg shrink-0">Recent Activity</h3>
                  <button className="sm:hidden text-xs font-medium text-accent-fg transition-colors shrink-0">View all →</button>
                </div>
                <div className="flex items-center justify-between sm:justify-start sm:gap-0.5">
                  <div className="flex items-center gap-0.5" role="group" aria-label="Filter activity">
                    {ACTIVITY_FILTERS.map(f => (
                      <button
                        key={f.key}
                        onClick={() => setActivityFilter(f.key)}
                        aria-pressed={activityFilter === f.key}
                        className={`px-2.5 py-1 rounded-sm text-xs font-medium transition-colors duration-150 ${
                          activityFilter === f.key
                            ? 'bg-surface-2 text-fg'
                            : 'text-fg-muted hover:text-fg'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <button className="hidden sm:block text-xs font-medium text-accent-fg transition-colors shrink-0">View all →</button>
                </div>
              </div>

              {/* Live activity — slides in on scroll */}
              <div
                style={{
                  maxHeight: liveShown ? '80px' : '0',
                  opacity: liveShown ? 1 : 0,
                  overflow: 'hidden',
                  transition: 'max-height 0.5s cubic-bezier(0.4,0,0.2,1), opacity 0.4s ease',
                }}
              >
                <ActivityRow activity={LIVE_ACTIVITY} className="bg-ok-soft/50" />
              </div>

              {/* Existing activities — last one fades out when live item appears */}
              {visibleActivities.map((activity, i) => {
                const isLast = i === visibleActivities.length - 1
                return (
                  <div
                    key={`${activity.user}-${activity.target}`}
                    style={isLast ? {
                      maxHeight: liveShown ? '0' : '80px',
                      opacity: liveShown ? 0 : 1,
                      overflow: 'hidden',
                      transition: 'max-height 0.5s cubic-bezier(0.4,0,0.2,1), opacity 0.35s ease',
                    } : undefined}
                  >
                    <ActivityRow activity={activity} dim={i >= 4} />
                  </div>
                )
              })}
            </Card>

            <div className="hidden lg:flex flex-col space-y-5">
              <Card className="p-5">
                <h3 className="text-sm font-semibold text-fg mb-4">Team Members</h3>
                <div className="space-y-3.5">
                  {MEMBERS.map(member => {
                    const status = liveShown && member.liveStatus ? member.liveStatus : member.status
                    return (
                      <div key={member.name} className="flex items-center gap-3">
                        <div className="relative shrink-0">
                          <div className={`w-9 h-9 rounded-full ${member.avatarBg} flex items-center justify-center text-xs font-bold`}>
                            {member.avatar}
                          </div>
                          <div className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ${STATUS_DOT[status]} border-2 border-surface transition-colors duration-700`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-fg truncate">{member.name}</p>
                          <p className="text-xs text-fg-muted">{member.role}</p>
                        </div>
                        <span className={`text-xs font-medium capitalize transition-colors duration-700 ${STATUS_TEXT[status]}`}>{status}</span>
                      </div>
                    )
                  })}
                </div>
              </Card>

              <Card className="p-5">
                <h3 className="text-sm font-semibold text-fg mb-4">Team Collaboration</h3>
                <div className="space-y-3">
                  {COLLAB_STATS.map(stat => (
                    <CollabRow key={stat.label} stat={stat} started={liveShown} />
                  ))}
                </div>
              </Card>
            </div>
          </div>

        </div>
      </div>
    </section>
  )
}
