import { createRoot } from 'react-dom/client'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/cormorant-garamond/latin-600.css'
import '@fontsource/cormorant-garamond/latin-700.css'
import '@fontsource/inter/latin-800.css'
import '@fontsource/inter/latin-ext-400.css'
import '@fontsource/inter/latin-ext-600.css'
import '@fontsource/inter/latin-ext-700.css'
import App from './App'
import { RulesPrint } from './ui/RulesPrint'
import './style.css'

// `?druck=regeln`: Kurzregeln als Druckansicht (Vorlage der PDF-Datei)
const print = new URLSearchParams(location.search).get('druck') === 'regeln'
if (print) document.documentElement.classList.add('druck')
createRoot(document.getElementById('root')!).render(print ? <RulesPrint /> : <App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  })
}
