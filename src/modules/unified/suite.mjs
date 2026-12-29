// Shared protocol v1. No client clock decides conflicts. IDs are scoped by collection.
function canonical(v) {
  if (Array.isArray(v)) return v.map(canonical)
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]))
  return v
}
const equal = (a,b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b))
export function combine(kind, base, local, remote, choice) {
  let conflicts = 0
  const pick = (b,l,r) => {
    if (equal(l,r) || equal(r,b)) return l
    if (equal(l,b)) return r
    conflicts++
    return choice === 'remote' ? r : l
  }
  const result = kind==='notes' ? {version:2} : {settings:pick(base.settings,local.settings,remote.settings)}
  for (const field of kind==='notes'?['notes']:['expenses','commitments','debts']) {
    const [b,l,r] = [base,local,remote].map(d => {
      const map=new Map(d[field].map(item=>[item.id,item]))
      if(map.size!==d[field].length) throw Error('duplicate')
      return map
    })
    const ids = new Set([...r.keys(),...l.keys()])
    result[field]=Array.from(ids,id=>pick(b.get(id),l.get(id),r.get(id))).filter(Boolean)
  }
  return {result,conflicts}
}
let database
function db() {
  if (!database) database=new Promise((resolve,reject)=>{
    const req=indexedDB.open('3bot-sync-v1',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('checkpoints')
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>resolve(req.result)
  })
  return database
}
export async function checkpoint(key,value) {
  const conn=await db()
  return new Promise((resolve,reject)=>{
    const tx=conn.transaction('checkpoints',value===undefined?'readonly':'readwrite')
    const store=tx.objectStore('checkpoints')
    const request=value===undefined?store.get(key):store.put(value,key)
    tx.oncomplete=()=>resolve(request.result)
    tx.onabort=()=>reject(tx.error)
  })
}
export function start({kind,owner,empty,read,write,validate,rpc,status,valid}) {
  const key=kind+':'+owner
  let closed=false, active=false, pending=null
  const check=()=>{if(closed||!valid())throw Error('stopped')}
  async function run(choice) {
    if(closed||active||!valid()||document.hidden)return
    active=true
    try {
      await navigator.locks.request('3bot:'+key,async()=>{
        check()
        const previous=await checkpoint(key)
        const snap=await read()
        const local=validate(snap.doc)
        // Clearing a site's storage must not act as an explicit deletion on other devices.
        if(previous && snap.raw===null && !equal(previous.base,empty)) throw Error('missing')
        const {doc,rev}=await rpc('read')
        check()
        if(!Number.isSafeInteger(rev)||rev<0||rev<(previous?.rev||0))throw Error('version')
        const remote=doc===null && rev===0 ? empty : validate(doc)
        const base=previous?.base||empty
        if(previous && previous.rev===rev && equal(previous.base,local) && equal(local,remote)) {
          pending=null; status('تمت المزامنة · '+new Date().toLocaleTimeString('ar-SA'));return
        }
        const decision=pending && pending.rev===rev && equal(pending.local,local) ? choice : undefined
        const {result,conflicts}=combine(kind,base,local,remote,decision)
        const target=validate(result)
        if(!previous || !equal(target,local) || !equal(target,remote) || conflicts) {
          const backup={local,remote,rev}
          const slot=key+':before'
          if(!previous && !await checkpoint(key+':first')) await checkpoint(key+':first',backup)
          if(!equal(await checkpoint(slot),backup)) {
            await checkpoint(slot,backup)
            if(!equal(await checkpoint(slot),backup))throw Error('backup')
          }
        }
        check()
        if(conflicts&&!decision) {
          pending={local,rev}
          status('تعارض في '+conflicts+' سجل. احتفظ بنسخة ثم اختر التعديلات المعتمدة.',true)
          return
        }
        pending=null
        if(!equal((await read()).doc,snap.doc))throw Error('retry')
        check()
        let revision=rev
        if(!equal(target,remote)) {
          const saved=await rpc('write',{expected:rev,body:target})
          if(!equal(saved.doc,target)||saved.rev!==rev+1)throw Error('verify')
          revision=saved.rev
        }
        check()
        if(!equal(local,target)) {
          await write(snap,target)
          if(!equal(validate((await read()).doc),target))throw Error('verify')
        }
        check()
        if(!previous||previous.rev!==revision||!equal(previous.base,target))
          await checkpoint(key,{rev:revision,base:target})
        status('تمت المزامنة · '+new Date().toLocaleTimeString('ar-SA'))
      })
    } catch(e) {
      if (!closed) status(e.message==='denied'?'انتهى الربط أو أُلغي. أعد الربط.':
        e.message==='retry'?'تغيّرت البيانات، ستتم إعادة المحاولة':
        'المزامنة معلّقة. تحقّق من الاتصال والمساحة والبيانات. ستتم إعادة المحاولة.')
    } finally {active=false}
  }
  const tick=()=>run()
  const timer=setInterval(tick,30000)
  window.addEventListener('online',tick)
  window.addEventListener('focus',tick)
  document.addEventListener('visibilitychange',tick)
  tick()
  return {run,stop(){closed=true;clearInterval(timer);window.removeEventListener('online',tick)
    window.removeEventListener('focus',tick);document.removeEventListener('visibilitychange',tick)}}
}
export async function downloadBackup(kind,owner) {
  const id=kind+':'+owner
  const data={first:await checkpoint(id+':first'),before:await checkpoint(id+':before')}
  if(!data.before)throw Error('missing')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  a.download=kind+'-before-sync.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
