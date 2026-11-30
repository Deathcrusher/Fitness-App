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
    expect(sets(p)).toBe(21)
    expect(p.smartBudget.actual).toBe(sets(p))
    expect(p.smartFor).toEqual({owner:'rene',date:'2026-11-30',dayIndex:0})
    expect(strength(p).every(s=>s.gentle && s.smartScale===1)).toBe(true)
  })
  it('retains a full session at lower effort after a short resolved illness',()=>{
    const context=smartContext(input)
    expect(buildSmartPlan({context,basePlan,mode:'illness'})).toBeNull()
    const p=build(context,'illness')
    expect(strength(p).length).toBeGreaterThanOrEqual(8)
    expect(sets(p)).toBe(18)
    expect(strength(p).every(s=>s.smartScale===0.8)).toBe(true)
  })
  it('keeps normal volume after a week off for non-medical reasons',()=>{
    const context=smartContext({...input,history:[input.history[0]]})
    expect(context.daysSinceLast).toBe(7)
    expect(context.missed.length).toBe(2)
    const p=build(context,'time')
    expect(sets(p)).toBe(21)
    expect(strength(p).length).toBeGreaterThanOrEqual(8)
    expect(strength(p).every(s=>s.smartScale===0.9)).toBe(true)
  })
  it('reduces intensity and volume more after long breaks, without a fixed five-set cap',()=>{
    const context=smartContext({...input,history:[{date:'2026-11-09',programId:'rene'}]})
    expect(smartBudget(context,basePlan,'illness').target).toBe(14)
    expect(sets(build(context,'illness'))).toBe(14)
  })
  it('does not offer when Friday done or training yesterday',()=>{
    expect(smartContext({...input,history:[...input.history,{date:'2026-11-27',programId:'rene'}]})).toBeNull()
    expect(smartContext({...input,history:[...input.history,{date:'2026-11-29',programId:'special'}]})).toBeNull()
    expect(smartContext({...input,history:[]})).toBeNull()
  })
})
