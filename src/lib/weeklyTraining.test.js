import { describe, expect, it } from 'vitest'
import { builtinPlans, warmupSteps } from './plans'
import { weeklyContext, buildWeeklyPlan, mondayOf, previewWeek } from './weeklyTraining'
import { musclesOf, addMuscles, plannedSets } from './muscles'
const basePlan=builtinPlans.rene
const monday='2026-12-07'
const entry=(i,date)=>({owner:'rene',programId:'rene',date,dayIndex:i,muscles:basePlan.days[i].steps.reduce((a,s)=>addMuscles(a,musclesOf(s),plannedSets(s)),{})})
const ctx=(history=[],today='2026-12-09',target=2)=>weeklyContext({owner:'rene',today,history,basePlan,ownerOf:e=>e.owner,preference:{week:monday,target}})
describe('adaptive weekly training',()=>{
 it('starts on Monday and expires next Monday',()=>{
  expect(mondayOf('2026-12-13')).toBe(monday)
  expect(ctx([],'2026-12-14').enabled).toBe(false)
 })
 it('counts completed Monday then fills the missing posterior chain',()=>{
  const c=ctx([entry(0,monday)])
  expect(c.remaining).toBe(1)
  const p=buildWeeklyPlan({context:c,basePlan,date:'2026-12-11'})
  expect(p.days[0].steps.some(s=>/Rumänisches/.test(s.name))).toBe(true)
  expect(p.days[0].steps.filter(s=>s.type==='warmup')).toHaveLength(warmupSteps().length)
  expect(p.days[0].steps.filter(s=>['upper','lower','core'].includes(s.type)).every(s=>s.reps.startsWith('3 x '))).toBe(true)
 })
 it('does not count specials as a full session but credits their muscles',()=>{
  const c=ctx([{owner:'rene',date:monday,programId:'arms',muscles:{biceps:6}}])
  expect(c.completed).toEqual([])
  expect(c.actual.biceps).toBe(6)
 })
 it('does not repeat same day or next day and respects completed target',()=>{
  const c=ctx([entry(0,monday),entry(1,'2026-12-09')])
  expect(c.remaining).toBe(0)
  expect(buildWeeklyPlan({context:c,basePlan,date:'2026-12-11'})).toBeNull()
  const one=ctx([entry(1,'2026-12-09')])
  expect(buildWeeklyPlan({context:one,basePlan,date:'2026-12-10'})).toBeNull()
  expect(buildWeeklyPlan({context:one,basePlan,date:'2026-12-11'})).not.toBeNull()
 })
 it('does not count partial or foreign sessions',()=>{
  const c=ctx([{...entry(0,monday),strengthExercises:1},{...entry(1,'2026-12-09'),owner:'connie'}])
  expect(c.completed).toEqual([])
 })
 it('preserves recovery across a week boundary and resets the base plan',()=>{
  const c=ctx([entry(2,'2026-12-13')],'2026-12-14')
  expect(c.resetRegular).toBe(true)
  expect(c.suggested).toBe('2026-12-15')
 })
 it('can raise the target again without losing history',()=>{
  expect(ctx([entry(0,monday)],'2026-12-09',3).remaining).toBe(2)
 })
})

describe('Wochenvorschau', () => {
  it('projects the same second session as a full first workout without writing history', () => {
    const c=ctx([],monday)
    const before=JSON.stringify(c)
    const plans=previewWeek(c,basePlan)
    expect(plans.map(p=>p.weeklyFor.slot)).toEqual([1,2])
    expect(plans[1].weeklyFor.date).toBe('2026-12-09')
    const muscles=plans[0].days[0].steps.reduce((a,s)=>addMuscles(a,musclesOf(s),plannedSets(s)),{})
    const actual=ctx([{owner:'rene',date:monday,weeklyFor:plans[0].weeklyFor,muscles}])
    expect(plans[1]).toEqual(buildWeeklyPlan({context:actual,basePlan}))
    expect(JSON.stringify(c)).toBe(before)
    expect(previewWeek(actual,basePlan)).toEqual([plans[1]])
  })
  it('respects Sunday, recovery time and week boundaries',()=>{
    expect(previewWeek(ctx([],monday,3),basePlan).map(p=>p.weeklyFor.slot)).toEqual([1,2,3])
    expect(previewWeek(ctx([],monday),basePlan,'2026-12-12')).toHaveLength(1)
    expect(previewWeek(ctx([entry(0,'2026-12-12')],'2026-12-13'),basePlan)).toHaveLength(0)
    expect(previewWeek(ctx([],'2026-12-14'),basePlan)).toEqual([])
  })
})
