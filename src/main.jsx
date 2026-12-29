import { watchAppUpdates } from './lib/appUpdates'
import React from 'react'
import { createRoot } from 'react-dom/client'
import AuthGate from './components/AuthGate'
import '@fontsource-variable/archivo/wdth.css'
import './styles.css'
import './designRefresh.css'
import './motionStudio.css'
import './studio3.css'
import './controlPolish.css'
import './privateStudio.css'

try {
 const pref=localStorage.getItem('fitflow-theme-v1')||'system'
 document.documentElement.dataset.theme=pref==='dark'||pref==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'
}catch{/* default theme */}
const root=createRoot(document.getElementById('root'))
root.render(<AuthGate/>)

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const sw=navigator.serviceWorker
    sw.register('/sw.js', { updateViaCache: 'none' })
      .then(reg=>watchAppUpdates(reg,sw))
      .catch(()=>{})
  })
}
