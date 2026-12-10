import React, { useState } from 'react'
import { ArrowUpRight,CalendarCheck2,Clock3,Dumbbell,Play,Utensils,Check,Activity,ChevronRight,HeartPulse,Sparkles } from 'lucide-react'
import { goalFor,isMaintenance } from '../lib/fitnessGoals'
import { estimateMinutes } from '../lib/logStore'
import { localDate,shiftDate } from '../lib/nutrition'
import { NutritionMeters } from './Nutrition'
import { SMART_MODES, buildSmartPlan } from '../lib/smartTraining'
import { builtinPlans } from '../lib/plans'

function SmartCoach({ context, onSmart, pauseSeconds, history }) {
 const [mode,setMode]=useState('')
 const [ready,setReady]=useState(false)
 const choose=value=>{setMode(value);setReady(false)}
 const preview=mode ? buildSmartPlan({context,basePlan:builtinPlans[context.owner],mode,ready:true}) : null
 const missed=context.missed.map(x=>x.title+' '+x.date.slice(8)+'.'+x.date.slice(5,7)+'.').join(', ')
 return <article className="ff3Panel ff4NutritionCard">
  <div className="ff3PanelHead"><div><span className="ff3Kicker">FITFLOW SMART ENGINE</span><h2>Dein Training passt sich an.</h2></div><span className="ff4PanelIcon"><Sparkles size={22}/></span></div>
  <p className="ff3Note">Seit der letzten regulären Einheit nicht im Grundplan erfasst: {missed}. FitFlow kombiniert die heutige Einheit mit ausgewählten Übungen aus dem ausgelassenen Training – ohne doppelte Sätze.</p>
  <fieldset style={{border:0,padding:0,margin:'12px 0',display:'grid',gap:10}}><legend style={{fontWeight:600,marginBottom:8}}>Warum hast du pausiert?</legend>
   {Object.entries(SMART_MODES).map(([key,v])=><label key={key} style={{display:'flex',gap:10,alignItems:'center',padding:'8px 0'}}><input type="radio" name="smart-reason" checked={mode===key} onChange={()=>choose(key)}/>{v.label}</label>)}
  </fieldset>
  {mode && <div style={{display:'grid',gap:10,marginBottom:12}}><strong>{SMART_MODES[mode].title}</strong><p className="ff3Note">{preview?.smartBudget.actual} Kraft-/Core-Sätze{preview?.smartBudget.threeSets?' (3 pro Übung)':''} · ca. {preview ? estimateMinutes(preview.days[0].steps,pauseSeconds,history,context.owner) : '–'} Min. · {Math.round((preview?.smartBudget.scale || 0)*100)} % des zuletzt protokollierten Gewichts als Startwert. Dieses Training ersetzt die heutige Einheit.</p>
   <p className="ff3Note">Bei Brustdruck, Atemnot, Fieber oder Herzrasen nicht trainieren. Nach kürzlichen Brustbeschwerden oder anderen Warnzeichen erst ärztlich abklären, auch wenn sie abgeklungen sind.</p>
   <label style={{display:'flex',alignItems:'flex-start',gap:10}}><input type="checkbox" checked={ready} onChange={e=>setReady(e.target.checked)}/>Ich bin beschwerdefrei und habe keine ungeklärten Warnsymptome.</label>
   {preview && <details><summary>Geplante Übungen ansehen</summary><ul>{preview.days[0].steps.filter(s=>['lower','upper','core'].includes(s.type)).map(s=><li key={s.name}>{s.name} · {s.reps}</li>)}</ul></details>}
  </div>}
  <button className="ff3HeroButton" disabled={!mode||!ready} onClick={()=>onSmart(mode,ready)}><span className="ff4Play"><Sparkles size={18}/></span>Smart Training vorbereiten<ArrowUpRight size={20}/></button>
  <p className="ff3Note" style={{marginTop:8}}>Lokale Trainingslogik · keine KI-API · keine medizinische Freigabe durch die App</p>
 </article>
}

