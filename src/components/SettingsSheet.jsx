import React, { useRef, useState } from 'react'
import { Download, Minus, Plus, Upload, X } from 'lucide-react'
import { exportData } from '../lib/backup'
import { coachSupported, say } from '../lib/coach'
import { PLATE_CHOICES } from '../lib/storage'
import { weightOptions, homeWeights } from '../lib/dumbbells'
import { fmtNum } from '../lib/training'
import ReminderSection from './ReminderSection'
import CloudBackupSection from './CloudBackupSection'

const BARS = [[0, 'Keine'], [2, 'Kurzhantel 2 kg'], [2.5, 'Kurzhantel 2,5 kg'], [10, 'Langhantel 10 kg'], [20, 'Langhantel 20 kg']]

const THEMES = [['system', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']]

export default function SettingsSheet({ theme, onTheme, goal, onGoal, planActive, voiceOn, onVoice, gear, onGear, home, ownerName, version, onClose, children }) {
  const [kg,setKg]=useState('')
  const n=Number(kg.replace(',','.'))
  const valid=n>=0.1&&n<=500&&Number.isInteger(n*10)&&!gear?.dumbbells?.includes(n)
  const fileRef = useRef(null)
  const [status, setStatus] = useState(null)
  const [pending, setPending] = useState(null)

  function readFile(file) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result))
        if (parsed?.app !== 'FitFlow' || typeof parsed.data !== 'object') throw new Error('format')
        setPending(parsed)
        setStatus(null)
      } catch {
        setStatus('Diese Datei ist kein FitFlow-Backup.')
      }
    }
    reader.readAsText(file)
  }

  function restore() {
    try {
      for (const [key, value] of Object.entries(pending.data)) {
        if (key.startsWith('fitflow-') && typeof value === 'string') localStorage.setItem(key, value)
      }
      window.location.reload()
    } catch {
      setStatus('Wiederherstellen fehlgeschlagen – der Speicher des Browsers ist gesperrt.')
    }
  }

  const backupDate = pending ? new Date(pending.exportedAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : ''

  return (
    <div className="modalOverlay sheetOverlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Einstellungen">
        <div className="sheetHead">
          <h3>Einstellungen</h3>
          <button className="closeBtn" onClick={onClose} aria-label="Schließen"><X size={20} /></button>
        </div>

        <section className="setSection">
          <h4>Design</h4>
          <div className="segmented" role="radiogroup" aria-label="Design">
            {THEMES.map(([key, label]) => (
              <button key={key} role="radio" aria-checked={theme === key} className={theme === key ? 'active' : ''} onClick={() => onTheme(key)}>{label}</button>
            ))}
          </div>
        </section>

        <section className="setSection">
          <h4>Countdown-Ansage</h4>
          {coachSupported() ? (
            <div className="switchRow">
              <p>Zählt die letzten 5 Sekunden von Pausen und Zeitübungen laut mit.</p>
              <button role="switch" aria-checked={voiceOn} className={`switch${voiceOn ? ' on' : ''}`} onClick={() => onVoice(!voiceOn)} aria-label="Countdown-Ansage"><span /></button>
            </div>
          ) : (
            <p className="setHint">Dein Browser unterstützt keine Sprachausgabe.</p>
          )}
          {voiceOn && coachSupported() && (
            <button className="ghostBtn testVoice" onClick={() => say('Fünf. Vier. Drei. Zwei. Eins.', { interrupt: true })}>Probehören</button>
          )}
        </section>

        <section className="setSection">
          <h4>Wochenziel</h4>
          {planActive ? <p className="setHint">{goal} {goal===1?'Einheit':'Einheiten'} pro Woche · Unter „Training“ über „Plan ändern“ anpassen.</p> : <div className="goalRow">
            <button className="roundBtn" onClick={() => onGoal(Math.max(1, goal - 1))} disabled={goal <= 1} aria-label="Weniger Trainings"><Minus size={18} /></button>
            <p><strong className="num">{goal}</strong> {goal === 1 ? 'Training' : 'Trainings'} pro Woche</p>
            <button className="roundBtn" onClick={() => onGoal(Math.min(7, goal + 1))} disabled={goal >= 7} aria-label="Mehr Trainings"><Plus size={18} /></button>
          </div>}
        </section>

        <ReminderSection name={ownerName} goal={goal} />

        {gear && home ? (
          <section className="setSection">
            <h4>Meine Kurzhanteln</h4>
            <p className="setHint">Gewicht pro Hantel inklusive Stange. Zum Entfernen antippen. Änderungen gelten auf diesem Gerät.</p>
            <div className="homeWeights">
              {gear.dumbbells.map(w=><button key={w} type="button" disabled={gear.dumbbells.length===1} aria-label={fmtNum(w)+' kg entfernen'} onClick={()=>onGear({...gear,dumbbells:gear.dumbbells.filter(v=>v!==w)})}>{fmtNum(w)} kg ×</button>)}
            </div>
            <div className="homeWeights">
              <input aria-label="Neue Kurzhantel in kg" placeholder="kg" inputMode="decimal" value={kg} onChange={e=>setKg(e.target.value)}/>
              <button type="button" disabled={!valid} onClick={()=>{onGear({...gear,dumbbells:weightOptions([...gear.dumbbells,n])});setKg('')}}>Hinzufügen</button>
              <button type="button" onClick={()=>onGear({...gear,dumbbells:homeWeights})}>Standard</button>
            </div>
          </section>
        ) : gear && (
          <section className="setSection">
            <h4>Hanteln &amp; Scheiben</h4>
            <div className="switchRow">
              <p>Zeigt beim Eintragen, welche Scheiben pro Seite auf die Stange müssen.</p>
              <button role="switch" aria-checked={gear.show} className={`switch${gear.show ? ' on' : ''}`} onClick={() => onGear({ ...gear, show: !gear.show })} aria-label="Scheibenrechner"><span /></button>
            </div>
            {gear.show && (
              <>
                <label className="field compactField">
                  <span>Stange</span>
                  <select value={gear.bar} onChange={(e) => onGear({ ...gear, bar: Number(e.target.value) })}>
                    {BARS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                    {!BARS.some(([v]) => v === gear.bar) && <option value={gear.bar}>{fmtNum(gear.bar)} kg</option>}
                  </select>
                </label>
                <p className="setHint">Vorhandene Scheiben (antippen zum An-/Abwählen):</p>
                <div className="plateChoices">
                  {PLATE_CHOICES.map((p) => {
                    const on = gear.plates.includes(p)
                    return (
                      <button
                        key={p}
                        type="button"
                        aria-pressed={on}
                        className={on ? 'active' : ''}
                        onClick={() => onGear({ ...gear, plates: on ? gear.plates.filter((x) => x !== p) : [...gear.plates, p].sort((a, b) => b - a) })}
                      >
                        {fmtNum(p)}
                      </button>
                    )
                  })}
                </div>
              </>
            )}
          </section>
        )}

        {children}

        <CloudBackupSection />

        <section className="setSection">
          <h4>Daten sichern</h4>
          <p className="setHint">FitFlow speichert weiterhin lokal. Wenn du angemeldet bist, werden neue Daten zusätzlich in deiner privaten Cloud gesichert. Mit diesem JSON-Backup hast du eine unabhängige Sicherheitskopie.</p>
          <div className="setActions">
            <button className="ghostBtn" onClick={() => exportData(version)}><Download size={17} /> Backup speichern</button>
            <button className="ghostBtn" onClick={() => fileRef.current?.click()}><Upload size={17} /> Backup laden</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => readFile(e.target.files?.[0])} />
          </div>
          {pending && (
            <div className="restoreBox">
              <p>Backup vom {backupDate} laden? Die aktuellen Daten auf diesem Gerät werden ersetzt.</p>
              <div className="setActions">
                <button className="ghostBtn" onClick={() => setPending(null)}>Abbrechen</button>
                <button className="primaryAction" onClick={restore}>Wiederherstellen</button>
              </div>
            </div>
          )}
          {status && <p className="setError" role="alert">{status}</p>}
        </section>

        <p className="setVersion">FitFlow {version}</p>
      </div>
    </div>
  )
}
