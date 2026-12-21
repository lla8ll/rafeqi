import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import handler, { _resetRateLimit } from './rewrite-about.js'
const res = () => { const r = { code: 0, body: null }; r.status = (c) => { r.code = c; return r }; r.json = (b) => { r.body = b; return r }; return r }
const req = (headers = {}, body = { about: 'a', jobAd: 'b' }) => ({ method: 'POST', headers, body })
beforeEach(() => { _resetRateLimit(); process.env.AI_API_KEY = 'test'; process.env.VITE_SUPABASE_URL = 'https://x.supabase.co'; process.env.VITE_SUPABASE_ANON_KEY = 'anon' })
afterEach(() => vi.unstubAllGlobals())
describe('SEC-01 rewrite-about', () => {
  it('بلا توكن = 401', async () => { const r = res(); await handler(req(), r); expect(r.code).toBe(401) })
  it('Origin غريب = 403', async () => { const r = res(); await handler(req({ origin: 'https://evil.example', host: 'rafeqi.vercel.app' }), r); expect(r.code).toBe(403) })
  it('مستخدم صالح ينجح وبحد max_tokens، وتجاوز المعدل = 429', async () => {
    const calls = []
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
      calls.push([url, opts])
      if (String(url).includes('/auth/v1/user')) return { ok: true, json: async () => ({ id: 'u1' }) }
      return { ok: true, json: async () => ({ choices: [{ message: { content: 'نص' } }] }) }
    }))
    for (let i = 0; i < 5; i++) { const r = res(); await handler(req({ authorization: 'Bearer t' }), r); expect(r.code).toBe(200) }
    const r = res(); await handler(req({ authorization: 'Bearer t' }), r); expect(r.code).toBe(429)
    const aiCall = calls.find(([u]) => String(u).includes('openai'))
    expect(JSON.parse(aiCall[1].body).max_tokens).toBe(400)
  })
})
