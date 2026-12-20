import React from 'react'
import {it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import SessionMedia from './SessionMedia'
import {builtinPlans,EXERCISE_LIBRARY,imageFor,movementGuideFor,parseSets} from '../lib/plans'
import {moveFor,MOVES} from '../lib/figure/moves'
import {musclesOf} from '../lib/muscles'
import {entriesFor} from '../lib/logStore'
import {weeklyContext} from '../lib/weeklyTraining'

const rene=builtinPlans.rene.days.flatMap(d=>d.steps)
const render=(step,person,mode)=>renderToStaticMarkup(<SessionMedia step={step} person={person}
  phase="work" imageMode={mode} hasAnim={!!moveFor(step)} image={imageFor(step,person)}
  guide={movementGuideFor(step,person)}/>)

it('uses exercise-specific guides without unrelated stock photos or a bench',()=>{
 const missing=rene.filter(s=>!imageFor(s,'rene'))
 expect(missing.map(s=>s.name)).toContain('Wrist Curls')
 for(const step of missing){
  const html=render(step,'rene','guide')
  expect(html).toContain('ffPosePair')
  expect(html).not.toContain('<img')
  expect(html.match(/<svg /g)).toHaveLength(2)
  expect(render(step,'rene','photo')).toContain('ffMotionPlayer')
 }
 expect(MOVES.rowOneArm.props?.bench).toBeFalsy()
 expect(moveFor({name:'Trizeps-Brustdrücken am Boden (liegend)'})).toBe('closePress')
 expect(musclesOf({name:'Trizeps-Brustdrücken am Boden (liegend)'}).triceps).toBe(1)
 expect(musclesOf({name:'Brustdrücken am Boden'}).triceps).toBe(.5)
})
it('orients unilateral photos for each profile',()=>{
 for(const person of ['rene','connie'])for(const name of ['Knie heben','Ferse zum Po']){
  const sides=['links','rechts'].map(side=>render({name:name+' – '+side,type:'warmup'},person,'photo').includes('scaleX(-1)'))
  expect(sides[0]).not.toBe(sides[1])
 }
})
it('offers the main strength movements in the editor and defaults to three sets',()=>{
 const library=new Set(EXERCISE_LIBRARY.map(moveFor))
 for(const step of rene.filter(s=>['lower','upper','core'].includes(s.type))){
  expect(library.has(moveFor(step)),step.name).toBe(true)
  expect(parseSets(step.reps).sets).toBe(3)
  expect(step.detail).not.toMatch(/\d+ kg/)
 }
})
it('shares two-handed row history and weekly previews without merging the single-arm row',()=>{
 const entry=(date,w)=>({date,sets:[{w,r:10}]})
 const log={'rene::Rudern mit Hanteln':[entry('2026-12-10',5)],'rene::Rudern':[entry('2026-12-14',16)],'rene::Einarmiges Rudern':[entry('2026-12-15',5)]}
 expect(entriesFor(log,'rene','Rudern mit Hanteln').map(e=>e.date)).toEqual(['2026-12-10','2026-12-14'])
 expect(entriesFor(log,'rene','Einarmiges Rudern')).toHaveLength(1)
 const c=weeklyContext({owner:'rene',today:'2026-12-16',basePlan:builtinPlans.rene,history:[],log,ownerOf:()=> 'rene'})
 expect(c.previous['Rudern mit Hanteln']).toBe('16 kg × 10')
})
