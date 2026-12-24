import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import handler, { _resetRateLimit, rateLimited } from './rewrite-about.js'
const res = () => { const r = { code: 0, body: null, headers: {} }; r.setHeader = (k,v) => {r.headers[k.toLowerCase()]=v;return r};r.status = (c) => { r.code = c; return r }; r.json = (b) => { r.body = b; return r }; return r }
const req = (headers = {}, body = { about: 'a', jobAd: 'b' }) => ({ method: 'POST', headers: { 'content-type':'application/json', host:'rafeqi.vercel.app', ...headers }, body })
const success=()=>new Response(JSON.stringify({choices:[{message:{content:'نص'}}]}),{status:200})
const upstream = (reply=success) => {
  const f=vi.fn(async (url,opts)=>String(url).includes('/auth/v1/user')?{ok:true,json:async()=>({id:'fixture-user'})}:reply(opts))
  vi.stubGlobal('fetch',f);return f
}
beforeEach(() => { _resetRateLimit(); vi.stubEnv('AI_API_KEY','synthetic-test'); vi.stubEnv('AI_ENDPOINT','https://api.example.invalid/v1/chat/completions'); vi.stubEnv('AI_MODEL','fixture-model'); vi.stubEnv('SUPABASE_URL','https://fixture.supabase.co'); vi.stubEnv('SUPABASE_ANON_KEY','synthetic-public-key'); vi.stubEnv('VITE_SUPABASE_URL','https://fixture.supabase.co');vi.stubEnv('VITE_SUPABASE_ANON_KEY','synthetic-public-key') })
afterEach(() => {vi.useRealTimers();vi.unstubAllGlobals();vi.unstubAllEnvs()})
describe('SEC-01 rewrite-about', () => {
  it('بلا توكن = 401، مع منع التخزين المؤقت', async () => { const r = res(); await handler(req(), r); expect(r.code).toBe(401);expect(r.headers['cache-control']).toContain('no-store') })
  it('Origin غريب = 403، وكذلك مخطط HTTP غير محلي ولو تطابق المضيف', async () => { for(const origin of ['https://evil.example','http://rafeqi.vercel.app']){const r=res();await handler(req({origin}),r);expect(r.code).toBe(403)} })
  it('same-origin HTTPS preview and localhost development remain supported', async () => {
    const f=upstream()
    for(const [origin,host] of [['https://rafeqi.vercel.app','rafeqi.vercel.app'],['https://rafeqi-preview.vercel.app','rafeqi-preview.vercel.app'],['http://localhost:5173','localhost:5173']]){
      const r=res();await handler(req({origin,host,authorization:'Bearer synthetic'}),r);expect(r.code).toBe(200)
    }
    const forwarded=res();await handler(req({origin:'https://rafeqi-preview.vercel.app',host:'internal', 'x-forwarded-host':'rafeqi-preview.vercel.app',authorization:'Bearer synthetic'}),forwarded);expect(forwarded.code).toBe(200)
    expect(f).toHaveBeenCalledTimes(8)
  })
  it('مستخدم صالح ينجح وبحد max_tokens، وتجاوز المعدل = 429', async () => {
    const f=upstream()
    for (let i=0;i<5;i++) { const r=res();await handler(req({authorization:'Bearer synthetic'}),r);expect(r.code).toBe(200);expect(r.headers['cache-control']).toContain('no-store') }
    const r=res();await handler(req({authorization:'Bearer synthetic'}),r);expect(r.code).toBe(429)
    const aiCall=f.mock.calls.find(([u])=>String(u).includes('api.example.invalid'));expect(JSON.parse(aiCall[1].body).max_tokens).toBe(400)
  })
  it('validates media type, plain JSON body, lang and text lengths before provider calls', async()=>{
    const f=upstream()
    for(const [h,b,expected] of [[{'content-type':'text/plain'},{about:'a'},415],[{},[],400],[{},{about:'a',lang:'unexpected'},400],[{},{about:'x'.repeat(4001)},400],[{'content-length':'200000'},{about:'a'},413]]){
      const r=res();await handler(req({authorization:'Bearer synthetic',...h},b),r);expect(r.code).toBe(expected)
    }
    expect(f.mock.calls.filter(([url])=>String(url).includes('api.example.invalid'))).toHaveLength(0)
  })
  it('returns safe 502 for malformed provider content or invalid JSON',async()=>{
    for(const response of [new Response(JSON.stringify({choices:[{message:{content:{fake:'value'}}}]})),new Response('malformed JSON'),new Response(JSON.stringify({choices:[]}))]){
      upstream(()=>response);const r=res();await handler(req({authorization:'Bearer synthetic'}),r);expect(r.code).toBe(502);expect(r.body.error).not.toContain('fake')
    }
  })
  it('bounds provider response size before parsing and rejects an excessive generated text',async()=>{
    for(const response of [new Response('x'.repeat(65_537)),new Response(JSON.stringify({choices:[{message:{content:'x'.repeat(4001)}}]}))]){
      upstream(()=>response);const r=res();await handler(req({authorization:'Bearer synthetic'}),r);expect(r.code).toBe(502)
    }
  })
  it('keeps the provider timeout active until the response body completes',async()=>{
    vi.useFakeTimers()
    upstream(()=>new Response(new ReadableStream({start(){ /* intentionally never closes */ }})))
    const r=res();const pending=handler(req({authorization:'Bearer synthetic'}),r)
    await vi.advanceTimersByTimeAsync(20_001)
    await pending;expect(r.code).toBe(502)
  })
  it('caps active in-memory rate keys and frees expired keys',()=>{
    const now=100_000
    for(let i=0;i<5000;i++)expect(rateLimited(`fixture-${i}`,now)).toBe(false)
    expect(rateLimited('fixture-over-cap',now)).toBe(true)
    expect(rateLimited('fixture-after-window',now+60_001)).toBe(false)
  })
})
