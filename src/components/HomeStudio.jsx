import React, { useState } from 'react'
import { ArrowUpRight,CalendarCheck2,Clock3,Dumbbell,Play,Utensils,Check,ChevronRight,HeartPulse,Sparkles,ChevronDown,Moon,Activity } from 'lucide-react'
import { goalFor,isMaintenance } from '../lib/fitnessGoals'
import { prescription } from '../lib/liftPrescription'
import { estimateMinutes } from '../lib/logStore'
import { localDate,shiftDate } from '../lib/nutrition'
import ConnieMovement,{BalanceSchedule} from './ConnieMovement'
import WeeklyPlanner from './WeeklyPlanner'
import { daySummary } from '../lib/daySummary'
import './today.css'
import { SMART_MODES, buildSmartPlan } from '../lib/smartTraining'
import { builtinPlans } from '../lib/plans'

function SmartCoach({ context, onSmart, pauseSeconds, history }) {
 const [mode,setMode]=useState('')
 const [ready,setReady]=useState(false)
 const choose=value=>{setMode(value);setReady(false)}
 const preview=mode ? buildSmartPlan({context,basePlan:builtinPlans[context.owner],mode,ready:true}) : null
 return <article className="ff3Panel ff4NutritionCard" data-update-lock={mode?true:undefined}>
  <div className="ff3PanelHead"><div><span className="ff3Kicker">Wiedereinstieg</span><h2>Training anpassen?</h2></div><span className="ff4PanelIcon"><Sparkles size={22}/></span></div>
  <p className="ff3Note">Dein letztes Training war vor {context.daysSinceLast} Tagen. Wenn du möchtest, kombiniert FitFlow Übungen aus mehreren Einheiten für deinen Wiedereinstieg.</p>
  <fieldset style={{border:0,padding:0,margin:'12px 0',display:'grid',gap:10}}><legend style={{fontWeight:600,marginBottom:8}}>Warum hast du pausiert?</legend>
   {Object.entries(SMART_MODES).map(([key,v])=><label key={key} style={{display:'flex',gap:10,alignItems:'center',padding:'8px 0'}}><input type="radio" name="smart-reason" checked={mode===key} onChange={()=>choose(key)}/>{v.label}</label>)}
  </fieldset>
  {mode && <div style={{display:'grid',gap:10,marginBottom:12}}><strong>{SMART_MODES[mode].title}</strong><p className="ff3Note">{preview?.smartBudget.actual} Kraft-/Core-Sätze{preview?.smartBudget.threeSets?' (3 pro Übung)':''} · ca. {preview ? estimateMinutes(preview.days[0].steps,pauseSeconds,history,context.owner) : '–'} Min. · {Math.round((preview?.smartBudget.scale || 0)*100)} % des zuletzt protokollierten Gewichts als Startwert. Dieses Training ersetzt die heutige Einheit.</p>
   <p className="ff3Note">Bei Brustdruck, Atemnot, Fieber oder Herzrasen nicht trainieren. Nach kürzlichen Brustbeschwerden oder anderen Warnzeichen erst ärztlich abklären, auch wenn sie abgeklungen sind.</p>
   <label style={{display:'flex',alignItems:'flex-start',gap:10}}><input type="checkbox" checked={ready} onChange={e=>setReady(e.target.checked)}/>Ich bin beschwerdefrei und habe keine ungeklärten Warnsymptome.</label>
   {preview && <details><summary>Geplante Übungen ansehen</summary><ul>{preview.days[0].steps.filter(s=>['lower','upper','core'].includes(s.type)).map(s=><li key={s.name}>{s.name} · {s.reps}</li>)}</ul></details>}
  </div>}
  <button className="ff3HeroButton" disabled={!mode||!ready} onClick={()=>onSmart(mode,ready)}><span className="ff4Play"><Sparkles size={18}/></span>Smart Training vorbereiten<ArrowUpRight size={20}/></button>

 </article>
}

