import React,{useEffect,useRef,useState} from 'react'
import {RotateCcw,RotateCw} from 'lucide-react'
import {createVolume,width,height} from '../lib/muscleVolume'
import {MUSCLES} from '../lib/muscles'

const palette=[[168,181,185],[133,207,191],[28,169,150],[239,163,62],[233,88,69]]
export default function MuscleVolume({levelOf,selected,onSelect,onFail}){
 const ref=useRef(null),model=useRef(null),pointer=useRef(null)
 const [angle,turn]=useState(0)
 useEffect(()=>{
   try{
     const ctx=ref.current.getContext('2d')
     if(!ctx)return onFail()
     model.current??=createVolume()
     const frame=ctx.createImageData(width,height)
     const colors=Object.fromEntries(Object.keys(MUSCLES).map(k=>[k,palette[levelOf(k)]]))
     model.current.draw(angle,frame.data,{...colors,base:[176,187,190]},selected)
     ctx.putImageData(frame,0,0)
   }catch{onFail()}
 },[angle,selected,levelOf,onFail])
 function start(e){
   if(!e.isPrimary||e.button!==0)return
   e.currentTarget.setPointerCapture(e.pointerId)
   pointer.current={x:e.clientX,y:e.clientY,angle,id:e.pointerId}
 }
 function move(e){
   const p=pointer.current
   if(!p||p.id!==e.pointerId)return
   if(Math.hypot(e.clientX-p.x,e.clientY-p.y)>5)p.drag=true
   if(p.drag)turn(p.angle+(e.clientX-p.x)*Math.PI/e.currentTarget.clientWidth)
 }
 function end(e){
   const p=pointer.current
   if(!p||p.id!==e.pointerId)return
   pointer.current=null
   if(p.drag)return
   const box=e.currentTarget.getBoundingClientRect()
   const x=(e.clientX-box.left)*width/box.width,y=(e.clientY-box.top)*height/box.height
   for(let r=0;r<=7;r++)for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++){
     const hit=model.current?.hit(x+dx,y+dy)
     if(hit){onSelect(hit===selected?null:hit);return}
   }
   onSelect(null)
 }
 return <div className="volumeStage">
   <canvas ref={ref} width={width} height={height} aria-label="3D-Muskelmodell. Mit Pfeiltasten drehen, Muskeln über die Liste auswählen." tabIndex={0}
    onKeyDown={e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();turn(angle+(e.key==='ArrowRight'?1:-1)*Math.PI/8)}}}
    onPointerDown={start} onPointerMove={move} onPointerCancel={()=>{pointer.current=null}} onPointerUp={end}/>
   <div className="volumeTools">
    <button aria-label="Nach links drehen" onClick={()=>turn(angle-Math.PI/4)}><RotateCcw size={17}/></button>
    <button onClick={()=>turn(0)}>Vorne</button>
    <button onClick={()=>turn(Math.PI)}>Hinten</button>
    <button aria-label="Nach rechts drehen" onClick={()=>turn(angle+Math.PI/4)}><RotateCw size={17}/></button>
   </div>
   <small>Zum Drehen wischen · Muskel antippen</small>
 </div>
}
