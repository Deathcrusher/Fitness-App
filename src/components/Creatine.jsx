import React,{useEffect,useRef,useState} from 'react'
import {Bell,BellRing,CheckCircle2,Circle} from 'lucide-react'
import {creatineStatus} from '../lib/cloudBackup'
import './creatine.css'

const supported = typeof window !== 'undefined' && 'PushManager' in window &&
  'Notification' in window && 'serviceWorker' in navigator

export default function Creatine(){
  const [status,setStatus]=useState(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const running=useRef(false)

  async function update(action='read',previous=null){
    if(running.current)return
    running.current=true
    const push=action==='enable'||action==='disable'
    if(action!=='read')setBusy(true)
    try{
      if(action==='enable' && await Notification.requestPermission()!=='granted'){
        setError('Bitte erlaube Benachrichtigungen für FitFlow in den Website-Einstellungen.')
        return
      }
      const reg=supported ? await navigator.serviceWorker.getRegistration().catch(()=>null) : null
      let sub=await reg?.pushManager?.getSubscription().catch(()=>null)
      if(action==='enable' && !sub){
        if(!reg?.active)throw new Error()
        sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:previous.key})
      }
      if(push&&!sub)throw new Error()
      const next=await creatineStatus(action,sub?.endpoint||'',previous?.day)
      setStatus(next)
      setError('')
      if(action==='disable')await sub.unsubscribe().catch(()=>{})
      if(action==='take'&&reg?.getNotifications){
        const list=await reg.getNotifications({tag:'creatine'}).catch(()=>[])
        list.forEach(n=>n.close())
      }
    }catch{
      setError(push?'Push konnte nicht geändert werden. Prüfe die Berechtigung und öffne FitFlow erneut.':'Status nicht bestätigt. Bitte Verbindung prüfen und neu laden.')
    }finally{
      running.current=false
      setBusy(false)
    }
  }

  useEffect(()=>{
    const refresh=()=>{if(!document.hidden)void update()}
    refresh()
    const timer=setInterval(refresh,60000)
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('online',refresh)
    window.addEventListener('focus',refresh)
    return ()=>{
      clearInterval(timer)
      document.removeEventListener('visibilitychange',refresh)
      window.removeEventListener('online',refresh)
      window.removeEventListener('focus',refresh)
    }
  },[])
  const done=status?.taken
  const on=status?.enabled
  return <section className="ffCreatine" aria-label="Kreatin">
    <button type="button" className="ffDose" aria-pressed={!!done} disabled={busy||!status}
      onClick={()=>update(done?'undo':'take',status)}>
      {done?<CheckCircle2/>:<Circle/>}
      <span><strong>Kreatin · 3,5 g Pulver</strong>
        <small>{!status?'Lade Tagesstatus …':done?'Heute genommen · Rückgängig':'Heute als genommen abhaken'}</small>
      </span>
    </button>
    {supported && status?.key && <button type="button" className="ffBell" disabled={busy}
      aria-pressed={!!on} onClick={()=>update(on?'disable':'enable',status)}>
      {on?<BellRing size={16}/>:<Bell size={16}/>}{on?'Push an':'Push aktivieren'}
    </button>}
    <small>{supported?'08:00 Uhr · Falls noch offen, nochmals um 18:00 Uhr':'Push ist hier nicht verfügbar. Öffne FitFlow in Chrome oder am iPhone über den Home-Bildschirm.'}</small>
    {error && <div role="alert">{error} <button type="button" onClick={()=>update()}>Neu laden</button></div>}
  </section>
}
