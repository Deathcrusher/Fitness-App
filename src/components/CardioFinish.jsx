import React, {useEffect, useState} from 'react'
import {Bike, CheckCircle2} from 'lucide-react'
import {ensureAudio, signal} from '../lib/audio'
import {remaining, targetMs} from '../lib/cardioFinish'

const idle = {left:targetMs,end:0}
function clock(ms) {
  const s = Math.ceil(ms/1000)
  return [Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':')
}
export default function CardioFinish({entry,onSave}) {
  const key = 'ff-cardio:'+entry.owner+':'+entry.key
  const [timer,setTimer] = useState(()=>{
    try { return JSON.parse(localStorage.getItem(key)) || idle } catch { return idle }
  })
  const [now,setNow] = useState(()=>Date.now())
  const left = remaining(timer,now)
  const running = !!timer.end && left>0
  useEffect(()=>{
    if (!running || entry.cardioFinish) return
    const id = setInterval(()=>{
      const stamp = Date.now()
      setNow(stamp)
      if(stamp>=timer.end){ clearInterval(id); signal('work-done') }
    },250)
    return ()=>clearInterval(id)
  },[timer.end,running,entry.cardioFinish])
  function change(next){
    setNow(Date.now())
    setTimer(next)
    try { if(next===idle) localStorage.removeItem(key)
      else localStorage.setItem(key,JSON.stringify(next)) } catch { /* in-memory timer */ }
  }
  function save(seconds){
    onSave(seconds)
    change(idle)
  }
  if(entry.cardioFinish) return <p className="savedSuccess"><CheckCircle2 size={16}/> Hometrainer · {clock(entry.cardioFinish.seconds*1000)} gespeichert</p>
  const started = timer.opened || timer.end || timer.left<targetMs
  return <section aria-label="Hometrainer" style={{width:'100%',display:'grid',gap:10,textAlign:'center',padding:'14px 0'}}>
    {!started ? <>
      <button className="primaryAction" style={{height:'auto',minHeight:50,whiteSpace:'normal'}} onClick={()=>change({...idle,opened:true})}><Bike size={21}/> Training mit Cardio fortsetzen</button>
      <small>Hometrainer · 15 Min.</small>
    </> : <>
      <strong>Hometrainer</strong>
      <strong role="timer" style={{fontSize:'2.5rem',fontVariantNumeric:'tabular-nums'}}>{clock(left)}</strong>
      {left>0 && <button className="primaryAction" onClick={()=>{
        ensureAudio()
        const stamp=Date.now()
        change(running?{left:remaining(timer,stamp),end:0,opened:true}:{left,end:stamp+left})
      }}>{running?'Pause':left===targetMs?'15 Minuten starten':'Weiterfahren'}</button>}
      {!running && <button className={left===0?'primaryAction':'ghostBtn'} onClick={()=>save(left===targetMs?900:Math.floor((targetMs-left)/1000))} disabled={left<targetMs && targetMs-left<1000}>
        {left===targetMs?'Schon gefahren · 15 Min. nachtragen':clock(Math.floor((targetMs-left)/1000)*1000)+' speichern'}</button>}
      <button className="ghostBtn" onClick={()=>{if(left===targetMs || window.confirm('Cardio verwerfen? Das Krafttraining bleibt gespeichert.')) change(idle)}}>Abbrechen</button>
    </>}
  </section>
}
