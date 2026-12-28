import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { commitSource, decode, ledger, notebook, readSource, revise } from './records.js'
import { createBackup } from './backup.mjs'
import { emptyState } from './logic.mjs'
import { optsOf, dayTimes } from '../prayer/logic.js'
import { prayerTimes, nextPrayer } from '../sakina/prayer.js'

const at = '2026-11-30T12:00:00Z'
const note = { id: 'a', content: 'نص', createdAt: at, updatedAt: at, extra: 7 }
const raw = JSON.stringify({version: 2, notes: [note, {...note,id:'b',deletedAt:at}]})
const salary = createBackup({...emptyState(), commitments:[{id:'a',name:'إيجار',paid:false,amount:500}]})
it('keeps audio separate, groups exact text and excludes trash', () => {
  const notes = decode('notes', raw)
  expect(notes).toHaveLength(1)
  const rows = notebook([{text:'نص'}, {text:'نص',audioId:'audio'}], notes)
  expect(rows).toHaveLength(2)
  expect(rows[0].sources).toHaveLength(2)
  expect(rows[0].ids).toEqual(['a'])
})
it('preserves metadata and deleted entries on local edit', () => {
  const changed = JSON.parse(revise(raw,'notes','a','تعديل'))
  expect(changed.notes[0].extra).toBe(7)
  expect(changed.notes[1]).toEqual(JSON.parse(raw).notes[1])
  expect(decode('notes',raw)[0].content).toBe('نص')
})
it('isolates account, permits rollback and rejects stale changes and corrupted files', async () => {
  const k = 'notes:one'
  const a = await commitSource(k,0,raw)
  const b = await commitSource(k,a.serial,raw)
  expect(b.revisions).toHaveLength(1)
  await expect(commitSource(k,0,raw)).rejects.toThrow()
  await expect(commitSource(k,b.serial,'{')).rejects.toThrow()
  expect(await readSource(k)).toEqual(b)
  const c = await commitSource(k,b.serial,revise(raw,'notes','a','جديد'))
  const d = await commitSource(k,c.serial,0)
  expect(d.revisions[d.active].raw).toBe(raw)
  expect((await readSource('notes:two')).revisions).toHaveLength(0)
  expect((await commitSource(k,d.serial,-1)).revisions).toHaveLength(0)
})
it('rejects swapped, oversized and duplicate-ID backups', () => {
  expect(()=>decode('salary',raw)).toThrow()
  expect(()=>decode('notes',salary)).toThrow()
  expect(()=>decode('notes','a'.repeat(8388609))).toThrow()
  expect(()=>decode('notes',JSON.stringify({version:1,notes:[note,note]}))).toThrow()
})
it('keeps debt payments and salary totals separate', () => {
  const s = decode('salary',revise(salary,'commitments','a'))
  expect(s.commitments[0].paid).toBe(true)
  const rows = ledger({currency:'USD',transactions:[],debts:[{id:'d',principal:100}],payments:[{debtId:'d',amount:30}]},s)
  expect(rows[0].text).toContain('70 USD')
  expect(rows[2].text).toContain('-500 ر.س')
  expect(decode('salary',salary).commitments[0].paid).toBe(false)
})
it('shares adjusted prayer times including the next prayer', () => {
  const prefs = { method:'UmmAlQura', adjustments:{fajr:7,asr:-3} }
  const loc = {lat:21.5,lng:39.1,calculation:optsOf(prefs)}
  const date = new Date(at)
  const times = dayTimes(loc,date,prefs)
  expect(prayerTimes(loc,date)).toEqual(times)
  expect(nextPrayer(loc,date).next).toEqual(times.find(p=>p.id!=='sunrise' && p.time>date))
})

it('merges partial notebooks by ID, archives conflicts, and preserves both originals', async () => {
  const { mergeNotes } = await import('./records.js')
  const next = JSON.stringify({version:2, notes:[{...note,content:'حديث',updatedAt:'2026-12-02'}, {...note,id:'c'}]})
  const merged = mergeNotes(raw,next)
  expect(decode('notes',merged).map(n=>n.content)).toEqual(['حديث','نص'])
  expect(mergeNotes(merged,next)).toBe(merged)
  const k = 'notes:third'
  await commitSource(k,0,raw)
  const saved = await commitSource(k,1,next,merged)
  expect(saved.revisions.map(r=>r.raw)).toEqual([raw,next,merged])
  await expect(commitSource(k,2,raw,'{')).rejects.toThrow()
  expect(await readSource(k)).toEqual(saved)
})