export default function HomeStudio({owner,ownerName,programId,plan,day,history,weekCount,goal,pauseSeconds,nutrition,goals,active,onTraining,onNutrition,onProgress,onPrograms,smart,onSmart,onRegular,weekly,weeklyPanel}){
 const profile=goalFor(owner,programId),today=localDate(),monday=shiftDate(today,-((new Date().getDay()+6)%7)),dates=new Set(history.map(e=>e.date))
 const balance=isMaintenance(owner), HeroIcon=balance?HeartPulse:Dumbbell
 const displayCount=weekly?.enabled?weekly.completed.length:weekCount, displayGoal=weekly?.enabled?weekly.target:goal
 const progress=displayGoal>0?Math.max(0,Math.min(1,displayCount/displayGoal)):0
 const dayNumber=String(Math.max(0,plan.days.indexOf(day))+1).padStart(2,'0')
 return <section className="ff3Page ff3Home">
  <header className="ff3SectionTitle ff4Welcome">
   <div><span className="ff3Kicker">{new Date().toLocaleDateString('de-AT',{weekday:'long',day:'numeric',month:'long'})}</span><h1>Hi, {ownerName}<span>.</span></h1><p>{balance?'Deine Fitness. Dein Tempo.':'Heute zählt dein nächster Schritt.'}</p></div>
   <button className="ff4ProfileTag" onClick={onPrograms} disabled={active}><HeroIcon size={17}/><span>{profile.title}</span><ChevronRight size={14}/></button>
  </header>
  {weeklyPanel}
  {(!weekly?.enabled || active) && <article className="ff3Hero ff4Workout">
   <div className="ff4HeroArt" aria-hidden="true"><span>{dayNumber}</span><HeroIcon strokeWidth={1.2}/><i/><b/></div>
   <div className="ff3HeroTop"><span><i/>{active?'TRAINING LÄUFT':'NÄCHSTE EINHEIT'}</span><span className="ff4HeroIndex">SESSION {dayNumber}</span></div>
   <div className="ff4HeroCopy"><small>{plan.builtin?'Grundtraining':plan.name} / {day.title}</small><h2>{day.focus}</h2><p>{day.tone}</p></div>
   <div className="ff3HeroMeta"><span><Clock3 size={17}/> ca. {estimateMinutes(day.steps,pauseSeconds,history,owner)} Min.</span><span><Dumbbell size={17}/> {day.steps.filter(s=>s.type!=='warmup'&&s.type!=='recovery').length} Übungen</span></div>
   <button onClick={onTraining} className="ff3HeroButton"><span className="ff4Play"><Play size={18} fill="currentColor"/></span>{active?'Training fortsetzen':'Training öffnen'}<ArrowUpRight size={23}/></button>
  </article>}
  {!active && smart && <SmartCoach key={owner+':'+today} context={smart} onSmart={onSmart} pauseSeconds={pauseSeconds} history={history}/>}
  {!active && plan.smartFor && <button className="ff3TextButton" onClick={onRegular}>Zum Grundtraining zurück <ChevronRight size={17}/></button>}
  <article className="ff3Panel ff4Rhythm">
   <div className="ff4WeekHead"><div><span className="ff3Kicker">DEIN RHYTHMUS</span><h2>Diese Woche</h2><p className="ff3Note">{displayCount} {displayCount===1?'Training':'Trainings'} abgeschlossen</p></div><div className="ff4WeekRing" aria-label={displayCount+' von '+displayGoal+' Trainings'}><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34" className="ff4RingTrack"/><circle cx="40" cy="40" r="34" className="ff4RingValue" pathLength="100" strokeDasharray={progress*100+' 100'} transform="rotate(-90 40 40)"/></svg><strong>{displayCount}<small>/{displayGoal}</small></strong></div></div>
   <div className="ff3Week">{['Mo','Di','Mi','Do','Fr','Sa','So'].map((d,i)=>{const date=shiftDate(monday,i),done=dates.has(date);return <div key={d}><small>{d}</small><span className={(done?'done ':'')+(date===today?'today':'')} aria-label={date+(done?' Training absolviert':'')}>{done?<Check size={17}/>:Number(date.slice(-2))}</span></div>})}</div>
   <button className="ff3TextButton" onClick={onProgress}><CalendarCheck2 size={17}/> Fortschritt ansehen<ChevronRight size={17}/></button>
  </article>
  <article className="ff3Panel ff4NutritionCard"><div className="ff3PanelHead"><div><span className="ff3Kicker">HEUTE</span><h2>Deine Ernährung</h2></div><span className="ff4PanelIcon"><Utensils size={20}/></span></div><NutritionMeters sum={nutrition} goals={goals}/><button className="ff3TextButton" onClick={onNutrition}>Tagebuch öffnen <ChevronRight size={17}/></button></article>
  <article className="ff3Panel ff3ProfilePanel"><span className="ff4PanelIcon"><Activity size={21}/></span><div><span className="ff3Kicker">DEIN FOKUS</span><h2>{profile.title}</h2><p>{balance?'Kraft erhalten, Ausdauer verbessern und dich wohlfühlen.':'Kraft und Muskelaufbau langfristig entwickeln.'}</p></div><button disabled={active} onClick={onPrograms} className="ff3TextButton">Programme <ChevronRight size={17}/></button></article>
 </section>
}
