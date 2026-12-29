import { comebackOf, fmtSet, isLoggable, lastEntry, suggestion, targetRange } from './logStore'
import { plannedSets } from './muscles'

// Presentation only. Keep the underlying range stable for progression and timing.
export function prescription(step,log,context,dumbbells) {
  const {owner,today}=context
  const base=step.reps.replace(' x ',' × ').replace('-', '–')
  if(step.name==='Wrist Curls') return base+' · nur schmerzfrei'
  if(!isLoggable(step))return base
  const last=lastEntry(log,owner,step.name,today)
  if(!last)return base
  const target=suggestion(last,targetRange(step.reps),step,comebackOf(log,owner,step.name,today),owner,
    {dumbbells,required:plannedSets(step)})
  if(!target?.w)return base
  if(target.lighter)return base+' · leichter starten'
  return plannedSets(step)+' Sätze · '+fmtSet(target)+' Wdh.'
}