const labels={active:'Training läuft',done:'Heute trainiert',rest:'Heute ist Ruhetag',planned:'Training geplant',goal:'Wochenziel erreicht',training:'Nächstes Training',finished:'Wochenplan'}
const fmt=n=>n.toLocaleString('de-AT',{maximumFractionDigits:1})
function Fuel({sum,goals,onOpen,foodDay,meals=[],balance}){
 const closed=balance && foodDay?.closed && foodDay.owner==='connie' && !foodDay.deleted && meals.length>0 && meals.every(row=>(row.updatedAt||row.createdAt||'')<=foodDay.updatedAt && row.kcal!=null)
 const base=closed?foodDay.energy?.maintenanceKcal:goals?.maintenanceKcal
 const target=closed?foodDay.energy?.targetKcal:goals?.kcal
 const delta=Math.round(base-(closed?sum.kcal:target))
 return <button type="button" className="ff3Panel todayFuel" onClick={onOpen} title="Tagebuch öffnen">
  <span className="todayHeading"><Utensils size={18}/>Ernährung heute<ChevronRight size={18}/></span>
  <span className="todayMacros">
   {[['kcal','Kalorien','kcal'],['protein','Protein','g']].map(([key,title,unit])=>{
     const value=sum[key]||0,target=Number(closed && key==='kcal'?foodDay.energy?.targetKcal:goals?.[key]),diff=Math.round((target-value)*10)/10
     return <span key={key}>
       <small>{title}</small>
       <strong>{fmt(value)} <small>{unit}</small></strong>
       {target>0 ? <>
        <span className="fuelLine"><i style={{width:Math.min(100,value/target*100)+'%'}}/></span>
        <span>{diff===0?'Ziel erreicht':fmt(Math.abs(diff))+' '+unit+(diff>0?' offen':' darüber')}</span>
       </> : <span>{balance && key==='kcal' && base>0?'Tagebuch':'Kein Tagesziel'}</span>}
     </span>
   })}
  </span>
  {balance && base>0 && !closed && !target && <span className="ff3Note">Bedarf ca. {fmt(base)} kcal · Bilanz nach Tagesabschluss</span>}
  {balance && base>0 && (closed||target>0) && <span className="ff3Note">{closed?'Geschätzt':'Geplant'} · {delta===0?'Ausgeglichen':fmt(Math.abs(delta))+' kcal '+(delta>0?'Defizit':'Überschuss')}</span>}
 </button>
}

function DayCard({log,dumbbells,summary,workout,owner,history,pauseSeconds,today,onOpen,onStart,weekly}){
 const {state,date,optional,last,restDays}=summary
 const lastDay=last && new Date(last+'T12:00:00').toLocaleDateString('de-AT',{weekday:'long',day:'numeric',month:'numeric'})
 const reason=state==='rest'?'Gestern trainiert. Heute ist Kraftpause.'
   :state==='planned'?'Termin aus deinem Wochenplan.'
   :state==='goal'?'Dein nächster Vorschlag gilt für die neue Woche.'
   :state==='training' && last ? 'Zuletzt am '+lastDay+' · '+restDays+(restDays===1?' Pausentag':' Pausentage') : null
 const rest=state==='rest'||state==='finished'||state==='done'||state==='goal'
 const active=state==='active'
 const work=workout?.steps.filter(s=>!['warmup','recovery'].includes(s.type))||[]
 const when=date===today?'Heute':date===shiftDate(today,1)?'Morgen':date&&new Date(date+'T12:00:00').toLocaleDateString('de-AT',{weekday:'long',day:'numeric',month:'short'})
 const name=workout?.focus||workout?.title
 const closed=(weekly?.remaining===0 && weekly.completed.length>=weekly.goal) || (weekly?.flex && weekly.completed.length>0)
 return <article className={'ff3Hero ff4Workout todayHero'+(rest?' isRest':'')}>
   <div className="skyline" aria-hidden="true"><i/><b/><span/></div>
   <div className="todayState">{rest?<Moon size={16}/>:<Dumbbell size={16}/>}{weekly?.balanceWeek && state==='rest'?'Heute ist Kraftpause':labels[state]}</div>
   <div className="ff4HeroCopy">
    {workout&&<small>{active?workout.title:(optional?'Optional · ':'')+(weekly?.enabled?'Einheit '+weekly.nextSlot+(!weekly.flex?' von '+weekly.target:''):'Vorschlag')+' · '+when}</small>}
    <h2>{workout?name:closed?'Wochenziel erreicht':'Zeit für Erholung'}</h2>
    {reason && <p>{reason}</p>}
    {!workout&&<p>{closed?'Am Montag beginnt die nächste Trainingswoche.':weekly?.balanceWeek?'Die nächste Trainingswoche beginnt am Montag.':'Diese Woche passt keine weitere Einheit mit einem Ruhetag dazwischen in den Plan.'}</p>}
   </div>
   {workout&&<>
    <div className="ff3HeroMeta"><span><Clock3 size={16}/>ca. {estimateMinutes(workout.steps,pauseSeconds,history,owner)} Min.</span><span><Dumbbell size={16}/>{work.length} Übungen</span></div>
    {!active&&<details className="todayExercises" key={name}>
     <summary><span>{work.length?work.slice(0,2).map(s=>s.name).join(' · '):'Ablauf ansehen'}{work.length>2?' +'+(work.length-2):''}</span><ChevronDown size={17}/></summary>
     <ol>{workout.steps.filter(s=>s.type!=='warmup').map((s,i)=><li key={i}><span>{s.name}{s.optional?' (optional)':''}</span><b>{onStart?prescription(s,log,weekly,dumbbells):s.reps}</b></li>)}</ol>
    </details>}
    <button onClick={onStart||onOpen} className="ff3HeroButton">{active||date===today?<Play size={18} fill="currentColor"/>:<CalendarCheck2 size={18}/>}
      {active?'Training fortsetzen':onStart?'Training starten':date===today?'Training öffnen':'Vorschau öffnen'}<ArrowUpRight size={21}/></button>
   </>}
 </article>
}

