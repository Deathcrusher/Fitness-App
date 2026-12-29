import { warmupSteps } from './plans'
import { daysBetween } from './training'

const press = 'Brustdrücken am Boden'
const row = 'Rudern mit Hanteln'
const single = 'Einarmiges Rudern'
const hinge = 'Rumänisches Kreuzheben mit Kurzhanteln'
const squat = 'Kniebeugen'
const lunge = 'Ausfallschritte'
const overhead = 'Schulterdrücken'
const pullover = 'Kurzhantel-Pullover am Boden'
const lateral = 'Seitheben'
const fly = 'Reverse Flys'
const push = 'Liegestütze'
const curl = 'Bizeps-Curls'
const hammer = 'Hammer Curls'
const triceps = 'Überkopf-Trizepsstrecken'
const close = 'Trizeps-Brustdrücken am Boden (liegend)'
const wrist = 'Wrist Curls'
const reverse = 'Reverse Curls'
const calves = 'Wadenheben stehend'
const abs = 'Reverse Crunches'
const weighted = 'Crunches mit Zusatzgewicht'
const twist = 'Russian Twists'
const plank = 'Plank'
const compound = new Set([press,row,'Rudern',single,hinge,squat,lunge,overhead,push,close])
const strength = s=>['lower','upper','core'].includes(s.type)
export const strengthVersion='2026-12-29-rotation'
export const liftName = name => name==='Rudern' ? row : name==='Trizepsstrecken' ? triceps : name

// Store only the exercises actually trained. Sets and timed exercises can
// also be reconstructed for older workouts from logs and complete plans.
export function liftHistory(entries,log,base,customPlans,owner,from,today) {
  const lastLift={}
  const remember=(name,date)=>{
    const key=liftName(name)
    if(date>(lastLift[key]||'')) lastLift[key]=date
  }
  for(const entry of entries){
    if(entry.date<from || entry.date>today) continue
    if(Array.isArray(entry.performed)){
      for(const name of entry.performed) remember(name,entry.date)
      continue
    }
    const plan=entry.programId===owner ? base : customPlans[entry.programId]
    const work=plan?.days?.[entry.dayIndex]?.steps?.filter(strength)
    if(work && work.length===entry.strengthExercises) for(const s of work) remember(s.name,entry.date)
  }
  for(const [key,rows] of Object.entries(log)){
    if(!key.startsWith(owner+'::') || !Array.isArray(rows))continue
    for(const entry of rows){
      if(entry.date>=from && entry.date<=today && entry.sets?.some(Boolean)) remember(key.slice(owner.length+2),entry.date)
    }
  }
  return lastLift
}

