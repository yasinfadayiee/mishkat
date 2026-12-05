import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ensureWritableFetch } from './fetch-guard'

ensureWritableFetch()
import '@fontsource/vazirmatn/arabic-400.css'
import '@fontsource/vazirmatn/arabic-700.css'
import '@fontsource/vazirmatn/arabic-900.css'
import '@fontsource/vazirmatn/latin-400.css'
import '@fontsource/amiri-quran/arabic-400.css'
import '@fontsource/amiri/arabic-400.css'
import './tokens.css'
import './styles-study.css'
import './mishkat-v4.css'
import App from './App.tsx'
import { registerServiceWorker } from './pwa'

registerServiceWorker()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
