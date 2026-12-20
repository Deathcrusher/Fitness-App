import {it,expect} from 'vitest'
import {createVolume,width,height} from './muscleVolume'
import {MUSCLES} from './muscles'

it('resolves all muscle groups, front and rear occlusion and rotation',()=>{
 const model=createVolume(),frame=new Uint8ClampedArray(width*height*4)
 const draw=(angle,selected)=>model.draw(angle,frame,{base:[120,150,180]},selected)
 const hits=new Set()
 for(const angle of [0,Math.PI/2,Math.PI,1.5*Math.PI]){
  draw(angle)
  for(let y=0;y<height;y+=3)for(let x=0;x<width;x+=3){
   const key=model.hit(x,y)
   if(key)hits.add(key)
  }
 }
 expect([...hits].sort()).toEqual(Object.keys(MUSCLES).sort())
 draw(0)
 expect(model.hit(174,112)).toBe('chest')
 expect(model.hit(0,0)).toBeFalsy()
 const before=frame.slice()
 draw(Math.PI)
 expect(model.hit(174,112)).toBe('back')
 draw(0,'chest')
 expect(frame[(112*width+174)*4]).toBeGreaterThan(before[(112*width+174)*4])
})
