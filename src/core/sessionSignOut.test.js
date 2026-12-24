import { describe, it, expect, vi } from 'vitest'
import { signOutOwnedSession } from './sessionSignOut.js'
const fixture = (id = 'owner-a', signOutError = null, getSessionError = null) => {
  const auth = { getSession: vi.fn().mockResolvedValue({ data: { session: id ? { user: { id } } : null }, error: getSessionError }), signOut: vi.fn().mockResolvedValue({ error: signOutError }) }
  return { client: { auth }, auth, cleanup: vi.fn().mockResolvedValue(undefined) }
}
describe('sign out preserves the expected account ownership', () => {
  it('uses local scope and passes the verified owner to explicit cleanup', async () => {
    const {client,auth,cleanup}=fixture()
    await signOutOwnedSession(client,'owner-a',cleanup,{keep:false})
    expect(auth.signOut).toHaveBeenCalledWith({scope:'local'})
    expect(cleanup).toHaveBeenCalledWith({keep:false,ownerId:'owner-a'})
  })
  it('preserves all local data if SDK sign-out fails', async () => {
    const {client,cleanup}=fixture('owner-a',new Error('synthetic network failure'))
    await expect(signOutOwnedSession(client,'owner-a',cleanup,{keep:false})).rejects.toThrow()
    expect(cleanup).not.toHaveBeenCalled()
  })
  it.each(['owner-b',null])('does not sign out or clean a missing or switched session (%s)', async id => {
    const {client,auth,cleanup}=fixture(id)
    await expect(signOutOwnedSession(client,'owner-a',cleanup,{keep:false})).rejects.toThrow()
    expect(auth.signOut).not.toHaveBeenCalled();expect(cleanup).not.toHaveBeenCalled()
  })
  it('does not clean up an unknown sign-out response', async () => {
    const {client,auth,cleanup}=fixture()
    auth.signOut.mockResolvedValueOnce(undefined)
    await expect(signOutOwnedSession(client,'owner-a',cleanup)).rejects.toThrow()
    expect(cleanup).not.toHaveBeenCalled()
  })
  it('does not act on a failed session check', async () => {
    const {client,auth,cleanup}=fixture('owner-a',null,new Error('synthetic session error'))
    await expect(signOutOwnedSession(client,'owner-a',cleanup)).rejects.toThrow()
    expect(auth.signOut).not.toHaveBeenCalled();expect(cleanup).not.toHaveBeenCalled()
  })
})
