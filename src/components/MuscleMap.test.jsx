// @vitest-environment jsdom
import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
import {it,expect,vi} from 'vitest'
import MuscleMap from './MuscleMap'

it('starts in 2D and restores the original map when canvas is unavailable',()=>{
 globalThis.IS_REACT_ACT_ENVIRONMENT=true
 const el=document.createElement('div'),root=createRoot(el)
 const mock=vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(null)
 try{
   act(()=>root.render(<MuscleMap owner="rene" ownerName="René" history={[]} log={{}} ownerOf={()=>'rene'}/>))
   const buttons=el.querySelectorAll('.volumeSwitch button')
   expect(buttons[0].getAttribute('aria-pressed')).toBe('true')
   act(()=>buttons[1].click())
   expect(mock).toHaveBeenCalled()
   expect(el.querySelectorAll('.muscleFigures svg')).toHaveLength(2)
   expect(el.querySelector('[role=status]').textContent).toContain('2D')
   expect(localStorage.getItem('muscle-view-rene')).toBe('2D')
 }finally{
   act(()=>root.unmount())
   mock.mockRestore()
   localStorage.clear()
   delete globalThis.IS_REACT_ACT_ENVIRONMENT
 }
})

it('shows only today and compares with yesterday, then restores weekly totals',()=>{
 globalThis.IS_REACT_ACT_ENVIRONMENT=true
 vi.useFakeTimers()
 vi.setSystemTime(new Date(2026,11,27,15))
 const el=document.createElement('div'),root=createRoot(el)
 const history=[{date:'2026-12-26',muscles:{chest:2}},{date:'2026-12-27',muscles:{chest:5}}]
 const select=label=>act(()=>Array.from(el.querySelectorAll('[role=tab]')).find(b=>b.textContent===label).click())
 const value=()=>el.querySelector('.muscleList .num').textContent
 try{
  act(()=>root.render(<MuscleMap owner="rene" ownerName="René" history={history} log={{}} ownerOf={()=>'rene'}/>))
  select('Heute')
  expect(value()).toBe('5')
  act(()=>el.querySelector('.muscleList button').click())
  expect(el.querySelector('.muscleReadout').textContent).toContain('+3 gegenüber gestern')
  select('7 Tage')
  expect(value()).toBe('7')
 }finally{
  act(()=>root.unmount())
  vi.useRealTimers()
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
 }
})
