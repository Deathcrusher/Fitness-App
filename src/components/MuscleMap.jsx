import React, { useMemo, useState } from 'react'
import MuscleVolume from './MuscleVolume'
import { shiftDate } from '../lib/nutrition'
import { MUSCLES, heatLevel, muscleSetsFor } from '../lib/muscles'
import { dateKey } from './ProgressCalendar'
import { fmtNum } from '../lib/training'

const RANGES = {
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

  const sets = useMemo(() => {
    const to = new Date()
    to.setDate(to.getDate() + 1)
    const from = new Date()
    from.setDate(from.getDate() - r.days + 1)
    return muscleSetsFor({ history, log, owner, ownerOf, from: dateKey(from), to: dateKey(to) })
  }, [history, log, owner, ownerOf, r.days])

  const perWeek = (m) => (sets[m] || 0) / r.weeks
  const levelOf = (m) => heatLevel(perWeek(m))
  const rows = Object.keys(MUSCLES).map((m) => ({ m, v: perWeek(m) })).sort((a, b) => b.v - a.v)
  const any = rows.some((x) => x.v > 0)

  const max = Math.max(10, ...rows.map((x) => x.v))
  const sel = selected && { name: MUSCLES[selected], v: perWeek(selected) }
  const fromDate = new Date()
  fromDate.setDate(fromDate.getDate() - r.days + 1)
  const fromKey = dateKey(fromDate)
  const currentSessions = history.filter(entry => entry.date >= fromKey && entry.date <= dateKey(new Date()) && ownerOf(entry) === owner)
  const previous = useMemo(() => muscleSetsFor({
    history, log, owner, ownerOf, from: shiftDate(fromKey,-r.days), to: fromKey
  }), [history, log, owner, ownerOf, fromKey, r.days])
  const setLabel = sel && `${fmtNum(sel.v)} ${fmtNum(sel.v)==='1'?'Satz':'Sätze'}${range==='week'?'':'/Woche'}`
  const change = sel && (sel.v - (previous[selected] || 0) / r.weeks)
  const partialSessions = currentSessions.filter(entry => entry.partial)

  return (
    <article className="muscleCard">
      <div className="chartHead">
        <div>
          <h3>Muskel-Heatmap</h3>
          <p>{ownerName} · {range === 'week' ? 'Sätze der letzten 7 Tage' : 'Ø Sätze pro Woche (4 Wochen)'}</p>
        </div>
      </div>
      <div className="segmented small" role="tablist" aria-label="Zeitraum">
        {Object.entries(RANGES).map(([key, item]) => (
          <button key={key} role="tab" aria-selected={range === key} className={range === key ? 'active' : ''} onClick={() => setRange(key)}>{item.label}</button>
        ))}
      </div>

      {partialSessions.length > 0 && (
        <p className="mmPartialNote">Hinweis: {partialSessions.length === 1 ? 'Ein nachgetragenes Training ist' : `${partialSessions.length} nachgetragene Trainings sind`} nur teilweise dokumentiert. Die Heatmap zählt nur eindeutig erfasste Sätze und kann die tatsächliche Belastung deshalb unterschätzen.</p>
      )}

      <div className="muscleLayout">
      <div className="muscleAtlas">
      <div className="segmented small volumeSwitch" role="group" aria-label="Körperansicht">
        {['2D','3D'].map(v=><button key={v} type="button" aria-pressed={mode===v} className={mode===v?'active':''} onClick={()=>choose(v)}>{v}</button>)}
      </div>
      {failed&&<p role="status">3D ist gerade nicht verfügbar. Du siehst die 2D-Ansicht.</p>}
      {mode==='3D'?<MuscleVolume focus={focus} value={setLabel} levelOf={levelOf} selected={selected} onSelect={setSelected} onFail={()=>{choose('2D');setFailed(true)}}/>:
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

      <div className="heatScale" aria-label="Gewichtete Sätze pro Woche">
        {['0','< 3','3–<6','6–<10','10+'].map((label,i)=><span key={label}><i className={'hl'+i}/>{label}</span>)}
      </div>
      <div className="muscleReadout" aria-live="polite">
        {sel ? <><strong>{sel.name} · {setLabel}</strong>
          <small>{Object.keys(previous).length ? (change>0?'+':'')+fmtNum(change)+' gegenüber den vorigen '+(range==='week'?'7 Tagen':'4 Wochen') : 'Keine Vergleichsdaten'}</small></>
          : <><strong>{rows.filter(x=>x.v>0).length} von {rows.length} Muskelgruppen</strong><small>Muskel für Details auswählen</small></>}
      </div>
      </div>
      {any || mode==='3D' ? (
        <div>
          <ul className="muscleList">
            {rows.map(({ m, v }) => (
              <li key={m} className={selected === m ? 'sel' : ''}>
                <button aria-pressed={selected===m} onClick={() => {setSelected(m);if(mode==="3D")focusOn({muscle:m})}}>
                  <span>{MUSCLES[m]}</span>
                  <i className="muscleBar"><b className={`hl${heatLevel(v)}`} style={{ minWidth:0, width: `${Math.min(100, (v / max) * 100)}%` }} /></i>
                  <strong className="num">{fmtNum(v)}</strong>
                </button>
              </li>
            ))}
          </ul>
          <p className="chartNote">Sätze zählen für Hauptmuskeln voll und für mitarbeitende Muskeln anteilig. Die Farbe zeigt die Sätze pro Woche.</p>
        </div>
      ) : <p className="chartNote">Noch keine Muskelsätze erfasst. Nach dem ersten Krafttraining siehst du hier deine Verteilung.</p>}
      </div>
    </article>
  )
}
