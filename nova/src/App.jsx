import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import Hero from './components/sections/Hero'
import Dashboard from './components/sections/Dashboard'
import AIInsights from './components/sections/AIInsights'
import WorkflowAutomation from './components/sections/WorkflowAutomation'
import TeamActivity from './components/sections/TeamActivity'
import CtaBanner from './components/sections/CtaBanner'

import { useEffect } from 'react'
import { useWorkspace } from './store/useWorkspace'
import { DAY } from './lib/format'

function useHotkeys() {
  const { act, insights } = useWorkspace()
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return
      if (e.key === 'd') act({ type: 'clock/advance', ms: DAY }, 'Advanced one day')
      if (e.key === 'a' && insights[0]?.action) act({ type: 'insight/apply', insight: insights[0] }, insights[0].action.label)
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
    </div>
  )
}
