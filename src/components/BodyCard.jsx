import React, { useState } from 'react'
import { Plus, Ruler, Trash2, X } from 'lucide-react'
import { BODY_FIELDS, changeOver, seriesOf } from '../lib/bodyStore'
import { fmtNum } from '../lib/training'
import { dateKey } from './ProgressCalendar'
import { shiftDate } from '../lib/nutrition'
import LineChart from './LineChart'

const fmtDate = (key, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(`${key}T12:00:00`).toLocaleDateString('de-DE', opts)

function BodyForm({ entries, onSave, onClose }) {
  const today = dateKey()
  const last = entries[entries.length - 1] || {}
  const existing = entries.find((e) => e.date === today)
  const [date, setDate] = useState(today)
  const [values, setValues] = useState(() => Object.fromEntries(
    Object.keys(BODY_FIELDS).map((k) => [k, existing?.[k] != null ? String(existing[k]).replace('.', ',') : '']),
  ))
  const set = (k, v) => setValues((prev) => ({ ...prev, [k]: v }))
  const anyValue = Object.values(values).some((v) => String(v).trim())

  return (
    <div className="modalOverlay sheetOverlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Körperwerte eintragen">
        <div className="sheetHead">
          <div>
            <h3>Körperwerte eintragen</h3>
            <p>Nur ausfüllen, was du gemessen hast.</p>
          </div>
          <button className="closeBtn" onClick={onClose} aria-label="Schließen"><X size={20} /></button>
        </div>
        <label className="field">
          <span>Datum</span>
          <input type="date" value={date} max={today} onChange={(e) => {
            const d = e.target.value
            setDate(d)
            const found = entries.find((x) => x.date === d)
            setValues(Object.fromEntries(Object.keys(BODY_FIELDS).map((k) => [k, found?.[k] != null ? String(found[k]).replace('.', ',') : ''])))
          }} />
        </label>
        <div className="bodyFields">
          {Object.entries(BODY_FIELDS).map(([k, f]) => (
            <label key={k} className="field">
              <span>{f.label}</span>
              <div className="unitInput">
                <input
                  inputMode="decimal"
                  value={values[k]}
                  placeholder={last[k] ? fmtNum(last[k]) : '–'}
                  onChange={(e) => set(k, e.target.value)}
                  aria-label={`${f.label} in ${f.unit}`}
                />
                <small>{f.unit}</small>
              </div>
            </label>
          ))}
        </div>
        <p className="setHint">Tipp: Gewicht morgens nüchtern messen, Umfänge immer an der gleichen Stelle – dann sind die Werte vergleichbar.</p>
        <button className="primaryAction block" disabled={!anyValue} onClick={() => onSave(date, values)}>Speichern</button>
      </div>
    </div>
  )
}

function WeightGoal({goal,entries,today,onSave}) {
  const [editing,setEditing]=useState(false)
  const weights=seriesOf(entries,'weight').filter(p=>p.date<=today)
  const recent=weights.filter(p=>p.date>=shiftDate(today,-6))
  const mean=recent.length ? recent.reduce((n,p)=>n+p.value,0)/recent.length : null
  const last=weights.at(-1)
  const waist=seriesOf(entries,'waist').filter(p=>p.date<=today)
  const change=changeOver(waist,30,today)
  return <section aria-label="Persönliches Gewichtsziel" style={{margin:'12px 0',padding:'12px 0',borderBlock:'1px solid #8884'}}>
    <p className="chartNote">{waist.length ? 'Bauchumfang '+fmtNum(waist.at(-1).value)+' cm'+(change?' · '+(change.diff>0?'+':'')+fmtNum(change.diff)+' cm seit '+fmtDate(change.since):'') : 'Optional kannst du den Bauchumfang unter „Eintragen“ mitverfolgen.'}</p>
    <strong>{goal.heightCm} cm · {last ? fmtNum(last.value)+' kg zuletzt' : 'Noch kein Gewicht'}</strong>
    <p className="chartNote">{recent.length>=2 ? '7-Tage-Mittel '+fmtNum(Math.round(mean*10)/10)+' kg ('+recent.length+' Messungen) · ' : ''}
      {goal.targetKg ? 'Wunschgewicht '+fmtNum(goal.targetKg)+' kg' : 'Kein Gewichtsziel'}</p>
    {editing ? <form data-update-lock="true" onSubmit={event=>{
      event.preventDefault()
      const fields=new FormData(event.currentTarget)
      onSave({heightCm:Number(fields.get('height')),targetKg:Number(fields.get('target'))||null})
      setEditing(false)
    }}>
      <label className="field">Größe in cm<input name="height" type="number" step="0.1" min="100" max="250" required defaultValue={goal.heightCm}/></label>
      <label className="field">Wunschgewicht in kg (optional)<input name="target" type="number" step="0.1" min="30" max="250" defaultValue={goal.targetKg||''}/></label>
      <button type="submit" className="ghostBtn">Speichern</button>
      <button type="button" className="ghostBtn" onClick={()=>setEditing(false)}>Abbrechen</button>
    </form> : <button type="button" className="ff3TextButton" onClick={()=>setEditing(true)}>Größe & Ziel ändern</button>}
  </section>
}

export default function BodyCard({ bodyGoal,onBodyGoal,entries = [], ownerName, onSave, onRemove, maintenance = false }) {
  const [open, setOpen] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const available = Object.keys(BODY_FIELDS).filter((k) => entries.some((e) => e[k] > 0))
  const [field, setField] = useState(maintenance ? 'waist' : 'weight')
  const active = available.includes(field) ? field : available[0]
  const f = BODY_FIELDS[active]
  const series = active ? seriesOf(entries, active) : []
  const today = dateKey()
  const change = changeOver(series, 30, today)
  const latest = series[series.length - 1]
  const list = [...entries].reverse().slice(0, showAll ? 30 : 4)

  return (
    <article className="bodyCard">
      <div className="chartHead bodyHead">
        <div>
          <h3><Ruler size={17} /> {maintenance ? 'Körperwerte & Wohlbefinden' : 'Körperwerte'}</h3>
          <p>{ownerName}{latest ? ` · zuletzt ${fmtDate(latest.date, { day: 'numeric', month: 'short' })}` : ''}</p>
        </div>
        <button className="ghostBtn" onClick={() => setOpen(true)}><Plus size={16} /> Eintragen</button>
      </div>

      {bodyGoal && <WeightGoal goal={bodyGoal} entries={entries} today={today} onSave={onBodyGoal}/>}
      {maintenance && <p className="chartNote">Gewicht und Umfänge sind freiwillig. Beobachte den längerfristigen Verlauf. Kurzfristige Schwankungen sind normal. Die Werte messen keinen direkten Muskel- oder Fettanteil.</p>}
      {available.length > 0 ? (
        <>
          {available.length > 1 && (
            <div className="segmented small scrollable" role="tablist" aria-label="Messwert">
              {available.map((k) => (
                <button key={k} role="tab" aria-selected={active === k} className={active === k ? 'active' : ''} onClick={() => setField(k)}>{BODY_FIELDS[k].short}</button>
              ))}
            </div>
          )}
          <div className="bodyNow">
            <strong className="num">{fmtNum(latest.value)}<small> {f.unit}</small></strong>
            {change && (
              <span className="bodyDelta">
                {change.diff > 0 ? '+' : change.diff < 0 ? '−' : '±'}{fmtNum(Math.abs(change.diff))} {f.unit} seit {fmtDate(change.since, { day: 'numeric', month: 'short' })}
              </span>
            )}
          </div>
          {series.length >= 2
            ? <LineChart key={active} data={series} unit={f.unit} label={`${f.label} im Verlauf`} captionOnSelect />
            : <p className="chartNote">Ab dem zweiten Eintrag siehst du hier den Verlauf.</p>}
          <ul className="bodyList">
            {list.map((e) => (
              <li key={e.date}>
                <span>{fmtDate(e.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                <span className="bodyVals">
                  {Object.entries(BODY_FIELDS).filter(([k]) => e[k]).map(([k, x]) => `${x.short} ${fmtNum(e[k])}`).join(' · ')}
                </span>
                <button className="iconAction sm" onClick={() => onRemove(e.date)} aria-label={`Eintrag vom ${fmtDate(e.date)} löschen`}><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
          {entries.length > 4 && (
            <button className="linkBtn" onClick={() => setShowAll((v) => !v)}>{showAll ? 'Weniger anzeigen' : `Alle ${entries.length} Einträge`}</button>
          )}
        </>
      ) : (
        <p className="chartNote">Wenn du möchtest, kannst du Körpergewicht oder Umfänge eintragen und deinen persönlichen Verlauf ansehen.</p>
      )}

      {open && (
        <BodyForm
          entries={entries}
          onClose={() => setOpen(false)}
          onSave={(date, values) => { onSave(date, values); setOpen(false) }}
        />
      )}
    </article>
  )
}
