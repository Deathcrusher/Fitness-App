// Separate additive diary; deletion markers prevent old snapshots resurrecting meals.
export const NUTRITION_KEY = 'fitflow-nutrition-v1'
export const NUTRITION_GOALS_KEY = 'fitflow-nutrition-goals-v1'
export const MEALS = ['Frühstück','Mittagessen','Abendessen','Snack']
const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}
export function readNutrition(key=NUTRITION_KEY) {
  try { return obj(JSON.parse(localStorage.getItem(key)||'{}')) } catch { return {} }
}
export function localDate(date=new Date()) {
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
}
export function shiftDate(date, n) {
  const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+n);return localDate(d)
}
export function numberValue(raw) {
  if(raw == null || String(raw).trim()==='') return null
  const n=Number(String(raw).replace(',','.'))
  return Number.isFinite(n)&&n>=0 ? n : null
}
export function validMeal(raw) {
  const kcal=numberValue(raw.kcal), protein=numberValue(raw.protein)
  const name=String(raw.name||'').trim().slice(0,500)
  if(!name || kcal===null || protein===null || kcal>20000 || protein>1000) return null
  return extended({name,kcal:Math.round(kcal),protein:Math.round(protein*10)/10,meal:MEALS.includes(raw.meal)?raw.meal:'Snack',...(raw.vegetables?{vegetables:true}:{}),...(raw.estimated?{estimated:true}:{})},raw)
}
export function validGoals(raw) {
  const kcal=numberValue(raw.kcal), protein=numberValue(raw.protein)
  if((String(raw.kcal??'').trim() && kcal===null) || (String(raw.protein??'').trim() && protein===null) || (kcal!==null && (kcal<=0 || kcal>20000)) || (protein!==null && (protein<=0 || protein>1000))) return null
  const targets={kcal,protein}
  if(String(raw.maintenanceKcal??'').trim()){
    const estimate=numberValue(raw.maintenanceKcal)
    if(!estimate || !Number.isInteger(estimate) || estimate>20000)return null
    targets.maintenanceKcal=estimate
  }
  return extended(targets,raw,true)
}
export function dailyMeals(data,owner,date) {
  return Object.values(obj(data)).filter(e=>e && !e.deleted && e.owner===owner && e.date===date).sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt))||String(a.id).localeCompare(String(b.id)))
}
export function totals(rows) {
  return {kcal:Math.round(rows.reduce((n,e)=>n+(Number(e.kcal)||0),0)),protein:Math.round(rows.reduce((n,e)=>n+(Number(e.protein)||0),0)*10)/10}
}
export function saveMeal(data,owner,date,raw,id,now=new Date().toISOString()) {
  const clean=validMeal(raw);if(!clean)return data
  const prev=data[id]
  if(prev && prev.owner!==owner)return data
  return {...data,[id]:{...clean,id,owner,date,createdAt:prev?.createdAt||now,updatedAt:now}}
}
export function removeMeal(data,owner,id,now=new Date().toISOString()) {
  const row=data[id];if(!row||row.owner!==owner)return data
  return {...data,[id]:{id,owner,date:row.date,deleted:true,updatedAt:now}}
}
export function mergeVersioned(a,b) {
  const result={...obj(b)}
  for(const [id,value] of Object.entries(obj(a))) {
    if(!value||typeof value!=='object')continue
    const prev=result[id], newer=String(value.updatedAt||'').localeCompare(String(prev?.updatedAt||''))
    if(!prev||newer>0||(newer===0 && (value.deleted || !prev.deleted)))result[id]=value
  }
  return Object.fromEntries(Object.entries(result).sort(([a],[b])=>a.localeCompare(b)))
}

export const JOURNAL='fitflow-food-journal-v1'
export const nutrients={kcal:'Kalorien',protein:'Protein',carbs:'Kohlenhydrate',fat:'Fett',fiber:'Ballaststoffe',salt:'Salz',addedSugar:'Zugesetzter Zucker',water:'Wasser'}
export const extras=Object.keys(nutrients).slice(2,-1)
export const unit=k=>k==='kcal'?'kcal':k==='water'?'ml':'g'
function extended(base, raw, goal=false){
  for(const key of goal?[...extras,'water']:extras){
    if(!String(raw[key]??'').trim())continue
    const n=numberValue(raw[key])
    if(n===null || n>(key==='water'?20000:5000) || (goal && n===0))return null
    base[key]=Math.round(n*100)/100
    if(goal && !base[key])return null
  }
  return base
}
export function portion(raw,count,amount){
  const n=numberValue(count), a=numberValue(amount)
  if(!n||!a)return null
  const result={...raw}
  for(const k of ['kcal','protein',...extras]){
    const v=numberValue(raw[k])
    if(v!==null)result[k]=Math.round(v*a/n*100)/100
  }
  return validMeal(result)
}
export function dayStats(rows,journal,owner,date){
  const water=Object.values(journal).filter(e=>e.owner===owner&&e.date===date&&!e.deleted&&e.kind==='water')
  const values={}, partial=[]
  for(const k of ['kcal','protein',...extras]){
    const nums=rows.map(e=>numberValue(e[k])).filter(n=>n!==null)
    values[k]=nums.length?nums.reduce((a,b)=>a+b,0):null
    if(nums.length && nums.length<rows.length)partial.push(k)
  }
  values.water=water.length?water.reduce((a,b)=>a+b.ml,0):null
  const closed=journal[owner+':'+date]
  const complete=!!(rows.length&&closed?.closed&&!closed.deleted&&closed.owner===owner&&
    rows.every(e=>(e.updatedAt||e.createdAt||'')<=closed.updatedAt))
  return {values,partial,water,complete,date}
}
export function trends(data,journal,owner,date,days){
  const list=Array.from({length:days},(_,i)=>{
    const d=shiftDate(date,i-days+1)
    return dayStats(dailyMeals(data,owner,d),journal,owner,d)
  })
  const complete=list.filter(x=>x.complete)
  const means={}
  for(const k of Object.keys(nutrients)){
    const samples=complete.filter(x=>x.values[k]!=null&&!x.partial.includes(k))
    means[k]={count:samples.length,avg:samples.length?samples.reduce((n,x)=>n+x.values[k],0)/samples.length:null}
  }
  return {list,means,count:complete.length}
}

// Keep the estimate at close time. Changing a goal must not rewrite earlier balances.
export function energySnapshot(goals){
  return {maintenanceKcal:goals?.maintenanceKcal||null,targetKcal:goals?.kcal||null}
}

export function energyWeek(data,journal,owner,date){
  const days=trends(data,journal,owner,date,7).list.map(day=>{
    const entry=journal[owner+':'+day.date]
    const base=numberValue(entry?.energy?.maintenanceKcal)
    const valid=day.complete && !entry.deleted && base>0 && day.values.kcal!=null && !day.partial.includes('kcal')
    return {date:day.date,energy:day.complete?entry.energy:null,
      balance:valid?Math.round(base-day.values.kcal):null}
  })
  const values=days.map(d=>d.balance).filter(v=>v!=null)
  const total=values.reduce((sum,n)=>sum+n,0)
  return {days,count:values.length,total:values.length?total:null,average:values.length?Math.round(total/values.length):null}
}
