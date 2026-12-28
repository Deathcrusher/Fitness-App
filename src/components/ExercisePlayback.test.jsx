// @vitest-environment jsdom
import React, {act} from 'react'
import {createRoot} from 'react-dom/client'
import {it, expect, vi} from 'vitest'
import ExerciseFigure from './ExerciseFigure'

it('stops frames off screen, resumes when visible and respects manual pause',()=>{
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true)
  const el=document.createElement('div')
  const root=createRoot(el)
  let notify
  vi.stubGlobal('IntersectionObserver',class {
    constructor(callback){notify=visible=>callback([{isIntersecting:visible}])}
    observe(node){expect(node.tagName).toBe('svg')}
    disconnect(){}
  })
  const frames=new Map()
  let id=0
  vi.stubGlobal('requestAnimationFrame',fn=>{frames.set(++id,fn);return id})
  vi.stubGlobal('cancelAnimationFrame',key=>frames.delete(key))
  const tick=ms=>act(()=>{
    const current=frames.get(id)
    frames.delete(id)
    current(ms)
  })
  const progress=()=>el.querySelector('[role=progressbar]').getAttribute('aria-valuenow')
  try {
    act(()=>root.render(<ExerciseFigure step={{name:'Kniebeugen'}}/>))
    notify(true)
    tick(0)
    tick(70)
    const value=progress()
    expect(Number(value)).toBeGreaterThan(0)
    notify(false)
    expect(frames.size).toBe(0)
    notify(true)
    tick(2000)
    expect(progress()).toBe(value)
    tick(2070)
    expect(progress()).not.toBe(value)
    act(()=>el.querySelector('[aria-label="Animation pausieren"]').click())
    notify(true)
    expect(frames.size).toBe(0)
    act(()=>el.querySelector('[aria-label="Animationszyklus zurücksetzen"]').click())
    expect(progress()).toBe('0')
    expect(frames.size).toBe(0)
  } finally {
    act(()=>root.unmount())
    vi.unstubAllGlobals()
  }
})
