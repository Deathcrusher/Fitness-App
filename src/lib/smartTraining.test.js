import { describe, it, expect } from 'vitest'
import { builtinPlans, parseSets } from './plans'
import { smartContext, buildSmartPlan, smartBudget } from './smartTraining'
const basePlan=builtinPlans.rene
const input={owner:'rene',basePlan,today:'2026-11-30',history:[
  {date:'2026-11-23',programId:'rene',dayIndex:0,muscles:{chest:3}},
  {date:'2026-11-25',programId:'rene',dayIndex:1,muscles:{back:3}},
]}
const strength=p=>p.days[0].steps.filter(x=>['upper','lower','core'].includes(x.type))
const sets=p=>strength(p).reduce((n,s)=>n+parseSets(s.reps).sets,0)
const build=(context,mode)=>buildSmartPlan({context,basePlan,mode,ready:true})
describe('Smart Training',()=>{
  it('recognises Friday after Wednesday and chooses Monday with normal training volume',()=>{
    const ctx=smartContext(input)
    expect(ctx.dayIndex).toBe(0)
    expect(ctx.daysSinceLast).toBe(5)
    expect(ctx.missed.map(x=>x.date)).toEqual(['2026-11-27'])
    const p=build(ctx,'time')
    expect(strength(p).length).toBeGreaterThanOrEqual(8)
    expect(sets(p)).toBe(30)
    expect(strength(p).every(s=>parseSets(s.reps).sets===3)).toBe(true)
    expect(p.smartBudget.actual).toBe(sets(p))
    expect(p.smartFor).toEqual({owner:'rene',date:'2026-11-30',dayIndex:0})
    expect(strength(p).every(s=>s.gentle && s.smartScale===1)).toBe(true)
  })
  it('retains a full session at lower effort after a short resolved illness',()=>{
    const context=smartContext(input)
    expect(buildSmartPlan({context,basePlan,mode:'illness'})).toBeNull()
    const p=build(context,'illness')
    expect(strength(p).length).toBe(8)
    expect(sets(p)).toBe(24)
    expect(strength(p).every(s=>parseSets(s.reps).sets===3)).toBe(true)
    expect(strength(p).every(s=>s.smartScale===0.8)).toBe(true)
  })
  it('keeps normal volume after a week off for non-medical reasons',()=>{
    const context=smartContext({...input,history:[input.history[0]]})
    expect(context.daysSinceLast).toBe(7)
    expect(context.missed.length).toBe(2)
    const p=build(context,'time')
    expect(sets(p)).toBe(30)
    expect(strength(p).every(s=>parseSets(s.reps).sets===3)).toBe(true)
    expect(strength(p).length).toBeGreaterThanOrEqual(8)
    expect(strength(p).every(s=>s.smartScale===0.9)).toBe(true)
  })
  it('reduces intensity and volume more after long breaks, without a fixed five-set cap',()=>{
    const context=smartContext({...input,history:[{date:'2026-11-09',programId:'rene'}]})
    expect(smartBudget(context,basePlan,'illness').target).toBe(18)
    expect(sets(build(context,'illness'))).toBe(18)
  })
  it('preserves the separate maintenance profile and its set budget',()=>{
    const connie=builtinPlans.connie
    const context=smartContext({owner:'connie',basePlan:connie,today:input.today,history:[{date:'2026-11-25',programId:'connie'}]})
    const p=buildSmartPlan({context,basePlan:connie,mode:'time',ready:true})
    expect(p.smartBudget.threeSets).toBe(false)
    expect(sets(p)).toBeLessThanOrEqual(p.smartBudget.target)
  })
  it('does not offer when Friday done or training yesterday',()=>{
    expect(smartContext({...input,history:[...input.history,{date:'2026-11-27',programId:'rene'}]})).toBeNull()
    expect(smartContext({...input,history:[...input.history,{date:'2026-11-29',programId:'special'}]})).toBeNull()
    expect(smartContext({...input,history:[]})).toBeNull()
  })
})

it('credits a completed adaptive Saturday when the new week starts on Monday',()=>{
  expect(smartContext({...input,today:'2026-12-14',history:[
    {date:'2026-12-07',programId:'rene'},
    {date:'2026-12-12',weeklyFor:{owner:'rene',slot:2},strengthExercises:11},
  ]})).toBeNull()
})

it('never counts a rest day after an off-calendar workout as missed',()=>{
  const history=[{date:'2026-12-27',weeklyFor:{owner:'rene',slot:2,target:2},strengthExercises:10}]
  for(const today of ['2026-12-28','2026-12-29','2026-12-30']) {
    expect(smartContext({...input,history,today})).toBeNull()
  }
  const coach=smartContext({...input,history,today:'2026-12-31',resetRegular:true})
  expect(coach.missed.map(s=>s.date)).toEqual(['2026-12-29'])
})
it('does not make up extra training after a completed two-day week',()=>{
  const history=['2026-12-21','2026-12-23'].map(date=>({date,weeklyFor:{owner:'rene',target:2}}))
  expect(smartContext({...input,history,today:'2026-12-28'})).toBeNull()
})
