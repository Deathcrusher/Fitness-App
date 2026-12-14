import { parseSets } from './plans'
import { musclesOf, plannedSets, addMuscles, MUSCLES } from './muscles'
import { shiftDate } from './nutrition'

const WEEKDAYS = [1, 3, 5]
const weekday = date => new Date(date + 'T12:00:00Z').getUTCDay()
const strength = step => ['lower', 'upper', 'core'].includes(step.type)
const signature = step => Object.entries(musclesOf(step)).sort(([a],[b]) => a.localeCompare(b)).map(([k,v])=>k+':'+v).join('|') || step.name
const validDate = date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)

export const SMART_MODES = {
  time: { label: 'Keine Zeit', title: 'Smart Catch-up' },
  rest: { label: 'Mehr Erholung gebraucht', title: 'Smart Balance' },
  illness: { label: 'Krankheit / Unwohlsein', title: 'Smart Comeback' },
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
  const regular = dates.filter(e => e.programId === owner || e.smartFor?.owner === owner ||
    (e.weeklyFor?.owner === owner && (e.strengthExercises ?? 3) >= 3))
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
  const daysSinceLast = Math.round((Date.parse(today)-Date.parse(last))/86400000)
  return { owner, today, dayIndex, missed, deficit, daysSinceLast }
}

// Der Umfang folgt dem aktuellen Grundplan und der wirklichen Pausenlänge.
export function smartBudget(context, basePlan, mode) {
  if (!context || !SMART_MODES[mode]) return null
  const normal=basePlan.days[context.dayIndex].steps.filter(strength).reduce((n,s)=>n+plannedSets(s),0)
  const short=context.missed.length===1 && context.daysSinceLast<=6
  const long=context.daysSinceLast>=14
  const factor=mode==='time'?(long?0.8:1):mode==='rest'?(long?0.75:0.9):long?0.65:short?0.85:0.75
  const scale=mode==='time'?(long?0.8:context.daysSinceLast>=7?0.9:1):mode==='rest'?(long?0.8:0.9):long?0.6:short?0.8:0.7
  // Three sets are the strength profile's preferred unit of work. Adjust
  // exercise count and intensity rather than silently cutting individual sets.
  const threeSets=context.owner==='rene'
  const rawTarget=Math.max(1,Math.round(normal*factor))
  const target=threeSets ? 3*Math.max(1,mode==='time'&&!long?Math.ceil(normal/3)+1:Math.round(rawTarget/3)) : rawTarget
  return { normal, target, scale, short, threeSets }
}

export function buildSmartPlan({ context, basePlan, mode, ready = false }) {
  const config=SMART_MODES[mode]
  const budget=smartBudget(context,basePlan,mode)
  if (!context || !config || !budget || !ready) return null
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
  const maxExercises=budget.threeSets ? Math.min(candidates.length,budget.target/3) : Math.min(candidates.length,budget.target,Math.max(current.length,Math.ceil(budget.target/2)),current.length+2)
  const add=step=>{if(step&&!picked.includes(step)&&picked.length<maxExercises)picked.push(step)}
  // Always cover broad movement groups first; then use training history to
  // prioritise the remaining choices without doubling the missed volume.
  for(const test of [
    s=>s.type==='lower' && (musclesOf(s).quads||0)>=1,
    s=>(musclesOf(s).back||0)>=1,
    s=>(musclesOf(s).chest||0)>=1,
    s=>s.type==='core',
    s=>(musclesOf(s).shoulders||0)>=1,
    s=>(musclesOf(s).forearms||0)>=1,
    s=>(musclesOf(s).calves||0)>=1,
    s=>(musclesOf(s).biceps||0)>=1,
    s=>(musclesOf(s).triceps||0)>=1,
    s=>(musclesOf(s).hamstrings||0)>=1,
  ]) add(ranked.find(s=>!picked.includes(s)&&test(s)))
  for(const s of ranked) add(s)
  if (!picked.length) return null
  // Compound exercises first, core last; keep the usual warm-up.
  const order=s=>s.type==='lower'?0:s.type==='core'?3:Object.keys(musclesOf(s)).length>=3?1:2
  picked.sort((a,b)=>order(a)-order(b))
  const warmup=todayDay.steps.filter(s=>s.type==='warmup').map(s=>({...s}))
  const allocated=picked.map(()=>budget.threeSets?3:1)
  if(!budget.threeSets) {
    let remaining=budget.target-picked.length
    for(let level=2;remaining>0 && level<=3;level++) {
      for(let i=0;i<picked.length && remaining>0;i++) {
        if(plannedSets(picked[i])>=level && allocated[i]===level-1) { allocated[i]++; remaining-- }
      }
    }
  }
  // Keep the existing exercise keys, media and logging. Smart plans never
  // automatically increase weight; use a lower available weight if necessary.
  const steps=[...warmup,...picked.map((s,i)=>{
    const p=parseSets(s.reps), sets=allocated[i]
    return {...s, reps:sets+' x '+p.per, gentle:true, smartScale:budget.scale,
      detail:s.detail+' · '+(mode==='illness'?'Locker beginnen, mindestens 3–4 Wiederholungen in Reserve; bei Beschwerden sofort stoppen.':'Saubere Technik, mindestens 2–3 Wiederholungen in Reserve. Keine Rekordversuche.')}
  }),...todayDay.steps.filter(s=>s.type==='recovery'||(mode==='time'&&s.type==='cardio')).map(s=>({...s}))]
  const priorities=Object.entries(context.deficit).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([m])=>MUSCLES[m]).filter(Boolean)
  const smartFor={owner:context.owner,date:context.today,dayIndex:context.dayIndex}
  return { id:'smart-'+context.owner+'-'+context.today+(budget.threeSets?'-3sets':''),owner:context.owner,name:config.title,title:'Adaptives Training',accent:'violet',equipment:basePlan.equipment,smartFor,smartBudget:{...budget,actual:allocated.reduce((n,x)=>n+x,0)},
    days:[{title:config.title,focus:'Ganzkörper · '+(mode==='illness'?'Kontrollierter Wiedereinstieg':'Ausgleich'),tone:'Ersetzt die heutige Einheit, nicht zusätzlich trainieren.'+(priorities.length?' Letzte 7 Tage: Fokus '+priorities.join(', ')+'.':''),steps}] }
}
