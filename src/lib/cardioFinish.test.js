import {it,expect} from 'vitest'
import {remaining,attachCardio} from './cardioFinish'
it('continues the same workout only once and keeps all sets',()=>{
  const rows=[{owner:'rene',key:'a',sets:30,durationSec:3000},{owner:'connie',key:'b'}]
  const next=attachCardio(rows,'a','rene',900,'t')
  expect(next[0]).toMatchObject({durationSec:3900,sets:30,updatedAt:'t',cardioFinish:{seconds:900}})
  expect(next[1]).toBe(rows[1])
  expect(attachCardio(next,'a','rene',900,'u')).toEqual(next)
  expect(attachCardio(rows,'a','connie',900,'t')).toEqual(rows)
})
it('uses wall time while riding and freezes during pauses',()=>{
  expect(remaining({end:901000},61000)).toBe(840000)
  expect(remaining({end:0,left:840000},70000)).toBe(840000)
  expect(remaining({end:901000},902000)).toBe(0)
})
