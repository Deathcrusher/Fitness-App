import React, { useMemo, useState } from 'react'
import { insights, readSoreness, statuses, exercises } from '../lib/muscleInsights'
import MuscleVolume from './MuscleVolume'
import { shiftDate } from '../lib/nutrition'
import { MUSCLES, heatLevel, muscleSetsFor } from '../lib/muscles'
import { dateKey } from './ProgressCalendar'
import { fmtNum } from '../lib/training'

const RANGES = {
  today: { label: 'Heute', days: 1, weeks: 1 },
  week: { label: '7 Tage', days: 7, weeks: 1 },
  month: { label: '4 Wochen', days: 28, weeks: 4 },
}

// One half of each muscle is drawn in a 120 × 252 coordinate system.
function Body({ side, levelOf, selected, onSelect }) {
  const pair = d => <><path d={d}/><path transform="translate(120 0) scale(-1 1)" d={d}/></>
  function part(m, d) {
    return <g className={`mmPart hl${levelOf(m)}${selected === m ? ' sel' : ''}`}
      role="button" tabIndex={0} aria-label={MUSCLES[m]} aria-pressed={selected === m}
      onClick={() => onSelect(m)}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(m) }
      }}>{pair(d)}</g>
  }

  return <>
    <g className="mmNeutral">
      <path d="M60 4 Q46 4 48 20 L50 27 L55 33 Q60 36 65 33 L70 27 L72 20 Q74 4 60 4Z"/>
      {pair('M53 29 L53 36 L34 44 L37 74 L43 96 L38 120 L41 134 L60 145 L60 31Z')}
      {pair('M33 46 L22 57 L18 84 L7 119 L3 126 L3 134 L6 130 L7 141 L12 138 L15 121 L28 90 L37 65Z')}
      {pair('M39 118 Q30 135 40 177 L40 188 Q35 202 43 232 L36 243 Q34 249 49 247 L52 239 L50 231 L55 193 L54 182 L60 139Z')}
    </g>
    {part('shoulders','M40 43 Q22 40 21 65 Q31 61 34 56Z')}
    {part('forearms','M18 86 Q12 90 8 119 L15 121 Q24 103 26 91Z M27 94 L18 114 Q26 106 27 94Z')}
    {side==='front' ? <>
      {part('chest','M59 46 Q47 42 40 45 L34 57 Q33 65 43 69 Q53 73 59 66Z')}
      {part('biceps','M32 59 Q21 63 18 84 L25 89 Q34 79 32 59Z M32 72 L28 88 L34 77Z')}
      {part('abs','M59 72 L52 73 L51 83 L59 82Z M59 83 L51 84 L51 94 L59 93Z M59 94 L51 95 L51 105 L59 104Z M59 105 L51 106 Q53 119 59 124Z')}
      {part('obliques','M36 67 L50 73 L49 87 L40 80Z M41 83 L49 89 L50 106 L41 99Z M41 101 L50 108 L54 119 L39 112Z')}
      {part('quads','M39 116 Q31 132 40 172 L44 164 Q41 144 39 116Z M41 117 Q53 139 48 173 Q43 159 41 117Z M43 119 L58 132 L55 160 L50 172 Q54 141 43 119Z M54 162 Q46 174 51 178 Q56 178 54 162Z')}
      {part('calves','M40 188 Q36 206 44 229 L46 227 L43 191Z M48 190 L54 186 Q56 201 49 222Z')}
    </> : <>
      {part('back','M59 37 L40 44 L59 63Z M59 65 L40 46 L34 59 L40 70 L59 83Z M35 65 Q39 77 44 96 L53 100 L58 85 L40 72Z')}
      {part('lowerback','M59 89 L54 102 L43 98 L39 114 L53 111 L59 118Z')}
      {part('triceps','M33 58 Q20 63 18 84 L24 87 L28 69 L27 86 Q35 77 33 58Z')}
      {part('glutes','M59 120 Q52 108 39 117 L36 134 Q42 144 59 138Z')}
      {part('hamstrings','M36 137 Q33 154 42 178 L46 144Z M47 143 L44 162 L47 174 L54 143Z M56 141 L49 172 L53 180 Q57 166 59 140Z')}
      {part('calves','M43 184 Q33 199 44 217 L47 207Z M49 185 Q58 195 52 207 L47 217 L48 199Z')}
    </>}
  </>
}

