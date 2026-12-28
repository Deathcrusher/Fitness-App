// @vitest-environment jsdom
import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest'
import ExerciseList from './ExerciseList'
import {HOLD_MS} from './useExerciseDrag'

describe('Touch gestures during a workout',()=>{
 let el,root,onMove
 const touch=(target,type,y)=>{
  const point={clientX:120,clientY:y,identifier:1}
  const event=Object.assign(new Event(type,{bubbles:true,cancelable:true}),{
   touches:type==='touchend'?[]:[point],changedTouches:[point],
  })
  act(()=>{target.dispatchEvent(event)})
  return event.defaultPrevented
 }
 beforeEach(()=>{
  vi.useFakeTimers()
  globalThis.IS_REACT_ACT_ENVIRONMENT=true
  el=document.createElement('div')
  document.body.append(el)
  root=createRoot(el)
  onMove=vi.fn()
  const steps=['A','B','C'].map(name=>({name,type:'upper',reps:'3 x 10'}))
  act(()=>root.render(<ExerciseList steps={steps} day={{}} plan={{}} progress={0} stepIndex={0}
    hasVideo={()=>false} doneSteps={{}} activeWorkout onMove={onMove}/>))
  el.querySelectorAll('[data-order-start]').forEach((row,i)=>{
    row.getBoundingClientRect=()=>({top:100+i*60,height:60,left:0,width:330})
  })
 })
 afterEach(()=>{
  act(()=>root.unmount())
  el.remove()
  vi.useRealTimers()
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
 })
 it('keeps slow vertical swipes on the exercise name native, even past the hold delay',()=>{
  const text=el.querySelector('.movable strong')
  touch(text,'touchstart',190)
  touch(text,'touchmove',185)
  act(()=>vi.advanceTimersByTime(HOLD_MS+1))
  expect(document.querySelector('.ffDragGhost')).toBeNull()
  expect(touch(text,'touchmove',270)).toBe(false)
  expect(touch(text,'touchend',270)).toBe(false)
  expect(onMove).not.toHaveBeenCalled()
 })
 it('only reorders after holding the grip and releases it after dropping',()=>{
  const grip=el.querySelector('.ffDragGrip svg')
  touch(grip,'touchstart',190)
  act(()=>vi.advanceTimersByTime(HOLD_MS+1))
  expect(touch(grip,'touchmove',270)).toBe(true)
  touch(grip,'touchend',270)
  expect(onMove).toHaveBeenCalledWith(1,{target:2})
  expect(document.querySelector('.ffDragGhost')).toBeNull()
  expect(touch(grip,'touchmove',200)).toBe(false)
 })
 it('allows fast swipes across the grip and provides tap controls respecting locked rows',()=>{
  const grip=el.querySelector('.ffDragGrip')
  touch(grip,'touchstart',190)
  expect(touch(grip,'touchmove',217)).toBe(false)
  act(()=>vi.advanceTimersByTime(HOLD_MS+1))
  touch(grip,'touchend',217)
  expect(onMove).not.toHaveBeenCalled()
  act(()=>grip.click())
  const [up,down]=el.querySelectorAll('.ffOrderControls button')
  expect(up.disabled).toBe(true)
  act(()=>down.click())
  expect(onMove).toHaveBeenCalledWith(1,1)
 })
})
