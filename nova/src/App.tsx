import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import Hero from './components/sections/Hero'
import Dashboard from './components/sections/Dashboard'
import AIInsights from './components/sections/AIInsights'
import WorkflowAutomation from './components/sections/WorkflowAutomation'
import TeamActivity from './components/sections/TeamActivity'
import CtaBanner from './components/sections/CtaBanner'
import CommandPalette from './command/CommandPalette'

import { useEffect } from 'react'
import { useWorkspace } from './store/useWorkspace'
import { DAY } from './lib/format'

function useHotkeys() {
  const { act, insights } = useWorkspace()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return
      if (e.key === 'd') act({ type: 'clock/advance', ms: DAY }, 'Advanced one day')
      const top = insights.find(i => i.action && i.action.kind !== 'open-link')
      if (e.key === 'a' && top?.action) act({ type: 'insight/apply', insight: top }, top.action.label)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [act, insights])
}

export default function App() {
  useHotkeys()
  return (
    <div id="top" className="min-h-screen bg-canvas text-fg">
      <Navbar />
      <main>
        <Hero />
        <Dashboard />
        <AIInsights />
        <WorkflowAutomation />
        <TeamActivity />
        <CtaBanner />
      </main>
      <Footer />
      <CommandPalette />
    </div>
  )
}
