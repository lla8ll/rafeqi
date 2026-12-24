import { describe, expect, it, vi } from 'vitest'
import { saveProfileName } from './profileName.js'

const fixture = (updates = [], inserts = []) => {
  const maybeSingle = vi.fn(async () => updates.shift())
  const select = vi.fn(() => ({ maybeSingle }))
  const eq = vi.fn(() => ({ select }))
  const update = vi.fn(() => ({ eq }))
  const insert = vi.fn(async () => inserts.shift())
  const upsert = vi.fn(async () => ({ error: { code: '42501' } }))
  const from = vi.fn(() => ({ update, insert, upsert }))
  return { client: { from }, from, update, eq, select, insert, upsert }
}
const user = 'fixture-uuid'
const found = { data: { id: user }, error: null }
const missing = { data: null, error: null }
const ok = { error: null }

describe('profile name save with column-level permissions', () => {
  it('updates the existing own row without updating its primary key', async () => {
    const f = fixture([found])
    expect(await saveProfileName(f.client, user, 'اسم جديد')).toEqual(ok)
    expect(f.from).toHaveBeenCalledWith('profiles')
    expect(f.update).toHaveBeenCalledExactlyOnceWith({ display_name: 'اسم جديد' })
    expect(f.eq).toHaveBeenCalledExactlyOnceWith('id', user)
    expect(f.select).toHaveBeenCalledExactlyOnceWith('id')
    expect(f.insert).not.toHaveBeenCalled()
    expect(f.upsert).not.toHaveBeenCalled()
  })
  it('inserts a missing profile using only permitted columns', async () => {
    const f = fixture([missing], [ok])
    expect(await saveProfileName(f.client, user, 'اسم')).toEqual(ok)
    expect(f.insert).toHaveBeenCalledExactlyOnceWith({ id: user, display_name: 'اسم' })
    expect(f.update).toHaveBeenCalledTimes(1)
  })
  it('retries a duplicate insert race once as a name-only update', async () => {
    const f = fixture([missing, found], [{ error: { code: '23505' } }])
    expect(await saveProfileName(f.client, user, 'اسم')).toEqual(ok)
    expect(f.update).toHaveBeenCalledTimes(2)
    expect(f.insert).toHaveBeenCalledTimes(1)
  })
  it('does not insert on a failed update or retry a non-duplicate insert failure', async () => {
    const denied = { code: '42501' }
    const a = fixture([{ data: null, error: denied }])
    expect(await saveProfileName(a.client, user, 'اسم')).toEqual({ error: denied })
    expect(a.insert).not.toHaveBeenCalled()
    const b = fixture([missing], [{ error: denied }])
    expect(await saveProfileName(b.client, user, 'اسم')).toEqual({ error: denied })
    expect(b.update).toHaveBeenCalledTimes(1)
  })
  it('never reports success if the row vanishes again during the retry', async () => {
    const f = fixture([missing, missing], [{ error: { code: '23505' } }])
    expect((await saveProfileName(f.client, user, 'اسم')).error).toBeTruthy()
    expect(f.update).toHaveBeenCalledTimes(2)
    expect(f.insert).toHaveBeenCalledTimes(1)
  })
})
