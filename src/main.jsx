import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/saira/latin-400.css'
import '@fontsource/saira/latin-500.css'
import '@fontsource/saira/latin-600.css'
import '@fontsource/saira-condensed/latin-600.css'
import '@fontsource/saira-condensed/latin-700.css'
import '@fontsource/saira-condensed/latin-800.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/app.css'
import './styles/components.css'
import './styles/screens.css'
import './styles/theme-carbon.css'
import App from './App.jsx'
import { StoreProvider } from './state/store.jsx'
import { ToastProvider } from './components/Toast.jsx'
import { applyStoredTheme } from './lib/preferences.js'

applyStoredTheme()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StoreProvider>
      <ToastProvider>
        <App />
      </ToastProvider>
    </StoreProvider>
  </StrictMode>,
)
