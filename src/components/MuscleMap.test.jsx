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
