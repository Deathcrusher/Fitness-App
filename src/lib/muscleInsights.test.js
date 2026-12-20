import {it,expect,vi} from 'vitest'
import {insights,readSoreness} from './muscleInsights'
import {builtinPlans} from './plans'
import {weeklyContext,buildWeeklyPlan} from './weeklyTraining'

const date='2026-12-07'
const history=[{date,owner:'rene',muscles:{biceps:6,back:2}},{date:'2026-12-10',owner:'rene',muscles:{chest:5}},{date,owner:'other',muscles:{calves:3}}]
const log={'rene::Bizeps-Curls':[{date,sets:[{w:10,r:10,f:3}]}]}
const args={history,owner:'rene',ownerOf:e=>e.owner,log,from:date,end:'2026-12-09'}
it('isolates dates, profiles and attributable weight and uses recorded effort',()=>{
 const s=insights(args)
 expect(s.biceps).toMatchObject({level:3,days:4,kg:100})
 expect(s.back.level).toBe(2)
 expect(s.chest.level).toBe(0)
 expect(s.calves.level).toBe(0)
 expect(insights({...args,from:'2026-12-08'}).biceps.kg).toBe(0)
 expect(insights({...args,end:'2026-12-15'}).biceps.level).toBe(1)
 expect(insights({...args,sore:{back:true}}).back.level).toBe(3)
})
it('uses today’s local soreness only for new choices on the same day',()=>{
 vi.stubGlobal('localStorage',{getItem:key=>key==='muscle-feedback-rene'?JSON.stringify({date,groups:{chest:true,biceps:true}}):null})
 try{
  expect(readSoreness('other',date)).toEqual({})
  expect(readSoreness('rene','2026-12-08')).toEqual({})
  const basePlan=builtinPlans.rene
  const context=weeklyContext({...args,basePlan,today:date,history:[],log:{},preference:{week:date,target:1}})
  const names=d=>buildWeeklyPlan({basePlan,context,date:d}).days[0].steps.filter(s=>s.type==='upper').map(s=>s.name)
  expect(names(date)[0]).toContain('Rudern')
  expect(names(date)).toContain('Überkopf-Trizepsstrecken')
  expect(names('2026-12-08')[0]).toContain('Brustdrücken')
  expect(names('2026-12-08')).toContain('Bizeps-Curls')
 }finally{vi.unstubAllGlobals()}
})
