import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import Hero from './components/sections/Hero'
import Dashboard from './components/sections/Dashboard'
import AIInsights from './components/sections/AIInsights'
import WorkflowAutomation from './components/sections/WorkflowAutomation'
import TeamActivity from './components/sections/TeamActivity'
import CtaBanner from './components/sections/CtaBanner'

export default function App() {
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
