import React,{useEffect,useRef,useState} from 'react'
import {RotateCcw,RotateCw,X} from 'lucide-react'
import {createVolume,width,height} from '../lib/muscleVolume'
import {MUSCLES} from '../lib/muscles'

const palette=[[168,181,185],[133,207,191],[28,169,150],[239,163,62],[233,88,69]]
export default function MuscleVolume({levelOf,selected,onSelect,onFail,focus,value}){
 const ref=useRef(null),model=useRef(null),pointer=useRef(null)
 const [angle,turn]=useState(0)
 const [zone,zoom]=useState(0)
 const [moving,motion]=useState(false)
 const previous=useRef(focus)
 const cache=useRef({})
 useEffect(()=>{
   if(!focus||previous.current===focus)return
   previous.current=focus
   const rear=['back','triceps','glutes','hamstrings','calves','lowerback'].includes(focus.muscle)
   turn(rear?Math.PI:0)
   zoom(['glutes','hamstrings','quads','calves'].includes(focus.muscle)?2:1)
   ref.current?.closest('.volumeStage')?.scrollIntoView?.({block:'center'})
 },[focus])
 const scale=moving?1:2
 const degrees=(Math.round(angle*180/Math.PI)%360+360)%360
 useEffect(()=>{
   try{
     const ctx=ref.current.getContext('2d')
     if(!ctx)return onFail()
     cache.current[scale]??=createVolume(scale)
     model.current=cache.current[scale]
     const frame=ctx.createImageData(width*scale,height*scale)
     const colors=Object.fromEntries(Object.keys(MUSCLES).map(k=>[k,palette[levelOf(k)]]))
     model.current.draw(angle,frame.data,{...colors,base:[139,159,171]},selected)
     ctx.putImageData(frame,0,0)
   }catch{onFail()}
 },[angle,selected,levelOf,onFail,scale])
 function start(e){
   if(!e.isPrimary||e.button!==0)return
   e.currentTarget.setPointerCapture(e.pointerId)
   pointer.current={x:e.clientX,y:e.clientY,angle,id:e.pointerId}
 }
 function move(e){
   const p=pointer.current
   if(!p||p.id!==e.pointerId)return
   if(Math.hypot(e.clientX-p.x,e.clientY-p.y)>5)p.drag=true
   if(p.drag){motion(true);turn(p.angle+(e.clientX-p.x)*Math.PI/210)}
 }
 function end(e){
   const p=pointer.current
   if(!p||p.id!==e.pointerId)return
   pointer.current=null
   motion(false)
   if(p.drag)return
   const box=e.currentTarget.getBoundingClientRect()
   const x=(e.clientX-box.left)*width*scale/box.width,y=(e.clientY-box.top)*height*scale/box.height
   for(let r=0;r<=7*scale;r++)for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++){
     const hit=model.current?.hit(x+dx,y+dy)
     if(hit){onSelect(hit===selected?null:hit);return}
   }
   onSelect(null)
 }
 return <div className="volumeStage">
   <div className="volumeScene" data-zone={zone}>
   <div className="volumeOrbit" aria-hidden="true"><i style={{transform:'rotate('+degrees+'deg)'}}/></div>
   <span className="volumeBearing">{degrees}°</span>
   <canvas ref={ref} width={width*scale} height={height*scale} aria-label="3D-Muskelmodell. Mit Pfeiltasten drehen, Muskeln über die Liste auswählen." tabIndex={0}
    onKeyDown={e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();turn(angle+(e.key==='ArrowRight'?1:-1)*Math.PI/8)}}}
    onPointerDown={start} onPointerMove={move} onPointerCancel={()=>{pointer.current=null;motion(false)}} onPointerUp={end}/>
   </div>
   {selected&&<button className="volumePick" onClick={()=>onSelect(null)} aria-label="Auswahl aufheben"><i className={'hl'+levelOf(selected)}/>{MUSCLES[selected]} · {value} <X size={15}/></button>}
   <div className="volumeZones" role="group" aria-label="Bildausschnitt">
    {['Gesamt','Oberkörper','Beine'].map((name,i)=><button key={i} aria-pressed={zone===i} onClick={()=>zoom(i)}>{name}</button>)}
   </div>
   <div className="volumeTools">
    <button aria-label="Nach links drehen" onClick={()=>turn(angle-Math.PI/4)}><RotateCcw size={17}/></button>
    <button onClick={()=>turn(0)}>Vorne</button>
    <button onClick={()=>turn(Math.PI)}>Hinten</button>
    <button aria-label="Nach rechts drehen" onClick={()=>turn(angle+Math.PI/4)}><RotateCw size={17}/></button>
   </div>
   <small>Zum Drehen wischen · Muskel antippen</small>
 </div>
}
