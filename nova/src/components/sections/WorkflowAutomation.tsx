import SectionHeader from '../ui/SectionHeader'
import { useWorkspace } from '../../store/useWorkspace'
import { workflowStats, totalWaste } from '../../store/selectors'
import RollingNumber from '../ui/RollingNumber'
import { useFlash } from '../../lib/useAnimatedNumber'
import { formatRelative } from '../../lib/format'
import type { Workflow } from '../../types'

function Switch({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={onChange}
      className={`press relative block w-11 h-7 rounded-full transition-colors duration-300 shrink-0 ${checked ? 'bg-accent' : 'bg-line'}`}>
      <span className={`absolute top-1 left-1 block w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-500 ${checked ? 'translate-x-4' : 'translate-x-0'}`}
        style={{ transitionTimingFunction: 'var(--spring)' }} />
    </button>
  )
}

function Row({ wf, now, onToggle }: { wf: Workflow; now: number; onToggle: () => void }) {
  const st = workflowStats(wf, now)
  const flash = useFlash(wf.active)
  return (
    <li className={`px-4 sm:px-6 py-4 sm:py-6 rounded-[22px] bg-surface/55 dark:bg-surface/70 grid grid-cols-[auto_minmax(0,1fr)] md:grid-cols-[auto_minmax(0,1.1fr)_minmax(0,1fr)_auto] gap-x-4 sm:gap-x-6 gap-y-3 items-start transition-[opacity,background-color] duration-300 hover:bg-surface ${wf.active ? '' : 'opacity-50'} ${flash ? 'pulse' : ''}`}>
      <div className="pt-1"><Switch checked={wf.active} onChange={onToggle} label={`${wf.name} workflow`} /></div>
      <div className="min-w-0">
        <p className="font-display text-[20px] sm:text-[22px] font-semibold tracking-[-0.015em] leading-tight text-fg">{wf.name}</p>
        <p className="text-[14px] text-fg-muted leading-relaxed mt-1.5 max-w-sm max-sm:line-clamp-2">{wf.desc}</p>
      </div>
      <p className="hidden sm:block col-start-2 md:col-start-3 font-mono text-[12px] text-fg-muted leading-6 md:leading-7 md:pt-1.5">
        {wf.steps.map((step, j) => (
          <span key={step.label}>{step.label}{j < wf.steps.length - 1 && <span className={`mx-2 transition-colors duration-300 ${wf.active ? 'text-accent-fg' : 'text-line'}`}>→</span>}</span>
        ))}
      </p>
      <div className="col-start-2 md:col-start-4 md:text-right md:pt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 md:block">
        <p className="num text-[26px] sm:text-[30px] text-fg"><RollingNumber value={st.runs} /><span className="font-mono text-[12px] font-normal text-fg-subtle ml-1.5" style={{ fontStretch: '100%' }}>runs</span></p>
        <p className="font-mono text-[12px] text-fg-subtle md:mt-2 whitespace-nowrap">
          <span className="text-accent-fg">{st.hoursSaved.toFixed(1)}h</span> saved · <span className={st.runsLastDay >= 6 ? 'text-accent-fg' : ''}>{st.runsLastDay} today</span>
        </p>
        {st.wastePerMonth >= 1 && (
          <p className="font-mono text-[12px] text-accent-fg md:mt-1 whitespace-nowrap">
            {st.emptyWeek} empty runs · ${Math.round(st.wastePerMonth)}/mo wasted
          </p>
        )}
      </div>
    </li>
  )
}

function Connection({ name, on = false, detail = 'not connected', href }: { name: string; on?: boolean; detail?: string; href?: string | undefined }) {
  const inner = (
    <>
      <span className={`w-2 h-2 rounded-full ${on ? 'bg-team' : 'bg-line'}`} />
      <span className={`text-[14px] font-medium ${on ? 'text-fg' : 'text-fg-subtle'}`}>{name}</span>
      <span className="font-mono text-[12px] text-fg-subtle">{detail}</span>
    </>
  )
  return href
    ? <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2.5 hover:text-accent-fg">{inner}</a>
    : <span className="inline-flex items-center gap-2.5">{inner}</span>
}

export default function WorkflowAutomation() {
  const { state, act, now, github } = useWorkspace()
  const active = state.workflows.filter(w => w.active).length
  const totalHours = state.workflows.reduce((s, w) => s + workflowStats(w, now).hoursSaved, 0)
  const waste = Math.round(totalWaste(state, now))

  return (
    <section id="automations" className="py-7 sm:py-24 px-5 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <SectionHeader
          title="Set up once, runs on its own"
          lede="A run that changed nothing counts as waste, not hours saved."
          meta={`${active} of ${state.workflows.length} active · ${totalHours.toFixed(1)}h saved${waste > 0 ? ` · $${waste}/mo wasted` : ''}`}
        />
        <ul className="space-y-2">
          {state.workflows.map(wf => (
            <Row key={wf.id} wf={wf} now={now} onToggle={() => act({ type: 'workflow/toggle', id: wf.id }, `${wf.name} ${wf.active ? 'paused' : 'enabled'}`)} />
          ))}
        </ul>

        {/* Connections: only what is actually wired. Phones skip it; the hero already says what is live. */}
        <div className="max-sm:hidden mt-4 bg-surface-2 rounded-[28px] px-5 sm:px-6 py-4 sm:py-5 flex flex-wrap items-center gap-x-6 sm:gap-x-8 gap-y-2.5">
          <p className="text-[13px] text-fg-subtle mr-auto">Connections</p>
          <Connection name="GitHub" on={Boolean(github)} detail={github ? `read-only · ${github.pulls.length} open PRs · ${formatRelative(new Date(github.fetchedAt).toISOString())}` : 'offline'} href={github ? `https://github.com/${github.user}` : undefined} />
          <Connection name="Linear" on={state.board?.source === 'linear'} detail={state.board?.source === 'linear' ? 'read-only · demo workspace' : 'offline'} />
          {/* Private tools need OAuth and a backend; listed together so they wrap as one. */}
          <Connection name="Slack · Notion" />
        </div>
      </div>
    </section>
  )
}
