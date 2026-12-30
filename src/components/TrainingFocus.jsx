import React, { useState } from 'react'
import { ChevronRight, Play } from 'lucide-react'
import { prescription } from '../lib/liftPrescription'
import { estimateMinutes } from '../lib/logStore'
import { plannedSets } from '../lib/muscles'
import ExerciseSheet from './ExerciseSheet'
import { Slot } from './WeeklyPlanner'
import './trainingFocus.css'

export default function TrainingFocus({plans,context,log,history,pauseSeconds,dumbbells,planner,start,listOnly}) {
  const [detail,setDetail]=useState(null)
  const [plan,...future]=plans
  const day=plan?.days[0]
  const steps=day?.steps||[]
  const work=steps.map((step,index)=>({step,index})).filter(({step})=>step.type!=='warmup')
  const warm=steps.filter(s=>s.type==='warmup')
  const balance=context.owner==='connie'
  const strength=work.filter(({step})=>step.type!=='cardio')
  const cardio=work.find(({step})=>step.type==='cardio')?.step
  const total=strength.reduce((n,{step})=>n+plannedSets(step),0)
  const {date,slot,flex,target}=plan?.weeklyFor||{}
  const today=date===context.today
  const when=today?'Heute':date && new Date(date+'T12:00:00').toLocaleDateString('de-AT',{weekday:'long',day:'numeric',month:'numeric'})
  const selected=detail?.planId===plan?.id && steps[detail?.index]
  const done=context.completed.length>=context.goal
  return <section className="ff3Page trainingFocus">
    <h1>{listOnly?'Übungen':'Training'}</h1>
    {!listOnly && planner}
    {day ? <>
      {!listOnly && <article className="focusHero">
        <strong>{when} · {flex?slot===2?'Freiwillige Einheit':'Flex':'Einheit '+slot+' von '+target}</strong>
        <h2>{day.focus}</h2>
        <p>{balance ? strength.length+' Kraftübungen' : work.length+' Übungen'} · {total} Sätze{cardio && ' · '+cardio.reps+' Ausdauer'} · ca. {estimateMinutes(steps,pauseSeconds,history,context.owner)} Min.</p>
        {today ? <button className="ff3HeroButton" onClick={()=>start(0)}><Play size={18} fill="currentColor"/>Training starten</button>
          : <p>Vorschau · Start am {when}</p>}
      </article>}
      <section className="focusList">
        <h3>{listOnly?when+' · '+day.focus:today?'Dein Ablauf':'Geplanter Ablauf'}</h3>
        <p>{plan.weeklyFor.easy?'Ein Durchgang in deinem Tempo. Mach Pausen nach Bedarf. Du kannst den Ausdauerteil auslassen.':balance?'Beginne mit Körpergewicht und leichten Hanteln. Am Satzende sollten noch etwa zwei saubere Wiederholungen möglich sein.':today?'Richtwerte pro Satz. Lass etwa zwei saubere Wiederholungen in Reserve.':'FitFlow aktualisiert die Ziele am Trainingstag.'}</p>
        {warm.length>0 && <details><summary>Aufwärmen · {warm.length} Schritte</summary>
          {warm.map((step,i)=><button key={i} onClick={()=>setDetail({planId:plan.id,index:steps.indexOf(step)})}>
            <span>{i+1}</span><strong>{step.name}<small>{step.reps}</small></strong><ChevronRight size={17}/>
          </button>)}
        </details>}
        {work.map(({step,index},i)=><button key={index} onClick={()=>setDetail({planId:plan.id,index})}>
          <span>{i+1}</span><strong>{step.name}{step.optional?' · optional':''}<small>{today&&!balance?prescription(step,log,context,dumbbells):step.reps}</small></strong>
          <ChevronRight size={17}/>
        </button>)}
      </section>
      {future.length>0 && <section className="weekAhead" aria-label="Weitere Einheiten">
        <h3>Danach diese Woche</h3>
        {future.map(p=><Slot key={p.id} plan={p} projected history={history} pauseSeconds={pauseSeconds}/>)}
      </section>}
      {selected && <ExerciseSheet step={selected} prescription={today&&!balance?prescription(selected,log,context,dumbbells):null} owner={context.owner} log={log} onClose={()=>setDetail(null)}
        onStart={today?()=>start(detail.index):null}/>}
    </> : <article className="focusHero">
      <h2>{done?'Wochenziel erreicht':'Erholung eingeplant'}</h2>
      <p>{done?'Deine Einheiten sind geschafft.':'Mit einem Pausentag passt diese Woche keine weitere Einheit mehr.'} Am Montag beginnt die neue Woche.</p>
    </article>}
  </section>
}
