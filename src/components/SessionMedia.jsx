import React, { useState } from 'react'
import { Hand } from 'lucide-react'
import ExerciseFigure, { animationFor, FigureFrame, MOVES } from './ExerciseFigure'
import ExerciseDemo from './ExerciseDemo'
import { exerciseVideoFor, prefersVideo } from '../lib/exerciseVideos'

// The front-facing photos show opposite legs in the two profile sets.
function photoStyle(step,person,focus){
  const original=step.name.startsWith('Knie heben') ? 'rene' : 'connie'
  const mirror=/^(Knie heben|Ferse zum Po) [–-] (links|rechts)$/i.test(step.name) &&
    (step.name.endsWith('links') === (person===original))
  return {objectPosition:focus,transform:mirror?'scaleX(-1)':undefined}
}

function Poses({step, single=false}){
  const move=animationFor(step)
  if(!move)return <p className="setHint">{step.detail||step.name}</p>
  const first=MOVES[move].keys[0]
  const end=first.dur+(first.hold||0)
  const oneSide=['highKneesOne','buttKicksOne'].includes(move)
  const frames=oneSide?[end,0]:[0,end]
  if(single)return <FigureFrame guide moveKey={move} time={frames[1]} showCue={false} label={step.name}/>
  return <div className="ffPosePair">
    {frames.map((time,i)=><div key={i}>
      <FigureFrame guide moveKey={move} time={time} showCue={false} label={step.name+(i?' · Ende':' · Start')}/>
      <b>{i?'Ende':'Start'}</b>
    </div>)}
  </div>
}

export function ExercisePreview({step,image,person}){
  const [failed,fail]=useState(null)
  if(step.gripCue)return <span className="ovThumb"><Hand aria-hidden="true"/></span>
  if(image&&image!==failed)return <img src={image} alt="" style={photoStyle(step,person)} onError={()=>fail(image)} loading="lazy" decoding="async"/>
  return <span className="ovThumb"><Poses step={step} single/></span>
}

export default function SessionMedia(props) {
  if (props.step.gripCue) return props.phase === 'work' ? (
    <div className="ffLiveMedia">
      <Hand size={32} aria-hidden="true" />
      <strong>{props.step.gripCue}</strong>
      <p className="exerciseText">{props.step.detail}</p>
      <small>Beide Hände trainieren. Die niedrigere Wiederholungszahl eintragen.</small>
    </div>
  ) : null
  return <SessionMediaContent key={props.stepKey} {...props}/>
}
function SessionMediaContent({phase,step,stepKey,imageMode,onImageMode,image,imageFocus,guide,hasAnim,badge,person}){
  const video=exerciseVideoFor(step)
  const [videoMode,setVideoMode]=useState(()=>prefersVideo(step))
  const [broken,mark]=useState({})
  const photo=image&&!broken[image]
  const pair=guide&&!broken[guide]
  const modes=[...(hasAnim?[['anim','Animation']]:[]),...(video?[['video','Video']]:[]),
    ...(pair||hasAnim?[['guide','Start / Ende']]:[]),...(photo?[['photo','Foto']]:[])]
  const active=phase==='rest'?(photo?'photo':'still'):video&&videoMode?'video':
    modes.some(([key])=>key===imageMode)?imageMode:modes[0]?.[0]
  function choose(mode){setVideoMode(mode==='video');if(mode!=='video')onImageMode(mode)}
  const useGuide=active==='guide'&&pair
  const src=useGuide?guide:image
  return <div className={'ffLiveMedia'+(/^(Knie heben|Ferse zum Po) [–-] links$/i.test(step.name)?' ffLeftSide':'')}>
    {active==='video'?<ExerciseDemo key={stepKey} step={step}/>:<div className={'sessionImageWrap'+(phase==='rest'?' resting':'')}>
      {active==='anim'?<ExerciseFigure key={stepKey} step={step} label={step.name+': Bewegungsablauf'}/>:
        active==='photo'||useGuide?<img className={useGuide?'guideImage':''} src={src}
          alt={step.name+(useGuide?': Start- und Endposition':' Foto')}
          style={useGuide?{objectPosition:'center center'}:photoStyle(step,person,imageFocus)}
          onError={()=>mark(old=>({...old,[src]:true}))} loading="lazy" decoding="async"/>:
        <Poses step={step} single={active==='still'}/>}
      {useGuide&&<><span className="guidePosition start">Start</span><span className="guidePosition end">Ende</span></>}
      {badge&&<div className="phaseBadge">{badge}</div>}
    </div>}
    {phase==='work'&&modes.length>1&&<div className="ffLiveMediaTabs" role="group" aria-label="Übungsdarstellung">{modes.map(([key,label])=><button key={key} type="button" aria-pressed={active===key} className={active===key?'active':''} onClick={()=>choose(key)}>{label}</button>)}</div>}
  </div>
}
