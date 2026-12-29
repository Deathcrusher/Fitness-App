import {homeTarget,weightOptions} from './dumbbells'
import { builtinPlans, parseSets, timedSeconds } from './plans'
import { MOVES, moveFor } from './figure/moves'
import { comebackFor, smartSuggestion } from './training'
import { isMaintenance } from './fitnessGoals'

/*
 * Satz-Protokoll pro Person und Übung.
 * log = { "rene::Rudern": [ { date, at, program, sets: [{ w, r, f? }] }, … ] }
 * f = Gefühl des Satzes: 1 leicht, 2 passt, 3 hart
 */
const LOG_KEY = 'fitflow-log-v1'

export function loadLog() {
  try {
    const value = JSON.parse(localStorage.getItem(LOG_KEY) || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch {
    return {}
  }
}

export function saveLog(log) {
  try {
    const encoded = JSON.stringify(log)
    if (localStorage.getItem(LOG_KEY) === encoded) return
    localStorage.setItem(LOG_KEY, encoded)
    window.dispatchEvent(new Event('fitflow-local-change'))
  } catch {
    /* Speicher voll oder gesperrt */
  }
}

/* "Knie heben – links" und "– rechts" zählen als eine Übung */
export const baseName = (name) => String(name || '').replace(/\s*[–-]\s*(links|rechts)\s*$/i, '').trim()
export const exKey = (owner, name) => `${owner}::${baseName(name)}`

export function entriesFor(log, owner, name) {
  // Both plans use different labels for the same two-handed row and overhead extension.
  // Read both histories without rewriting stored logs or conflating other variants.
  const key = baseName(name)
  const aliases = ['Rudern','Rudern mit Hanteln'].includes(key) ? ['Rudern','Rudern mit Hanteln'] : ['Trizepsstrecken', 'Überkopf-Trizepsstrecken']
  if (owner === 'rene' && aliases.includes(key)) {
    return aliases.flatMap(alias => log[exKey(owner, alias)] || [])
      .sort((a,b) => a.date.localeCompare(b.date) || (a.at || '').localeCompare(b.at || ''))
  }
  return log[exKey(owner, name)] || []
}

export function lastEntry(log, owner, name, excludeDate) {
  const list = entriesFor(log, owner, name)
  for (let i = list.length - 1; i >= 0; i--) if (list[i].date !== excludeDate) return list[i]
  return null
}

export function upsertEntry(log, owner, name, date, sets, program) {
  const key = exKey(owner, name)
  const list = (log[key] || []).filter((entry) => entry.date !== date)
  const clean = sets.filter(Boolean).map((s) => {
    const set = { w: Number(s.w) || 0, r: Number(s.r) || 0 }
    if ([1, 2, 3].includes(s.f)) set.f = s.f
    return set
  })
  if (!clean.length) return { ...log, [key]: list }
  list.push({ date, at: new Date().toISOString(), program, sets: clean })
  list.sort((a, b) => a.date.localeCompare(b.date))
  return { ...log, [key]: list }
}

/** Ist die Übung eine mit Sätzen und Wiederholungen (also protokollierbar)? */
export function isLoggable(step) {
  if (!step || !['lower', 'upper', 'core'].includes(step.type)) return false
  if (timedSeconds(step.reps) != null) return false
  return /\d/.test(String(step.reps))
}

/** Wird die Übung typischerweise mit Gewicht gemacht? */
export function usesWeight(step) {
  const key = moveFor(step)
  if (step?.gentle && (key === 'wallPushup' || key === 'chairSquat' || key === 'calfRaise')) return false
  if (key && MOVES[key]?.bell) return true
  return /hantel|curl|drück|rudern|seitheben|kettlebell|gewicht/i.test(`${step?.name} ${step?.detail}`)
}

export function targetRange(reps) {
  const per = parseSets(reps).per
  const range = per.match(/(\d+)\s*[-–]\s*(\d+)/)
  if (range) return [Number(range[1]), Number(range[2])]
  const single = per.match(/(\d+)/)
  return single ? [Number(single[1]), Number(single[1])] : [10, 10]
}

export const fmtKg = (w) => `${String(Math.round(w * 10) / 10).replace('.', ',')} kg`
export const fmtSet = (s) => (s.w > 0 ? `${fmtKg(s.w)} × ${s.r}` : `${s.r} Wdh.`)

export function bests(entries) {
  let maxW = 0
  let maxRAtMaxW = 0
  let maxR = 0
  for (const entry of entries) {
    for (const s of entry.sets) {
      if (s.w > maxW || (s.w === maxW && s.r > maxRAtMaxW)) {
        maxW = s.w
        maxRAtMaxW = s.r
      }
      if (s.r > maxR) maxR = s.r
    }
  }
  return { maxW, maxRAtMaxW, maxR, sessions: entries.length }
}

/** Neuer Rekord gegenüber allen früheren Einheiten? */
export function isRecord(previous, set) {
  if (!previous.length) return false
  const best = bests(previous)
  if (set.w > 0) return set.w > best.maxW || (set.w === best.maxW && set.r > best.maxRAtMaxW)
  return best.maxW === 0 && set.r > best.maxR
}

/** Steigerungsvorschlag: doppelte Progression plus Gefühl und Comeback nach Pausen */
export function suggestion(last, range, step, comeback = null, owner, options={}) {
  if(owner==='rene'&&(!step?.gentle||Number.isFinite(step.smartScale))){
    const target=homeTarget(last,range,weightOptions(options.dumbbells),options.required??parseSets(step?.reps).sets,comeback,step?.smartScale)
    if(step?.name==='Schulterdrücken' && target?.kind==='hold' && step.smartScale==null &&
      last.sets.length>=(options.required??3) && last.sets.every(s=>s?.w===target.w && s.r<range[0])) {
      const lighter=weightOptions(options.dumbbells).filter(w=>w<target.w).at(-1)
      if(lighter)return {...target,lighter:true,w:lighter,r:range[0],text:fmtKg(lighter)+' × '+range[0],
        note:'Zuletzt blieben alle Sätze unter dem Zielbereich. Starte leichter und prüfe die Technik.'}
    }
    if(target)return target
  }
  if (step?.gentle) return null // No automatic progression for this flexible starter program.
  if (isMaintenance(owner)) {
    if (!last?.sets?.length) return null
    if (comeback?.kind === 'restart') return smartSuggestion(last, range, step, comeback)
    const w = Math.max(0, ...last.sets.map(s => s.w || 0))
    const r = Math.max(1, Math.min(range[1], Math.max(...last.sets.map(s => s.r || 0))))
    return { kind: 'hold', w, r, text: w > 0 ? fmtKg(w) + ' halten' : r + ' Wdh. halten', note:'Kraft erhalten, sauber trainieren und bei Bedarf reduzieren. Keine Pflicht zur Steigerung.' }
  }
  return smartSuggestion(last, range, step, comeback)
}

/** Comeback-Status einer Übung (Pause erkannt?) */
export function comebackOf(log, owner, name, today) {
  return comebackFor(entriesFor(log, owner, name), today)
}

/** Startwerte für einen Satz */
export function draftFor({ log, owner, step, setIndex, today, sessionSets, options }) {
  const range = targetRange(step.reps)
  const prevThisSession = sessionSets?.[setIndex - 1]
  if (prevThisSession) return { w: prevThisSession.w, r: prevThisSession.r, f: prevThisSession.f }
  const last = lastEntry(log, owner, step.name, today)
  const sug = suggestion(last, range, step, comebackOf(log, owner, step.name, today), owner, options)
  if (owner==='rene'&&sug) return {w:sug.w,r:sug.r}
  if (Number.isFinite(step?.smartScale)) {
    const w = Math.max(0, ...(last?.sets || []).filter(Boolean).map(s => Number(s.w) || 0))
    return { w: Math.floor(w * step.smartScale * 2) / 2, r: range[0] }
  }
  if (sug) return { w: sug.w, r: sug.r }
  if (step?.gentle) return { w: 0, r: range[0] }
  if (last) {
    const s = last.sets[Math.min(setIndex, last.sets.length - 1)]
    return { w: s.w, r: s.r }
  }
  return { w: 0, r: range[0] }
}

export function volumeOf(sets) {
  return sets.reduce((n, s) => n + (s?.w || 0) * (s?.r || 0), 0)
}

/** Time estimates include warm-up, working sets, setup and transitions. */
export function workoutTimeParts(steps, pauseSeconds) {
  let fixed=0, work=0, sets=0
  const pause=Math.max(0,Number(pauseSeconds)||0)
  for(const step of steps) {
    const {sets:count,per}=parseSets(step.reps)
    const reps=String(per)
    const minutes=reps.match(/(\d+)\s*(?:[-–]\s*(\d+)\s*)?Min/i)
    const seconds=reps.match(/(\d+)\s*(?:[-–]\s*(\d+)\s*)?Sek/i)
    const midpoint=m=>m?(Number(m[1])+Number(m[2]||m[1]))/2:0
    const timed=minutes?midpoint(minutes)*60:seconds?midpoint(seconds):0
    const bilateral=/je (bein|seite|arm)|pro (bein|seite|arm)/i.test(reps)?2:1
    if(!['lower','upper','core'].includes(step.type)) {
      fixed+=count*(timed||Number(step.durationSec)||40)+10
      continue
    }
    const [lo,hi]=targetRange(reps)
    const execution=timed||Math.max(30,(lo+hi)/2*4.5)
    sets+=count
    work+=count*(execution*bilateral+(step.restSec || pause))+30
  }
  return {fixed,work,sets}
}

/** Personal calibration: median of comparable recent regular sessions.
 * Extreme or partial sessions are ignored; timer and transitions are estimates. */
export function estimateMinutes(steps, pauseSeconds, history=[], owner) {
  const parts=workoutTimeParts(steps,pauseSeconds)
  const base=builtinPlans[owner]
  const samples=history.filter(e=>e.programId===owner && !e.partial && Number.isInteger(e.dayIndex)
    && base?.days[e.dayIndex] && Number.isFinite(e.durationSec) && e.durationSec>=600
    && e.durationSec<=9000 && Number.isFinite(e.sets) && e.sets>=8)
    .sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,6)
    .map(e=>{
      const prior=workoutTimeParts(base.days[e.dayIndex].steps,60)
      return (e.durationSec-prior.fixed)/e.sets
    }).filter(x=>x>=70&&x<=270).sort((a,b)=>a-b)
  let seconds=parts.fixed+parts.work
  if(samples.length>=2 && parts.sets>0) {
    const middle=Math.floor(samples.length/2)
    const pace=samples.length%2?samples[middle]:(samples[middle-1]+samples[middle])/2
    const averagePause=steps.some(s=>s.restSec) ? steps.filter(s=>s.restSec).reduce((sum,s)=>sum+s.restSec*parseSets(s.reps).sets,0)/parts.sets : Number(pauseSeconds)||0
    const adjusted=Math.max(45,pace+averagePause-60)
    seconds=parts.fixed+Math.max(parts.work,parts.sets*adjusted)
  }
  return Math.max(5,Math.round(seconds/60/5)*5)
}
