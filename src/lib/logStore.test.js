import { describe, expect, it } from 'vitest'
import { builtinPlans } from './plans'
import {
  baseName, comebackOf, lastEntry, draftFor, estimateMinutes, isLoggable, isRecord, suggestion, targetRange, upsertEntry, volumeOf,
} from './logStore'

const rudern = { type: 'upper', name: 'Rudern', reps: '3 x 10', detail: 'Hanteln zum Körper ziehen.' }
const entry = (date, sets) => ({ date, at: '', program: 'René', sets })

describe('targetRange', () => {
  it('liest feste und Bereichs-Wiederholungen', () => {
    expect(targetRange('3 x 12')).toEqual([12, 12])
    expect(targetRange('3 x 10-12')).toEqual([10, 12])
    expect(targetRange('2-3 x 8 je Bein')).toEqual([8, 8])
  })
})

describe('suggestion (doppelte Progression)', () => {
  it('schlägt mehr Gewicht vor, wenn alle Sätze das Ziel erreichen', () => {
    const s = suggestion(entry('2026-10-20', [{ w: 10, r: 10 }, { w: 10, r: 10 }, { w: 10, r: 10 }]), [10, 10], rudern)
    expect(s).toMatchObject({ kind: 'up', w: 11, r: 10 })
  })
  it('steigert bei Beinübungen in 2-kg-Schritten', () => {
    const s = suggestion(entry('d', [{ w: 20, r: 12 }]), [12, 12], { type: 'lower' })
    expect(s.w).toBe(22)
  })
  it('hält das Gewicht, wenn ein Satz zu kurz war', () => {
    const s = suggestion(entry('d', [{ w: 10, r: 10 }, { w: 10, r: 8 }]), [10, 12], rudern)
    expect(s).toMatchObject({ kind: 'hold', w: 10 })
  })
  it('erhöht bei Körpergewicht die Wiederholungen', () => {
    const s = suggestion(entry('d', [{ w: 0, r: 15 }, { w: 0, r: 15 }]), [15, 15], { type: 'lower' })
    expect(s).toMatchObject({ kind: 'up', w: 0, r: 16 })
  })
  it('liefert nichts ohne frühere Einheit', () => {
    expect(suggestion(null, [10, 10], rudern)).toBeNull()
  })
})

describe('isRecord', () => {
  const previous = [entry('a', [{ w: 10, r: 10 }]), entry('b', [{ w: 12, r: 8 }])]
  it('erkennt schwereres Gewicht', () => expect(isRecord(previous, { w: 13, r: 5 })).toBe(true))
  it('erkennt mehr Wdh. beim Bestgewicht', () => expect(isRecord(previous, { w: 12, r: 9 })).toBe(true))
  it('ignoriert schwächere Sätze', () => expect(isRecord(previous, { w: 11, r: 12 })).toBe(false))
  it('zählt die erste Einheit nicht als Rekord', () => expect(isRecord([], { w: 50, r: 1 })).toBe(false))
})

describe('upsertEntry', () => {
  it('ersetzt den Eintrag vom selben Tag und sortiert nach Datum', () => {
    let log = upsertEntry({}, 'rene', 'Rudern', '2026-10-22', [{ w: 10, r: 10 }], 'René')
    log = upsertEntry(log, 'rene', 'Rudern', '2026-10-20', [{ w: 9, r: 10 }], 'René')
    log = upsertEntry(log, 'rene', 'Rudern', '2026-10-22', [{ w: 11, r: 10 }, null], 'René')
    expect(log['rene::Rudern'].map((e) => e.date)).toEqual(['2026-10-20', '2026-10-22'])
    expect(log['rene::Rudern'][1].sets).toEqual([{ w: 11, r: 10 }])
  })
  it('fasst links/rechts zu einer Übung zusammen', () => {
    expect(baseName('Knie heben – links')).toBe('Knie heben')
  })
})

describe('draftFor', () => {
  it('nimmt für frühere 10 kg die leichtere verfügbare Hantel', () => {
    const log = { 'rene::Rudern': [entry('2026-10-20', [{ w: 10, r: 10 }, { w: 10, r: 10 }])] }
    expect(draftFor({ log, owner: 'rene', step: rudern, setIndex: 0, today: '2026-10-22', sessionSets: [] })).toEqual({ w: 5, r: 10 })
  })
  it('übernimmt im selben Training den vorherigen Satz', () => {
    expect(draftFor({ log: {}, owner: 'rene', step: rudern, setIndex: 1, today: 'x', sessionSets: [{ w: 12, r: 9 }] })).toEqual({ w: 12, r: 9 })
  })
  it('startet ohne Verlauf mit der unteren Zielzahl', () => {
    expect(draftFor({ log: {}, owner: 'rene', step: { ...rudern, reps: '3 x 8-10' }, setIndex: 0, today: 'x' })).toEqual({ w: 0, r: 8 })
  })
})

