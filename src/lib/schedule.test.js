import { describe, expect, it } from 'vitest'
import { nextDueDay } from './schedule'

describe('nextDueDay', () => {
  const h = [
    { programId: 'rene', dayIndex: 0 },
    { programId: 'connie', dayIndex: 2 },
    { programId: 'rene', dayIndex: 1 },
  ]
  it('nimmt den Tag nach dem letzten Training dieses Programms', () => expect(nextDueDay(h, 'rene', 3)).toBe(2))
  it('beginnt nach dem letzten Tag wieder von vorn', () => expect(nextDueDay(h, 'connie', 3)).toBe(0))
  it('setzt nach einem Montag-Smart-Workout am Mittwoch fort', () => {
    const smart={programId:'smart-rene-2026-11-30',date:'2026-11-30',dayIndex:0,smartFor:{owner:'rene',date:'2026-11-30',dayIndex:0}}
    expect(nextDueDay([...h,smart], 'rene', 3)).toBe(1)
    expect(nextDueDay([...h,smart,{programId:'rene',dayIndex:1}], 'rene',3)).toBe(2)
    expect(nextDueDay([...h,smart], 'connie',3)).toBe(0)
  })
  it('startet ohne Verlauf mit Tag 1', () => expect(nextDueDay([], 'rene', 3)).toBe(0))
})
