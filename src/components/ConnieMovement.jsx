import React,{useState} from 'react'
import {Footprints,Undo2} from 'lucide-react'
import {balanceSchedule} from '../lib/weeklyTraining'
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

export function BalanceSchedule({context,plans,entries={},onMove}){
  const week=balanceSchedule(context,plans,entries)
  const {today}=context
  const minutes=week.flatMap(d=>d.items).reduce((sum,item)=>sum+item.minutes,0)
  function log(date,activity,duration){
    const id='balance:'+date
    const existing=entries[id]
    const prior=existing && !existing.deleted ? existing.minutes : 0
    onMove({id,date,owner:'connie',activity:prior?existing.activity:activity,
      minutes:prior+duration,updatedAt:new Date().toISOString()})
  }
  return <article className="ff3Panel balanceSchedule">
    <h2>Deine Trainingswoche</h2>
    <p className="ff3Note">2 Krafttage · {minutes} Min. Ausdauer im Wochenplan</p>
    <ol>{week.map(({date,items},index)=>{
      const entry=entries['balance:'+date]
      const logged=entry && !entry.deleted && entry.owner==='connie'
      return <li key={date} aria-current={date===today?'date':undefined}>
        <strong>{['Mo','Di','Mi','Do','Fr','Sa','So'][index]}<small>{date.slice(8)}.{date.slice(5,7)}.</small></strong>
        <div>
          {!items.length && <span>Erholung</span>}
          {items.map(item=><div key={item.slot||'extra'}>
            <b>{item.done?'✓ ':''}{item.label}</b>
            <small>{item.slot?item.activity+' · ':''}{item.minutes} Min.{item.optional?' optional':''}
              {item.logged>0?' · '+item.logged+' Min. erfasst':''}</small>
            {!item.slot && date<=today && !item.done && item.choices.map(name=>
              <button type="button" key={name} onClick={()=>log(date,name,item.minutes-item.logged)}>
                {name} · {item.minutes-item.logged} Min. eintragen
              </button>)}
          </div>)}
          {logged && <button type="button" onClick={()=>onMove({...entry,deleted:true,updatedAt:new Date().toISOString()})}>
            <Undo2 size={15}/> Eintrag zurücknehmen
          </button>}
        </div>
      </li>
    })}</ol>
    <p className="ff3Note">Trage nur erledigte Minuten ein. Kürzere Abschnitte kannst du unter „Heute“ bei „Extra-Bewegung“ erfassen. Pausen sind jederzeit möglich.</p>
  </article>
}
