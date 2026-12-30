import { insights, readSoreness } from './muscleInsights'
import { entriesFor } from './logStore'
import { dumbbellWeek, liftHistory, liftName } from './dumbbellWeek'
import { warmupSteps } from './plans'
import { addMuscles, muscleSetsFor, musclesOf, plannedSets, MUSCLES } from './muscles'
import { shiftDate } from './nutrition'

export const WEEK_PLAN_KEY = 'fitflow-week-plan-v1'
const strength = s => ['upper', 'lower', 'core'].includes(s.type)
export const mondayOf = date => shiftDate(date, -((new Date(date+'T12:00:00Z').getUTCDay()+6)%7))
export function loadWeekPlans() {
  try { return JSON.parse(localStorage.getItem(WEEK_PLAN_KEY) || '{}') || {} } catch { return {} }
}
export const isCompact = plan => plan?.owner === 'rene' && !plan.weeklyFor && plan.days?.length === 2 && /2\s*[-– ]?\s*(tage|tag|x|×|mal|einheiten)|zweitage|zweimal/i.test([plan.name,plan.title,plan.id].join(' '))
function coverage(basePlan, target, actual) {
  const targets = {}
  for(const d of basePlan.days) for(const s of d.steps.filter(strength)) addMuscles(targets,musclesOf(s),plannedSets(s))
  // Fewer days mean a realistic reduced target, not compression of every missed set.
  const scale = target===1 ? .5 : target===2 ? .8 : 1
  const deficits = Object.fromEntries(Object.entries(targets).map(([m,v])=>[m,Math.max(0,1-(actual[m]||0)/(v*scale))]))
  const priorities = Object.entries(deficits).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([m])=>MUSCLES[m])
  return { deficits, priorities }
}

