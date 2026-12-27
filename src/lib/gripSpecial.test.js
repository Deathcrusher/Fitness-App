import { expect, it } from 'vitest'
import { gripSpecial as plan } from './gripSpecial'
import { isLoggable, usesWeight } from './logStore'
import { musclesOf } from './muscles'
import { builtinPlans, parseSets } from './plansBase'
import { ownerOfEntry } from './storage'
import { weeklyContext } from './weeklyTraining'

it('records grip work for René without completing a main workout', () => {
  const entry = { programId: plan.id, date: '2026-12-27', sets: 4, strengthExercises: 3 }
  expect(ownerOfEntry(entry)).toBe('rene')
  const week = weeklyContext({ owner: plan.owner, today: entry.date, history: [entry],
    ownerOf: ownerOfEntry, basePlan: builtinPlans.rene })
  expect(week.completed).toEqual([])
})

it('tracks four forearm sets per variant without dumbbell loads', () => {
  expect(plan.days).toHaveLength(2)
  for (const { steps } of plan.days) {
    expect(steps.reduce((n, s) => n + parseSets(s.reps).sets, 0)).toBe(4)
    for (const s of steps) {
      expect(isLoggable(s)).toBe(true)
      expect(usesWeight(s)).toBe(false)
      expect(musclesOf({ name: s.name, type: s.type })).toEqual({ forearms: 1 })
    }
  }
})
