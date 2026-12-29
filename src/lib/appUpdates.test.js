// @vitest-environment jsdom
import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {takeUpdatePosition,watchAppUpdates,UPDATE_IDLE_MS} from './appUpdates'

let reg,sw,stop,reload,app
beforeEach(()=>{
  vi.useFakeTimers()
  reg=Object.assign(new EventTarget(),{waiting:{postMessage:vi.fn()},update:vi.fn(async()=>{})})
  sw=Object.assign(new EventTarget(),{controller:{}})
  reload=vi.fn()
  app=document.createElement('main')
  document.body.append(app)
})
afterEach(()=>{
  stop()
  app.remove()
  sessionStorage.clear()
  vi.useRealTimers()
})
function activate(){
  reg.waiting=null
  sw.controller={}
  sw.dispatchEvent(new Event('controllerchange'))
  vi.advanceTimersByTime(1)
}
it('waits for the workout and draft to close, then restores the previous tab once',()=>{
  stop=watchAppUpdates(reg,sw,reload)
  vi.advanceTimersByTime(UPDATE_IDLE_MS)
  expect(reg.waiting.postMessage).not.toHaveBeenCalled()
  app.dataset.updateTab='ernaehrung'
  const form=document.createElement('form')
  app.append(form)
  vi.advanceTimersByTime(UPDATE_IDLE_MS)
  expect(reg.waiting.postMessage).not.toHaveBeenCalled()
  form.remove()
  app.scrollTop=127
  vi.advanceTimersByTime(UPDATE_IDLE_MS)
  expect(reg.waiting.postMessage).toHaveBeenCalledWith('SKIP_WAITING')
  activate()
  expect(reload).toHaveBeenCalledTimes(1)
  expect(takeUpdatePosition()).toMatchObject({tab:'ernaehrung',top:127})
  expect(takeUpdatePosition()).toBeNull()
})
it('defers activation from another tab during a long touch or a pending edit',()=>{
  app.dataset.updateTab='heute'
  stop=watchAppUpdates(reg,sw,reload)
  window.dispatchEvent(new Event('pointerdown'))
  activate()
  vi.advanceTimersByTime(UPDATE_IDLE_MS*2)
  expect(reload).not.toHaveBeenCalled()
  window.dispatchEvent(new Event('pointerup'))
  app.appendChild(document.createElement('section')).dataset.updateLock='true'
  vi.advanceTimersByTime(UPDATE_IDLE_MS*2)
  expect(reload).not.toHaveBeenCalled()
  app.replaceChildren()
  vi.advanceTimersByTime(UPDATE_IDLE_MS)
  expect(reload).toHaveBeenCalledTimes(1)
})
it('does not reload on first install',()=>{
  app.dataset.updateTab='heute'
  sw.controller=null
  reg.waiting=null
  stop=watchAppUpdates(reg,sw,reload)
  activate()
  vi.advanceTimersByTime(60000)
  expect(reg.update).toHaveBeenCalledTimes(2)
  expect(reload).not.toHaveBeenCalled()
})