export function weeklyContext({ owner, today, history, customPlans = {}, basePlan, log = {}, ownerOf, preference, prepared }) {
  const monday = mondayOf(today), sunday = shiftDate(monday,6)
  // Older devices may not yet have received the profile's saved weekly preference.
  if(owner==='connie' && !preference) preference={week:monday,target:2,repeat:true}
  const repeat = (owner==='rene' || owner==='connie') && preference?.repeat===true && preference.week<=monday
  const enabled = (preference?.week === monday || repeat) && [1,2,3].includes(preference.target)
  const target = enabled ? preference.target : 3
  const flex = enabled && target===2 && preference.flex===true
  const entries = history.filter(e=>e.date>=monday && e.date<=today && ownerOf(e)===owner)
  const compact = owner==='rene' ? Object.values(customPlans).find(isCompact) : null
  const main = entries.filter(e=>{
    const recognized = (owner==='connie' && ['connie-energy-balance-v1','connie-fat-loss-fitness-20261207'].includes(e.programId)) || e.programId===owner || e.smartFor?.owner===owner || e.weeklyFor?.owner===owner || customPlans[e.programId]?.weeklyFor?.owner===owner || isCompact(customPlans[e.programId])
    if (!recognized) return false
    if (Number.isInteger(e.strengthExercises)) return e.strengthExercises>=3
    return e.muscles ? Object.values(e.muscles).some(v=>v>0) : (e.sets==null || e.sets>0)
  })
  const completed = [...new Set(main.map(e=>e.date))].sort()
  // A shortened workout counts as a training day, but it does not
  // prove that every movement in the original A/B/C slot was covered.
  const baseDays=[...new Set(main.flatMap(e=>{
    const i=e.programId===owner ? e.dayIndex : e.weeklyFor?.baseIndex
    const day=basePlan.days[i]
    if(!Number.isInteger(i) || !day) return []
    if(Number.isInteger(e.strengthExercises) && e.strengthExercises<day.steps.filter(strength).length) return []
    return [i]
  }))]
  const lastLift=owner==='rene' && enabled
    ? liftHistory(history.filter(e=>ownerOf(e)===owner),log,basePlan,customPlans,owner,shiftDate(today,-13),today) : {}
  const actual = muscleSetsFor({history:entries,log,owner,ownerOf,from:monday,to:shiftDate(today,1)})
  const {deficits, priorities} = coverage(basePlan, target, actual)
  const last = history.filter(e=>e.date<=today && ownerOf(e)===owner && (e.strengthExercises>0 || (e.muscles ? Object.values(e.muscles).some(v=>v>0) : e.sets>0))).map(e=>e.date).sort().at(-1)
  const earliest = last ? shiftDate(last,2) : today
  const balanceWeek=owner==='connie' && enabled && target===2 && !flex && preference?.balanceWeek===true
  const earliestDate=earliest>today ? earliest : today
  const thursday=shiftDate(monday,3)
  // Never create a completion or an extra catch-up workout for a missed Monday.
  const secondDone=balanceWeek && main.some(e=>e.weeklyFor?.slot===2 || (e.date>=thursday && !e.weeklyFor?.slot))
  const booked=balanceWeek && prepared?.balanceWeek && prepared.owner===owner && prepared.week===monday &&
    prepared.target===2 && !prepared.flex && prepared.date>=earliestDate && prepared.date<=sunday &&
    (prepared.slot===2 || (prepared.slot===1 && !completed.length))
  const nextSlot=booked ? prepared.slot : balanceWeek && !completed.length && today>monday ? 2 : completed.length+1
  const plannedDate=booked?prepared.date:nextSlot===1?monday:thursday
  const suggested=balanceWeek && plannedDate>earliestDate ? plannedDate : earliestDate
  const remaining=secondDone || (balanceWeek && !booked && today>thursday) ? 0 : Math.max(0,target-nextSlot+1)
  // Resume at A once after a temporary plan. An old preference must not
  // restart the rotation on every subsequent Monday.
  const resumeFrom = !enabled && preference?.week && preference.target && preference.week<monday
    ? shiftDate(preference.week,7) : null
  const resetRegular = Boolean(resumeFrom && !history.some(e=>
    e.date>=resumeFrom && e.date<=today && ownerOf(e)===owner &&
    (e.programId===owner || e.smartFor?.owner===owner)))
  // Current week counts in full. Earlier work only adjusts exercise priority.
  const prior = (owner==='rene' || owner==='connie') ? muscleSetsFor({history,log,owner,ownerOf,from:shiftDate(today,-13),to:monday}) : {}
  const previous = {}
  if(owner==='rene' || owner==='connie') for(const [key,rows] of Object.entries(log)){
    if(!key.startsWith(owner+'::') || !Array.isArray(rows))continue
    const recent=entriesFor(log,owner,key.slice(owner.length+2)).filter(r=>r.date>=shiftDate(today,-13)&&r.date<=today&&r.sets?.length)
      .sort((a,b)=>b.date.localeCompare(a.date)||(b.at||"").localeCompare(a.at||""))[0]
    if(recent)previous[key.slice(owner.length+2)]=recent.sets.filter(Boolean).map(s=>s.w>0?s.w+' kg × '+s.r:s.r).join(' · ')
  }
  if(owner==='rene'){
    const row=previous.Rudern||previous['Rudern mit Hanteln']
    if(row)previous.Rudern=previous['Rudern mit Hanteln']=row
  }
  const sore=owner==='rene'&&enabled?readSoreness(owner,today):{}
  const recent=owner==='rene'&&enabled?insights({history:history.filter(e=>e.date>=shiftDate(today,-3)),log,owner,ownerOf,from:today,end:today}):{}
  return {balanceWeek,nextSlot,earliestDate,doneSlots:balanceWeek?Object.fromEntries(main.map(e=>[e.weeklyFor?.slot||(e.date>=thursday?2:1),e.date])):{},cardioBySlot:owner==='connie'?preference?.cardioBySlot:undefined,repeat,baseDays,lastLift,last,recent,sore,feedbackDay:today,flex,prior,previous,goal:flex?1:target,owner,today,monday,sunday,enabled,target,completed,remaining,actual,deficits,priorities,compact,earliest,suggested,resetRegular}
}
export function buildWeeklyPlan({ context:c, basePlan, date=c.suggested }) {
  if(!c.enabled || !c.remaining || date<c.today || date>c.sunday || date<c.earliest || c.completed.includes(date)) return null
  if(c.owner==='connie')return balanceSession(c,basePlan,date)
  return dumbbellWeek(c,basePlan,date)
}

