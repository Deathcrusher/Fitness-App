import { mergeFitflowData, sameFitflowData, LIVE_KEYS } from './cloudMerge'

// Personal cloud snapshots are append-only. Current workouts stay device-local during live refresh.
const API_URL = 'https://ifvlhfhyeqgodvhbdxbv.supabase.co'
const PUBLIC_KEY = 'sb_publishable_RQvUolij_etM5fUV8_MnDg_x40yft-h'
const AUTH_KEY = 'ffcloud-auth-v1' // Outside fitflow-* so auth tokens never enter FitFlow JSON exports.

async function api(path, { method = 'GET', token, body, headers = {} } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(API_URL + path, {
      method,
      cache: 'no-store',
      redirect: 'error',
      signal: controller.signal,
      headers: {
        apikey: PUBLIC_KEY,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    const payload = await response.json().catch(() => null)
    if (!response.ok) {
      const error = new Error(payload?.msg || payload?.error_description || payload?.message || payload?.error || 'Cloud-Anfrage fehlgeschlagen.')
      error.status = response.status
      throw error
    }
    return payload
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Cloud nicht erreichbar. Deine lokalen Daten bleiben erhalten; wir versuchen es beim nächsten Mal erneut.')
    throw error
  } finally {
    clearTimeout(timer)
  }
}

function storeAuth(session) {
  if (session?.access_token && session?.refresh_token) {
    localStorage.setItem(AUTH_KEY, JSON.stringify({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + Number(session.expires_in || 3600),
      user: { id: session.user?.id, email: session.user?.email },
    }))
  }
}

export function currentCloudUser() {
  try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null')?.user || null } catch { return null }
}

// Registration is deliberately unavailable in the application.
export async function cloudSignUp() { throw new Error('FitFlow ist privat. Neue Konten werden nur vom Administrator freigegeben.') }

export async function cloudSignIn(email, password) {
  const session = await api('/auth/v1/token?grant_type=password', {
    method: 'POST', body: { email, password },
  })
  if (!session?.access_token) throw new Error('Bitte bestätige zuerst deine E-Mail-Adresse.')
  try {
    await assertApproved(session.access_token, session.user)
    checkAccount({user:session.user})
  } catch (error) {
    try { await api('/auth/v1/logout?scope=local', {method:'POST',token:session.access_token}) } catch { /* best-effort revocation */ }
    throw error
  }
  storeAuth(session)
  window.dispatchEvent(new Event('fitflow-cloud-auth'))
  return session.user
}

export async function cloudSignOut() {
  let token
  try {token=JSON.parse(localStorage.getItem(AUTH_KEY)||'null')?.access_token}catch{/* invalid session */}
  localStorage.removeItem(AUTH_KEY)
  window.dispatchEvent(new Event('fitflow-cloud-auth'))
  if(token)try{await api('/auth/v1/logout?scope=local',{method:'POST',token})}catch{/* local logout remains effective */}
}
async function assertApproved(token,user){
  if(!user?.id||!user?.email_confirmed_at){const e=new Error('Anmeldung nicht freigegeben.');e.status=403;throw e}
  const rows=await api('/rest/v1/fitflow_allowed_users?select=user_id&limit=1',{token})
  if(!Array.isArray(rows)||!rows.some(row=>row.user_id===user.id)){const e=new Error('Anmeldung nicht freigegeben.');e.status=403;throw e}
  return user
}
export async function verifyCloudAccess(){
  const auth=await validAuth()
  const user=await api('/auth/v1/user',{token:auth.access_token})
  if (user?.id !== auth.user.id) {
    const error = new Error('Ungültige Sitzung.')
    error.status = 401
    throw error
  }
  await assertApproved(auth.access_token,user)
  checkAccount({user})
  return user
}

let refreshInFlight = null
async function validAuth() {
  let auth
  try { auth = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null') } catch { /* ignored */ }
  if (!auth?.refresh_token || !auth?.user?.id) {
    const error = new Error('Bitte zuerst mit deinem Cloud-Konto anmelden.')
    error.status = 401
    throw error
  }
  if (auth.access_token && auth.expires_at > Date.now() / 1000 + 90) return auth
  // Deduplicate refresh-token rotation within this tab.
  if (refreshInFlight?.token === auth.refresh_token) return refreshInFlight.promise
  const job = {token:auth.refresh_token}
  const refresh = async () => {
    // A second tab may have rotated the token while we waited for the lock.
    const latest = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null')
    if (latest?.user?.id !== auth.user.id) {
      const error = new Error('Sitzung wurde beendet.')
      error.status = 401
      throw error
    }
    if (latest.access_token && latest.expires_at > Date.now()/1000+90) return latest
    let session
    try {
      session = await api('/auth/v1/token?grant_type=refresh_token', {
        method:'POST', body:{refresh_token:latest.refresh_token},
      })
    } catch (error) {
      if (error.status === 400) error.status = 401
      throw error
    }
    const current = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null')
    if (current?.user?.id !== auth.user.id || current.refresh_token !== latest.refresh_token) {
      const error = new Error('Sitzung wurde geändert.')
      error.status = 401
      throw error
    }
    if (session.user?.id !== auth.user.id || !session.access_token || !session.refresh_token) {
      const error = new Error('Ungültige Sitzung.')
      error.status = 401
      throw error
    }
    storeAuth(session)
    return JSON.parse(localStorage.getItem(AUTH_KEY))
  }
  job.promise = (navigator.locks?.request
    ? navigator.locks.request('fitflow-auth-refresh', refresh)
    : refresh()).finally(() => { if (refreshInFlight === job) refreshInFlight = null })
  refreshInFlight = job
  return job.promise
}

// Download first, only insert when no backup exists. The DB grants no UPDATE/DELETE.
export async function initialCloudBackup() {
  const auth = await validAuth()
  const existing = await api('/rest/v1/fitflow_initial_backups?select=created_at&limit=1', {
    token: auth.access_token,
  })
  if (existing?.length) return { exists: true, createdAt: existing[0].created_at }
  const values = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key?.startsWith('fitflow-')) values[key] = localStorage.getItem(key)
  }
  if (!Object.keys(values).length) throw new Error('Keine FitFlow-Daten zum Sichern gefunden.')
  const snapshot = {
    app: 'FitFlow',
    exportedAt: new Date().toISOString(),
    data: values,
  }
  try {
    await api('/rest/v1/fitflow_initial_backups', {
      method: 'POST',
      token: auth.access_token,
      headers: { Prefer: 'return=minimal' },
      body: { user_id: auth.user.id, data: snapshot, format_version: 1 },
    })
  } catch (error) {
    if (error.status === 409) return { exists: true }
    throw error
  }
  const verified = await api('/rest/v1/fitflow_initial_backups?select=created_at&limit=1', {
    token: auth.access_token,
  })
  if (!verified?.length) throw new Error('Upload wurde nicht bestätigt. Bitte vor weiteren Änderungen das lokale Backup behalten.')
  return { saved: true, createdAt: verified[0].created_at }
}

const CLOUD_STATUS_KEY = 'ffcloud-sync-status-v1'
const BOUND_ACCOUNT_KEY = 'ffcloud-bound-account-v1'

export function cloudStatus() {
  try { return JSON.parse(localStorage.getItem(CLOUD_STATUS_KEY) || 'null') } catch { return null }
}
function publishStatus(status, message) {
  const entry = { status, message, at: new Date().toISOString() }
  localStorage.setItem(CLOUD_STATUS_KEY, JSON.stringify(entry))
  window.dispatchEvent(new CustomEvent('fitflow-cloud-status', { detail: entry }))
}
function checkAccount(auth) {
  const bound = localStorage.getItem(BOUND_ACCOUNT_KEY)
  if (bound && bound !== auth.user?.id) {
    throw new Error('Dieser Browser wurde bereits mit einem anderen Cloud-Konto synchronisiert. Bitte verwende dein ursprüngliches FitFlow-Konto, um eine Vermischung von Trainingsdaten zu vermeiden.')
  }
  if (auth.user?.id && !bound) localStorage.setItem(BOUND_ACCOUNT_KEY, auth.user.id)
}
export function collectFitflowData() {
  const out = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key?.startsWith('fitflow-')) out[key] = localStorage.getItem(key)
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)))
}

