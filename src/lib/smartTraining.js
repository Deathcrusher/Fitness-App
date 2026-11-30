import { parseSets } from './plans'
import { musclesOf, plannedSets, addMuscles, MUSCLES } from './muscles'
import { shiftDate } from './nutrition'

const WEEKDAYS = [1, 3, 5]
const weekday = date => new Date(date + 'T12:00:00Z').getUTCDay()
const strength = step => ['lower', 'upper', 'core'].includes(step.type)
const signature = step => Object.entries(musclesOf(step)).sort(([a],[b]) => a.localeCompare(b)).map(([k,v])=>k+':'+v).join('|') || step.name
const validDate = date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)

export const SMART_MODES = {
  time: { label: 'Keine Zeit', title: 'Smart Catch-up', maxExercises: 9, sets: 2, scale: 1 },
  rest: { label: 'Mehr Erholung gebraucht', title: 'Smart Balance', maxExercises: 7, sets: 2, scale: 0.8 },
  illness: { label: 'Krankheit / Unwohlsein', title: 'Smart Comeback', maxExercises: 5, sets: 1, scale: 0.6 },
}

// History must already be filtered to the active profile. Compare calendar slots,
// not the rolling "next day" index (which deliberately remains a separate feature).
export function smartContext({ owner, basePlan, history, today }) {
  if (!validDate(today) || basePlan?.days?.length !== 3) return null
  const dayIndex = WEEKDAYS.indexOf(weekday(today))
  if (dayIndex < 0) return null
  const dates = history.filter(e=>validDate(e.date) && e.date <= today)
  const last = dates.map(e=>e.date).sort().at(-1)
  if (last && last >= shiftDate(today,-1)) return null
  const regular = dates.filter(e=>e.programId === owner || e.smartFor?.owner === owner)
  const lastRegular = regular.map(e=>e.date).sort().at(-1)
  if (!lastRegular) return null // no reliable baseline
  const missed = []
  for (let offset=7;offset>=1;offset--) {
    const date=shiftDate(today,-offset), index=WEEKDAYS.indexOf(weekday(date))
    if (index>=0 && date>lastRegular) missed.push({ date, dayIndex:index, title:basePlan.days[index].title })
  }
  if (!missed.length) return null
  const actual = {}, target = {}
  for (const e of dates) {
    if (e.date < shiftDate(today,-7) || !e.muscles) continue
    for (const [m,v] of Object.entries(e.muscles)) if (Number.isFinite(v) && v>=0) actual[m]=(actual[m]||0)+v
  }
  for (const day of basePlan.days) for (const step of day.steps) if (strength(step)) addMuscles(target,musclesOf(step),plannedSets(step))
  const deficit = Object.fromEntries(Object.entries(target).map(([m,v])=>[m,Math.max(0,1-(actual[m]||0)/Math.max(1,v))]))
  return { owner, today, dayIndex, missed, deficit }
}

export function buildSmartPlan({ context, basePlan, mode, cleared = false }) {
  const config=SMART_MODES[mode]
  if (!context || !config || (mode==='illness' && !cleared)) return null
  const todayDay=basePlan.days[context.dayIndex]
  const current=todayDay.steps.filter(strength)
  const missing=context.missed.flatMap(x=>basePlan.days[x.dayIndex].steps.filter(strength))
  const missedSignatures=new Set(missing.map(signature))
  const currentSignatures=new Set(current.map(signature))
  const candidates=[...current,...missing].filter((s,i,a)=>a.findIndex(x=>signature(x)===signature(s))===i)
  const picked=[]
  const score=s=>{
    const groups=Object.entries(musclesOf(s))
    const total=groups.reduce((n,[,v])=>n+v,0)||1
    const need=groups.reduce((n,[m,v])=>n+v*(context.deficit[m]||0),0)/total
    return need*2+(missedSignatures.has(signature(s))&&!currentSignatures.has(signature(s))?0.65:0)
  }
  const ranked=[...candidates].sort((a,b)=>score(b)-score(a))
  const add=step=>{if(step&&!picked.includes(step)&&picked.length<config.maxExercises)picked.push(step)}
  // Always cover broad movement groups first; then use training history to
  // prioritise the remaining choices without doubling the missed volume.
  for(const test of [
    s=>s.type==='lower' && (musclesOf(s).quads||0)>=1,
    s=>(musclesOf(s).back||0)>=1,
    s=>(musclesOf(s).chest||0)>=1,
    s=>s.type==='core',
  ]) add(ranked.find(s=>!picked.includes(s)&&test(s)))
  for(const s of ranked) add(s)
  if (!picked.length) return null
  const warmup=todayDay.steps.filter(s=>s.type==='warmup').slice(0,mode==='illness'?3:4).map(s=>({...s}))
  // Keep the existing exercise keys, media and logging. Smart plans never
  // automatically increase weight; use a lower available weight if necessary.
  const steps=[...warmup,...picked.map(s=>{
    const p=parseSets(s.reps), sets=Math.min(config.sets,plannedSets(s)||1)
    return {...s, reps:sets+' x '+p.per, gentle:true, smartScale:config.scale,
      detail:s.detail+' · '+(mode==='illness'?'Sehr locker, keine Anstrengung erzwingen. Bei Beschwerden sofort stoppen.':'Saubere Technik, mindestens 2–3 Wiederholungen in Reserve. Keine Rekordversuche.')}
  })]
  const priorities=Object.entries(context.deficit).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([m])=>MUSCLES[m]).filter(Boolean)
  const smartFor={owner:context.owner,date:context.today,dayIndex:context.dayIndex}
  return { id:'smart-'+context.owner+'-'+context.today,owner:context.owner,name:config.title,title:'Adaptives Training',accent:'violet',equipment:basePlan.equipment,smartFor,
    days:[{title:config.title,focus:'Ganzkörper · '+(mode==='illness'?'Sanfter Wiedereinstieg':'Ausgleich'),tone:'Ersetzt die heutige Einheit, nicht zusätzlich trainieren.'+(priorities.length?' Letzte 7 Tage: Fokus '+priorities.join(', ')+'.':''),steps}] }
}
