import Panel, { PanelHeader } from '../ui/Panel'
import SectionHeader from '../ui/SectionHeader'
import { useWorkspace } from '../../store/useWorkspace'
import { useToast } from '../ui/toast/useToast'
import { workflowStats } from '../../store/selectors'

const STEP_TONES = {
  neutral: 'bg-surface-2 text-fg-muted',
  accent: 'bg-accent-soft text-accent-fg',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
}

function Switch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative w-9 h-5 rounded-full transition-colors duration-200 shrink-0 ${checked ? 'bg-accent' : 'bg-line'}`}
    >
      <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-transform duration-200 ${checked ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
    </button>
  )
}

function Arrow() {
  return (
    <svg width="12" height="12" viewBox="0 0 14 14" fill="none" className="shrink-0 text-fg-subtle" aria-hidden="true">
      <path d="M2.5 7H11.5M8 3.5L11.5 7L8 10.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function WorkflowAutomation() {
  const { state, dispatch, now } = useWorkspace()
  const toast = useToast()
  const active = state.workflows.filter(w => w.active).length
  const totalHours = state.workflows.reduce((s, w) => s + workflowStats(w, now).hoursSaved, 0)

  const toggle = (wf) => {
    dispatch({ type: 'workflow/toggle', id: wf.id })
    toast(`${wf.name} ${wf.active ? 'paused' : 'enabled'}`)
  }

  return (
    <section id="automations" className="py-16 sm:py-20 px-5 sm:px-6 border-b border-line">
      <div className="max-w-6xl mx-auto">
        <SectionHeader
          index="03"
          label="Automations"
          title="Set up once, runs on its own"
          lede="Every run is logged with the minutes it replaces. Hours saved on this page are summed from that log, and a noisy automation shows up in the brief."
          meta={`${active} of ${state.workflows.length} active · ${totalHours.toFixed(1)}h saved all time`}
        />

        <Panel className="overflow-hidden">
          <PanelHeader>
            <span className="text-sm font-medium text-fg">Workflows</span>
            <span className="font-mono text-[11px] text-fg-subtle">toggle to pause or resume</span>
          </PanelHeader>
          <ul className="divide-y divide-line-soft">
            {state.workflows.map(wf => {
              const st = workflowStats(wf, now)
              return (
                <li key={wf.id} className={`px-4 sm:px-5 py-4 grid md:grid-cols-[auto_1.2fr_1fr_auto] gap-x-6 gap-y-3 items-center transition-opacity ${wf.active ? '' : 'opacity-60'}`}>
                  <Switch checked={wf.active} onChange={() => toggle(wf)} label={`${wf.name} workflow`} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-fg">{wf.name}</p>
                    <p className="text-[13px] text-fg-muted leading-relaxed mt-0.5">{wf.desc}</p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {wf.steps.map((step, j) => (
                      <span key={step.label} className="flex items-center gap-1.5">
                        <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded-sm ${STEP_TONES[step.tone]}`}>{step.label}</span>
                        {j < wf.steps.length - 1 && <Arrow />}
                      </span>
                    ))}
                  </div>
                  <div className="font-mono text-[11px] text-fg-subtle tabular-nums md:text-right whitespace-nowrap">
                    <span className="text-fg">{st.runs}</span> runs · <span className="text-accent-fg">{st.hoursSaved.toFixed(1)}h</span>
                    <br />
                    <span className={st.runsLastDay >= 6 ? 'text-warn' : ''}>{st.runsLastDay} today</span> · {st.runsThisWeek} this week
                  </div>
                </li>
              )
            })}
          </ul>
        </Panel>
      </div>
    </section>
  )
}