async function cloudSnapshots(auth) {
  const rows = await api('/rest/v1/fitflow_sync_snapshots?select=id,data&order=id.desc&limit=1', { token: auth.access_token })
  if (rows?.length) {
    // Each snapshot is complete. Never re-add intentionally corrected/removed entries
    // from older revisions, which remain available as immutable backups.
    const latest = rows[0]
    if (latest.data?.app !== 'FitFlow' || !latest.data?.data || typeof latest.data.data !== 'object') {
      throw new Error('Ungültiger Cloud-Datenstand; automatischer Upload wurde gestoppt.')
    }
    return { id: latest.id, data: latest.data.data }
  }
  // Support the existing one-time backup until the first automatic revision exists.
  const initial = await api('/rest/v1/fitflow_initial_backups?select=data&limit=1', { token: auth.access_token })
  return { id: null, data: initial?.[0]?.data?.data || {} }
}

/** On page startup, merge the cloud's history into local storage BEFORE React loads it. */
export async function bootstrapCloudSync() {
  if (!currentCloudUser()) return
  try {
    const auth = await validAuth()
    checkAccount(auth)
    const remote = await cloudSnapshots(auth)
    if (currentCloudUser()?.id !== auth.user.id) return
    const local = collectFitflowData()
    // Never replace existing data wholesale. Historical lists and exercise logs are unioned.
    const merged = mergeFitflowData(local, remote.data)
    if (!sameFitflowData(merged, local)) {
      // Keep the pre-import state for diagnostic recovery.
      localStorage.setItem('ffcloud-before-import-v1', JSON.stringify({ exportedAt: new Date().toISOString(), data: local }))
      for (const [key, value] of Object.entries(merged)) {
        if (local[key] !== value) localStorage.setItem(key, value)
      }
      publishStatus('merged', 'Cloud-Daten mit lokalen Daten zusammengeführt.')
    }
    lastRead = {user: auth.user.id, id: remote.id}
  } catch (error) {
    publishStatus('error', 'Cloud-Abgleich beim Start fehlgeschlagen: ' + error.message)
  }
}

