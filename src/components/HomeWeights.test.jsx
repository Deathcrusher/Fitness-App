// @vitest-environment jsdom
import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
import {it,expect,vi} from 'vitest'
import SetLogger from './SetLogger'
import {loadGear,GEAR_KEY} from '../lib/storage'

it('restores legacy settings and offers only available dumbbells plus unloaded work',()=>{
 globalThis.IS_REACT_ACT_ENVIRONMENT=true
 const el=document.createElement('div'),root=createRoot(el)
 try{
  localStorage.setItem(GEAR_KEY,JSON.stringify({bar:2,plates:[5],show:true}))
  const gear=loadGear(),onDraft=vi.fn()
  expect(gear.dumbbells).toEqual([5,16])
  act(()=>root.render(<SetLogger draft={{w:5,r:12}} onDraft={onDraft} weighted gear={gear} dumbbells={gear.dumbbells} doneSets={[]} setIndex={0}/>))
  const buttons=[...el.querySelectorAll('.homeWeights button')]
  expect(buttons.map(b=>b.textContent)).toEqual(['0','5','16'])
  expect(el.querySelector('.plateHint')).toBeNull()
  act(()=>buttons[2].click())
  expect(onDraft).toHaveBeenCalledWith({w:16,r:12})
  localStorage.setItem(GEAR_KEY,JSON.stringify({...gear,dumbbells:[16,7.5,5,5,-2]}))
  expect(loadGear().dumbbells).toEqual([5,7.5,16])
 }finally{
  act(()=>root.unmount())
  localStorage.removeItem(GEAR_KEY)
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
 }
})