// Preserve the base exercises, instructions and rep ranges. Use training
// history to choose among equivalents, not to pack a missed day into today.
function compactSession(c,date,solo) {
  const load = m => {
    const feedback=date===c.feedbackDay && c.sore?.[m]
    const recent=c.recent?.[m]
    const recovering=recent?.date && daysBetween(recent.date,date)<recent.days
    return (c.actual[m] || 0) + (c.prior?.[m] || 0)*0.25 + (feedback?12:recovering?2:0)
  }
  const last=name=>c.lastLift?.[name]||''
  const used=name=>last(name)>=c.monday
  const rotate=(...options)=>options.reduce((a,b)=>last(b)<last(a)?b:a)
  const first=!c.completed.length
  const pull=first ? row : rotate(single,row)
  const pair=load('back')<load('chest') ? [pull,press] : [press,pull]
  const legs=load('hamstrings')<load('quads') ? [hinge,squat] : [squat,hinge]
  const biceps=rotate(curl,hammer)
  const tri=rotate(triceps,close)
  if(solo){
    const arm=load('triceps')<load('biceps') ? tri : c.flex && biceps===hammer ? curl : biceps
    const shoulder=rotate(lateral,overhead)
    const core=rotate(plank,weighted,twist)
    // Hammer curls already load the forearms. In compact mode use the
    // extra accessory slot for triceps rather than a third curl variant.
    const accessory=c.flex ? wrist : arm===hammer ? triceps : rotate(wrist,fly,abs)
    const extras=c.flex ? c.extras : []
    return {names:[...pair,...legs,shoulder,calves,extras?.includes(fly)?fly:arm,
      reverse,accessory,extras?.includes(abs)?abs:core],
      swaps:{[fly]:arm,[abs]:core}}
  }
  if(first){
    return {names:[...pair,...legs,overhead,lateral,rotate(hammer,curl),wrist,calves,rotate(weighted,plank)]}
  }

  // Include one knee-dominant lift, horizontal push/pull and core in every
  // follow-up. Fill the missing movement patterns before repeat accessories.
  const knee=rotate(lunge,squat)
  const core=rotate(twist,abs,weighted,plank)
  const names=[...pair,knee]
  const add=name=>{
    if(names.length>=9 || names.includes(name)) return
    if([overhead,close,push].includes(name) && names.some(n=>[overhead,close,push].includes(n))) return
    names.push(name)
  }
  const hasHinge=used(hinge) || (c.actual.hamstrings||0)>(c.actual.quads||0)*0.5
  const shoulder=rotate(fly,lateral,overhead)
  const forearm=rotate(reverse,wrist)
  const extension=rotate(close,triceps)
  if(!hasHinge) add(hinge)
  if((c.actual.calves||0)<6) add(calves)
  if(!used(overhead) && (c.actual.shoulders||0)<6) add(overhead)
  if(!used(wrist) && !used(reverse)) add(forearm)
  if(!used(triceps) && !used(close)) add(names.includes(overhead)?triceps:extension)
  if(!used(curl) && !used(hammer)) add(biceps)

  // Rotate pressing and pulling accessories. Avoid stacking push-ups on
  // top of both floor presses in the same session.
  const extra=names.includes(close) || load('chest')>load('back')+3 ? pullover : rotate(push,pullover)
  const choices=[shoulder,forearm,extra,biceps,extension,calves,pullover,hinge,overhead,lateral,fly,triceps]
  for(const name of choices) if(!used(name)) add(name)
  for(const name of choices) add(name)
  // Keep the main lifts ahead of isolation work.
  const order=[...pair,knee,hinge,overhead,close,push,pullover,fly,lateral,curl,hammer,triceps,reverse,wrist,calves]
  names.sort((a,b)=>order.indexOf(a)-order.indexOf(b))
  return {names:[...names,core]}
}

export function dumbbellWeek(c,base,date) {
  const slot = c.completed.length + 1
  const available=Math.min(c.remaining,1+Math.floor(daysBetween(date,c.sunday)/2))
  const solo=slot===1 && (c.flex || available===1)
  // A full 3× week shares the exact A/B/C strength prescription. If a
  // previous day came from another mode, complete the missing patterns.
  const full=c.target===3 && available===c.remaining && c.baseDays.length===slot-1
  const baseIndex=full ? base.days.findIndex((_,i)=>!c.baseDays.includes(i)) : -1
  const day=base.days[baseIndex]
  const compact=day ? null : compactSession(c,date,solo)
  const pool=new Map(base.days.flatMap(d=>d.steps.filter(strength)).map(s=>[s.name,s]))
  const source=day ? day.steps.filter(strength) : compact.names.map(name=>pool.get(name))
  const work=source.map(step=>{
    const lastPerformance=c.previous?.[step.name]
    return {...step,sets:3,restSec:compound.has(step.name)?120:75,lastPerformance,
      detail:step.detail+(lastPerformance?' · Zuletzt '+lastPerformance:'')}
  })
  const weeklyFor={owner:c.owner,week:c.monday,date,target:c.target,slot,...(c.flex?{flex:true}:{}),
    ...(day?{baseIndex}:{}),...(compact?.swaps?{swaps:compact.swaps,extras:c.flex?c.extras||[]:[]}:{}),
    ...(available<c.remaining && !c.flex ? {available}:{})}
  const focus=day?.focus || (solo?'Ganzkörper · Kompakt':slot===1?'Ganzkörper · Brust & Schultern':'Ganzkörper · Rücken & Arme')
  return {
    id:['weekly',c.owner,c.monday,c.flex?'flex':c.target,slot,date].join('-'),
    owner:c.owner,name:'Smart Wochenplan',title:'Muskelaufbau zu Hause',accent:'green',version:strengthVersion,
    equipment:'Kurzhanteln & Körpergewicht',weeklyFor,
    days:[{title:c.flex?(slot===1?'Flex · Ganzkörper':'Flex · Zusatzeinheit'):'Einheit '+slot+' / '+c.target,
      focus,tone:'Lass etwa zwei saubere Wiederholungen in Reserve. Steigere zuerst die Wiederholungen. Wähle die Hantel pro Hand selbst.',
      steps:[...warmupSteps(),...work]}],
  }
}
