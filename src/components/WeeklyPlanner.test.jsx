import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { it, expect } from 'vitest'
import WeeklyPlanner from './WeeklyPlanner'
import { builtinPlans } from '../lib/plans'
import { weeklyContext } from '../lib/weeklyTraining'

it('shows actual lift history and rest times in a fixed two-day preview',()=>{
  const context=weeklyContext({
    owner:'rene',today:'2026-12-21',basePlan:builtinPlans.rene,history:[],ownerOf:e=>e.owner,
    preference:{week:'2026-12-21',target:2},
    log:{'rene::Brustdrücken am Boden':[{date:'2026-12-18',sets:[{w:32,r:11}]}]},
  })
  const html=renderToStaticMarkup(<WeeklyPlanner context={context} history={[]} pauseSeconds={60}/>)
  for(const label of ['Einheit 2','32 kg × 11','120 s Pause','75 s Pause','30 Sätze']) expect(html).toContain(label)
})

it('explains which exercises are rotating out and distinguishes the optional bonus',()=>{
  function planner(target,flex=false){
    const c=weeklyContext({owner:'rene',today:'2026-12-28',basePlan:builtinPlans.rene,history:[],
      ownerOf:e=>e.owner,preference:{week:'2026-12-28',target,flex}})
    return renderToStaticMarkup(<WeeklyPlanner context={c} pauseSeconds={60} history={[]}/>)
  }
  expect(planner(3)).toContain('22 von 22 Übungen · 87 Sätze geplant')
  const two=planner(2)
  expect(two).toContain('18 von 22 Übungen · 60 Sätze geplant')
  expect(two).toContain('Diese Woche nicht eingeplant')
  expect(planner(1)).toContain('10 von 22 Übungen · 30 Sätze geplant')
  expect(planner(2,true)).toContain('60 Sätze inkl. Bonus')
})
