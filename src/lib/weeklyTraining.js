import { parseSets, warmupSteps } from './plans'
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

export function weeklyContext({ owner, today, history, customPlans = {}, basePlan, log = {}, ownerOf, preference }) {
  const monday = mondayOf(today), sunday = shiftDate(monday,6)
  const enabled = preference?.week === monday && [1,2,3].includes(preference.target)
  const target = enabled ? preference.target : 3
  const entries = history.filter(e=>e.date>=monday && e.date<=today && ownerOf(e)===owner)
  const compact = Object.values(customPlans).find(isCompact)
  const main = entries.filter(e=>{
    const recognized = e.programId===owner || e.smartFor?.owner===owner || e.weeklyFor?.owner===owner || customPlans[e.programId]?.weeklyFor?.owner===owner || isCompact(customPlans[e.programId])
    if (!recognized) return false
    if (Number.isInteger(e.strengthExercises)) return e.strengthExercises>=3
    return e.muscles ? Object.values(e.muscles).some(v=>v>0) : (e.sets==null || e.sets>0)
  })
  const completed = [...new Set(main.map(e=>e.date))].sort()
  const actual = muscleSetsFor({history:entries,log,owner,ownerOf,from:monday,to:shiftDate(today,1)})
  const {deficits, priorities} = coverage(basePlan, target, actual)
  const last = history.filter(e=>e.date<=today && ownerOf(e)===owner && (e.muscles ? Object.values(e.muscles).some(v=>v>0) : e.sets>0)).map(e=>e.date).sort().at(-1)
  const earliest = last ? shiftDate(last,2) : today
  const suggested = earliest>today ? earliest : today
  const remaining = Math.max(0,target-completed.length)
  const resetRegular = Boolean(preference?.week && preference.week < monday && !main.length)
  return {owner,today,monday,sunday,enabled,target,completed,remaining,actual,deficits,priorities,compact,earliest,suggested,resetRegular}
}
export function buildWeeklyPlan({ context:c, basePlan, date=c.suggested }) {
  if(!c.enabled || !c.remaining || date<c.today || date>c.sunday || date<c.earliest || c.completed.includes(date)) return null
  const first = c.completed.length===0
  const preset = first && c.target===2 ? c.compact?.days[0] : null
  const pool = [...basePlan.days.flatMap(d=>d.steps.filter(strength)),...(c.compact?.days.flatMap(d=>d.steps.filter(strength))||[])]
    .filter((s,i,a)=>a.findIndex(x=>x.name===s.name)===i)
  const selected = []
  const projected = {...c.actual}
  const targets = {}
  for(const d of basePlan.days) for(const s of d.steps.filter(strength)) addMuscles(targets,musclesOf(s),plannedSets(s))
  const scale=c.target===1?.5:c.target===2?.8:1
  const score=s=>{
    const groups=Object.entries(musclesOf(s))
    return groups.reduce((n,[m,w])=>n+w*Math.max(0,1-(projected[m]||0)/Math.max(1,(targets[m]||3)*scale)),0)/Math.max(1,groups.reduce((n,[,w])=>n+w,0))
  }
  const cap=c.target===3?10:11
  function add(test) {
    if(selected.length>=cap)return
    const s=pool.filter(x=>!selected.includes(x)&&test(x)).sort((a,b)=>score(b)-score(a))[0]
    if(s){selected.push(s);addMuscles(projected,musclesOf(s),3)}
  }
  if(preset){
    for(const s of preset.steps.filter(strength).slice(0,cap)) if(!selected.some(x=>x.name===s.name))selected.push(s)
  } else {
    for(const m of ['quads','hamstrings','back','chest','shoulders','calves','triceps','biceps','forearms','abs']){
      add(s=>(musclesOf(s)[m]||0)>=1 && (m!=='hamstrings'||s.type==='lower'))
    }
    add(s=>s.type==='core' && (musclesOf(s).obliques||0)>=1)
    while(selected.length<cap){const n=selected.length;add(()=>true);if(selected.length===n)break}
  }
  if(!selected.length)return null
  const order=s=>s.type==='lower'?0:s.type==='core'?3:Object.keys(musclesOf(s)).length>=3?1:2
  const steps=[...warmupSteps(),...selected.sort((a,b)=>order(a)-order(b)).map(s=>{
    const {per}=parseSets(s.reps)
    return {...s,sets:3,reps:'3 x '+per}
  })]
  const weeklyFor={owner:c.owner,week:c.monday,date,target:c.target,slot:c.completed.length+1}
  return {id:'weekly-'+c.owner+'-'+c.monday+'-'+c.target+'-'+weeklyFor.slot+'-'+date,owner:c.owner,name:'Smart Wochenplan',title:'Adaptives Ganzkörpertraining',accent:'green',equipment:basePlan.equipment,weeklyFor,
    days:[{title:'Einheit '+weeklyFor.slot+' / '+c.target,focus:'Ganzkörper · Wochen-Ausgleich',tone:'Drei Sätze je Übung. Fokus: '+(c.priorities.join(', ')||'ausgewogener Ganzkörperaufbau')+'. Keine erzwungenen Gewichtssprünge.',steps}]}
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
    for (const step of plan.days[0].steps.filter(strength)) {
      addMuscles(actual, musclesOf(step), plannedSets(step))
    }
    const next = shiftDate(date, 2)
    c = {...c, actual, ...coverage(basePlan, c.target, actual),
      completed:[...c.completed, date], remaining:c.remaining-1,
      earliest:next, suggested:next, today:date}
    date = next
  }
  return result
}
