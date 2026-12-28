import { describe, expect, it } from 'vitest'
import { suiteGroups } from './suite.js'
import { readFileSync } from 'node:fs'

const ids = [...readFileSync(new URL('../registry.js', import.meta.url), 'utf8')
  .matchAll(/^import (\w+) from /gm)].map(m => m[1])
const enabled = ids.map(id => Object.freeze({ id, core: ['home','settings','account'].includes(id) }))
describe('3BOT preview', () => {
  it('keeps all 32 local destinations exactly once in 30 groups', () => {
    const groups = suiteGroups(enabled)
    expect(groups).toHaveLength(30)
    const local = groups.flatMap(g => g.href ? g.children : [g, ...g.children])
    expect(local.map(x => x.id).sort()).toEqual(ids.filter(id => !['home','settings','account','example'].includes(id)).sort())
    expect(groups.filter(g => g.href)).toHaveLength(4)
    expect(groups.find(g => g.id === 'salary').children.map(x => x.id).sort()).toEqual(['debts','finance'])
  })
  it('keeps children reachable without their parent and respects hidden modules', () => {
    const groups = suiteGroups([{id:'prayer'}, {id:'packing'}, {id:'adhkar',navPlacement:'hidden'}])
    expect(groups.map(g=>g.id)).toEqual(['blog','notes','hafizati','salary','prayer','packing'])
    expect(groups.flatMap(g=>g.children)).toEqual([])
  })
})
