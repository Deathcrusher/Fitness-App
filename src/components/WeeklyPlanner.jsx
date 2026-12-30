import React, { useRef, useState } from 'react'
import { CalendarDays, Sparkles, ChevronDown } from 'lucide-react'
import { estimateMinutes } from '../lib/logStore'
import { previewWeek, balanceCardio, cardioForSlot, cardioMinutes } from '../lib/weeklyTraining'
import { builtinPlans } from '../lib/plans'
import { plannedSets } from '../lib/muscles'
import { liftName } from '../lib/dumbbellWeek'

const shortDate = date => new Date(date+'T12:00:00').toLocaleDateString('de-AT', {weekday:'short',day:'numeric',month:'numeric'})

function WeekComparison({context,plans}) {
  const work=steps=>steps.filter(s=>['lower','upper','core'].includes(s.type))
  const base=new Set(builtinPlans.rene.days.flatMap(d=>work(d.steps).map(s=>liftName(s.name))))
  const done=new Set(Object.entries(context.lastLift).filter(([,date])=>date>=context.monday).map(([name])=>name))
  const planned=plans.flatMap(p=>work(p.days[0].steps))
  const covered=new Set([...done,...planned.map(s=>liftName(s.name))])
  const missing=[...base].filter(name=>!covered.has(name))
  const total=planned.reduce((n,s)=>n+plannedSets(s),0)
  const bonus=context.flex && plans.some(p=>p.weeklyFor.slot===2)
  return <details className="weekComparison">
    <summary><span>Vergleich mit A/B/C<small>{base.size-missing.length} von {base.size} Übungen · {total} Sätze {bonus?'inkl. Bonus':'geplant'}</small></span><ChevronDown size={18}/></summary>
    <p>Jede Übung zählt einmal, ob schon erledigt oder noch geplant. Die Sätze beziehen sich auf die Vorschau{bonus?', einschließlich der freiwilligen Einheit':''}.</p>
    {missing.length ? <>
      <strong>Diese Woche nicht eingeplant</strong>
      <ul>{missing.map(name=><li key={name}>{name}</li>)}</ul>
      <p>Für die Auswahl ähnlicher Übungen schaut FitFlow 14 Tage zurück. Länger pausierte Varianten kommen bevorzugt dran.</p>
    </> : <p>Alle Kraft- und Bauchübungen aus dem Grundplan sind vertreten.</p>}
  </details>
}

export function Slot({plan, projected, history, pauseSeconds}) {
  const {slot, date, owner} = plan.weeklyFor
  const steps = plan.days[0].steps
  const work = steps.filter(s => s.type !== 'warmup')
  const count = work.filter(s=>s.type!=='cardio').reduce((sum,s) => sum + plannedSets(s),0)
  return <details className="weekSlot">
    <summary>
      <span><strong>{plan.weeklyFor.flex && slot===2?'Optional · ':''}Einheit {slot}</strong> · {projected ? 'frühestens ' : ''}{shortDate(date)}
        <small>{plan.days[0].focus}</small>
        <small>{work.length} Übungen · {count} Sätze · ca. {estimateMinutes(steps,pauseSeconds,history,owner)} Min.</small>
      </span>
      <ChevronDown size={18}/>
    </summary>
    {projected && <p>Vorschau bei vollständigem Training. FitFlow passt sie an deine erfassten Sätze an.</p>}
    <ol>{steps.map((s,i) => <li key={i}>
      {(i===0 || steps[i-1].type==='warmup' && s.type!=='warmup') &&
        <small>{s.type==='warmup'?'Aufwärmen':'Kraft & Core'}</small>}
      <span>{s.type==='cardio' && <small>Ausdauer</small>}{s.name}{s.optional?' · optional':''}{s.restSec && <small> · {s.restSec} s Pause</small>}{s.lastPerformance && <small>Zuletzt {s.lastPerformance}</small>}</span><b>{s.reps}</b>
    </li>)}</ol>
  </details>
}

export function NextSessions({context,plan,history,pauseSeconds}) {
  const meta = plan?.weeklyFor
  if (!meta || !context?.enabled || context.remaining < 2 || meta.week!==context.monday ||
    meta.slot!==context.completed.length+1 || Boolean(meta.flex)!==context.flex || meta.target!==context.target) return null
  const future = previewWeek({...context,easy:meta.easy},builtinPlans[context.owner],meta.date,plan).slice(1)
  if (!future.length) return null
  return <section className="weekAhead" aria-label="Weitere Einheiten">
    <h3>Danach diese Woche</h3>
    {future.map(p=><Slot key={p.id} plan={p} projected history={history} pauseSeconds={pauseSeconds}/>)}
  </section>
}