let lastRead = null
let inFlight = null
let probing = null

// Apply only mergeable records. Never import another phone's active exercise,
// timer, profile selection or UI preferences into the open app.
function acceptSnapshot(auth, remote) {
  if (currentCloudUser()?.id !== auth.user.id) throw new Error('Sitzung wurde beendet.')
  checkAccount(auth)
  const local = collectFitflowData()
  const data = mergeFitflowData(local, remote.data)
  for (const key of LIVE_KEYS) {
    const value = data[key]
    if (value == null || value === local[key]) continue
    localStorage.setItem(key, value)
    window.dispatchEvent(new CustomEvent('fitflow-import', {detail:{key,value}}))
  }
  lastRead = {user:auth.user.id, id:remote.id}
  return data
}

// Poll only the immutable revision ID. Fetch the full snapshot on change.
// A remote-only change must never trigger a backup of this device's preferences.
export function checkCloudRevision() {
  if (inFlight) return inFlight
  if (probing) return probing
  probing = (async()=>{
    if (!currentCloudUser()) return
    const auth = await validAuth()
    checkAccount(auth)
    const rows = await api('/rest/v1/fitflow_sync_snapshots?select=id&order=id.desc&limit=1', {token:auth.access_token})
    if (!Array.isArray(rows)) throw new Error('Cloud-Version konnte nicht geprüft werden.')
    const id = rows[0]?.id ?? null
    if (currentCloudUser()?.id !== auth.user.id) return
    if (lastRead?.user === auth.user.id && lastRead.id === id) {
      if (cloudStatus()?.status==='error') publishStatus('merged','Cloud wieder erreichbar.')
      return
    }
    const remote = await cloudSnapshots(auth)
    acceptSnapshot(auth,remote)
    publishStatus('merged','Neue Cloud-Daten übernommen.')
  })().catch(error=>{
    if (currentCloudUser()) publishStatus('error','Cloud-Abgleich fehlgeschlagen. Neuer Versuch folgt.')
    throw error
  }).finally(()=>{probing=null})
  return probing
}

