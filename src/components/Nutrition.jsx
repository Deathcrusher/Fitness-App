import React,{useState,useRef,useEffect} from 'react'
import { ChevronLeft,ChevronRight,Plus,Trash2,Pencil,Copy,Target,Utensils,X,Flame,Dumbbell,Star,Droplets,BookOpen } from 'lucide-react'
import EnergyBalance from './EnergyBalance'
import { energySnapshot,nutrients, extras, unit, dayStats, trends, portion, numberValue, dailyMeals, totals, localDate, shiftDate, MEALS, validMeal, validGoals } from '../lib/nutrition'
const fmt=n=>Number(n).toLocaleString('de-AT',{maximumFractionDigits:2})
export function NutritionMeters({sum,goals={}}){
 return <div className="ff3Meters ff4NutrientMeters">{[['kcal','Kalorien','kcal',Flame],['protein','Protein','g',Dumbbell]].map(([key,label,unit,Icon])=>{
  const target=Number(goals?.[key])||0, value=sum[key]||0
  const pct=target>0?Math.max(0,Math.min(100,value/target*100)):0
  return <div key={key} className={'ff3Meter ff4Nutrient '+key}>
   <span className="ff4NutrientLabel"><Icon size={16}/>{label}</span>
   <div className="ff4NutrientRing" role={target>0?'progressbar':undefined} aria-label={label+': '+fmt(value)+' '+unit+(target>0?' von '+fmt(target):'')} aria-valuenow={target>0?Math.min(value,target):undefined} aria-valuemax={target>0?target:undefined}>
    <svg viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="55" className="ff4RingTrack"/>{target>0&&pct>0&&<circle cx="64" cy="64" r="55" className="ff4RingValue" pathLength="100" strokeDasharray={pct+' 100'} transform="rotate(-90 64 64)"/>}</svg>
    <div><strong>{fmt(value)}</strong><small>{unit}</small></div>
   </div>
   {target>0?<div className="ff4NutrientFoot"><small>{fmt(target)} {unit} Tagesziel</small><span>{value>target?fmt(value-target)+' darüber':fmt(target-value)+' offen'}</span></div>:<div className="ff4NutrientFoot"><small>Kein Tagesziel</small></div>}
  </div>
 })}</div>
}
import './diary.css'
const keys=Object.keys(nutrients)
const show=(n,k)=>n==null?'–':fmt(n)+' '+unit(k)
const blank={name:'',meal:'Snack'}
function Fields({value,set,goals=false}){
 return <div className="ff3FoodFields">{keys.filter(k=>goals||k!=='water').map(k=>
 <label className="field" key={k}><span>{nutrients[k]} ({unit(k)}){goals&&['salt','addedSugar'].includes(k)?' · Limit':''}</span>
 <input inputMode="decimal" placeholder={!goals&&['kcal','protein'].includes(k)?'Pflichtfeld':'Optional'} value={value[k]??''} onChange={e=>set({...value,[k]:e.target.value})}/></label>)}</div>
}
function Bar({k,n,goal,partial}){
 return <div className="foodLine"><div><span>{nutrients[k]}{partial?' *':''}</span><b>{show(n,k)}{goal?' / '+fmt(goal):''}</b></div>
 {goal>0&&n!=null&&<progress aria-label={nutrients[k]} max={goal} value={Math.min(goal,n)}/>}</div>
}
function Trend({data,journal,owner,date,setDate,history,weights}){
 const [days,period]=useState(7),[key,metric]=useState('kcal')
 const {list,means,count}=trends(data,journal,owner,date,days)
 const chart=useRef(null)
 useEffect(()=>{const el=chart.current;if(el)el.scrollLeft=el.scrollWidth},[days,date,key])
 const max=Math.max(1,...list.map(x=>x.values[key]||0))
 const logs=weights.filter(x=>x.date>=list[0].date&&x.date<=date&&x.weight>0).sort((a,b)=>a.date.localeCompare(b.date))
 return <article className="ff3Panel">
 <div className="ff3PanelHead"><h2>Verlauf</h2><select aria-label="Nährstoff im Verlauf" value={key} onChange={e=>metric(e.target.value)}>{keys.map(k=><option key={k} value={k}>{nutrients[k]}</option>)}</select></div>
 <div className="segmented">{[7,14,30].map(n=><button key={n} aria-pressed={days===n} className={days===n?'active':''} onClick={()=>period(n)}>{n} Tage</button>)}</div>
 <div><strong>Ø {show(means[key].avg,key)}</strong> · {means[key].count} von {count} abgeschlossenen Tagen</div>
 <div className="foodBars" ref={chart}>{list.map(d=>{
  const n=d.values[key],trained=history.some(h=>h.date===d.date)
  return <button key={d.date} onClick={()=>setDate(d.date)} aria-label={d.date+' '+show(n,key)+(trained?' Training':'')}><small>{n==null?'–':fmt(n)+(d.partial.includes(key)?'*':'')}</small><span><i style={{height:n==null?0:Math.max(2,n/max*100)+'%',opacity:d.complete?1:0.45}}/></span><small>{d.date.slice(8)}.{d.date.slice(5,7)}.</small>{trained?<Dumbbell size={15}/>:null}</button>
 })}</div>
 <p className="ff3Note">Blass = offen · Hantel = Training · * Teilwert. Der Schnitt berücksichtigt nur abgeschlossene Tage mit vollständigen Angaben zum gewählten Wert.</p>
 <div className="foodLine">Gewicht · {logs.length>1?showWeight(logs[0])+' → '+showWeight(logs.at(-1)):logs.length?showWeight(logs[0]):'Noch keine Messung im Zeitraum'}</div>
 </article>
}
const showWeight=x=>fmt(x.weight)+' kg'
export default function Nutrition({owner,ownerName,data,goals={},onSave,onDelete,onGoals,journal={},record,history=[],weights=[]}){
 const [selectedDate,selectDate]=useState(null),[editor,edit]=useState(null),[goalEdit,targets]=useState(null)
 const [amount,quantity]=useState('1'),[count,servings]=useState('1'),[recipe,cook]=useState(false)
 // Follow the local day across midnight, keeping an open entry on its original day.
 const today=localDate(), date=editor?.date || selectedDate || today
 const setDate=value=>selectDate(value===today?null:value)
 const rows=dailyMeals(data,owner,date), sum=totals(rows)
 const {values,partial,complete,water}=dayStats(rows,journal,owner,date)
 const recipes=Object.values(journal).filter(e=>e.owner===owner&&e.kind==='recipe'&&!e.deleted)
 const recent=Object.values(data).filter(e=>e.owner===owner&&!e.deleted&&e.name).sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)))
 const favorites=[...new Map(recent.map(e=>[e.name.toLowerCase(),e]).reverse()).values()].sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0,5)
 const open=(item=blank,isRecipe=false)=>{edit({...item,date,meal:MEALS.includes(item.meal)?item.meal:"Snack"});cook(isRecipe);quantity('1');servings(String(item.servings||1))}
 const result=editor&&portion(editor,count,amount)
 const goalValid=goalEdit&&validGoals(goalEdit)
 const trained=history.filter(h=>h.date===date)
 const advice=[]
 const veggieDays=new Set(recent.filter(e=>e.date<=date&&e.date>=shiftDate(date,-6)&&
  (e.vegetables||/gemüse|karotte|spinat|brokkoli|paprika|salat|bohnen|erbsen|zucchini|tomaten/i.test(e.name))).map(e=>e.date))
 const loggedDays=new Set(recent.filter(e=>e.date<=date&&e.date>=shiftDate(date,-6)).map(e=>e.date))
 if(loggedDays.size>=4&&veggieDays.size<3)advice.push('Gemüse ist in den letzten sieben Tagen selten dokumentiert. Die Erkennung über den Namen ist unvollständig.')
 if(rows.length){
  if(goals.protein)advice.push(sum.protein>=goals.protein?'Dein Proteinziel ist erreicht.':show(goals.protein-sum.protein,'protein')+' bis zum Proteinziel. Skyr oder Topfen wären eine Möglichkeit.')
  if(values.fiber!=null&&!partial.includes('fiber')&&goals.fiber&&values.fiber<goals.fiber)advice.push('Haferflocken, Beeren oder Bohnen ergänzen deine Ballaststoffe.')
  if(values.fiber==null||partial.includes('fiber'))advice.push('Für die Ballaststoffbilanz fehlen Angaben.')
  for(const k of ['salt','addedSugar'])if(goals[k]&&values[k]>goals[k])advice.push(nutrients[k]+' liegt über deinem eingestellten Limit.')
 }
 const addWater=ml=>record({date,kind:'water',ml})
 return <section className="ff3Page ff3Nutrition diary" data-update-lock={date!==today||editor||goalEdit?true:undefined}>
 <div className="ff3SectionTitle"><div><h1>Ernährung</h1><p>{ownerName} · {trained.length?'Trainingstag':'Tagebuch'}{complete?' · Abgeschlossen':''}</p></div><button className="ff3IconButton" aria-label="Tagesziele" onClick={()=>targets({...goals})}><Target size={21}/></button></div>
 <div className="ff3DateNav"><button aria-label="Vorheriger Tag" onClick={()=>setDate(shiftDate(date,-1))}><ChevronLeft/></button><label><span>{date===today?'Heute':new Date(date+'T12:00:00').toLocaleDateString('de-AT',{weekday:'short',day:'numeric',month:'long'})}</span><input aria-label="Tagebuchdatum" type="date" value={date} max={today} onChange={e=>{if(e.target.value&&e.target.value<=today)setDate(e.target.value)}}/></label><button aria-label="Nächster Tag" disabled={date>=today} onClick={()=>setDate(shiftDate(date,1))}><ChevronRight/></button></div>
 <article className="ff3Panel ff4FoodSummary">
 <div className="ff3PanelHead"><h2>Tagesbilanz</h2><span className="ff4EntryCount">{rows.length} Einträge</span></div>
 <NutritionMeters sum={sum} goals={complete && journal[owner+':'+date]?.energy ? {...goals,kcal:journal[owner+':'+date].energy.targetKcal}:goals}/>
 {owner==='connie' && <EnergyBalance {...{data,journal,owner,date,goals}}/>}
 {owner==='connie' && goals?.kcal>0 && <p className="ff3Note">Das Kalorienziel ist ein Richtwert. Prüfe nach einigen Wochen, wie sich Gewicht, Energie im Alltag und Kraft entwickeln. Über das Zielsymbol kannst du die Werte anpassen.</p>}
 {extras.slice(0,3).map(k=><Bar key={k} k={k} n={values[k]} goal={goals[k]} partial={partial.includes(k)}/>)}
 <details><summary>Salz &amp; zugesetzter Zucker</summary>{extras.slice(3).map(k=><Bar key={k} k={k} n={values[k]} goal={goals[k]} partial={partial.includes(k)}/>)}</details>
 <p className="ff3Note">– ohne Angabe{partial.length?' · * nur teilweise erfasst':''}</p>
 <button className="ff3Primary" onClick={()=>open()}><Plus size={20}/> Mahlzeit eintragen</button>
 {advice.length>0&&<div className="foodTip">{advice.join(' ')}</div>}
 </article>
 <article className="ff3Panel"><div className="ff3PanelHead"><h2><Droplets size={18}/> Wasser</h2><strong aria-live="polite">{show(values.water,'water')}{goals.water?' / '+fmt(goals.water):''}</strong></div>
 {goals.water>0&&<progress aria-label="Wasser" value={Math.min(values.water||0,goals.water)} max={goals.water}/>}
 <div className="drink">{[250,500,1000].map(n=><button key={n} onClick={()=>addWater(n)}>+ {n} ml</button>)}</div>
 {water.length>0&&<details><summary>Trinkprotokoll</summary>{water.map(e=><div key={e.id} className="ff3Meal"><div>{e.ml} ml</div><button aria-label="Wasser entfernen" onClick={()=>record({...e,deleted:true})}><Trash2 size={16}/></button></div>)}</details>}</article>
 <article className="ff3Panel"><h2>Deine Mahlzeiten</h2>
 {!rows.length&&<div className="ff3Empty"><Utensils size={22}/> Noch keine Mahlzeit</div>}
 {MEALS.map(meal=>{
 const list=rows.filter(e=>e.meal===meal||meal==='Snack'&&!MEALS.includes(e.meal))
 return list.length>0&&<div className="ff3MealGroup" key={meal}><h3>{meal}<small>{fmt(totals(list).kcal)} kcal</small></h3>
 {list.map(e=><div className="ff3Meal" key={e.id}><div><details><summary><strong>{e.name}</strong><small>{fmt(e.kcal)} kcal · {fmt(e.protein)} g Protein{e.estimated?' · geschätzt':''}</small></summary>
 {extras.map(k=><small key={k}>{nutrients[k]} · {show(e[k],k)}</small>)}
 <button className="foodText" onClick={()=>record({kind:'recipe',food:validMeal(e),servings:1})}><Star size={15}/> Als Favorit speichern</button>
 </details></div><button aria-label="Bearbeiten" onClick={()=>open(e)}><Pencil size={17}/></button><button aria-label="Löschen" onClick={()=>{if(window.confirm('Eintrag löschen?'))onDelete(e.id)}}><Trash2 size={17}/></button></div>)}</div>
 })}
 {!!rows.length&&<button className="foodText" onClick={()=>record({id:owner+':'+date,date,closed:!complete,...(owner==='connie'&&!complete?{energy:energySnapshot(goals)}:{})})}>{complete?'Tag wieder öffnen':'Tag als vollständig abschließen'}</button>}</article>
 <article className="ff3Panel"><div className="ff3PanelHead"><h2>Favoriten &amp; Rezepte</h2><button className="ff3IconButton" aria-label="Neues Rezept" onClick={()=>open(blank,true)}><BookOpen size={20}/></button></div>
 {recipes.map(r=><div className="ff3Meal" key={r.id}><div><strong>{r.food.name}</strong><small>{fmt(r.servings)} Portionen · je {show(portion(r.food,r.servings,1)?.kcal,'kcal')}</small></div>
 <button aria-label="Portion eintragen" onClick={()=>open({...r.food,servings:r.servings})}><Plus size={17}/></button>
 <button aria-label="Rezept bearbeiten" onClick={()=>open({...r.food,id:r.id,servings:r.servings},true)}><Pencil size={17}/></button>
 <button aria-label="Rezept löschen" onClick={()=>{if(window.confirm('Rezept löschen?'))record({...r,deleted:true})}}><Trash2 size={17}/></button></div>)}
 <button className="foodText" onClick={()=>open(blank,true)}>+ Rezept anlegen</button>
 <details><summary>Zuletzt gegessen</summary><div className="ff3Quick">{favorites.map(e=><button key={e.id} onClick={()=>open(validMeal(e))}><Copy size={16}/><span>{e.name}<small>{fmt(e.kcal)} kcal · {fmt(e.protein)} g</small></span><Plus size={17}/></button>)}</div></details></article>
 <Trend {...{data,journal,owner,date,setDate,history,weights}}/>
 {editor&&<div className="modalOverlay sheetOverlay"><form className="sheet ff3FoodForm" onSubmit={e=>{
 e.preventDefault()
 if(recipe&&validMeal(editor)&&numberValue(count)>0&&result)record({kind:'recipe',id:editor.id,food:validMeal(editor),servings:numberValue(count)})
 else if(!recipe&&result)onSave(date,result,editor.id)
 else return
 edit(null)
 }}>
 <div className="sheetHead"><h3>{recipe?'Rezept':editor.id?'Mahlzeit bearbeiten':'Mahlzeit eintragen'}</h3><button type="button" className="closeBtn" aria-label="Schließen" onClick={()=>edit(null)}><X/></button></div>
 <label className="field"><span>Name</span><input required maxLength={500} value={editor.name} onChange={e=>edit({...editor,name:e.target.value})}/></label>
 <label className="field"><span>Mahlzeit</span><select value={editor.meal} onChange={e=>edit({...editor,meal:e.target.value})}>{MEALS.map(m=><option key={m}>{m}</option>)}</select></label>
 {recipe&&<label className="field"><span>Portionen im gesamten Rezept</span><input inputMode="decimal" value={count} onChange={e=>servings(e.target.value)}/></label>}
 <p className="ff3Note">{recipe||editor.servings?'Werte für das gesamte Rezept ('+count+' Portionen).':'Nährwerte für eine Portion.'} Unbekannte Werte leer lassen.</p>
 <Fields value={editor} set={edit}/>
 <label><input type="checkbox" checked={!!editor.vegetables} onChange={e=>edit({...editor,vegetables:e.target.checked})}/> Enthält Gemüse</label>
 <label><input type="checkbox" checked={!!editor.estimated} onChange={e=>edit({...editor,estimated:e.target.checked})}/> Geschätzte Werte</label>
 {!recipe&&<label className="field"><span>Gegessene Portionen</span><input inputMode="decimal" value={amount} onChange={e=>quantity(e.target.value)}/></label>}
 {result&&<strong>{recipe?'Pro Portion':'Gesamt'} · {fmt(result.kcal)} kcal · {fmt(result.protein)} g Protein</strong>}
 <button type="submit" className="ff3Primary" disabled={!result||!validMeal(editor)}>Speichern</button>
 </form></div>}
 {goalEdit&&<div className="modalOverlay sheetOverlay"><form className="sheet ff3FoodForm" onSubmit={e=>{e.preventDefault();if(goalValid){onGoals(goalValid);targets(null)}}}>
 <div className="sheetHead"><h3>Tagesziele · {ownerName}</h3><button type="button" className="closeBtn" aria-label="Schließen" onClick={()=>targets(null)}><X/></button></div>
 <p className="ff3Note">Leere Felder deaktivieren das Ziel. Salz und zugesetzter Zucker sind Obergrenzen.</p>
 {owner==='rene'&&<button type="button" className="foodText" onClick={()=>targets({...goalEdit,carbs:335,fat:80,fiber:30,water:2500})}>Vorschlag für Makros &amp; Wasser übernehmen</button>}
 {owner==='connie' && <label className="field"><span>Geschätzter Erhaltungsbedarf (kcal pro Tag)</span><input inputMode="numeric" placeholder="Optional" value={goalEdit.maintenanceKcal??''} onChange={e=>targets({...goalEdit,maintenanceKcal:e.target.value})}/>
 <small>Inklusive Bewegung. Das Feld „Kalorien“ darunter ist dein Tagesziel. Änderungen gelten für offene Tage.</small></label>}
 {owner==='connie' && goalValid?.maintenanceKcal>0 && goalValid?.kcal>0 && <p className="ff3Note">Geplante Bilanz · {fmt(goalValid.kcal-goalValid.maintenanceKcal)} kcal pro Tag (Minus = Defizit)</p>}
 <Fields goals value={goalEdit} set={targets}/>
 <button className="ff3Primary" disabled={!goalValid}>Ziele speichern</button></form></div>}
 </section>
}