export default function MuscleMap({ history, log, owner, ownerName, ownerOf }) {
  const [range, setRange] = useState('week')
  const [focus,focusOn]=useState(null)
  const [selected, setSelected] = useState(null)
  const preference='muscle-view-'+owner
  const [mode,setMode]=useState(()=>{try{return localStorage.getItem(preference)==='3D'?'3D':'2D'}catch{return '2D'}})
  const [failed,setFailed]=useState(false)
  function choose(value){
    setMode(value)
    setFailed(false)
    try{localStorage.setItem(preference,value)}catch{ /* Session only */ }
  }
  const r = RANGES[range]
  const daily = range === 'today'
  const unit = daily ? 'Sätze heute' : 'Sätze pro Woche'

  const [offset, rewind]=useState(0)
  const [recovery,showRecovery]=useState(false)
  const today=dateKey()
  const end=shiftDate(today,-offset*7)
  const fromKey=shiftDate(end,1-r.days)
  const [feedback,report]=useState(()=>({owner,date:today,groups:readSoreness(owner,today)}))
  const sore=useMemo(()=>offset||feedback.date!==today||feedback.owner!==owner?{}:feedback.groups,[feedback,today,owner,offset])
  const [offline,storageError]=useState(false)
  function toggleSore(){
    const groups={...sore,[selected]:!sore[selected]}
    report({date:today,owner,groups})
    try{localStorage.setItem('muscle-feedback-'+owner,JSON.stringify({date:today,groups}));storageError(false)}
    catch{storageError(true)}
  }
  const sets=useMemo(()=>muscleSetsFor({history,log,owner,ownerOf,from:fromKey,to:shiftDate(end,1)}),[history,log,owner,ownerOf,fromKey,end])
  const stats=useMemo(()=>insights({history,log,owner,ownerOf,from:fromKey,end,sore}),[history,log,owner,ownerOf,fromKey,end,sore])
  const detail=stats[selected]
  const short=d=>d.slice(5).split('-').reverse().join('.')+'.'
  const perWeek = (m) => (sets[m] || 0) / r.weeks
  const levelOf = (m) => recovery?stats[m].level:heatLevel(perWeek(m))
  const rows = Object.keys(MUSCLES).map((m) => ({ m, v: perWeek(m) })).sort((a, b) => b.v - a.v)
  const any = rows.some((x) => x.v > 0)

  const max = Math.max(10, ...rows.map((x) => x.v))
  const sel = selected && { name: MUSCLES[selected], v: perWeek(selected) }
  const currentSessions = history.filter(entry => entry.date >= fromKey && entry.date <= end && ownerOf(entry) === owner)
  const previous = useMemo(() => muscleSetsFor({
    history, log, owner, ownerOf, from: shiftDate(fromKey,-r.days), to: fromKey
  }), [history, log, owner, ownerOf, fromKey, r.days])
  const setLabel = sel && `${fmtNum(sel.v)} ${fmtNum(sel.v)==='1'?'Satz':'Sätze'}${range==='month'?'/Woche':''}`
  const change = sel && (sel.v - (previous[selected] || 0) / r.weeks)
  const partialSessions = currentSessions.filter(entry => entry.partial)

  return (
    <article className="muscleCard">
      <div className="chartHead">
        <div>
          <h3>Muskel-Heatmap</h3>
          <p>{ownerName} · {daily ? unit : range === 'week' ? 'Sätze in 7 Tagen' : 'Ø Sätze pro Woche (4 Wochen)'}</p>
        </div>
      </div>
      <div className="segmented small" style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))"}} role="tablist" aria-label="Zeitraum">
        {Object.entries(RANGES).map(([key, item]) => (
          <button key={key} role="tab" aria-selected={range === key} className={range === key ? 'active' : ''} onClick={() => { if(key==="today") rewind(0); setRange(key) }}>{item.label}</button>
        ))}
      </div>

      <div className="atlasModes" role="group" aria-label="Farbskala">
        {['Belastung','Regeneration'].map((v,i)=><button key={v} aria-pressed={recovery===!!i} onClick={()=>showRecovery(!!i)}>{v}</button>)}
      </div>
      {recovery&&<details className="atlasNote"><summary>Schätzung zum {short(end)} · Wie funktioniert das?</summary>
       Heute belastet, danach 2 Kalendertage ab Training als Richtwert. Ab 6 gewichteten Sätzen am letzten Trainingstag und bei einem als hart markierten Satz kommt jeweils ein Tag dazu. Ab 7 Tagen gilt die Belastung als länger her. Muskelkater hat Vorrang. Das ist keine Messung deiner Trainingsbereitschaft.</details>}
      {partialSessions.length > 0 && (
        <p className="mmPartialNote">Hinweis: {partialSessions.length === 1 ? 'Ein nachgetragenes Training ist' : `${partialSessions.length} nachgetragene Trainings sind`} nur teilweise dokumentiert. Die Heatmap zählt nur eindeutig erfasste Sätze und kann die tatsächliche Belastung deshalb unterschätzen.</p>
      )}

      <div className="muscleLayout">
      <div className="muscleAtlas">
      <div className="segmented small volumeSwitch" role="group" aria-label="Körperansicht">
        {['2D','3D'].map(v=><button key={v} type="button" aria-pressed={mode===v} className={mode===v?'active':''} onClick={()=>choose(v)}>{v}</button>)}
      </div>
      {failed&&<p role="status">3D ist gerade nicht verfügbar. Du siehst die 2D-Ansicht.</p>}
      {mode==='3D'?<MuscleVolume focus={focus} value={recovery&&detail?statuses[detail.level]:setLabel} levelOf={levelOf} selected={selected} onSelect={setSelected} onFail={()=>{choose('2D');setFailed(true)}}/>:
      <div className="muscleFigures">
        <figure>
          <svg viewBox="0 0 120 252" role="group" aria-label="Vorderseite"><Body side="front" levelOf={levelOf} selected={selected} onSelect={setSelected} /></svg>
          <figcaption>Vorne</figcaption>
        </figure>
        <figure>
          <svg viewBox="0 0 120 252" role="group" aria-label="Rückseite"><Body side="back" levelOf={levelOf} selected={selected} onSelect={setSelected} /></svg>
          <figcaption>Hinten</figcaption>
        </figure>
      </div>}

      {!daily && <div className="atlasTime">
       <div><b>{short(fromKey)} – {short(end)}{end.slice(0,4)}</b><button disabled={!offset} onClick={()=>rewind(0)}>{offset?'Zu heute':'Heute'}</button></div>
       <input aria-label="Zeitreise" aria-valuetext={offset?'Vor '+offset+' Wochen':'Heute'} type="range" min="0" max="12" value={12-offset} onChange={e=>rewind(12-Number(e.target.value))}/>
      </div>}
      <div className="heatScale" aria-label={recovery?'Geschätzte Regeneration':'Gewichtete '+unit}>
        {(recovery?['Unklar','≥ 7 Tage','Erholt*','Erholt sich','Frisch']:['0','< 3','3–<6','6–<10','10+']).map((label,i)=><span key={label}><i className={'hl'+i}/>{label}</span>)}
      </div>
      {recovery&&<small className="atlasHint">* Geschätzt · Stand am {short(end)}</small>}
      <div className="muscleReadout"  aria-live="polite">
        {sel ? <><strong>{sel.name} · {setLabel}</strong>
          <small>{Object.keys(previous).length ? (change>0?'+':'')+fmtNum(change)+(daily?' gegenüber gestern':' gegenüber den vorigen '+(range==='week'?'7 Tagen':'4 Wochen')) : 'Keine Vergleichsdaten'}</small></>
          : <><strong>{rows.filter(x=>x.v>0).length} von {rows.length} Muskelgruppen</strong><small>Muskel für Details auswählen</small></>}
      </div>
      {detail&&<section className="atlasDetail">
        <b><i className={'hl'+detail.level}/>{statuses[detail.level]} · Schätzung</b>
        <span>Zuletzt belastet <strong>{detail.date?detail.date.split('-').reverse().join('.'):'Unbekannt'}</strong></span>
        {detail.kg>0&&<span>Anteiliges Volumen <strong>{fmtNum(detail.kg)} kg</strong></span>}
        {detail.kg>0&&<small>Gewicht × Wiederholungen im Zeitraum, anteilig aus zugeordneten Satzlogs.</small>}
        <span>Übung für daheim <strong>{exercises[selected]}</strong></span>
        {!offset&&<button aria-pressed={!!sore[selected]} onClick={toggleSore}>{sore[selected]?'✓ Muskelkater heute · entfernen':'+ Muskelkater heute melden'}</button>}
        {!offset&&<small>{offline?'Speichern fehlgeschlagen. Nur hier sichtbar.':'Gilt heute auf diesem Gerät für die Schätzung und neue adaptive Wochenpläne.'}</small>}
      </section>}
      </div>
      {any || recovery || mode==='3D' ? (
        <div>
          <ul className="muscleList">
            {rows.map(({ m, v }) => (
              <li key={m} className={selected === m ? 'sel' : ''}>
                <button aria-pressed={selected===m} onClick={() => {setSelected(m);if(mode==="3D")focusOn({muscle:m})}}>
                  <span>{MUSCLES[m]}</span>
                  <i className="muscleBar"><b className={`hl${levelOf(m)}`} style={{ minWidth:0, width: recovery?'100%':`${Math.min(100, (v / max) * 100)}%` }} /></i>
                  <strong className="num">{fmtNum(v)}</strong>
                </button>
              </li>
            ))}
          </ul>
          {recovery&&<p className="chartNote">Farbe = geschätzte Erholung · Zahl = {unit}</p>}
          <p className="chartNote">Sätze zählen für Hauptmuskeln voll und für mitarbeitende Muskeln anteilig.</p>
        </div>
      ) : <p className="chartNote">{daily?'Heute sind noch keine Kraftsätze gespeichert.':'Keine Kraftsätze in diesem Zeitraum.'}</p>}
      </div>
      {any&&<section className="atlasBalance">
       <h4>Muskelbalance</h4>
       <small>Gewichtete {unit} · Gleiche Werte sind kein Trainingsziel.</small>
       {[['chest','back'],['biceps','triceps'],['quads','hamstrings'],['Oberkörper','Unterkörper']].map(([a,b],i)=>{
         const sum=keys=>keys.reduce((n,k)=>n+perWeek(k),0)
         const x=i===3?sum(['chest','back','shoulders','biceps','triceps','forearms']):perWeek(a)
         const y=i===3?sum(['quads','hamstrings','glutes','calves']):perWeek(b)
         return <div key={a}><span>{MUSCLES[a]||a} <b>{fmtNum(x)}</b></span><span><b>{fmtNum(y)}</b> {MUSCLES[b]||b}</span>
          <div>{x+y>0&&<><i style={{flex:x}}/><i style={{flex:y}}/></>}</div></div>
       })}
       {rows.some(x=>!x.v)&&<p>Ohne erfasste Sätze im Zeitraum · {rows.filter(x=>!x.v).map(x=>MUSCLES[x.m]).join(', ')}</p>}
      </section>}
    </article>
  )
}