// Project full completion for display only. Each slot is generated by the same
// planner as the real workout. No speculative plan is persisted or startable.
export function previewWeek(context, basePlan, date = context.suggested, currentPlan = null) {
  const result = []
  let c = context
  while (c.remaining > 0) {
    const generated = buildWeeklyPlan({context:c, basePlan, date})
    if (!generated) break
    const plan = currentPlan?.id === generated.id ? currentPlan : generated
    result.push(plan)
    const actual = {...c.actual}
    const lastLift={...c.lastLift}
    const baseDays=[...c.baseDays]
    if(Number.isInteger(plan.weeklyFor.baseIndex)) baseDays.push(plan.weeklyFor.baseIndex)
    for (const step of plan.days[0].steps.filter(strength)) {
      lastLift[liftName(step.name)]=date
      addMuscles(actual, musclesOf(step), plannedSets(step))
    }
    const restEnd=shiftDate(date,2)
    const next=c.balanceWeek && restEnd<shiftDate(c.monday,3)?shiftDate(c.monday,3):restEnd
    c = {...c, nextSlot:plan.weeklyFor.slot+1, easy:false, actual, lastLift, baseDays, ...coverage(basePlan, c.target, actual),
      completed:[...c.completed, date], remaining:c.remaining-1,
      earliest:next, suggested:next, today:date}
    date = next
  }
  return result
}

export const balanceCardio = {
  bike:{name:'Hometrainer',move:'bike',minutes:20},
  hoop:{name:'Hula Hoop',move:'hulaHoop',minutes:20},
  walk:{name:'Laufband Gehen',move:'walk',minutes:20}
}
export const cardioMinutes=[10,15,20,25,30]
export function cardioForSlot(c,slot){
  const saved=c.cardioBySlot?.[slot]
  const mode=saved?.mode || c.cardio
  const key=mode==='ride'?'bike':Object.hasOwn(balanceCardio,mode)?mode:
    c.target===2 && !c.flex && slot===1?'bike':'hoop'
  const option=balanceCardio[key]
  const defaultMinutes=c.balanceWeek && slot===1 && key==='bike'?30:option.minutes
  return {...option,key,minutes:cardioMinutes.includes(saved?.minutes)?saved.minutes:defaultMinutes}
}

export function showWeeklyScreen({owner,enabled,builtin,weeklyFor,alternate}){
  if(!enabled)return false
  return Boolean(builtin || weeklyFor || (owner==='connie' && !alternate))
}

// Keep maintenance sessions independent of strength presets.
function balanceSession(c,base,date){
  const slot=c.nextSlot??c.completed.length+1
  const pool=base.days.flatMap(d=>d.steps)
  const load=m=>(c.actual[m]||0)+(c.prior[m]||0)*0.25
  const cardioDay=c.target===3 && slot===2
  const legs=load('quads')>0 && slot>1?'Ausfallschritte':'Kniebeugen'
  const push=load('chest')>load('shoulders')?'Schulterdrücken':'Brustdrücken am Boden'
  const core=load('abs')>load('obliques')?'Russian Twists':'Plank'
  const paired=c.target===2 && !c.flex
  const names=paired ? (slot===1
    ? ['Kniebeugen','Rudern mit Hanteln','Brustdrücken am Boden','Glute Bridge','Plank']
    : ['Ausfallschritte','Rudern mit Hanteln','Brustdrücken am Boden','Glute Bridge','Schulterdrücken','Bicycle Crunches'])
    : cardioDay ? ['Glute Bridge','Plank','Bicycle Crunches']
    : [legs,'Rudern mit Hanteln',push,'Glute Bridge',core]
  const easy=Boolean(c.easy)
  const work=easy ? [
    {type:'lower',name:'Kniebeugen zum Stuhl',detail:'Stabilen Stuhl ohne Rollen verwenden. Langsam absetzen und wieder aufstehen.'},
    {type:'upper',name:'Wandliegestütze',detail:'Hände auf Brusthöhe an der Wand. Mit kleinem Abstand beginnen.'},
    pool.find(s=>s.name==='Rudern mit Hanteln'),
    pool.find(s=>s.name==='Glute Bridge')
  ].map(s=>({...s,sets:1,reps:'1 x 5-6',gentle:true})) : names.map(name=>{
    const step=pool.find(s=>s.name===name)
    const per=name==='Plank'?'20-30 Sek':name==='Ausfallschritte'?'8 je Bein':name==='Russian Twists'||name==='Bicycle Crunches'?'12 gesamt':'8-12'
    return {...step,sets:2,reps:'2 x '+per,lastPerformance:c.previous[name]}
  })
  const {name,move,minutes:normalMinutes}=cardioForSlot(c,slot)
  const minutes=easy?5:normalMinutes
  const cardio={type:'cardio',name,move,
    detail:'Beginne locker. Wähle ein Tempo, bei dem du noch sprechen kannst.',durationSec:minutes*60,reps:minutes+' Min'}
  const weeklyFor={owner:c.owner,week:c.monday,date,target:c.target,slot,flex:c.flex,...(c.balanceWeek?{balanceWeek:true}:{}),...(easy?{easy:true}:{})}
  const id=['weekly',c.owner,c.monday,c.flex?'flex':c.target,slot,date,move,minutes].join('-')+(easy?'-easy':'')
  return {id,owner:c.owner,name:'Fit & Straff',title:'Kraft & Ausdauer',accent:base.accent,equipment:base.equipment,weeklyFor,
    days:[{title:c.flex?(slot===1?'Flex · Ganzkörper':'Flex · Freiwillige Einheit'):'Einheit '+slot+' / '+c.target,
      focus:(easy?'Sanfter Einstieg':paired?(slot===1?'Ganzkörper A':'Ganzkörper B'):cardioDay?'Rumpf':'Ganzkörper')+' & '+cardio.name,
      tone:easy?'Ein lockerer Durchgang. Pausen nach Bedarf, Ausdauer ist freiwillig.':'Zwei ruhige Sätze pro Übung. Behalte dein gewohntes Gewicht, solange die Bewegung sauber bleibt.',
      steps:[...(easy?warmupSteps().slice(0,3):warmupSteps()),...work,easy?{...cardio,optional:true,gentle:true}:cardio]}]}
}

