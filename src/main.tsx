import { registerSW } from 'virtual:pwa-register'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import './ui/stil.css'

// Neue Version sofort übernehmen: Die Seite lädt sich dann einmal selbst neu.
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(<App />)
