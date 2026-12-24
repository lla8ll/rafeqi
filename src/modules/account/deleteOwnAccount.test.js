import { describe, expect, it, vi } from 'vitest'
import { deleteOwnCloudAccount } from './deleteOwnAccount.js'

const id = 'fixture-user'
const own = name => `${id}/${name}`
const session = userId => ({ data: { session: { user: { id: userId } } }, error: null })
const fixture = (paths = [], options = {}) => {
  const files = new Set(paths.map(own))
  const calls = []
  const getSession = vi.fn(async () => options.session?.(calls) ?? session(id))
  const list = vi.fn(async (prefix, { limit, offset }) => {
    calls.push(['list', prefix, offset])
    if (options.listError) return { error: { code: 'offline' } }
    const entries = new Map()
    for (const path of files) if (path.startsWith(`${prefix}/`)) {
      const tail = path.slice(prefix.length + 1), [name, ...rest] = tail.split('/')
      entries.set(name, { name, id: rest.length ? null : `fixture-${name}` })
    }
    const data = options.malformed ? [{name:'../other',id:'bad'}] : [...entries.values()].sort((a,b) => a.name.localeCompare(b.name)).slice(offset, offset+limit)
    return { data, error: null }
  })
  const remove = vi.fn(async paths => {
    calls.push(['remove', ...paths])
    if (options.removeError && remove.mock.calls.length === options.removeError) return { error: { code: 'offline' } }
    if (!options.sticky) paths.forEach(path => files.delete(path))
    return { error: null }
  })
  const rpc = vi.fn(async name => { calls.push(['rpc', name]); return { error: options.rpcError ? {code:'timeout'} : null } })
  const from = vi.fn(table => ({ delete: () => ({ eq: async () => ({ error: table === 'profiles' ? { code: '42501' } : null }) }) }))
  return { files, calls, list, remove, rpc, from, getSession, client: { auth: { getSession }, storage: { from: () => ({ list, remove }) }, from, rpc } }
}

const opts = { batchSize: 2, maxListPages: 25 }

describe('safe self-account deletion ordering (synthetic)', () => {
  it('drains all pages including nested paths at offset zero before the scoped RPC, without direct row deletion', async () => {
    const f = fixture(['a','b','c','d','e','folder/a','folder/deeper/b'])
    await expect(deleteOwnCloudAccount(f.client, id, opts)).resolves.toEqual({ accountDeleted: true })
    expect([...f.files]).toEqual([])
    expect(f.from).not.toHaveBeenCalled()
    expect(f.rpc).toHaveBeenCalledExactlyOnceWith('delete_my_account')
    expect(f.calls.at(-1)).toEqual(['rpc','delete_my_account'])
    expect(f.list.mock.calls.every(([, o]) => o.offset === 0)).toBe(true)
    expect(f.remove.mock.calls.every(([paths]) => paths.length <= 2 && paths.every(p => p.startsWith(`${id}/`)))).toBe(true)
  })
  it('stops before account deletion if a listing fails', async () => {
    const f = fixture(['a'], {listError:true})
    await expect(deleteOwnCloudAccount(f.client,id,opts)).rejects.toMatchObject({ stage:'files', filesMayBeDeleted:false })
    expect(f.remove).not.toHaveBeenCalled(); expect(f.rpc).not.toHaveBeenCalled(); expect(f.from).not.toHaveBeenCalled()
  })
  it('reports partial risk if a later storage removal fails and keeps database rows untouched', async () => {
    const f = fixture(['a','b','c'], {removeError:2})
    await expect(deleteOwnCloudAccount(f.client,id,opts)).rejects.toMatchObject({stage:'files',filesMayBeDeleted:true})
    expect([...f.files]).toEqual([own('c')]); expect(f.rpc).not.toHaveBeenCalled(); expect(f.from).not.toHaveBeenCalled()
  })
  it('fails closed when the storage API reports success but the first page does not shrink', async () => {
    const f=fixture(['a'], {sticky:true})
    await expect(deleteOwnCloudAccount(f.client,id,opts)).rejects.toMatchObject({stage:'files',filesMayBeDeleted:true})
    expect(f.remove).toHaveBeenCalledTimes(1); expect(f.rpc).not.toHaveBeenCalled()
  })
  it('enforces bounded list calls even if the folder is not empty yet', async () => {
    const f=fixture(['a','b','c'])
    await expect(deleteOwnCloudAccount(f.client,id,{...opts,maxListPages:1})).rejects.toMatchObject({stage:'files'})
    expect(f.list).toHaveBeenCalledTimes(1); expect(f.rpc).not.toHaveBeenCalled()
  })
  it('rejects unexpected storage names without removing outside the account prefix', async () => {
    const f=fixture(['a'], {malformed:true})
    await expect(deleteOwnCloudAccount(f.client,id,opts)).rejects.toMatchObject({stage:'files',filesMayBeDeleted:false})
    expect(f.remove).not.toHaveBeenCalled(); expect(f.rpc).not.toHaveBeenCalled()
  })
  it('does not delete anything if the authenticated account has changed', async () => {
    const f=fixture(['a'], {session:() => session('other-fixture')})
    await expect(deleteOwnCloudAccount(f.client,id,opts)).rejects.toMatchObject({stage:'files',filesMayBeDeleted:false})
    expect(f.list).not.toHaveBeenCalled(); expect(f.remove).not.toHaveBeenCalled(); expect(f.rpc).not.toHaveBeenCalled()
  })
  it('checks the account again just before the deletion RPC and stops if it changed', async () => {
    const f=fixture([], {session:calls => calls.length ? session('other-fixture') : session(id)})
    await expect(deleteOwnCloudAccount(f.client,id,opts)).rejects.toMatchObject({stage:'account',filesMayBeDeleted:false})
    expect(f.rpc).not.toHaveBeenCalled(); expect(f.from).not.toHaveBeenCalled()
  })
  it('does not falsely report deletion when RPC returns an error after file cleanup', async () => {
    const f=fixture(['a'],{rpcError:true})
    await expect(deleteOwnCloudAccount(f.client,id,opts)).rejects.toMatchObject({stage:'account',filesMayBeDeleted:true})
    expect(f.rpc).toHaveBeenCalledOnce(); expect(f.from).not.toHaveBeenCalled()
  })
  it('calls only the scoped RPC for an empty storage folder', async () => {
    const f=fixture([])
    await expect(deleteOwnCloudAccount(f.client,id,opts)).resolves.toEqual({accountDeleted:true})
    expect(f.remove).not.toHaveBeenCalled(); expect(f.rpc).toHaveBeenCalledExactlyOnceWith('delete_my_account'); expect(f.from).not.toHaveBeenCalled()
  })
})
