import { warmupSteps } from './plans'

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
const triceps = 'Überkopf-Trizepsstrecken'
const wrist = 'Wrist Curls'
const reverse = 'Reverse Curls'
const calves = 'Wadenheben stehend'
const abs = 'Reverse Crunches'
const plank = 'Plank'
const compound = new Set([press,row,single,hinge,squat,lunge,overhead,push])
const ranges = {
  [single]:'8-12 je Seite', [lunge]:'8-12 je Bein', [push]:'8-15',
  [pullover]:'10-15', [lateral]:'12-20', [fly]:'12-20', [triceps]:'10-15',
  [wrist]:'12-20', [reverse]:'10-15', [calves]:'12-20', [abs]:'12-20', [plank]:'30-60 Sek',
}
const cues = {
  [single]:'Im Ausfallschritt die freie Hand am eigenen Oberschenkel abstützen. Ellbogen zur Hüfte ziehen.',
  [overhead]:'Im Stand den Rumpf anspannen und ohne Schwung drücken.',
  [wrist]:'Am Boden sitzen, Unterarme auf den Oberschenkeln ablegen. Handgelenke kontrolliert beugen.',
  [reverse]:'Im Obergriff ohne Schwung curlen. Handgelenke gerade halten.',
}

export function dumbbellWeek(c,base,date) {
  const slot = c.completed.length + 1
  // Affect existing choices only. Never increase training volume or carry daily feedback forward.
  const load = m => {
    const feedback=date===c.feedbackDay && c.sore?.[m]
    const recent=c.recent?.[m]
    const recovering=recent?.date && (Date.parse(date)-Date.parse(recent.date))/86400000<recent.days
    return (c.actual[m] || 0) + (c.prior?.[m] || 0)*0.25 + (feedback?12:recovering?2:0)
  }
  const backFirst = load('back') < load('chest')
  const pair = pulling => backFirst ? [pulling,press] : [press,pulling]
  const legs = load('hamstrings') < load('quads') ? [hinge,squat] : [squat,hinge]
  const arm = load('triceps') < load('biceps') ? triceps : curl
  const first = slot===1
  const solo = first && (c.flex || c.target===1)
  let names
  if (solo) {
    // Choices replace accessories so a single training day never absorbs a full week.
    names = [...pair(row),...legs,overhead,lateral,
      c.extras?.includes(fly) ? fly : arm,reverse,wrist,c.extras?.includes(abs) ? abs : plank]
  } else if (c.target===3) {
    names = [
      [...pair(row),squat,overhead,lateral,curl,wrist,plank],
      [single,push,lunge,hinge,fly,triceps,calves,abs],
      [...pair(row),...legs,pullover,lateral,reverse,arm,abs],
    ][slot-1]
  } else if (first) {
    names = [...pair(row),...legs,overhead,lateral,curl,wrist,calves,plank]
  } else {
    const extra = load('chest') > load('back')+3 ? lateral : push
    names = [...pair(single),lunge,hinge,extra,pullover,fly,triceps,reverse,abs]
  }
  const pool = new Map(base.days.flatMap(d=>d.steps).map(s=>[s.name,s]))
  pool.set(push,{type:'upper',name:push,detail:'Hände am Boden, Körper gerade. Bei Bedarf auf den Knien beginnen.'})
  const work = names.map(name=>{
    const step = pool.get(name)
    const lastPerformance = c.previous?.[name]
    return {...step,sets:3,reps:'3 x '+(ranges[name] || '8-12'),
      restSec:compound.has(name)?120:75, lastPerformance,
      detail:(cues[name] || step.detail)+(lastPerformance?' · Zuletzt '+lastPerformance:'')}
  })
  const weeklyFor={owner:c.owner,week:c.monday,date,target:c.target,slot,...(c.flex?{flex:true}:{})}
  const focus = solo?'Ganzkörper':names.includes(single)?'Rücken & hintere Schulter':slot===3?'Brust & Rücken':'Brust & Schultern'
  return {
    id:['weekly',c.owner,c.monday,c.flex?'flex':c.target,slot,date].join('-'),
    owner:c.owner,name:'Smart Wochenplan',title:'Muskelaufbau zu Hause',accent:'green',
    equipment:'Kurzhanteln & Körpergewicht',weeklyFor,
    days:[{title:c.flex?(first?'Flex · Ganzkörper':'Flex · Zusatzeinheit'):'Einheit '+slot+' / '+c.target,
      focus,tone:'Lass etwa zwei saubere Wiederholungen in Reserve. Erst nach drei sauberen Sätzen am oberen Ende das Gewicht in kleinen Schritten erhöhen.',
      steps:[...warmupSteps(),...work]}],
  }
}
