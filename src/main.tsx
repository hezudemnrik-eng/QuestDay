import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import './styles/layout.css'
import './styles/glass.css'
import './styles/modern.css'
import App from './App.tsx'
import { registerAppUpdates } from './features/pwa/appUpdates'
import { trackVisualViewport } from './utils/visualViewport'

registerAppUpdates()
trackVisualViewport()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