export default function WeeklyPlanner({context:c,onTarget,onCardio,onProgression,onPrepare,history,pauseSeconds,renderToday,renderFocus,prepared,children}){
  const panel=useRef(null)
  const meta=prepared?.weeklyFor
  const matching=meta && meta.owner===c.owner && meta.week===c.monday && meta.slot===c.completed.length+1 &&
    meta.target===c.target && Boolean(meta.flex)===c.flex && meta.date>=c.suggested && meta.date<=c.sunday
  const initial=matching ? prepared.days[0].steps : []
  const initialDate=matching ? meta.date : ''
  const initialExtras=c.flex && matching && meta.slot===1 ? meta.extras ?? initial.filter(s=>['Reverse Flys','Reverse Crunches'].includes(s.name)).map(s=>s.name) : []
  const [chosen,setChosen]=useState(initialDate)
  const balance=c.owner==='connie'
  const paired=balance && c.target===2 && !c.flex
  const initialEasy=Boolean(balance && matching && meta.easy)
  const [easySlot,setEasySlot]=useState(initialEasy?meta.slot:null)
  const easy=balance && easySlot===c.completed.length+1
  const [extras,setExtras]=useState(initialExtras)
  const dirty=easy!==initialEasy || chosen!==initialDate ||
    extras.length!==initialExtras.length || extras.some(name=>!initialExtras.includes(name))
  const date=chosen>=c.suggested&&chosen<=c.sunday?chosen:c.suggested
  const plans=previewWeek({...c,extras,easy},builtinPlans[c.owner],date)
  const open=()=>onPrepare(date,extras,undefined,easy)
  const start=index=>onPrepare(date,extras,index,easy)
  const save=()=>{
    if(panel.current) panel.current.open=false
    open()
  }
  const planner=<details ref={panel} className={renderFocus?"planner focusOptions":"planner"} data-update-lock={dirty||undefined} open={c.enabled&&!renderToday&&!renderFocus}>
    <summary><CalendarDays size={19}/>{renderFocus?'Plan ändern':c.enabled?(balance?'Training & Ausdauer':'Wochenplan'):'Wochenplan anpassen'}<small>{c.flex?'Flex':c.target+'×'}{c.repeat?' pro Woche':''}</small><ChevronDown size={18}/></summary>
    <div className="plannerBody">
      <strong>Wie oft trainierst du diese Woche?</strong>
      <div className="segmented" role="group" aria-label="Trainingseinheiten diese Woche">
        {[1,2,3].map(n=><button type="button" key={n} className={c.enabled && !c.flex && c.target===n?'active':''} aria-pressed={c.enabled && !c.flex && c.target===n} onClick={()=>onTarget(n)}>{n}×</button>)}
      </div>
      <div className="segmented" style={{gridTemplateColumns:'1fr'}}>
        <button type="button" aria-pressed={c.flex} className={c.flex?'active':''} style={{height:'auto',whiteSpace:'normal',padding:'12px'}} onClick={()=>{setChosen('');onTarget('flex')}}>Flex · Heute sicher, weitere Trainingstage ungewiss</button>
      </div>
      {c.enabled && <label className="repeatWeek"><input type="checkbox" checked={c.repeat} onChange={e=>onTarget(c.flex?'flex':c.target,e.target.checked)}/>Jede Woche wiederholen</label>}
      {c.flex ? <p>{c.completed.length ? 'Wochenziel erreicht.'+(c.remaining?' Eine zweite Einheit ist freiwillig.':'') : 'Eine volle Ganzkörpereinheit reicht für dein Wochenziel. FitFlow berücksichtigt die letzten 14 Tage.'}</p>
        : <p><strong>{c.completed.length} / {c.target} Einheiten</strong> · {c.remaining} offen</p>}
      {!c.enabled ? <p className="ff3Note">FitFlow berücksichtigt deine bisherigen Einheiten und passt nur diese Woche an.</p>
        : !c.remaining ? <p className="ff3Note">Wochenziel erreicht! {c.repeat?'Nächsten Montag beginnt deine neue Woche.':'Nächsten Montag gilt wieder der Grundplan.'}</p>
        : c.suggested>c.sunday ? <p className="ff3Note">Diese Woche bleibt kein weiterer Termin mit einem Erholungstag dazwischen.</p>
        : <>
          <label>Nächster Trainingstag<input type="date" value={date} min={c.suggested} max={c.sunday} onChange={e=>setChosen(e.target.value)}/></label>
          {balance && <div>
            <label className="repeatWeek"><input type="checkbox" checked={easy} onChange={event=>setEasySlot(event.target.checked?c.completed.length+1:null)}/>Wenig Energie · nur diese Einheit</label>
            <p className="ff3Note">{easy?'Für die nächste Einheit gilt nur ein Satz pro Übung und fünf Minuten freiwillige Ausdauer.':paired && c.extraSets?'Drei Sätze bei den Hauptübungen, sonst zwei.':'Zwei Sätze je Kraftübung. Wähle die Ausdauer für jeden Trainingstag.'}</p>
            {paired && <div>
              <strong>Schrittweise steigern</strong>
              <label className="repeatWeek"><input type="checkbox" checked={!!c.extraSets} onChange={e=>onProgression('extraSets',e.target.checked)}/>Dritter Satz bei Hauptübungen</label>
              <p className="ff3Note">A · Goblet Squats, Rudern und Brustdrücken<br/>B · Rückwärts-Ausfallschritte und Rudern</p>
              {cardioForSlot(c,2).key==='hoop' && <label className="repeatWeek"><input type="checkbox" checked={!!c.extraRide} onChange={e=>onProgression('extraRide',e.target.checked)}/>B · Nach Hula Hoop 10 Min. Hometrainer</label>}
              <p className="ff3Note">Änderungen werden direkt gespeichert. Steigere bei guter Erholung jeweils eine Sache. Bei „Wenig Energie“ pausieren die Steigerungen.</p>
            </div>}
            {Array.from({length:c.remaining},(_,i)=>c.completed.length+i+1).map(slot=>{
              const {key,minutes}=cardioForSlot(c,slot)
              const short=easy && slot===c.completed.length+1
              return <div key={slot} className="balanceOptions">
                <strong>Einheit {slot} · {short?'5 Min optional':minutes+' Min'+(paired && slot===2 && key==='hoop' && c.extraRide?' + 10 Min Rad':'')}</strong>
                <div role="group" aria-label={'Gerät für Einheit '+slot}>
                  {Object.entries(balanceCardio).map(([id,item])=><button type="button" key={id}
                    aria-pressed={key===id} onClick={()=>onCardio(slot,id,minutes)}>{id==='walk'?'Laufband':item.name}</button>)}
                </div>
                {!short && <div role="group" aria-label={'Minuten für Einheit '+slot}>
                  {cardioMinutes.map(n=><button type="button" key={n} aria-label={n+' Minuten'} aria-pressed={minutes===n}
                    onClick={()=>onCardio(slot,key,n)}>{n}</button>)}
                </div>}
              </div>
            })}
            <p className="ff3Note">Gerät und Minuten werden direkt gespeichert. Wähle ein Tempo, bei dem du noch sprechen kannst.</p>
          </div>}
          {!balance && c.flex && !c.completed.length && <div>
            <p className="ff3Note">Übungen tauschen · 30 Sätze bleiben</p>
            {['Reverse Flys','Reverse Crunches'].map(name=><label key={name} style={{display:'flex',alignItems:'center',gap:8,minHeight:44}}>
              <input type="checkbox" style={{width:20,height:20,appearance:'auto'}} checked={extras.includes(name)} onChange={()=>setExtras(old=>old.includes(name)?old.filter(x=>x!==name):[...old,name])}/>{name} statt {plans[0]?.weeklyFor.swaps?.[name]}
            </label>)}
          </div>}
          <p className="ff3Note">{balance?(renderFocus?'Unter „Training“ siehst du die aktualisierte Vorschau.':'Einheit aufklappen für alle Übungen inklusive Aufwärmen.'):'Kurzhanteln & Körpergewicht · 3 Sätze je Übung. Die Vorschau zeigt deine letzten Leistungen und Satzpausen.'}</p>
          {!balance && plans.length>0 && <WeekComparison context={c} plans={plans}/>}
          {!renderFocus && plans.map((p,i)=><Slot key={p.id} plan={p} projected={i>0} history={history} pauseSeconds={pauseSeconds}/>)}
          {!c.flex && plans.length<c.remaining && <p role="status">Ab diesem Datum passen mit einem Erholungstag dazwischen nur {plans.length} von {c.remaining} offenen Einheiten in diese Woche.{!balance && ' Die Auswahl ist bereits angepasst.'}</p>}
          {plans.length>0 && <button className="ff3HeroButton" onClick={save}><span className="ff4Play"><Sparkles size={18}/></span>{renderFocus?'Zur Einheit':'Einheit '+plans[0].weeklyFor.slot+' öffnen'}</button>}
        </>}
      {c.enabled && <button type="button" className="ff3TextButton" onClick={()=>onTarget(null)}>Zurück zum Grundplan</button>}
      {children}
    </div>
  </details>
  if(renderFocus) return renderFocus({plans,start,planner,easy,toggleEasy:()=>setEasySlot(easy?null:c.completed.length+1)})
  return renderToday ? renderToday({next:plans[0],open,start,planner}) : planner
}
