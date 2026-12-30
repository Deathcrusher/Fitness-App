import React from 'react'
import {energyWeek,energySnapshot} from '../lib/nutrition'
import './energyBalance.css'

const describe=n=>n===0?'Ausgeglichen':Math.abs(n).toLocaleString('de-AT')+' kcal '+(n>0?'Defizit':'Überschuss')
export default function EnergyBalance({data,journal,owner,date,goals}){
  const {days,count,average,total}=energyWeek(data,journal,owner,date)
  const current=days.at(-1)
  const {maintenanceKcal:base,targetKcal:target}=current.energy||energySnapshot(goals)
  if(!base && !count)return null
  return <article className="ff3Panel energyBalance">
    <h2>Kalorienbilanz</h2>
    <p>{base?'Geschätzter Erhaltungsbedarf '+base.toLocaleString('de-AT')+' kcal':'Kein Erhaltungsbedarf hinterlegt'}</p>
    {base>0 && target>0 && <p>Geplant · {describe(Math.round(base-target))}</p>}
    <strong aria-live="polite">{current.balance!=null?'Geschätzt · '+describe(current.balance):current.energy||!base?'Keine Schätzung für diesen Tag':'Bilanz nach Tagesabschluss'}</strong>
    <div className="energyDays">
      {days.map(({date:d,balance})=><span key={d} title={balance==null?'Keine Bilanz':describe(balance)}>
        <small>{new Date(d+'T12:00:00').toLocaleDateString('de-AT',{weekday:'short'})}</small>
        <b>{balance==null?'–':(balance<0?'+':'')+String(-balance)}</b>
      </span>)}
    </div>
    <p>7 Tage · {count} von 7 erfasst · − Defizit / + Überschuss in kcal</p>
    {count>0 && <div><b>Ø {describe(average)} pro erfasstem Tag</b><p>Summe · {describe(total)}</p></div>}
    <p>Kleine Differenzen können innerhalb der Schätzunsicherheit liegen.</p>
    <details><summary>Wie wird gerechnet?</summary>
      <p>Nur abgeschlossene Tage mit hinterlegtem Bedarf zählen. Offene Tage bleiben leer.</p>
      <p>Der Bedarf ist eine Schätzung einschließlich Alltagsbewegung und Training. Sportkalorien werden nicht zusätzlich gutgeschrieben. Unter Tagesziele kannst du die Schätzung ändern.</p>
    </details>
  </article>
}
