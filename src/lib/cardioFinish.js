export const targetMs = 900000
export function remaining(timer, now) {
  return Math.max(0, timer.end ? timer.end - now : timer.left)
}
export function attachCardio(rows, key, owner, seconds, updatedAt) {
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 900) return rows
  return rows.map(row => row.key === key && row.owner === owner && !row.cardioFinish
    ? {...row, durationSec: (Number(row.durationSec) || 0) + seconds,
       cardioFinish: {device:'Hometrainer', seconds}, updatedAt}
    : row)
}