describe('Hilfsfunktionen', () => {
  it('berechnet Volumen', () => expect(volumeOf([{ w: 10, r: 10 }, { w: 0, r: 20 }, null])).toBe(100))
  it('erkennt protokollierbare Übungen', () => {
    expect(isLoggable(rudern)).toBe(true)
    expect(isLoggable({ type: 'core', name: 'Plank', reps: '3 x 30-45 Sek' })).toBe(false)
    expect(isLoggable({ type: 'warmup', name: 'Marschieren', reps: '60 Sek' })).toBe(false)
  })
  it('uses recent personal duration while rejecting extreme and other-profile samples', () => {
    const steps=builtinPlans.rene.days[0].steps
    const history=[
      {programId:'rene',dayIndex:0,date:'2026-11-23',durationSec:4958,sets:22},
      {programId:'rene',dayIndex:1,date:'2026-11-25',durationSec:3038,sets:20},
      {programId:'rene',dayIndex:0,date:'2026-10-28',durationSec:24213,sets:17},
      {programId:'connie',dayIndex:0,date:'2026-11-26',durationSec:8000,sets:15},
    ]
    const personal=estimateMinutes(steps,60,history,'rene')
    expect(personal).toBeGreaterThan(estimateMinutes(steps,60))
    // Median pace of the two valid samples, scaled to the current Monday set count.
    expect(personal).toBe(85)
    expect(personal).toBe(estimateMinutes(steps,60,history.slice(0,2),'rene'))
    expect(estimateMinutes(steps,90,history,'rene')).toBeGreaterThan(personal)
  })
  it('schätzt eine plausible Trainingsdauer', () => {
    const steps = [{ type: 'warmup', reps: '60 Sek' }, { type: 'upper', reps: '3 x 10' }, { type: 'cardio', reps: '15–20 Min' }]
    const min = estimateMinutes(steps, 60)
    expect(min).toBeGreaterThanOrEqual(20)
    expect(min).toBeLessThanOrEqual(30)
  })
})

it('uses the Saturday overhead extension for both names without merging other exercises or profiles',()=>{
  const log={
    'rene::Trizepsstrecken':[entry('2026-11-22',[{w:8,r:10}])],
    'rene::Überkopf-Trizepsstrecken':[entry('2026-12-12',[{w:10,r:12}])],
    'connie::Trizepsstrecken':[entry('2026-12-13',[{w:4,r:10}])]
  }
  expect(comebackOf(log,'rene','Trizepsstrecken','2026-12-14')).toBeNull()
  expect(lastEntry(log,'rene','Trizepsstrecken').date).toBe('2026-12-12')
  expect(lastEntry(log,'rene','Trizepsdrücken')).toBeNull()
  expect(lastEntry(log,'connie','Überkopf-Trizepsstrecken')).toBeNull()
})

describe('Kurzhanteln zu Hause',()=>{
  const plan=(w,reps,feel=2)=>suggestion({sets:reps.map(r=>({w,r,f:feel}))},[8,12],rudern,null,'rene')
  it('erhöht nur Wiederholungen und nutzt den schwächsten Satz',()=>{
    for(const w of [5,16]){
      expect(plan(w,[12,12,12],1)).toMatchObject({kind:'up',w,r:13})
      expect(plan(w,[16,15,14])).toMatchObject({kind:'up',w,r:15})
      expect(plan(w,[15,15,15],3)).toMatchObject({kind:'hold',w,r:15})
      expect(plan(w,[12,12])).toMatchObject({kind:'hold',w,r:12})
      expect(plan(w,[30,30,30])).toMatchObject({kind:'hold',w,r:30})
    }
  })
  it('respektiert manuelle Satzzahl und zusätzliche Hanteln',()=>{
    const last={sets:[{w:7.5,r:10},{w:7.5,r:10}]}
    expect(suggestion(last,[8,12],rudern,null,'rene',{dumbbells:[16,7.5,5],required:2})).toMatchObject({w:7.5,r:11})
  })
  it('vermeidet nicht verfügbare Gewichte im Smart-Plan und nach Pausen',()=>{
    const log={'rene::Rudern':[entry('2026-10-20',[{w:16,r:12}])]}
    const args={log,owner:'rene',step:rudern,setIndex:0,today:'2026-11-22'}
    expect(draftFor(args).w).toBe(5)
    expect(draftFor({...args,today:'2026-10-22',step:{...rudern,gentle:true,smartScale:0.8}}).w).toBe(5)
    expect(log['rene::Rudern'][0].sets[0].w).toBe(16)
  })
})
