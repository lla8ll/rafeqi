import { describe, expect, it } from 'vitest'
import { entries } from '../../../scripts/suite-apps.mjs'

describe('3BOT installations',()=>{
  const apps=entries()
  it('keeps the full and short Sakina names identical',()=>{
    expect(apps.find(a=>a.id==='sakina').manifest).toMatchObject({name:'سكينة',short_name:'سكينة'})
  })
  it('publishes 23 distinct, non-overlapping install scopes',()=>{
    expect(new Set(apps.map(a=>a.manifest.id)).size).toBe(23)
    for(const {id,manifest:m} of apps){
      expect(m.start_url).toBe('/apps/'+id+'/')
      expect(m.scope).toBe(m.start_url)
      expect(m.id).toBe(m.start_url)
      expect(m.icons.every(i=>i.src.startsWith(m.scope))).toBe(true)
      expect(m.dir).toBe('rtl')
    }
  })
  it('keeps grouped modules in their host without duplicate installations',()=>{
    expect(apps.find(a=>a.id==='sakina').children.map(m=>m.id).sort()).toEqual(['adhkar','prayer','zakat'])
    expect(apps.find(a=>a.id==='travel').children.map(m=>m.id)).toEqual(['packing'])
    expect(apps.some(m=>['notes','salary','debts','flashcards','huqooq','zakat','goals','family'].includes(m.id))).toBe(false)
    expect(apps.flatMap(a=>[a,...a.children])).toHaveLength(28)
  })
})
