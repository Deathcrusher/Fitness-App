import {describe,expect,it} from 'vitest'
import {builtinPlans} from './plans'
import {weeklyContext,previewWeek,mondayOf} from './weeklyTraining'
import {addMuscles,musclesOf,plannedSets} from './muscles'
import {liftName} from './dumbbellWeek'
import {shiftDate} from './nutrition'

const basePlan=builtinPlans.rene
const monday='2026-12-28'
const work=d=>d.steps.filter(s=>['upper','lower','core'].includes(s.type))
const names=plan=>work(plan.days[0]).map(s=>s.name)
function record(plan,dayIndex=0,date=plan.weeklyFor?.date,skip=[]) {
  const steps=work(plan.days[dayIndex]).filter(s=>!skip.includes(s.name))
  return {owner:'rene',programId:plan.id||'rene',weeklyFor:plan.weeklyFor,date,dayIndex,
    strengthExercises:steps.length,performed:steps.map(s=>s.name),
    muscles:steps.reduce((totals,s)=>addMuscles(totals,musclesOf(s),plannedSets(s)),{})}
}
function context(target,history=[],today=monday,log={}) {
  const flex=target==='flex'
  return weeklyContext({owner:'rene',today,history,log,ownerOf:e=>e.owner,basePlan,
    preference:{week:mondayOf(today),target:flex?2:target,flex}})
}
const week=(...args)=>previewWeek(context(...args),basePlan)
const all=plans=>plans.flatMap(names)

describe('Kraftplanung',()=>{
  it('uses the entire A/B/C strength plan, including rep ranges',()=>{
    const plans=week(3)
    const prescription=d=>work(d).map(s=>[s.name,s.reps])
    expect(plans.map(p=>prescription(p.days[0]))).toEqual(basePlan.days.map(prescription))
    expect(all(plans)).toHaveLength(29)
    const completed=[record(plans[0])]
    expect(week(3,completed,'2026-12-30').map(names)).toEqual(plans.slice(1).map(names))
  })
  it('covers the entire exercise pool over two 2× weeks without making sessions longer',()=>{
    const first=week(2)
    const next=week(2,first.map(p=>record(p)),shiftDate(monday,7))
    expect(all(first)).toEqual(expect.arrayContaining(['Hammer Curls','Russian Twists',
      'Trizeps-Brustdrücken am Boden (liegend)','Crunches mit Zusatzgewicht']))
    for(const plans of [first,next]){
      expect(plans.map(p=>names(p).length)).toEqual([10,10])
      expect(plans.every(p=>names(p).includes('Wadenheben stehend'))).toBe(true)
      expect(all(plans)).toEqual(expect.arrayContaining(['Wrist Curls','Reverse Curls','Bizeps-Curls','Hammer Curls']))
    }
    const pool=new Set(basePlan.days.flatMap(d=>work(d).map(s=>liftName(s.name))))
    expect(new Set(all([...first,...next]).map(liftName))).toEqual(pool)
  })
  it.each([0,1,2])('credits base day %i, and fills gaps after switching to 2×',i=>{
    const done=record(basePlan,i,monday)
    const plans=week(2,[done],'2026-12-30')
    expect(plans).toHaveLength(1)
    expect(all(plans)).toContain('Wadenheben stehend')
    const completed=[...done.performed,...all(plans)]
    expect(completed).toEqual(expect.arrayContaining(['Rumänisches Kreuzheben mit Kurzhanteln','Schulterdrücken','Brustdrücken am Boden','Kniebeugen']))
    expect(week(3,[done],'2026-12-30').map(p=>p.weeklyFor.baseIndex)).toEqual([0,1,2].filter(j=>j!==i))
  })
  it('recomputes after skipped lifts and does not infer a planned set from the preview',()=>{
    const first=week(2)[0]
    const done=record(first,0,monday,['Rumänisches Kreuzheben mit Kurzhanteln','Wadenheben stehend'])
    const c=context(2,[done],'2026-12-30')
    expect(c.lastLift['Wadenheben stehend']).toBeUndefined()
    expect(all(previewWeek(c,basePlan))).toEqual(expect.arrayContaining(['Rumänisches Kreuzheben mit Kurzhanteln','Wadenheben stehend']))
  })
  it('reads only the last 14 days of this profile and recognises row aliases',()=>{
    const log={'rene::Rudern':[{date:'2026-12-15',sets:[{r:9}]}],
      'rene::Hammer Curls':[{date:'2026-12-14',sets:[{r:8}]}],
      'rene::Plank':[{date:'2026-12-29',sets:[{r:10}]}],
      'connie::Bizeps-Curls':[{date:'2026-12-26',sets:[{r:10}]}]}
    expect(context(2,[],monday,log).lastLift).toEqual({'Rudern mit Hanteln':'2026-12-15'})
  })
  it('handles a late start without pretending all three sessions fit',()=>{
    const friday='2027-01-01',saturday='2027-01-02'
    expect(week(3,[],friday).map(names)).toEqual(week(2,[],friday).map(names))
    expect(week(3,[],saturday).map(names)).toEqual(week(1,[],saturday).map(names))
    expect(week(3,[],saturday)[0].weeklyFor.available).toBe(1)
  })
  it('keeps projected and completed plans aligned when switching modes',()=>{
    for(const first of [1,2,3,'flex']) for(const target of [1,2,3,'flex']){
      const history=[record(week(first)[0])]
      const plans=week(target,history,'2026-12-30')
      expect(plans.length).toBe((target==='flex'?2:target)-1)
      for(const plan of plans){
        const today=plan.weeklyFor.date
        const confirmed=week(target,history,today)[0]
        expect(names(confirmed)).toEqual(names(plan))
        const lifts=names(plan)
        expect(new Set(lifts).size).toBe(lifts.length)
        expect(lifts.length).toBeLessThanOrEqual(10)
        expect(work(plan.days[0]).every(s=>plannedSets(s)===3)).toBe(true)
        for(const type of ['upper','lower','core'])expect(work(plan.days[0]).some(s=>s.type===type)).toBe(true)
        history.push(record(confirmed))
      }
    }
  })
})

it('uses actual work for a shortened base session and keeps the remaining full days bounded',()=>{
  const mostlySkipped=record(basePlan,1,monday,['Rumänisches Kreuzheben mit Kurzhanteln','Hammer Curls','Kurzhantel-Pullover am Boden'])
  const remaining=week(3,[mostlySkipped],'2026-12-30')
  expect(remaining).toHaveLength(2)
  expect(names(remaining[0])).toContain('Rumänisches Kreuzheben mit Kurzhanteln')
  expect(all(remaining).length).toBeLessThanOrEqual(20)
})
it('uses a completed legacy plan for timed steps but does not credit skipped work',()=>{
  const plan=week(1)[0]
  const entry=record(plan)
  delete entry.performed
  const get=history=>weeklyContext({owner:'rene',history,today:'2026-12-30',ownerOf:e=>e.owner,basePlan,
    preference:{week:monday,target:2},customPlans:{[plan.id]:plan}})
  expect(get([entry]).lastLift.Plank).toBe(monday)
  expect(get([{...entry,strengthExercises:5}]).lastLift.Plank).toBeUndefined()
})
