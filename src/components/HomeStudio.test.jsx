import React from 'react'
import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {builtinPlans} from '../lib/plans'
import {weeklyContext} from '../lib/weeklyTraining'
import {daySummary} from '../lib/daySummary'
import HomeStudio from './HomeStudio'

const monday='2026-12-28'
const ownerOf=e=>e.owner
const workout=(owner,date,muscles)=>({owner,programId:owner,date,dayIndex:0,muscles,sets:5,durationSec:1200})
function home({owner='rene',history=[],today=monday,target,flex=false,active=false,goals={}}={}){
 const plan=builtinPlans[owner]
 const weekly=weeklyContext({owner,ownerOf,basePlan:plan,history,today,preference:{week:monday,target,flex}})
 const personal=history.filter(e=>ownerOf(e)===owner)
 return renderToStaticMarkup(<HomeStudio owner={owner} ownerName={plan.name} ownerOf={ownerOf} programId={owner}
   plan={plan} day={plan.days[0]} active={active} weekCount={personal.length} goal={3} weekly={weekly}
   history={personal} nutrition={{kcal:1700,protein:82.5}} goals={goals} pauseSeconds={60}/>)
}
describe('Heute',()=>{
 it('carries recovery across Monday but resets the weekly muscle comparison',()=>{
  const html=home({history:[workout('rene','2026-12-27',{forearms:5}),workout('connie',monday,{chest:4})]})
  expect(html).toContain('Heute ist Ruhetag')
  expect(html).toContain('Vorschlag · Morgen')
  expect(html).toContain('Gestern trainiert')
  expect(html).toContain('Unterarme')
  expect(html).toContain('Noch keine Kraftsätze')
  expect(html).not.toContain('Heute trainiert')
 })
 it('returns to the regular workout on Tuesday after an adaptive Sunday and a free Monday',()=>{
  const history=[{...workout('rene','2026-12-27',{chest:5}),programId:'weekly-rene',weeklyFor:{owner:'rene',slot:2,target:2}}]
  const today='2026-12-29'
  const weekly=weeklyContext({owner:'rene',ownerOf,basePlan:builtinPlans.rene,history,today,preference:{week:'2026-12-21',target:2}})
  expect(weekly.resetRegular).toBe(true)
  expect(daySummary({today,weekly,builtin:true,owner:'rene',ownerOf,history,log:{}})).toMatchObject({
    state:'training',date:today,last:'2026-12-27',restDays:1
  })
  const html=home({history,today})
  expect(html).toContain('Vorschlag · Heute')
  expect(html).toContain('1 Pausentag')
  expect(html).toContain('Training öffnen')
  expect(html).not.toContain('Ruhetag')
 })
 it('rotates through weekends without scheduling an extra session after the weekly goal',()=>{
  const history=[monday,'2026-12-30','2027-01-01'].map(date=>workout('rene',date,{quads:4}))
  expect(home({history,today:'2027-01-03'})).toContain('Wochenziel erreicht')
  expect(home({history:history.slice(1),today:'2027-01-03'})).toContain('Vorschlag · Heute')
  expect(home({history:[history[1]],today:'2027-01-02'})).toContain('2 Pausentage')
  expect(home({today:'2027-01-02'})).toContain('Training öffnen')
 })
 it('distinguishes a selected date from a recovery day',()=>{
  const today='2026-12-29'
  const weekly=weeklyContext({owner:'rene',ownerOf,basePlan:builtinPlans.rene,history:[],today,preference:{week:monday,target:2}})
  const next={weeklyFor:{date:'2026-12-31'}}
  expect(daySummary({today,weekly,next,builtin:true,owner:'rene',ownerOf,history:[],log:{}})).toMatchObject({state:'planned',date:'2026-12-31'})
 })
 it('uses the adaptive preview with an optional second session and respects the rest day',()=>{
  const html=home({target:2,flex:true,today:'2026-12-29',history:[workout('rene',monday,{calves:3})]})
  expect(html).toContain('Optional · Einheit 2 · Morgen')
  expect(html).toContain('Vorschau öffnen')
  expect(html).toContain('Bisher wenig trainiert')
 })
 it('keeps logged days distinct from rest and prioritizes an active session',()=>{
  const history=[workout('rene',monday,{quads:3})]
  expect(home({history})).toContain('Heute trainiert')
  expect(home({history,active:true,target:2})).toContain('Training fortsetzen')
  const complete=home({target:1,history})
  expect(complete).toContain('Wochenziel erreicht')
  expect(complete).not.toContain('Training öffnen')
 })
 it('has a clean end to the week when no slot fits',()=>{
  const html=home({target:2,today:'2027-01-03',history:[workout('rene','2027-01-02',{quads:3})]})
  expect(html).toContain('Zeit für Erholung')
  expect(html).not.toContain('Vorschau öffnen')
 })
 it('keeps goals optional, shows amounts with units and avoids negative remainders',()=>{
  expect(home()).toContain('Kein Tagesziel')
  const html=home({goals:{kcal:1650,protein:134}})
  expect(html).toContain('50 kcal darüber')
  expect(html).toContain('51,5 g offen')
  expect(home({goals:{kcal:1700}})).toContain('Ziel erreicht')
 })
 it('keeps the maintenance profile focused on movement with its own exercise preview',()=>{
  const html=home({owner:'connie',target:2,history:[workout('connie',monday,{quads:2})]})
  expect(html).toContain('20 Minuten Bewegung')
  expect(html).toContain('Hula Hoop')
  expect(html).not.toContain('Bisher wenig trainiert')
 })
 it('does not present recovering or other profiles’ muscles as priorities',()=>{
  const history=[workout('rene',monday,{chest:3}),workout('connie',monday,{abs:3})]
  const weekly=weeklyContext({owner:'rene',today:monday,ownerOf,history,basePlan:builtinPlans.rene})
  const data=daySummary({today:monday,weekly,builtin:true,owner:'rene',ownerOf,history,log:{}})
  expect(data.recovering).toEqual(['Brust'])
  expect(data.gaps).not.toContain('Brust')
  expect(data.gaps).toHaveLength(3)
 })
})
