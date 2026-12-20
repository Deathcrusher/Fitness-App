import { MUSCLES, musclesOf, muscleSetsFor } from './muscles'
import { volumeOf, baseName } from './logStore'
import { shiftDate } from './nutrition'

export const statuses=['Keine Daten','Länger her','Eher erholt','Erholung','Frisch belastet']
export const exercises={
 chest:'Brustdrücken am Boden',back:'Einarmiges Rudern',shoulders:'Seitheben',
 lowerback:'Rumänisches Kreuzheben',glutes:'Glute Bridge',abs:'Reverse Crunches',
 obliques:'Seitstütz',quads:'Kniebeugen',hamstrings:'Rumänisches Kreuzheben',
 calves:'Wadenheben',biceps:'Bizeps-Curls',triceps:'Überkopf-Trizepsstrecken',forearms:'Reverse Curls'
}
export function readSoreness(owner,date){
 try{
  const saved=JSON.parse(localStorage.getItem('muscle-feedback-'+owner))
  return saved?.date===date?saved.groups||{}:{}
 }catch{return {}}
}

// Calendar days only. Negative self-report takes precedence over elapsed time.
export function insights({history,log,owner,ownerOf,from,end,sore={}}){
 const out=Object.fromEntries(Object.keys(MUSCLES).map(m=>[m,{kg:0,level:0}]))
 const dates=new Map()
 for(const e of history){
  if(!e.date||e.date>end||ownerOf(e)!==owner)continue
  if(!dates.has(e.date))dates.set(e.date,[])
  dates.get(e.date).push(e)
 }
 if(!dates.size&&!Object.keys(sore).length)return out
 const logs={}
 for(const [key,entries] of Object.entries(log)){
  if(!key.startsWith(owner+'::')||!Array.isArray(entries)||!entries.some(e=>dates.has(e.date)))continue
  const name=baseName(key.slice(owner.length+2))
  const weights=musclesOf({name})
  for(const entry of entries){
   if(!dates.has(entry.date)||!entry.sets?.length)continue
   const day=logs[entry.date]??={}
   for(const [m,w] of Object.entries(weights)){
    if(entry.date>=from)out[m].kg+=volumeOf(entry.sets)*w
    if(entry.sets.some(s=>s?.f===3))day[m]=true
   }
  }
 }
 const remaining=new Set(Object.keys(out))
 for(const date of [...dates.keys()].sort().reverse()){
  if(!remaining.size)break
  const sets=muscleSetsFor({history:dates.get(date),log,owner,ownerOf,from:date,to:shiftDate(date,1)})
  for(const m of remaining){
   if(!(sets[m]>0))continue
   const age=(Date.parse(end)-Date.parse(date))/86400000
   const hard=!!logs[date]?.[m]
   const days=2+Number(sets[m]>=6)+Number(hard)
   Object.assign(out[m],{date,age,hard,days,sets:sets[m],level:age===0?4:age<days?3:age<7?2:1})
   remaining.delete(m)
  }
 }
 for(const m in out)if(sore[m])out[m].level=out[m].level===4?4:3
 return out
}
