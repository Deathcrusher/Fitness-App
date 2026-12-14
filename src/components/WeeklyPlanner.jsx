import React, { useState } from 'react'
import { CalendarDays, Sparkles, ChevronDown } from 'lucide-react'
import { estimateMinutes } from '../lib/logStore'
import { buildWeeklyPlan } from '../lib/weeklyTraining'
import { builtinPlans } from '../lib/plans'

export default function WeeklyPlanner({context:c,onTarget,onPrepare,history,pauseSeconds}){
 const [chosen,setChosen]=useState('')
 const date=chosen>=c.suggested&&chosen<=c.sunday?chosen:c.suggested
 const preview=buildWeeklyPlan({context:c,basePlan:builtinPlans[c.owner],date})
 return <details className="planner" open={c.enabled}>
  <summary><CalendarDays size={20}/>Wochenplan {c.enabled?'':'anpassen'}<small>{c.target}×</small><ChevronDown size={18}/></summary>
  <div className="plannerBody">
  <strong>Wie oft trainierst du diese Woche?</strong>
  <div className="segmented" role="group" aria-label="Trainingseinheiten diese Woche">
   {[1,2,3].map(n=><button type="button" key={n} className={c.enabled && c.target===n?'active':''} aria-pressed={c.enabled && c.target===n} onClick={()=>onTarget(n)}>{n}×</button>)}
  </div>
  <p><strong>{c.completed.length} / {c.target} Einheiten</strong> · {c.remaining} offen</p>
  {!c.enabled ? <p className="ff3Note">Wähle die Anzahl der Einheiten. FitFlow berücksichtigt bereits trainierte Muskelgruppen und passt nur diese Woche an.</p> : c.remaining===0 ? <p className="ff3Note">Wochenziel erreicht! Keine weitere Pflichteinheit. Nächsten Montag gilt wieder der Grundplan.</p> : <>
   {c.suggested>c.sunday ? <p className="ff3Note">Diese Woche ist kein weiterer Termin mit dem geplanten Erholungsabstand verfügbar. Nichts erzwingen.</p> : <>
    <label>Nächster Trainingstag<input type="date" value={date} min={c.suggested} max={c.sunday} onChange={e=>setChosen(e.target.value)}/></label>
    {preview&&<><p className="ff3Note">{preview.days[0].steps.filter(s=>['upper','lower','core'].includes(s.type)).length*3} Kraft-/Core-Sätze · ca. {estimateMinutes(preview.days[0].steps,pauseSeconds,history,c.owner)} Min. · vollständiges Warm-up</p>
    <details><summary>Geplante Übungen ansehen</summary><ul>{preview.days[0].steps.filter(s=>['upper','lower','core'].includes(s.type)).map(s=><li key={s.name}>{s.name} · {s.reps}</li>)}</ul></details>
    <button className="ff3HeroButton" onClick={()=>onPrepare(date)}><span className="ff4Play"><Sparkles size={18}/></span>Adaptives Training öffnen</button></>}
   </>}
   <p className="ff3Note">Mindestens ein Erholungstag zwischen Krafttrainings. Die Vorschau wird nach jeder Einheit neu berechnet.</p>
  </>}
 </div>
 </details>
}
