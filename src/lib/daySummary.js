import { insights, readSoreness } from './muscleInsights'
import { MUSCLES } from './muscles'
import { shiftDate } from './nutrition'
import { daysBetween } from './training'

// The regular plan rotates workouts independently of the calendar. Show a
// possible training date, without changing the order or booking a session.
export function daySummary({today, weekly, builtin, goal=3, active, next, history, owner, ownerOf, log}) {
  const personal = history.filter(e=>ownerOf(e)===owner && e.date<=today)
  const done = personal.some(e=>e.date===today)
  const adaptive = Boolean(weekly?.enabled)
  // weekly.suggested already accounts for the previous week's strength sessions.
  // Never round it to a weekday. A deliberately chosen date is a plan, not a rest day.
  const last = weekly?.last
  const restDays = last ? Math.max(0,daysBetween(last,today)-1) : null
  const suggested = weekly?.suggested || today
  const goalMet = Boolean(!adaptive && builtin && goal>0 && weekly?.completed.length>=goal)
  let date = adaptive ? next?.weeklyFor.date : suggested
  if (goalMet && date<=weekly.sunday) date=shiftDate(weekly.sunday,1)
  if (!adaptive && done && date===today) date=shiftDate(today,1)
  const state = active ? 'active' : done ? 'done' : !date ? 'finished'
    : goalMet ? 'goal' : (weekly?.balanceWeek?weekly.earliestDate:suggested)>today ? 'rest' : date>today ? 'planned' : 'training'
  const sore=readSoreness(owner,today)
  // The longest recovery estimate in insights is four calendar days.
  const from=shiftDate(today,-3)
  const recent=insights({history:personal.filter(e=>e.date>=from),log,owner,ownerOf,from,end:today,sore})
  const recovering=Object.keys(MUSCLES).filter(m=>recent[m].level>=3)
    .sort((a,b)=>Number(!!sore[b])-Number(!!sore[a]) || (recent[b].sets||0)-(recent[a].sets||0))
  const weekStarted=Object.values(weekly?.actual||{}).some(v=>v>0)
  const gaps=weekStarted ? Object.keys(weekly.deficits)
    .filter(m=>MUSCLES[m] && weekly.deficits[m]>0 && !recovering.includes(m))
    .sort((a,b)=>weekly.deficits[b]-weekly.deficits[a]).slice(0,3) : []
  return {state,date,last,restDays,optional:Boolean(weekly?.flex && weekly.completed.length && date),
    recovering:recovering.map(m=>MUSCLES[m]),gaps:gaps.map(m=>MUSCLES[m]),weekStarted}
}
