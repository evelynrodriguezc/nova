import SectionHeader from '../ui/SectionHeader'
import { useWorkspace } from '../../store/useWorkspace'
import { workflowStats } from '../../store/selectors'
import { useAnimatedNumber } from '../../lib/useAnimatedNumber'

function Switch({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={onChange}
      className={`relative block w-10 h-6 rounded-full transition-colors duration-300 shrink-0 ${checked ? 'bg-accent' : 'bg-line'}`}>
      <span className={`absolute top-1 left-1 block w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-[260ms] ${checked ? 'translate-x-4' : 'translate-x-0'}`}
        style={{ transitionTimingFunction: 'var(--settle)' }} />
    </button>
  )
}

function Row({ wf, now, onToggle }) {
  const st = workflowStats(wf, now)
  const runs = useAnimatedNumber(st.runs)
  return (
    <li className={`py-7 border-b border-line grid grid-cols-[auto_1fr] md:grid-cols-[auto_1.1fr_1fr_auto] gap-x-6 gap-y-4 items-start transition-opacity duration-300 ${wf.active ? '' : 'opacity-50'}`}>
      <div className="pt-1"><Switch checked={wf.active} onChange={onToggle} label={`${wf.name} workflow`} /></div>
      <div className="min-w-0">
        <p className="font-display text-[22px] font-semibold tracking-[-0.015em] leading-tight text-fg">{wf.name}</p>
        <p className="text-[14px] text-fg-muted leading-relaxed mt-1.5 max-w-sm">{wf.desc}</p>
      </div>
      <p className="col-start-2 md:col-start-3 font-mono text-[12px] text-fg-muted leading-7 md:pt-1.5">
        {wf.steps.map((step, j) => (
          <span key={step.label}>{step.label}{j < wf.steps.length - 1 && <span className={`mx-2 transition-colors duration-300 ${wf.active ? 'text-accent-fg' : 'text-line'}`}>→</span>}</span>
        ))}
      </p>
      <div className="col-start-2 md:col-start-4 md:text-right md:pt-0.5">
        <p className="num text-[30px] text-fg">{runs}<span className="font-mono text-[12px] font-normal text-fg-subtle ml-1.5" style={{ fontStretch: '100%' }}>runs</span></p>
        <p className="font-mono text-[12px] text-fg-subtle mt-2 whitespace-nowrap">
          <span className="text-accent-fg">{st.hoursSaved.toFixed(1)}h</span> saved · <span className={st.runsLastDay >= 6 ? 'text-accent-fg' : ''}>{st.runsLastDay} today</span>
        </p>
      </div>
    </li>
  )
}

export default function WorkflowAutomation() {
  const { state, act, now } = useWorkspace()
  const active = state.workflows.filter(w => w.active).length
  const totalHours = state.workflows.reduce((s, w) => s + workflowStats(w, now).hoursSaved, 0)

  return (
    <section id="automations" className="py-10 sm:py-14 px-5 sm:px-6 border-b border-line">
      <div className="max-w-6xl mx-auto">
        <SectionHeader
          index="03"
          title="Set up once, runs on its own"
          lede="Hours saved are summed from the run log. Pause one and the feed knows."
          meta={`${active} of ${state.workflows.length} active · ${totalHours.toFixed(1)}h saved all time`}
        />
        <ul className="border-t border-line">
          {state.workflows.map(wf => (
            <Row key={wf.id} wf={wf} now={now} onToggle={() => act({ type: 'workflow/toggle', id: wf.id }, `${wf.name} ${wf.active ? 'paused' : 'enabled'}`)} />
          ))}
        </ul>
      </div>
    </section>
  )
}