function Recovery({summary,balance,minutes}){
 const {recovering,gaps,weekStarted}=summary
 return <article className="ff3Panel todayRecovery">
   <h2 className="todayHeading"><Activity size={19}/>Belastung & Erholung</h2>
   <div><small>In Erholung · geschätzt</small>
    {recovering.length>0?<p>{recovering.join(' · ')}</p>:<p>Keine Muskelgruppe als belastet markiert.</p>}
   </div>
   {balance?<div><small>Abnehmen &amp; Kraft erhalten</small><p>{minutes} Minuten Training diese Woche</p></div>:
     <div><small>Diese Woche</small><p>{!weekStarted?'Noch keine Kraftsätze erfasst.':gaps.length?'Bisher wenig trainiert · '+gaps.join(' · '):'Keine weiteren Muskelgruppen unter dem Vergleichswert.'}</p></div>}
   <details><summary>Wie wird das geschätzt?</summary>
    <p>FitFlow zählt die Tage seit dem letzten erfassten Training je Muskel. Viele oder als hart markierte Sätze verlängern die Schätzung. Auch heute gemeldeter Muskelkater zählt. Die Anzeige misst keine Trainingsbereitschaft.</p>
    {!balance&&<p>Ab Montag zählt FitFlow die erfassten Sätze im Vergleich zum Grundplan. Bei weniger geplanten Einheiten sinkt der Vergleichswert. Die Liste zeigt bis zu drei Muskelgruppen außerhalb der Erholungsphase.</p>}
   </details>
 </article>
}

