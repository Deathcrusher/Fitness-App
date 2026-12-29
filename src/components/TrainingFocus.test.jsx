import React from 'react'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { builtinPlans } from '../lib/plans'
import { weeklyContext, previewWeek } from '../lib/weeklyTraining'
import { draftFor } from '../lib/logStore'
import TrainingFocus from './TrainingFocus'

const today='2026-12-29'
const entry=reps=>[{date:'2026-12-27',sets:reps.map(r=>({w:16,r}))}]
const log={'rene::Schulterdrücken':entry([5,6,7]),'rene::Brustdrücken am Boden':entry([13,13,13])}
const basePlan=builtinPlans.rene
const context=weeklyContext({today,owner:'rene',history:[],log,basePlan,ownerOf:e=>e.owner,
  preference:{week:'2026-12-21',target:2,repeat:true}})
function render(date,listOnly=false) {
  return renderToStaticMarkup(<TrainingFocus context={context} plans={previewWeek(context,basePlan,date)}
    history={[]} log={log} listOnly={listOnly} pauseSeconds={60} dumbbells={[5,16]}/>)
}
describe('Training for a repeating strength week',()=>{
  it('offers one direct start and the same targets on both tabs',()=>{
    const html=render(today)
    expect(html.match(/Training starten/g)).toHaveLength(1)
    expect(html).toContain('Einheit 1 von 2')
    expect(html).toContain('30 Sätze')
    expect(html).toContain('Einheit 2')
    const list=render(today,true)
    expect(list).not.toContain('Training starten')
    for(const text of [list,html]){
      expect(text).toContain('16 kg × 14 Wdh.')
      expect(text).toContain('leichter starten')
    }
  })
  it('keeps projected workouts read-only and omits current targets',()=>{
    const html=render('2026-12-31')
    expect(html).toContain('Vorschau')
    expect(html).not.toContain('Training starten')
    expect(html).not.toContain('16 kg × 14 Wdh.')
  })
  it('starts overhead presses lighter after missing the range on all sets',()=>{
    const step=previewWeek(context,basePlan)[0].days[0].steps.find(s=>s.name==='Schulterdrücken')
    const draft=(weights,history=log)=>draftFor({log:history,owner:'rene',step,setIndex:0,today,options:{dumbbells:weights,required:3}})
    expect(draft([5,16])).toEqual({w:5,r:8})
    expect(draft([16])).toEqual({w:16,r:5})
    expect(draft([5,16],{'rene::Schulterdrücken':entry([8,8,7])}).w).toBe(16)
  })
})
