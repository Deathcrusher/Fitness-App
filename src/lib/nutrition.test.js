import {describe,it,expect} from 'vitest'
import {saveMeal,removeMeal,dailyMeals,totals,validMeal,validGoals,NUTRITION_KEY,mergeVersioned} from './nutrition'
import {mergeFitflowData} from './cloudMerge'
describe('Nutrition diary',()=>{
 it('separates profiles and dates, calculates totals and allows edit',()=>{
 const raw={name:'Shake',kcal:'250',protein:'45,5',meal:'Snack'}
 let d=saveMeal({},'rene','2026-11-25',raw,'a','2026-11-25T10:00:00Z')
 d=saveMeal(d,'connie','2026-11-25',raw,'b','2026-11-25T10:00:00Z')
 d=saveMeal(d,'rene','2026-11-24',raw,'c','2026-11-25T10:00:00Z')
 expect(totals(dailyMeals(d,'rene','2026-11-25'))).toEqual({kcal:250,protein:45.5})
 d=saveMeal(d,'rene','2026-11-25',{...raw,kcal:'300'},'a','2026-11-25T12:00:00Z')
 expect(totals(dailyMeals(d,'rene','2026-11-25')).kcal).toBe(300)
 expect(dailyMeals(d,'connie','2026-11-25')).toHaveLength(1)
 })
 it('does not resurrect deleted meals or overwrite newer entries in cloud merge',()=>{
 const old=saveMeal({},'rene','2026-11-25',{name:'Egg',kcal:90,protein:7},'a','2026-11-25T10:00:00Z')
 const deleted=removeMeal(old,'rene','a','2026-11-25T11:00:00Z')
 expect(mergeVersioned(old,deleted).a.deleted).toBe(true)
 const result=mergeFitflowData({[NUTRITION_KEY]:JSON.stringify(old),'fitflow-history-v1':'[]'},{[NUTRITION_KEY]:JSON.stringify(deleted)})
 expect(JSON.parse(result[NUTRITION_KEY]).a.deleted).toBe(true)
 expect(result['fitflow-history-v1']).toBe('[]')
 })
 it('accepts optional goals and rejects incomplete meals',()=>{
 expect(validGoals({kcal:'',protein:''})).toEqual({kcal:null,protein:null})
 expect(validGoals({kcal:'-1',protein:''})).toBeNull()
 expect(validMeal({name:'x',kcal:'',protein:20})).toBeNull()
 expect(validMeal({name:'x',kcal:20,protein:-1})).toBeNull()
 })
})

import {portion,dayStats,trends,JOURNAL} from './nutrition'
describe('Nährstoffprotokoll',()=>{
 const meal={name:'Chili',kcal:2000,protein:160,carbs:120,fat:32,fiber:'25,6',salt:0,estimated:true}
 const date='2026-12-20'
 const stamp='2026-12-20T14:00:00Z'
 const done={['rene:'+date]:{owner:'rene',closed:true,updatedAt:stamp}}
 it('scales fractions including real zeros and preserves missing values',()=>{
  const result=portion(meal,4,'1,5')
  expect(result).toMatchObject({kcal:750,protein:60,fat:12,carbs:45,fiber:9.6,salt:0,estimated:true})
  expect(result.addedSugar).toBeUndefined()
  expect(portion(meal,0,1)).toBeNull()
  expect(validMeal({...meal,fiber:'-3'})).toBeNull()
  expect(validGoals({water:2500,fat:80})).toMatchObject({water:2500,fat:80})
 })
 it('keeps partial data visible and excludes it from nutrient averages',()=>{
  const data=saveMeal(saveMeal({},'rene',date,meal,'a',stamp),'rene',date,{name:'Alt',kcal:120,protein:10},'b',stamp)
  const result=trends(data,done,'rene',date,30)
  expect(result.list.at(-1).partial).toContain('fiber')
  expect(result.means.fiber.avg).toBeNull()
  expect(result.means.kcal.avg).toBe(2120)
  expect(trends(data,{},'rene',date,7).count).toBe(0)
  expect(trends(data,done,'connie',date,14).count).toBe(0)
 })
 it('merges different water records and respects removals and profiles',()=>{
  const a={owner:'rene',date,kind:'water',ml:500,updatedAt:stamp}
  const out=mergeFitflowData({[JOURNAL]:JSON.stringify({a:{...a,deleted:true},b:a})},{[JOURNAL]:JSON.stringify({a,c:{...a,owner:'connie',ml:250}})})
  const merged=JSON.parse(out[JOURNAL])
  expect(dayStats([],merged,'rene',date).values.water).toBe(500)
  expect(dayStats([],merged,'connie',date).values.water).toBe(250)
 })
})

import {energySnapshot,energyWeek} from './nutrition'
describe('Tagesbilanz',()=>{
 const date='2026-12-30'
 const owner='connie'
 const key=owner+':'+date
 const userGoals=validGoals({maintenanceKcal:'1800',kcal:'1700',protein:90})
 const closed={owner,closed:true,updatedAt:'2026-12-30T21:00:00Z',energy:energySnapshot(userGoals)}
 const meal={name:'Test',kcal:1650,protein:90}
 const data=saveMeal({},owner,date,meal,'test','2026-12-30T12:00:00Z')
 const check=(items,journal)=>energyWeek(items,journal,owner,date)
 it('counts completed diaries only and distinguishes a zero balance from a missing day',()=>{
   expect(check({}, {[key]:closed}).count).toBe(0)
   expect(check(data,{}).average).toBeNull()
   expect(check(data,{[key]:{...closed,closed:false}}).count).toBe(0)
   expect(check(data,{[key]:{...closed,owner:'rene'}}).count).toBe(0)
   expect(check(data,{[key]:{...closed,energy:null}}).count).toBe(0)
   expect(check(data,{[key]:closed})).toMatchObject({count:1,total:150,average:150})
   expect(check(data,{[key]:{...closed,energy:{maintenanceKcal:1650}}}).average).toBe(0)
 })
 it('uses the historical estimate, includes surpluses and ignores edited days',()=>{
   const before='2026-12-29'
   const meals=saveMeal(data,owner,before,meal,'yesterday','2026-12-29T10:00:00Z')
   const journal={[key]:closed,[owner+':'+before]:{...closed,energy:energySnapshot({maintenanceKcal:1600})}}
   expect(check(meals,journal)).toMatchObject({count:2,total:100,average:50})
   const changed=saveMeal(meals,owner,date,meal,'test','2026-12-30T21:01:00Z')
   expect(check(changed,journal)).toMatchObject({count:1,average:-50})
   expect(energyWeek(meals,journal,owner,'2027-01-05').count).toBe(1)
   expect(energyWeek(meals,journal,'rene',date).count).toBe(0)
 })
 it('validates estimates and supports removing a target',()=>{
   expect(validGoals({maintenanceKcal:'-1'})).toBeNull()
   expect(validGoals({maintenanceKcal:'abc'})).toBeNull()
   expect(validGoals({maintenanceKcal:'1700',kcal:''})).toEqual({kcal:null,protein:null,maintenanceKcal:1700})
 })
})
