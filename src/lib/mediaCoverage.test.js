import { expect, it } from 'vitest'
import { applyDrive } from '../components/ExerciseFigure'
import { builtinPlans, PROGRAM_TEMPLATES, EXERCISE_LIBRARY } from './plans'
import { coreSpecial } from './coreSpecial'
import { energyPlan } from './energyPlan'
import { exerciseVideoFor } from './exerciseVideos'
import { MOVES } from './figure/moves'
import { sample, solve, cycleLength } from './figure/rig'

it('assigns a video to every provided exercise, including warm-ups and templates', () => {
  const plans = [...Object.values(builtinPlans), coreSpecial, energyPlan(), ...PROGRAM_TEMPLATES]
  const steps = plans.flatMap(plan => plan.days.flatMap(day => day.steps)).concat(EXERCISE_LIBRARY)
  for (const step of steps) expect(exerciseVideoFor(step)?.id, step.name).toMatch(/^[\w-]{11}$/)
})

it('keeps joint paths continuous, including procedural motion and cycle boundaries', () => {
  const joints = ['elN','elF','knN','knF','haN','haF','anN','anF']
  for (const [name, def] of Object.entries(MOVES)) {
    let last, largest = 0
    // At 500 samples per cycle a change exceeding 4 SVG units indicates a snap.
    for (let i = 0; i <= 500; i++) {
      const t = cycleLength(def) * i / 500
      const { pose, lift } = sample(def, t)
      const frame = solve(applyDrive(def, pose, t).pose, def, lift)
      if (last) for (const key of joints) {
        largest = Math.max(largest, Math.hypot(frame[key][0] - last[key][0], frame[key][1] - last[key][1]))
      }
      last = frame
    }
    expect(largest, name).toBeLessThan(4)
  }
})