function addReverseCurls(steps,base){
  const wrist=steps.findIndex(s=>s.name==='Wrist Curls')
  const reverse=base.days.flatMap(d=>d.steps).find(s=>s.name==='Reverse Curls')
  if(wrist>=0 && reverse && !steps.some(s=>s.name===reverse.name)){
    steps.splice(wrist,0,{...reverse,sets:3,reps:'3 x 10-12'})
  }
}

// Upgrade only an untouched preview. Logged sets and custom order use step indices.
export function refreshFlexPreview(plans,saved,today,base){
  const plan=plans[saved.person]
  const meta=plan?.weeklyFor
  if(!meta?.flex || meta.owner!=='rene' || meta.slot!==1 || meta.date!==today ||
    !saved.overview || saved.phase!=='work' || saved.order || saved.stepIndex || saved.setIndex ||
    saved.setsDone || Object.keys(saved.doneSteps||{}).length || Object.keys(saved.sessionLog||{}).length)return plans
  const day=plan.days[0]
  const steps=[...day.steps]
  addReverseCurls(steps,base)
  if(steps.length===day.steps.length)return plans
  return {...plans,[saved.person]:{...plan,days:[{...day,steps}]}}
}

// Strength comes from the workout history. Extra minutes only come from the movement diary.
export function balanceSchedule(c,plans=[],entries={}){
  const week=Array.from({length:7},(_,i)=>({
    date:shiftDate(c.monday,i),items:[],
  }))
  const rows=Object.values(entries).filter(row=>row.owner===c.owner && !row.deleted && row.date<=c.today)
  for(const slot of [1,2]){
    const template=cardioForSlot(c,slot)
    const plan=plans.find(p=>p.weeklyFor.slot===slot)
    const step=plan?.days[0].steps.at(-1)
    const done=c.doneSlots?.[slot]
    const date=done||plan?.weeklyFor.date||week[slot===1?0:3].date
    const day=week.find(d=>d.date===date)
    day?.items.push({slot,label:'Ganzkörper '+(slot===1?'A':'B'),
      activity:step?.name||template.name,minutes:step?step.durationSec/60:template.minutes,
      optional:!!step?.optional,done:!!done})
  }
  for(const [index,minutes,choices] of [[1,20,['Spaziergang']],[4,20,['Spaziergang']],[5,30,['Hometrainer','Laufband']]]){
    const day=week[index]
    const matching=rows.filter(row=>row.date===day.date && choices.includes(row.activity))
    const logged=matching.reduce((n,r)=>n+Number(r.minutes),0)
    day.items.push({choices,minutes,logged,done:logged>=minutes,label:choices.join(' oder ')})
  }
  return week
}
