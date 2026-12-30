import React,{useState} from 'react'
import {Footprints,Undo2} from 'lucide-react'
import './connieMovement.css'

const activities=['Spaziergang','Hula-Hoop','Hometrainer','Laufband']
export default function ConnieMovement({today,monday,entries={},onMove}){
  const [activity,setActivity]=useState(activities[0])
  const rows=Object.values(entries).filter(row=>!row.deleted && row.owner==='connie' &&
    row.date>=monday && row.date<=today).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))
  const total=list=>list.reduce((sum,row)=>sum+row.minutes,0)
  const daily=rows.filter(row=>row.date===today)
  function log(minutes){
    onMove({id:crypto.randomUUID(),date:today,owner:'connie',activity,minutes,updatedAt:new Date().toISOString()})
  }
  return <article className="ff3Panel connieMotion">
    <h2><Footprints size={20}/> Extra-Bewegung</h2>
    <p className="ff3Note" aria-live="polite"><strong>{total(daily)} Min heute</strong> · {total(rows)} Min diese Woche</p>
    <p className="ff3Note">Hier zählt Bewegung außerhalb des Trainings. Dein nächster Trainingstag bleibt gleich.</p>
    <div role="group" aria-label="Bewegungsart">
      {activities.map(name=><button type="button" key={name} onClick={()=>setActivity(name)} aria-pressed={activity===name}>{name}</button>)}
    </div>
    <div role="group" aria-label={activity+' für heute eintragen'}>
      {[5,10,20,30].map(n=><button type="button" key={n} onClick={()=>log(n)}>+{n} Min</button>)}
    </div>
    {rows.length>0 && <details>
      <summary>Einträge dieser Woche ({rows.length})</summary>
      {rows.map(row=><div key={row.id}>
        <span>{row.date===today?'Heute':row.date.slice(5).split('-').reverse().join('.')} · {row.activity} · {row.minutes} Min</span>
        <button type="button" aria-label={row.activity+' '+row.minutes+' Minuten vom '+row.date+' rückgängig machen'}
          onClick={()=>onMove({...row,deleted:true,updatedAt:new Date().toISOString()})}><Undo2 size={17}/></button>
      </div>)}
    </details>}
  </article>
}
