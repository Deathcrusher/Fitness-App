import React, { useState } from 'react'
import { ChevronRight, Play } from 'lucide-react'
import { prescription } from '../lib/liftPrescription'
import { estimateMinutes } from '../lib/logStore'
import { plannedSets } from '../lib/muscles'
import ExerciseSheet from './ExerciseSheet'
import { Slot } from './WeeklyPlanner'
import './trainingFocus.css'

export default function TrainingFocus({plans,context,log,history,pauseSeconds,dumbbells,planner,start,listOnly,easy,toggleEasy}) {
  const [detail,setDetail]=useState(null)
  const balance=context.owner==='connie'
  const [preview,setPreview]=useState(null)
  const [next,...future]=plans
  const paired=balance && context.target===2 && !context.flex
  const canCompare=paired && plans.length===2
  const plan=canCompare && preview===future[0].weeklyFor.slot?future[0]:next
  const upcoming=plan!==next
  const day=plan?.days[0]
  const steps=day?.steps||[]
  const work=steps.map((step,index)=>({step,index})).filter(({step})=>step.type!=='warmup')
  const warm=steps.filter(s=>s.type==='warmup')
  const strength=work.filter(({step})=>step.type!=='cardio')
  const cardio=steps.filter(s=>s.type==='cardio')
  const cardioTime=cardio.length>1 ? cardio.reduce((sum,s)=>sum+s.durationSec,0)/60+' Min' : cardio[0]?.reps
  const total=strength.reduce((n,{step})=>n+plannedSets(step),0)
  const {date,slot,flex,target}=plan?.weeklyFor||{}
  const today=!upcoming && date===context.today
  const when=today?'Heute':date && new Date(date+'T12:00:00').toLocaleDateString('de-AT',{weekday:'long',day:'numeric',month:'numeric'})
  const selected=detail?.planId===plan?.id && steps[detail?.index]
  const done=context.completed.length>=context.goal
  return <section className={'ff3Page trainingFocus'+(paired?' twoSessions':'')}>
    <h1>{listOnly?'Übungen':'Training'}</h1>
    {!listOnly && !paired && planner}
    {canCompare && <div className="focusChoice" role="group" aria-label="Wochenübersicht">
      {plans.map((p,i)=><button type="button" key={p.id} aria-pressed={p===plan} onClick={()=>{setPreview(i?p.weeklyFor.slot:null);setDetail(null)}}>
        <b>Einheit {i?'B':'A'}</b>
        <small>{p.days[0].steps.filter(s=>s.type==='cardio').map(s=>s.name+' · '+s.reps).join(' + ')}</small>
      </button>)}
    </div>}
    {day ? <>
      {!listOnly && <article className="focusHero">
        <strong>{upcoming?'Frühestens ':''}{when} · {flex?slot===2?'Freiwillige Einheit':'Flex':'Einheit '+slot+' von '+target}</strong>
        <h2>{day.focus}</h2>
        <p>{balance ? strength.length+' Kraftübungen' : work.length+' Übungen'} · {total} Sätze{cardioTime && ' · '+cardioTime+' Ausdauer'} · ca. {estimateMinutes(steps,pauseSeconds,history,context.owner)} Min.</p>
        {balance && !upcoming && !paired && <button type="button" className="focusEasy" aria-pressed={!!easy} onClick={toggleEasy}>{easy?'✓ Wenig Energie · zurück zur normalen Einheit':'Wenig Energie? Einheit verkürzen'}</button>}
        {upcoming ? <p>Vorschau · Ein Ruhetag zwischen A und B</p> : today ? <button className="ff3HeroButton" onClick={()=>start(0)}><Play size={18} fill="currentColor"/>Training starten</button>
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
        {work.map(({step,index},i)=><button className={paired && step.type==='cardio'?'cardioStep':undefined} key={index} onClick={()=>setDetail({planId:plan.id,index})}>
          <span>{i+1}</span><strong>{paired && step.type==='cardio'?'Cardio · ':''}{step.name}{step.optional?' · optional':''}<small>{today?prescription(step,log,context,dumbbells):step.reps}</small>{balance && step.lastPerformance && <small>Zuletzt · {step.lastPerformance}</small>}</strong>
          <ChevronRight size={17}/>
        </button>)}
      </section>
      {!canCompare && future.length>0 && <section className="weekAhead" aria-label="Weitere Einheiten">
        <h3>Danach diese Woche</h3>
        {future.map(p=><Slot key={p.id} plan={p} projected history={history} pauseSeconds={pauseSeconds}/>)}
      </section>}
      {selected && <ExerciseSheet step={selected} prescription={today?prescription(selected,log,context,dumbbells):null} owner={context.owner} log={log} onClose={()=>setDetail(null)}
        onStart={today?()=>start(detail.index):null}/>}
    </> : <article className="focusHero">
      <h2>{done?'Wochenziel erreicht':'Erholung eingeplant'}</h2>
      <p>{done?'Deine Einheiten sind geschafft.':'Mit einem Pausentag passt diese Woche keine weitere Einheit mehr.'} Am Montag beginnt die neue Woche.</p>
    </article>}
    {!listOnly && paired && planner}
  </section>
}
