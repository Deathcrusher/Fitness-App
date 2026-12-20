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
