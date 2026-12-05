import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { ThemeProvider } from './theme/ThemeProvider'
import { WorkspaceProvider } from './store/WorkspaceProvider'
import { ToastProvider } from './components/ui/toast/ToastProvider'

const root = document.getElementById('root')
if (!root) throw new Error('index.html is missing #root')

createRoot(root).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <WorkspaceProvider>
          <App />
        </WorkspaceProvider>
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>,
)
