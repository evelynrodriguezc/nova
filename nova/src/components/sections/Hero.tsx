import BriefPanel from '../brief/BriefPanel'
import GithubTry from '../brief/GithubTry'
import { useWorkspace } from '../../store/useWorkspace'
import { numberWord } from '../../lib/format'
import RollingWord from '../ui/RollingWord'
import { RULE_COUNT } from '../../insights/rules'

export default function Hero() {
  const { insights } = useWorkspace()
  const n = insights.length
  const rest = n === 0 ? [] : [n === 1 ? 'problem' : 'problems', 'your', 'team', 'hasn’t', 'noticed', 'yet.']

  return (
    <section id="brief" className="pt-24 sm:pt-36 pb-10 sm:pb-24 px-5 sm:px-6">
      {/* Phones: copy, brief, then "Try yours". Desktop: copy and "Try yours" share the left column, the brief spans the right. */}
      <div className="max-w-6xl mx-auto grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:grid-rows-[auto_1fr] gap-x-16 gap-y-8 items-start">
        <div className="pt-2 lg:col-start-1 lg:row-start-1">
          <h1 className="font-display text-[44px] sm:text-[58px] lg:text-[64px] font-semibold tracking-[-0.025em] leading-[0.98] text-fg">
            {n === 0 ? (
              <span className="rise inline-block" key="zero">Nothing your team has missed. For now.</span>
            ) : (
              <>
                <span className="rise inline-block" style={{ '--i': 0 }}><RollingWord value={numberWord(n)} /></span>
                {rest.map((w, i) => (
                  <span key={w}>{' '}<span className="rise inline-block" style={{ '--i': i + 1 }}>{w}</span></span>
                ))}
              </>
            )}
          </h1>

          <p className="text-[20px] sm:text-[22px] leading-snug text-fg-muted max-w-md mt-4 sm:mt-6">
            Watch Nova fix them, or try it yourself.
          </p>

          {/* Phones get one sentence; the brief right below shows the rest. */}
          <p className="sm:hidden text-[15px] text-fg-muted leading-relaxed mt-4">
            Reads tasks, code, calendars and automations together. {numberWord(RULE_COUNT)} plain rules, no AI model.
          </p>
          <p className="hidden sm:block text-[15px] text-fg-muted leading-relaxed max-w-md mt-8">
            Nova looks at your team&rsquo;s tasks, code, calendars and automations together, and spots what&rsquo;s about to go wrong before anyone else does.
          </p>
          <p className="hidden sm:block text-[15px] text-fg-muted leading-relaxed max-w-md mt-3">
            No AI model behind it. {numberWord(RULE_COUNT)} plain rules you can read, all running on this page.
          </p>

          <p className="lg:hidden text-[13px] text-fg-subtle mt-3 sm:mt-8">
            <a href="#signals" className="link-draw text-fg-muted">how it works →</a>
          </p>
        </div>

        <div className="lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <BriefPanel />
        </div>

        <div className="-mt-5 lg:mt-0 lg:col-start-1 lg:row-start-2 lg:max-w-md">
          <GithubTry />
          <p className="hidden lg:block text-[13px] text-fg-subtle mt-8">
            <a href="#signals" className="link-draw text-fg-muted">how it works →</a>
          </p>
        </div>
      </div>
    </section>
  )
}