export default function HomeStudio({foodDay,meals,movement,onMove,dumbbells,owner,ownerName,ownerOf=()=>owner,log={},programId,plan,day,history,weekCount,goal,pauseSeconds,nutrition,goals,active,onTraining,onNutrition,onProgress,onPrograms,smart,onSmart,onRegular,weekly,nextSessions,onTarget,onCardio,onPrepare}){
 const profile=goalFor(owner,programId),today=weekly?.today||localDate(),monday=weekly?.monday||shiftDate(today,-((new Date().getDay()+6)%7)),dates=new Set(history.map(e=>e.date))
 const balance=isMaintenance(owner), HeroIcon=balance?HeartPulse:Dumbbell
 const displayCount=weekly?.enabled?weekly.completed.length:weekCount, displayGoal=weekly?.enabled?weekly.goal:goal
 const progress=displayGoal>0?Math.max(0,Math.min(1,displayCount/displayGoal)):0
 const minutes=Math.round(history.filter(e=>e.date>=monday&&e.date<=today).reduce((sum,e)=>sum+(Number(e.durationSec)||0),0)/60)
 function renderToday({next,plans,open,start,planner}={}){
  const summary=daySummary({today,weekly,builtin:plan.builtin,goal,active,next,history,owner,ownerOf,log})
  const adaptive=weekly?.enabled&&!active
  return <section className="ff3Page ff3Home">
  <header className="ff3SectionTitle ff4Welcome">
   <div><span className="ff3Kicker">{new Date(today+'T12:00:00').toLocaleDateString('de-AT',{weekday:'long',day:'numeric',month:'long'})}</span><h1>Hallo, {ownerName}</h1></div>
   <button className="ff4ProfileTag" onClick={onPrograms} disabled={active}><HeroIcon size={17}/><span>{profile.title}</span><ChevronRight size={14}/></button>
  </header>
  <div className="dayPlan">
   <DayCard log={log} dumbbells={dumbbells} summary={summary} workout={adaptive?next?.days[0]:day} owner={owner} history={history} pauseSeconds={pauseSeconds} today={today} onOpen={adaptive?open:onTraining} onStart={adaptive && summary.state==='training' ? ()=>start(0) : null} weekly={weekly}/>
   {balance && !active && weekly && !weekly.enabled && <article className="ff3Panel">
    <h2>Fit werden & abnehmen</h2>
    <p className="ff3Note">Zweimal Ganzkörper mit Ausdauer. Wähle je Einheit Hometrainer, Hula-Hoop oder Laufband.</p>
    <button type="button" className="ff3TextButton" onClick={()=>onTarget(2,true)}>2× pro Woche einrichten <ChevronRight size={17}/></button>
   </article>}
   {adaptive && weekly.balanceWeek && <BalanceSchedule context={weekly} entries={movement} onMove={onMove} plans={plans}/>}
   {active?nextSessions:planner}
   {summary.state==='training' && smart && <SmartCoach key={owner+':'+today} context={smart} onSmart={onSmart} pauseSeconds={pauseSeconds} history={history}/>}
   {!active && plan.smartFor && <button className="ff3TextButton" onClick={onRegular}>Zum Grundtraining zurück <ChevronRight size={17}/></button>}
  </div>
  <div className="dayStats">
   {balance && !active && <ConnieMovement today={today} monday={monday} entries={movement} onMove={onMove}/>}
   <Fuel balance={balance} foodDay={foodDay} meals={meals} sum={nutrition} goals={goals} onOpen={onNutrition}/>
   <Recovery summary={summary} balance={balance} minutes={minutes}/>
  <article className="ff3Panel ff4Rhythm">
   <div className="ff4WeekHead"><div><h2>Diese Woche</h2><p className="ff3Note">{displayCount} {displayCount===1?'Training':'Trainings'} abgeschlossen</p></div><div className="ff4WeekRing" aria-label={displayCount+' von '+displayGoal+' Trainings'}><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34" className="ff4RingTrack"/><circle cx="40" cy="40" r="34" className="ff4RingValue" pathLength="100" strokeDasharray={progress*100+' 100'} transform="rotate(-90 40 40)"/></svg><strong>{displayCount}<small>/{displayGoal}</small></strong></div></div>
   <div className="ff3Week">{['Mo','Di','Mi','Do','Fr','Sa','So'].map((d,i)=>{const date=shiftDate(monday,i),done=dates.has(date);return <div key={d}><small>{d}</small><span className={(done?'done ':'')+(date===today?'today':'')} aria-label={date+(done?' Training absolviert':'')}>{done?<Check size={17}/>:Number(date.slice(-2))}</span></div>})}</div>
   <button className="ff3TextButton" onClick={onProgress}><CalendarCheck2 size={17}/> Fortschritt ansehen<ChevronRight size={17}/></button>
  </article>
  </div>
 </section>
 }
 if(active||!weekly)return renderToday()
 return <WeeklyPlanner context={weekly} prepared={plan} onTarget={onTarget} onCardio={onCardio} onPrepare={onPrepare} history={history} pauseSeconds={pauseSeconds} renderToday={renderToday}/>
}
