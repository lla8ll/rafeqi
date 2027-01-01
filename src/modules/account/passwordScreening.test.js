import { describe, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { assertNewPasswordAllowed } from './passwordScreening.js'
import { arError } from './authErrors.js'

const fixture = '3BOT synthetic audit fixture 🔒 2027'
const hash = createHash('sha1').update(fixture, 'utf8').digest('hex').toUpperCase()
const prefix = hash.slice(0, 5)
const suffix = hash.slice(5)
const other = suffix === 'A'.repeat(35) ? 'B'.repeat(35) : 'A'.repeat(35)
const response = (s, status = 200) => new Response(s, { status })

describe('new account password exposure screening', () => {
  it('sends only five hash characters, requests padding, and accepts an absent match', async () => {
    const request = vi.fn(async () => response(other + ':42\r\n' + suffix + ':0\r\n'))
    await expect(assertNewPasswordAllowed(fixture, { fetchImpl: request })).resolves.toBeUndefined()
    expect(request).toHaveBeenCalledTimes(1)
    const [url, options] = request.mock.calls[0]
    expect(url).toBe('https://api.pwnedpasswords.com/range/' + prefix)
    expect(url).not.toContain(hash)
    expect(JSON.stringify(options)).not.toContain(fixture)
    expect(options).toMatchObject({ method: 'GET', credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', headers: { 'Add-Padding': 'true' } })
    expect(options.body).toBeUndefined()
  })
  it('rejects a known exposed password and ignores only padding count zero', async () => {
    const fetchImpl = vi.fn(async () => response(other + ':0\r\n' + suffix + ':12\r\n'))
    await expect(assertNewPasswordAllowed(fixture, { fetchImpl })).rejects.toEqual({ code: 'compromised_password' })
  })
  it('does not query short passwords', async () => {
    const fetchImpl = vi.fn()
    await expect(assertNewPasswordAllowed('short', { fetchImpl })).rejects.toEqual({ code: 'weak_password' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })
  it.each(['', 'garbage', other + ':x', 'A'.repeat(513 * 1024)])('rejects invalid or oversized responses without authorizing password creation', async body => {
    await expect(assertNewPasswordAllowed(fixture, { fetchImpl: async () => response(body) })).rejects.toEqual({ code: 'password_check_unavailable' })
  })
  it.each([403, 429, 503])('fails closed on HTTP %s', async status => {
    await expect(assertNewPasswordAllowed(fixture, { fetchImpl: async () => response('failure', status) })).rejects.toEqual({ code: 'password_check_unavailable' })
  })
  it('fails closed on network errors and does not leak upstream details', async () => {
    await expect(assertNewPasswordAllowed(fixture, { fetchImpl: async () => { throw new Error('private upstream detail') } })).rejects.toEqual({ code: 'password_check_unavailable' })
    expect(arError({ code: 'password_check_unavailable' })).not.toContain('private')
  })
  it('times out a request', async () => {
    const fetchImpl = (_url, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('timeout')), { once: true }))
    await expect(assertNewPasswordAllowed(fixture, { fetchImpl, timeoutMs: 5 })).rejects.toEqual({ code: 'password_check_unavailable' })
  })
  it('guards signup and password updates only, leaves login and magic link available, and restricts CSP', () => {
    const source = readFileSync(new URL('./AccountPage.jsx', import.meta.url), 'utf8')
    expect(source).toMatch(/await assertNewPasswordAllowed\(password\)\s+const \{ data, error \} = await supabase\.auth\.signUp/)
    expect(source).toMatch(/await assertNewPasswordAllowed\(pw\)\s+const \{ error \} = await supabase\.auth\.updateUser/)
    expect(source.match(/await assertNewPasswordAllowed\(/g)).toHaveLength(2)
    const config = JSON.parse(readFileSync(new URL('../../../vercel.json', import.meta.url), 'utf8'))
    const policy = config.headers.find(x => x.source === '/(.*)').headers.find(x => x.key === 'Content-Security-Policy').value
    expect(policy).toMatch(/connect-src [^;]*https:\/\/api\.pwnedpasswords\.com;/)
    expect(policy).not.toContain('https://*.pwnedpasswords.com')
  })
})