/** Append-only cloud backup, safe to retry; never modifies the initial backup. */
export function syncFitflowNow() {
  if (inFlight) return inFlight
  inFlight = (async () => {
    if (probing) await probing.catch(()=>{})
    if (!currentCloudUser()) return { skipped: true }
    try {
      const auth = await validAuth()
      checkAccount(auth)
      const remote = await cloudSnapshots(auth)
      const data = acceptSnapshot(auth,remote)
      if (sameFitflowData(data, remote.data)) {
        publishStatus('saved', 'Cloud und Gerät sind synchronisiert.')
        return { saved: true, unchanged: true }
      }
      if(currentCloudUser()?.id!==auth.user.id)throw new Error('Sitzung wurde beendet.')
      const payload = { app: 'FitFlow', version: 2, exportedAt: new Date().toISOString(), data }
      const saved = await api('/rest/v1/fitflow_sync_snapshots?select=id', {
        token: auth.access_token,
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: { user_id: auth.user.id, data: payload },
      })
      if (!saved?.[0]?.id) throw new Error('Cloud-Upload konnte nicht bestätigt werden.')
      if (currentCloudUser()?.id!==auth.user.id) return {skipped:true}
      lastRead={user:auth.user.id,id:saved[0].id}
      publishStatus('saved', 'Automatisch in Supabase gespeichert.')
      return { saved: true, revision: saved[0].id }
    } catch (error) {
      if (currentCloudUser()) publishStatus('error', 'Noch nicht synchronisiert: ' + error.message)
      throw error
    }
  })().finally(() => { inFlight = null })
  return inFlight
}

export function startAutomaticCloudSync() {
  let timeout, stopped=false, dirty=true
  function schedule() {
    if (stopped || !currentCloudUser()) return
    dirty=true
    clearTimeout(timeout)
    timeout=setTimeout(upload,1500)
  }
  async function upload() {
    if (stopped || !dirty || navigator.onLine===false) return
    if (inFlight) { schedule(); return }
    dirty=false
    try { await syncFitflowNow() } catch { dirty=true }
  }
  function refresh() {
    if (stopped || document.visibilityState==='hidden' || navigator.onLine===false) return
    if (dirty) { clearTimeout(timeout); upload() }
    else checkCloudRevision().catch(()=>{})
  }
  const events=['online','focus','pageshow','fitflow-cloud-auth']
  window.addEventListener('fitflow-local-change',schedule)
  for(const name of events) window.addEventListener(name,refresh)
  document.addEventListener('visibilitychange',refresh)
  const interval=setInterval(refresh,5000)
  schedule()
  return ()=>{
    stopped=true
    clearTimeout(timeout)
    clearInterval(interval)
    window.removeEventListener('fitflow-local-change',schedule)
    for(const name of events) window.removeEventListener(name,refresh)
    document.removeEventListener('visibilitychange',refresh)
  }
}


export async function creatineStatus(action,device,day) {
  const auth = await validAuth()
  return api('/rest/v1/rpc/ff_creatine',{
    method:'POST',token:auth.access_token,body:{action,device,expected_day:day||null}
  })
}
