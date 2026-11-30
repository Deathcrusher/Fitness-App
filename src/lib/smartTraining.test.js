import { describe, it, expect } from 'vitest'
import { builtinPlans, parseSets } from './plans'
import { smartContext, buildSmartPlan } from './smartTraining'
const basePlan=builtinPlans.rene
const input={owner:'rene',basePlan,today:'2026-11-30',history:[
  {date:'2026-11-23',programId:'rene',dayIndex:0,muscles:{chest:3}},
  {date:'2026-11-25',programId:'rene',dayIndex:1,muscles:{back:3}},
]}
describe('Smart Training',()=>{
  it('recognises Friday after Wednesday and chooses Monday',()=>{
    const ctx=smartContext(input)
    expect(ctx.dayIndex).toBe(0)
    expect(ctx.missed.map(x=>x.date)).toEqual(['2026-11-27'])
    const p=buildSmartPlan({context:ctx,basePlan,mode:'time'})
    const work=p.days[0].steps.filter(x=>['upper','lower','core'].includes(x.type))
    expect(work.length).toBeGreaterThan(3)
    expect(work.reduce((n,s)=>n+parseSets(s.reps).sets,0)).toBeLessThanOrEqual(18)
    expect(p.smartFor).toEqual({owner:'rene',date:'2026-11-30',dayIndex:0})
    expect(work.every(s=>s.gentle && s.smartScale===1)).toBe(true)
  })
  it('requires explicit clearance for illness and limits volume',()=>{
    const context=smartContext(input)
    expect(buildSmartPlan({context,basePlan,mode:'illness'})).toBeNull()
    const p=buildSmartPlan({context,basePlan,mode:'illness',cleared:true})
    const work=p.days[0].steps.filter(x=>['upper','lower','core'].includes(x.type))
    expect(work.length).toBeLessThanOrEqual(5)
    expect(work.every(s=>parseSets(s.reps).sets===1&&s.smartScale===0.6)).toBe(true)
  })
  it('does not offer when Friday done or training yesterday',()=>{
    expect(smartContext({...input,history:[...input.history,{date:'2026-11-27',programId:'rene'}]})).toBeNull()
    expect(smartContext({...input,history:[...input.history,{date:'2026-11-29',programId:'special'}]})).toBeNull()
    expect(smartContext({...input,history:[]})).toBeNull()
  })
})
