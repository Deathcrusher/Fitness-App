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
  const actual = muscleSetsFor({history:entries,log,owner,ownerOf,from:monday,to:shiftDate(today,1)})
  const {deficits, priorities} = coverage(basePlan, target, actual)
  const last = history.filter(e=>e.date<=today && ownerOf(e)===owner && (e.muscles ? Object.values(e.muscles).some(v=>v>0) : e.sets>0)).map(e=>e.date).sort().at(-1)
  const earliest = last ? shiftDate(last,2) : today
  const suggested = earliest>today ? earliest : today
  const remaining = Math.max(0,target-completed.length)
  const resetRegular = Boolean(preference?.week && preference.week < monday && !main.length)
  // Current week counts in full. Earlier work only adjusts exercise priority.
  const prior = (flex || owner==='connie') ? muscleSetsFor({history,log,owner,ownerOf,from:shiftDate(today,-13),to:monday}) : {}
  const previous = {}
  if(flex || owner==='connie') for(const [key,rows] of Object.entries(log)){
    if(!key.startsWith(owner+'::') || !Array.isArray(rows))continue
    const recent=rows.filter(r=>r.date>=shiftDate(today,-13)&&r.date<=today&&r.sets?.length)
      .sort((a,b)=>b.date.localeCompare(a.date))[0]
    if(recent)previous[key.slice(owner.length+2)]=recent.sets.filter(Boolean).map(s=>s.w>0?s.w+' kg × '+s.r:s.r).join(' · ')
  }
  return {flex,prior,previous,goal:flex?1:target,owner,today,monday,sunday,enabled,target,completed,remaining,actual,deficits,priorities,compact,earliest,suggested,resetRegular}
}
export function buildWeeklyPlan({ context:c, basePlan, date=c.suggested }) {
  if(!c.enabled || !c.remaining || date<c.today || date>c.sunday || date<c.earliest || c.completed.includes(date)) return null
  if(c.owner==='connie')return balanceSession(c,basePlan,date)
  const first = c.completed.length===0
  const preset = first && c.target===2 ? c.compact?.days[0] : null
  const pool = [...basePlan.days.flatMap(d=>d.steps.filter(strength)),...(c.compact?.days.flatMap(d=>d.steps.filter(strength))||[])]
    .filter((s,i,a)=>a.findIndex(x=>x.name===s.name)===i)
  const selected = []
  const projected = {...c.actual}
  if(c.flex) for(const [m,v] of Object.entries(c.prior)) projected[m]=(projected[m]||0)+v*0.25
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
  if(c.flex && first){
    // Secure a complete session even if no second date fits this week.
    const options = [...(preset?.steps.filter(strength)||[]), ...pool]
    const names=['Kniebeugen','Rumänisches Kreuzheben mit Kurzhanteln','Brustdrücken am Boden',
      'Rudern mit Hanteln','Schulterdrücken','Seitheben','Bizeps-Curls','Trizepsstrecken',
      'Wrist Curls','Wadenheben stehend','Plank']
    for(const name of names){
      const step=options.find(s=>s.name===name) || (name==='Trizepsstrecken' && pool.find(s=>s.name==='Überkopf-Trizepsstrecken'))
      if(step)selected.push(step)
    }
    // Keep compound lifts first, then prioritize less trained areas in each block.
    for(const [start,end] of [[0,5],[5,10]]){
      const block=selected.slice(start,end).sort((a,b)=>score(b)-score(a))
      selected.splice(start,block.length,...block)
    }
    addReverseCurls(selected,basePlan)
    for(const name of ['Reverse Flys','Reverse Crunches']){
      const step=pool.find(s=>s.name===name)
      if(step && c.extras?.includes(name))selected.push({...step,optional:true,reps:'3 x 12-15'})
    }
  } else if(preset){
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
  const steps=[...warmupSteps(),...(c.flex && first ? selected : selected.sort((a,b)=>order(a)-order(b))).map(s=>{
    const {per}=parseSets(s.reps)
    const last=c.previous?.[s.name]
    return {...s,...(last?{lastPerformance:last,detail:s.detail+' · Zuletzt: '+last}:{}),sets:3,reps:'3 x '+per}
  })]
  const weeklyFor={...(c.flex?{flex:true}:{}),owner:c.owner,week:c.monday,date,target:c.target,slot:c.completed.length+1}
  return {id:'weekly-'+c.owner+'-'+c.monday+'-'+(c.flex?'flex':c.target)+'-'+weeklyFor.slot+'-'+date,owner:c.owner,name:'Smart Wochenplan',title:'Adaptives Ganzkörpertraining',accent:'green',equipment:basePlan.equipment,weeklyFor,
    days:[{title:c.flex?(first?'Flex · Ganzkörper':'Flex · Zusatzeinheit'):'Einheit '+weeklyFor.slot+' / '+c.target,focus:'Ganzkörper · Wochen-Ausgleich',tone:c.flex?'Drei Sätze pro Übung. Lass etwa zwei saubere Wiederholungen in Reserve. Optionale Übungen kannst du überspringen.':'Drei Sätze je Übung. Fokus: '+(c.priorities.join(', ')||'ausgewogener Ganzkörperaufbau')+'. Keine erzwungenen Gewichtssprünge.',steps}]}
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

// Keep maintenance sessions independent of strength presets.
function balanceSession(c,base,date){
  const slot=c.completed.length+1
  const pool=base.days.flatMap(d=>d.steps)
  const load=m=>(c.actual[m]||0)+(c.prior[m]||0)*0.25
  const cardioDay=c.target===3 && slot===2
  const legs=load('quads')>0 && slot>1?'Ausfallschritte':'Kniebeugen'
  const push=load('chest')>load('shoulders')?'Schulterdrücken':'Brustdrücken am Boden'
  const core=load('abs')>load('obliques')?'Russian Twists':'Plank'
  const names=cardioDay ? ['Glute Bridge','Plank','Bicycle Crunches']
    : [legs,'Rudern mit Hanteln',push,'Glute Bridge',core]
  const work=names.map(name=>{
    const step=pool.find(s=>s.name===name)
    const per=name==='Plank'?'20-30 Sek':name==='Ausfallschritte'?'8 je Bein':name==='Russian Twists'||name==='Bicycle Crunches'?'12 gesamt':'8-12'
    return {...step,sets:2,reps:'2 x '+per,lastPerformance:c.previous[name]}
  })
  const bike=c.cardio==='bike'
  const minutes=bike?10:20
  const cardio={type:'cardio',name:bike?'Hometrainer':'Hula Hoop',move:bike?'bike':'hulaHoop',
    detail:'Beginne locker. Wähle ein Tempo, bei dem du noch sprechen kannst.',durationSec:minutes*60,reps:minutes+' Min'}
  const weeklyFor={owner:c.owner,week:c.monday,date,target:c.target,slot,flex:c.flex}
  const id=['weekly',c.owner,c.monday,c.flex?'flex':c.target,slot,date,cardio.move].join('-')
  return {id,owner:c.owner,name:'Fit & Straff',title:'Kraft & Ausdauer',accent:base.accent,equipment:base.equipment,weeklyFor,
    days:[{title:c.flex?(slot===1?'Flex · Ganzkörper':'Flex · Freiwillige Einheit'):'Einheit '+slot+' / '+c.target,
      focus:(cardioDay?'Rumpf':'Ganzkörper')+' & '+cardio.name,
      tone:'Zwei ruhige Sätze pro Übung. Behalte dein gewohntes Gewicht, solange die Bewegung sauber bleibt.',
      steps:[...warmupSteps(),...work,cardio]}]}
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
