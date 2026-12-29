import { describe, expect, it } from 'vitest'
import { suiteGroups } from './suite.js'
import { readFileSync } from 'node:fs'

const ids = [...readFileSync(new URL('../registry.js', import.meta.url), 'utf8')
  .matchAll(/^import (\w+) from /gm)].map(m => m[1])
const enabled = ids.map(id => Object.freeze({ id, core: ['home','settings','account'].includes(id) }))
describe('3BOT suite', () => {
  const groups=suiteGroups(enabled)
  const get=id=>groups.find(g=>g.id===id)
  it('keeps 30 local modules in 25 installs plus two external apps',()=>{
    expect(groups).toHaveLength(27)
    expect(groups.filter(g=>g.href).map(g=>g.id)).toEqual(['blog','hafizati'])
    const local=groups.filter(g=>!g.href).flatMap(g=>[g,...g.children])
    expect(local.map(m=>m.id).sort()).toEqual(ids.filter(id=>!['home','settings','account','example','flashcards','huqooq'].includes(id)).sort())
    expect(ids).toContain('flashcards')
    expect(ids).toContain('huqooq')
  })
  it('hosts Notes and Salary inside the local primary apps',()=>{
    expect(get('agenda').integration).toBe('Notes')
    expect(get('finance')).toMatchObject({title:'راتب وحسابات',integration:'Salary'})
    expect(get('finance').children.map(x=>x.id)).toEqual(['debts'])
    expect(get('sakina').title).toBe('سكينة (صلاة وأذكار)')
    for(const id of ['prayer','adhkar','huqooq','flashcards','notes','salary','zakat']) expect(get(id)).toBeUndefined()
  })
  it('never reinstates removed apps when a host is disabled',()=>{
    const fallback=suiteGroups([{id:'prayer'},{id:'packing'},{id:'adhkar'},{id:'debts',navPlacement:'hidden'}])
    expect(fallback.map(g=>g.id)).toEqual(['packing','blog','hafizati'])
    expect(fallback[0].legacy).toBe(true)
  })
})
