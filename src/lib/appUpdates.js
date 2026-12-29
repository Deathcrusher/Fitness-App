const RESTORE = 'ff-return-after-update'
export const UPDATE_IDLE_MS = 5000

export function takeUpdatePosition() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(RESTORE) || 'null')
    sessionStorage.removeItem(RESTORE)
    if (saved && Date.now()-saved.at < 120000) return saved
  } catch { /* session storage is optional */ }
  return null
}

export function safeUpdateTarget() {
  if (document.visibilityState==='hidden' || navigator.onLine===false) return null
  const app = document.querySelector('main[data-update-tab]')
  if (!app || app.querySelector('.modalOverlay,.sheetOverlay,[role="dialog"],[role="timer"],[data-update-lock],iframe,form,input:focus,textarea:focus,select:focus,[contenteditable="true"]')) return null
  return app
}

// Listen before AuthGate finishes. Installation may complete before the workout
// screen mounts, or another tab can activate the same worker while we are busy.
export function watchAppUpdates(reg, sw, reload=()=>window.location.reload()) {
  let controller=sw.controller, changed=false, stopped=false, timeout, installing
  let lastCheck=0, lastAction=Date.now()
  const pointers=new Set()
  function schedule(delay=UPDATE_IDLE_MS) {
    clearTimeout(timeout)
    if (!stopped && (reg.waiting || changed)) timeout=setTimeout(apply,delay)
  }
  function apply() {
    const app=safeUpdateTarget()
    if (!app || pointers.size || Date.now()-lastAction<UPDATE_IDLE_MS) {
      schedule()
      return
    }
    if (reg.waiting) {
      reg.waiting.postMessage('SKIP_WAITING')
      schedule()
      return
    }
    if (!changed) return
    changed=false
    try {
      sessionStorage.setItem(RESTORE,JSON.stringify({
        at:Date.now(),tab:app.dataset.updateTab,top:app.scrollTop,windowTop:window.scrollY
      }))
    } catch { /* the app can still reopen the default tab */ }
    reload()
  }
  function activity(event) {
    lastAction=Date.now()
    if (event.type==='pointerdown') pointers.add(event.pointerId)
    if (event.type==='pointerup'||event.type==='pointercancel') pointers.delete(event.pointerId)
    if (event.type==='blur') pointers.clear()
  }
  function check() {
    if (document.visibilityState==='hidden'||navigator.onLine===false) return
    if (Date.now()-lastCheck>=10000) {
      lastCheck=Date.now()
      reg.update().catch(()=>{})
    }
    schedule()
  }
  function activated() {
    if (controller && controller!==sw.controller) changed=true
    controller=sw.controller
    if (changed) schedule(0)
  }
  function installed() {
    if (installing?.state==='installed') schedule()
  }
  function found() {
    installing?.removeEventListener('statechange',installed)
    installing=reg.installing
    installing?.addEventListener('statechange',installed)
    installed()
  }
  const interaction=['pointerdown','pointerup','pointercancel','keydown','input','scroll','blur']
  const resume=['focus','pageshow','online']
  for(const name of interaction) window.addEventListener(name,activity,{capture:true,passive:true})
  for(const name of resume) window.addEventListener(name,check)
  document.addEventListener('visibilitychange',check)
  reg.addEventListener('updatefound',found)
  sw.addEventListener('controllerchange',activated)
  found()
  check()
  const interval=setInterval(check,60000)
  return ()=>{
    stopped=true
    clearTimeout(timeout)
    clearInterval(interval)
    installing?.removeEventListener('statechange',installed)
    reg.removeEventListener('updatefound',found)
    sw.removeEventListener('controllerchange',activated)
    document.removeEventListener('visibilitychange',check)
    for(const name of interaction) window.removeEventListener(name,activity,true)
    for(const name of resume) window.removeEventListener(name,check)
  }
}
