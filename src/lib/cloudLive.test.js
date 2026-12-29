// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { bootstrapCloudSync, checkCloudRevision, startAutomaticCloudSync, syncFitflowNow } from './cloudBackup'
import { mergeLiveValue } from './cloudMerge'
import { NUTRITION_KEY as meals, readNutrition } from './nutrition'

const auth='ffcloud-auth-v1'
const meal={id:'a',owner:'rene',kcal:360,updatedAt:'2026-12-29T11:00:00Z'}
let revision, request, stop
function snapshot(id, entries, extra={}) {
  return {id,data:{app:'FitFlow',data:{[meals]:JSON.stringify(entries),...extra}}}
}
beforeEach(async()=>{
  localStorage.clear()
  localStorage.setItem(auth, JSON.stringify({
    access_token:'mock',refresh_token:'mock',expires_at:Date.now()/1000+3600,user:{id:'test'}
  }))
  revision=snapshot(1,{})
  request=vi.fn(async url=>({ok:true,json:async()=>url.includes('select=id&')?[{id:revision.id}]:[revision]}))
  vi.stubGlobal('fetch',request)
  await bootstrapCloudSync()
  request.mockClear()
})
afterEach(()=>{
  stop?.()
  stop=null
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
})
it('checks only the revision until it changes and imports records without uploading or replacing a workout', async()=>{
  localStorage.setItem('fitflow-state-v2','local')
  const receive=vi.fn()
  window.addEventListener('fitflow-import',receive,{once:true})
  await Promise.all([checkCloudRevision(),checkCloudRevision()])
  expect(request).toHaveBeenCalledTimes(1)
  expect(request.mock.calls[0][0]).toContain('select=id&')
  revision=snapshot(2,{a:meal},{'fitflow-state-v2':'other'})
  await checkCloudRevision()
  expect(receive.mock.calls[0][0].detail.key).toBe(meals)
  expect(readNutrition().a).toEqual(meal)
  expect(localStorage.getItem('fitflow-state-v2')).toBe('local')
  revision=snapshot(3,{a:{...meal,deleted:true,updatedAt:'2026-12-29T12:00:00Z'}})
  await checkCloudRevision()
  expect(readNutrition().a.deleted).toBe(true)
  expect(request.mock.calls.every(([,options])=>options.method==='GET')).toBe(true)
})
it('also refreshes local records on a sync that needs no upload',async()=>{
  revision=snapshot(2,{a:meal})
  expect(await syncFitflowNow()).toMatchObject({unchanged:true})
  expect(readNutrition().a).toEqual(meal)
})
it('preserves pending edits when merging an incoming revision into React state',()=>{
  const edited={...meal,updatedAt:'2026-12-29T11:30:00Z',kcal:420}
  const snack={...meal,id:'b'}
  expect(mergeLiveValue(meals,{a:edited},JSON.stringify({a:meal,b:snack}))).toEqual({a:edited,b:snack})
})
it('does not import a late response after sign-out',async()=>{
  revision=snapshot(2,{a:meal})
  request.mockImplementationOnce(async()=>({ok:true,json:async()=>{
    localStorage.removeItem(auth)
    return [{id:2}]
  }}))
  await checkCloudRevision()
  expect(readNutrition()).toEqual({})
})
it('refreshes on focus and every five seconds only while visible, then detaches',async()=>{
  vi.useFakeTimers()
  const visibility=vi.spyOn(document,'visibilityState','get').mockReturnValue('visible')
  stop=startAutomaticCloudSync()
  await vi.advanceTimersByTimeAsync(1600)
  revision=snapshot(2,{a:meal})
  await vi.advanceTimersByTimeAsync(3400)
  expect(readNutrition().a).toEqual(meal)
  request.mockClear()
  visibility.mockReturnValue('hidden')
  await vi.advanceTimersByTimeAsync(10000)
  expect(request).not.toHaveBeenCalled()
  visibility.mockReturnValue('visible')
  window.dispatchEvent(new Event('focus'))
  await vi.advanceTimersByTimeAsync(1)
  expect(request).toHaveBeenCalledTimes(1)
  stop()
  window.dispatchEvent(new Event('focus'))
  await vi.advanceTimersByTimeAsync(10000)
  expect(request).toHaveBeenCalledTimes(1)
})
