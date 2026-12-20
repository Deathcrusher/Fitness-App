export const homeWeights=[5,16]

export function weightOptions(values){
 const valid=Array.isArray(values)?values.filter(n=>Number.isFinite(n)&&n>=0.1&&n<=500&&Number.isInteger(n*10)):[]
 return valid.length?[...new Set(valid)].sort((a,b)=>a-b):homeWeights
}

// Keep historical logs intact. Never infer that a recorded pair was a single dumbbell.
export function homeTarget(last,range,weights,required,comeback,scale){
 const sets=last?.sets?.filter(Boolean)||[]
 if(!sets.some(s=>s.w>0))return null
 const previous=Math.min(...sets.map(s=>s.w||0))
 const floor=n=>weights.filter(w=>w<=n).at(-1)||0
 const restart=comeback?.kind==='restart'
 const w=floor(restart?Math.min(previous,comeback.target):previous*Math.min(1,scale??1))
 const min=Math.max(1,Math.min(...sets.map(s=>s.r||1)))
 const result=(kind,r,note)=>({kind,w,r,text:(w?String(w).replace('.',',')+' kg':'Ohne Gewicht')+' × '+r,note})
 if(w!==previous||!w||sets.some(s=>s.w!==previous)){
  return result(restart?'comeback':'hold',Math.min(min,range[0]),restart||scale<1?
   'Leichterer Einstieg mit verfügbarer Last. Prüfe das Gewicht vor dem ersten Satz.':
   'Frühere Gewichte sind uneinheitlich oder fehlen in deiner Auswahl. Bitte prüfe die Hantel pro Hand.')
 }
 if(restart||scale!=null)return result(restart?'comeback':'hold',Math.min(min,range[0]),'Kontrolliert einsteigen und Wiederholungen in Reserve lassen.')
 const reps=Math.min(30,min)
 if(sets.length<required||sets.some(s=>s.f===3)||min<range[0]){
  return result('hold',reps,'Erst alle geplanten Sätze kontrolliert schaffen. Bei Bedarf leichter trainieren.')
 }
 if(reps>=30){
  return result('hold',30,'Bei guter Technik eine Variante wählen, langsamer absenken oder kurz pausieren. Bei Bedarf über + einen Satz ergänzen.')
 }
 return result('up',reps+1,'Eine Wiederholung mehr je Satz, wenn die Technik passt. Das Gewicht bleibt gleich.')
}
