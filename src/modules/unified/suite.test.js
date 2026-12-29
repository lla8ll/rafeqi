import {it,expect} from 'vitest'
import {combine} from './suite.mjs'
import {emptyState} from './logic.mjs'

const a={id:'x',content:'one'}, b={id:'y',content:'two'}, edit={...a,content:'three'}
const book=(...notes)=>({version:2,notes})
const notes=(base,local,remote,choice)=>combine('notes',base,local,remote,choice)
it('unions independent offline edits exactly once',()=>{
  const merged=notes(book(),book(a),book(b))
  expect(merged.result.notes).toEqual([b,a])
  expect(notes(book(),book(a),merged.result)).toEqual(merged)
})
it('does not restore an item deleted on another device',()=>{
  expect(notes(book(a),book(a),book()).result).toEqual(book())
  expect(notes(book(a),book(),book(a)).result).toEqual(book())
})
it('requires a decision for edits versus deletes',()=>{
  expect(notes(book(a),book(edit),book()).conflicts).toBe(1)
  expect(notes(book(a),book(edit),book(),'remote').result).toEqual(book())
  expect(notes(book(a),book(edit),book(),'local').result).toEqual(book(edit))
})
it('detects overlapping text edits without trusting clocks',()=>{
  expect(notes(book(a),book(edit),book({...edit,content:'other'})).conflicts).toBe(1)
})
it('rejects duplicates in a collection',()=>expect(()=>notes(book(),book(a,a),book())).toThrow())
it('keeps monetary items separate across types and protects settings',()=>{
  const blank=emptyState()
  const l={...blank,expenses:[{id:'a',amount:5}],settings:{...blank.settings,salary:1000}}
  const r={...blank,debts:[{id:'a',monthly:5}],settings:{...blank.settings,salary:2000}}
  const m=combine('salary',blank,l,r,'remote')
  expect(m.conflicts).toBe(1)
  expect(m.result.settings.salary).toBe(2000)
  expect(m.result.debts).toEqual(r.debts)
  expect(m.result.expenses).toEqual(l.expenses)
})
