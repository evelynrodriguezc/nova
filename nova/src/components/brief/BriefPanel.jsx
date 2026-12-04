import Panel, { PanelHeader } from '../ui/Panel'
import Star from '../ui/Star'
import { useWorkspace } from '../../store/useWorkspace'
import { useToast } from '../ui/toast/useToast'
import { RULE_COUNT } from '../../insights/rules'

const TONE_DOT = {
  accent: 'bg-accent-fg',
  warn: 'bg-warn',
  muted: 'bg-fg-subtle',
  danger: 'bg-danger',
}

function InsightRow({ insight, onApply, onDismiss }) {
  return (
    <li className="rise px-4 sm:px-5 py-4">
      <div className="flex items-center justify-between gap-3 mb-1.5">
        <span className="inline-flex items-center gap-2 font-mono text-[11px] text-fg-subtle">
          <span className={`w-1.5 h-1.5 rounded-full ${TONE_DOT[insight.tone] ?? TONE_DOT.muted}`} />
          {insight.category}
        </span>
        <span className="font-mono text-[11px] text-fg-subtle tabular-nums" title="Confidence, from the evidence below">
          {insight.confidence}%
        </span>
      </div>
      <p className="text-[15px] font-medium text-fg leading-snug">{insight.title}</p>
      <p className="text-[13px] text-fg-muted leading-relaxed mt-1">{insight.description}</p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mt-3">
        <div className="flex flex-wrap gap-1.5">
          {insight.evidence.map(e => (
            <span key={e} className="font-mono text-[10px] px-1.5 py-0.5 rounded-sm bg-surface-2 text-fg-muted border border-line-soft">{e}</span>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-3">
          {insight.action && (
            <button onClick={() => onApply(insight)} className="text-[13px] font-medium text-accent-fg hover:underline underline-offset-4">
              {insight.action.label}
            </button>
          )}
          <button onClick={() => onDismiss(insight)} className="text-[13px] text-fg-subtle hover:text-fg-muted">Dismiss</button>
        </div>
      </div>
    </li>
  )
}

export default function BriefPanel({ limit = 4 }) {
  const { state, dispatch, insights } = useWorkspace()
  const toast = useToast()

  const apply = (insight) => {
    dispatch({ type: 'insight/apply', insight })
    toast(`Applied: ${insight.action.label}`)
  }
  const dismiss = (insight) => {
    dispatch({ type: 'insight/dismiss', key: insight.key })
    toast('Dismissed for 7 days')
  }

  const shown = insights.slice(0, limit)
  const hidden = insights.length - shown.length

  return (
    <Panel className="overflow-hidden">
      <PanelHeader>
        <span className="inline-flex items-center gap-2 text-sm font-medium text-fg">
          <Star size={13} className="text-accent-fg" />
          Today's brief
        </span>
        <span className="font-mono text-[11px] text-fg-subtle tabular-nums">
          {insights.length} {insights.length === 1 ? 'signal' : 'signals'} · {RULE_COUNT} rules · {state.tasks.length} tasks
        </span>
      </PanelHeader>

      {shown.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <Star size={18} className="text-fg-subtle mx-auto mb-3" />
          <p className="text-sm font-medium text-fg">Nothing at risk right now.</p>
          <p className="text-[13px] text-fg-muted mt-1">
            Nova checked {RULE_COUNT} rules across {state.tasks.length} tasks and {state.workflows.length} automations.
          </p>
          <button onClick={() => { dispatch({ type: 'reset' }); toast('Demo data reset') }} className="mt-4 text-[13px] font-medium text-accent-fg hover:underline underline-offset-4">
            Reset demo data
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-line-soft">
          {shown.map(i => <InsightRow key={i.id} insight={i} onApply={apply} onDismiss={dismiss} />)}
        </ul>
      )}

      <div className="px-4 sm:px-5 py-2.5 border-t border-line-soft flex items-center justify-between font-mono text-[10px] text-fg-subtle">
        <span>Rules engine · runs in your browser · nothing leaves this page</span>
        {hidden > 0 && <span>+{hidden} more</span>}
      </div>
    </Panel>
  )
}
