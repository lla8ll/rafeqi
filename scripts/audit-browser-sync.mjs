import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import sharp from 'sharp'
import jsQR from 'jsqr'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
const browser=await chromium.launch({headless:true})
async function decode(buffer){
 const {data,info}=await sharp(buffer).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 return jsQR(new Uint8ClampedArray(data),info.width,info.height)?.data
}
const qrResults=[]
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const c=await browser.newContext({viewport,locale:'ar-SA',timezoneId:'Asia/Riyadh',serviceWorkers:'block',acceptDownloads:true})
  const page=await c.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await c.route('**/*',route=>new URL(route.request().url()).origin==='https://rafeqi.3bot.dev'&&['GET','HEAD'].includes(route.request().method())?route.continue():route.abort())
  const response=await page.goto('https://rafeqi.3bot.dev/tools?tool=qr',{waitUntil:'domcontentloaded'})
  assert.equal(response.status(),200)
  await page.getByText('نص',{exact:true}).click()
  const input=page.getByLabel('نص رمز QR',{exact:true})
  const svg=page.getByRole('img',{name:'رمز QR المولّد'}).locator('svg')
  for(const payload of ['اختبار عربي محلي','🧪✨🙂','العربية 🧪✨ — QR']){
   await input.fill(payload)
   await svg.waitFor({state:'visible',timeout:10000})
   // Wait for the debounced SVG to encode the current text, then verify the rendered SVG.
   let decoded
   for(let i=0;i<50;i++){
    decoded=await decode(Buffer.from(await svg.evaluate(e=>e.outerHTML)))
    if(decoded===payload)break
    await page.waitForTimeout(100)
   }
   assert.equal(decoded,payload)
   const pending=page.waitForEvent('download')
   await page.getByRole('button',{name:'تنزيل PNG'}).click()
   const file=await pending
   assert.equal(file.suggestedFilename(),'rafeqi-qr.png')
   assert.equal(await decode(readFileSync(await file.path())),payload)
  }
  assert.deepEqual(errors,[])
  qrResults.push({viewport,roundtrips:3,pngDownloads:3,pageErrors:0})
  await c.close()
 }
 // Test the actual shared sync engine with real Web Locks and IndexedDB in
 // a fresh local browser context, but a completely synthetic in-memory RPC.
 const module=readFileSync('src/modules/unified/suite.mjs','utf8')
 const server=createServer((req,res)=>{
  if(req.url==='/suite.mjs'){res.writeHead(200,{'Content-Type':'application/javascript'});res.end(module)}
  else{res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>isolated sync fixture</title>')}
 })
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 try{
  const origin='http://127.0.0.1:'+server.address().port
  const c=await browser.newContext({serviceWorkers:'block'})
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  const page=await c.newPage()
  await page.goto(origin)
  const result=await page.evaluate(async()=>{
   const {start,checkpoint}=await import('/suite.mjs')
   const copy=x=>structuredClone(x)
   const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
   function check(v,label){if(!v)throw Error(label)}
   async function until(f){for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error('fixture timed out')}
   const results=[]
   for(const kind of ['notes','salary']){
    const owner='audit-fixture-'+kind
    const field=kind==='notes'?'notes':'expenses'
    const empty=kind==='notes'?{version:2,notes:[]}:{settings:{salary:1000},expenses:[],commitments:[],debts:[]}
    const row=(id,value)=>kind==='notes'?{id,content:value}:{id,amount:value}
    const a=row('a',kind==='notes'?'عربي 📝':15),b=row('b',kind==='notes'?'second':20)
    let local={...copy(empty),[field]:[a]},remote={...copy(empty),[field]:[b]}
    let rev=1,raw=JSON.stringify(local),writes=0,localWrites=0,statusText='',statusCount=0,conflict=false
    const engine=start({kind,owner,empty:copy(empty),
     read:async()=>({doc:copy(local),raw}),
     write:async(snap,target)=>{check(snap.raw===raw,'stale local write');local=copy(target);raw=JSON.stringify(local);localWrites++},
     validate:doc=>{check(doc&&Array.isArray(doc[field]),'invalid document');check(new Set(doc[field].map(x=>x.id)).size===doc[field].length,'duplicates');return copy(doc)},
     rpc:async(op,args)=>{if(op==='read')return {doc:copy(remote),rev};check(op==='write'&&args.expected===rev,'stale remote write');remote=copy(args.body);rev++;writes++;return {doc:copy(remote),rev}},
     status:(msg,c)=>{statusText=msg;conflict=!!c;statusCount++},valid:()=>true})
    try{
     await until(()=>statusCount>0)
     check(statusText.includes('تمت المزامنة'),'initial sync')
     check(local[field].length===2&&same(local,remote)&&writes===1&&localWrites===1,'initial merge')
     const initial=await checkpoint(kind+':'+owner+':first')
     check(initial&&initial.local[field].length===1&&initial.remote[field].length===1,'first backup')
     const cp=await checkpoint(kind+':'+owner)
     check(cp.rev===rev&&same(cp.base,local),'verified checkpoint')
     await engine.run()
     check(writes===1&&localWrites===1,'idempotence')
     local[field]=local[field].map(x=>x.id==='a'?row('a',kind==='notes'?'local edit':35):x);raw=JSON.stringify(local)
     remote[field]=remote[field].map(x=>x.id==='a'?row('a',kind==='notes'?'remote edit':45):x);rev++
     await engine.run()
     check(conflict&&writes===1&&localWrites===1,'conflict must not write')
     const before=await checkpoint(kind+':'+owner+':before')
     check(before.rev===rev&&!same(before.local,before.remote),'conflict backup')
     await engine.run('remote')
     check(same(local,remote)&&writes===1&&localWrites===2,'explicit remote choice')
     const saved=copy(remote)
     local=copy(empty);raw=null
     await engine.run()
     check(writes===1&&same(saved,remote)&&statusText.includes('معلّقة'),'storage clearing must not delete remote')
     results.push({kind,initialMerge:true,backup:true,idempotence:true,conflict:true,explicitChoice:true,missingStorageGuard:true})
    }finally{engine.stop()}
   }
   return results
  })
  console.log('3BOT_BROWSER_SYNC_AUDIT '+JSON.stringify({qr:qrResults,sync:result}))
  assert.equal(result.length,2)
  await c.close()
 }finally{await new Promise(resolve=>server.close(resolve))}
}finally{await browser.close()}
