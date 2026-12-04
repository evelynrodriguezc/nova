import { useState } from 'react'
import Card from '../ui/Card'
import Button from '../ui/Button'
import { useInView } from '../../lib/useInView'

const STEP_TONES = {
  neutral: 'bg-surface-2 text-fg-muted',
  accent: 'bg-accent-soft text-accent-fg',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
}

const WORKFLOWS = [
  {
    name: 'Sprint Summary',
    desc: 'Auto-generate sprint summaries and send to Slack every Friday at 5pm.',
    steps: [
      { label: 'Schedule', tone: 'neutral' },
      { label: 'Generate summary', tone: 'accent' },
      { label: 'Post to #dev-team', tone: 'ok' },
    ],
    active: true,
    runs: '51 runs',
    saved: '2.4h saved',
  },
  {
    name: 'Task Triage',
    desc: 'When a high-priority issue is created in Linear, assign it and notify the team lead.',
    steps: [
      { label: 'Issue created', tone: 'warn' },
      { label: 'AI classify', tone: 'neutral' },
      { label: 'Assign + notify', tone: 'accent' },
    ],
    active: true,
    runs: '134 runs',
    saved: '6.1h saved',
  },
  {
    name: 'Meeting Prep',
    desc: 'Before every meeting, compile relevant docs, action items, and attendee context.',
    steps: [
      { label: 'Calendar event', tone: 'danger' },
      { label: 'Gather context', tone: 'neutral' },
      { label: 'Create brief', tone: 'accent' },
    ],
    active: false,
    runs: '19 runs',
    saved: '1.8h saved',
  },
]

const INTEGRATIONS = ['Slack', 'Linear', 'Notion', 'GitHub', 'Figma', '+55 more']

function Toggle({ active, onClick, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      aria-label={label}
      onClick={onClick}
      className={`relative w-9 h-5 rounded-full transition-colors duration-200 shrink-0 ${active ? 'bg-accent' : 'bg-line'}`}
    >
      <div
        className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-transform duration-200 ${active ? 'translate-x-[18px]' : 'translate-x-0.5'}`}
      />
    </button>
  )
}

function FlowArrow() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0 text-fg-subtle" aria-hidden="true">
      <path d="M2.5 7H11.5M8 3.5L11.5 7L8 10.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function WorkflowAutomation() {
  const [activeStates, setActiveStates] = useState(
    () => Object.fromEntries(WORKFLOWS.map(wf => [wf.name, wf.active]))
  )
  const [sectionRef, animStarted] = useInView({ rootMargin: '0px 0px -160px 0px', delay: 250 })

  const toggle = (name) => setActiveStates(prev => ({ ...prev, [name]: !prev[name] }))

  return (
    <section ref={sectionRef} className="py-6 px-5 sm:px-6">
      <div className="max-w-7xl mx-auto">
        <div className="bg-surface border border-line rounded-3xl p-5 sm:p-8 lg:p-12 shadow-xl shadow-black/5 dark:shadow-none transition-colors duration-300">

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5 sm:mb-8">
            <div>
              <p className="text-xs font-semibold text-fg-muted uppercase tracking-widest mb-2">Workflow Automation</p>
              <h2 className="text-3xl font-bold text-fg tracking-tight">Set up once, runs automatically</h2>
              <p className="text-fg-muted mt-2 max-w-lg text-[15px] leading-relaxed">
                Build workflows in minutes. Nova handles the handoffs, summaries, and notifications so nothing falls through.
              </p>
            </div>
            <div className="hidden sm:block">
              <Button>
                <svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true">
                  <path d="M6.5 1.5V11.5M1.5 6.5H11.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                New workflow
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4 sm:mb-6">
            {WORKFLOWS.map((wf, i) => {
              const isActive = activeStates[wf.name]
              return (
                <div
                  key={wf.name}
                  className={i > 0 ? 'hidden sm:block' : ''}
                  style={{
                    opacity: animStarted ? 1 : 0,
                    transform: animStarted ? 'none' : 'translateY(6px)',
                    transition: `opacity 500ms ease ${300 + i * 100}ms, transform 500ms ease ${300 + i * 100}ms`,
                  }}
                >
                  <Card className={`h-full p-5 flex flex-col hover:shadow-md hover:-translate-y-px transition-all duration-200 ${!isActive ? 'opacity-60' : ''}`}>
                    <div className="flex items-start justify-between mb-3">
                      <h3 className="text-sm font-semibold text-fg pr-2">{wf.name}</h3>
                      <Toggle active={isActive} onClick={() => toggle(wf.name)} label={`${wf.name} workflow`} />
                    </div>
                    <p className="text-xs text-fg-muted leading-relaxed mb-4">{wf.desc}</p>

                    <div className="flex items-center gap-1.5 flex-wrap mb-4 flex-1 content-start">
                      {wf.steps.map((step, j) => (
                        <div key={step.label} className="flex items-center gap-1.5">
                          <span className={`text-[11px] font-medium px-2 py-1 rounded-sm ${STEP_TONES[step.tone]}`}>{step.label}</span>
                          {j < wf.steps.length - 1 && <FlowArrow />}
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-3 pt-3 border-t border-line-soft mt-auto">
                      <span className="text-xs text-fg-muted">{wf.runs}</span>
                      <span className="text-xs font-medium text-accent-fg">{wf.saved}</span>
                      <button className="ml-auto text-xs text-fg-muted hover:text-fg transition-colors">Edit</button>
                    </div>
                  </Card>
                </div>
              )
            })}
          </div>

          <Card className="p-4 sm:p-6 bg-surface-2 border-line-soft">
            <div className="flex flex-col md:flex-row items-center gap-6">
              <div className="flex-1">
                <p className="text-sm font-semibold text-fg mb-1">Connect your entire stack</p>
                <p className="text-xs text-fg-muted">Nova integrates with 60+ tools your team already uses.</p>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap justify-center">
                {INTEGRATIONS.map(name => (
                  <div key={name} className="bg-surface border border-line text-fg-muted px-3 py-1.5 rounded-sm text-xs font-medium">
                    {name}
                  </div>
                ))}
              </div>
            </div>
          </Card>

        </div>
      </div>
    </section>
  )
}
