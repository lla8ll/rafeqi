import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../core/auth.jsx'
import { supabase } from '../../core/supabase.js'
import { start, downloadBackup } from './suite.mjs'
import { emptyState } from './logic.mjs'
import { validateBackupState } from './backup.mjs'
import { decodeNotes } from './notebook.ts'
import { todayISO } from '../../core/format.js'
import { createStore, get, update } from 'idb-keyval'

const name = k => k === 'notes' ? 'Notes' : 'Salary'
const channel = (k,u) => 'suite:' + k + ':' + u
const engines = new Map()
const messages = new Map()
const notify = id => window.dispatchEvent(new CustomEvent('suite-update',{detail:id}))
const empty = k => k === 'notes' ? {version:2,notes:[]} : emptyState()
function validate(k,d) {
  if(k==='salary') return validateBackupState(d)
  const raw=JSON.stringify(d)
  if(raw.length>4500000)throw Error('size')
  return {version:2,notes:decodeNotes(raw)}
}
let store
function db(){return store ||= createStore('3bot-live-v1','live')}
async function read(id,k){return (await get(id,db())) || {seq:0,doc:empty(k)}}
async function write(id,k,snap,doc){
  const clean=validate(k,doc)
  await update(id,old=>{
    if((old?.seq||0)!==snap.seq)throw Error('retry')
    return {seq:snap.seq+1,doc:clean}
  },db())
  notify(id)
  try { localStorage.setItem(id+':change',String(snap.seq+1)) } catch { /* refreshed on focus */ }
}
async function rpc(kind,owner,op,args={}) {
  const {data,error}=await supabase.rpc('suite_v1',{app_name:kind,op,account_id:owner,...args})
  if(error)throw Error('rpc')
  return data
}
function enabled(id){try{return localStorage.getItem(id)==='on'}catch{return false}}
export function SuiteRunner(){
  const {user,ready,pendingFirstSync,recovery}=useAuth()
  const owner=user?.id
  useEffect(()=>{
    if(!ready||!owner||pendingFirstSync||recovery)return
    const ids=['notes','salary'].map(k=>channel(k,owner))
    function reconcile(){
      for(const [i,k] of ['notes','salary'].entries()){
        const id=ids[i]
        if(!enabled(id)){
          engines.get(id)?.stop();engines.delete(id);messages.delete(id)
        }else if(!engines.has(id)){
          const engine=start({kind:k,owner,empty:empty(k),validate:d=>validate(k,d),
            valid:()=>enabled(id),rpc:(op,args)=>rpc(k,owner,op,args),
            read:()=>read(id,k),write:(snap,doc)=>write(id,k,snap,doc),
            status:(text,conflict)=>{messages.set(id,{text,conflict});notify(id)}})
          engines.set(id,engine)
        }
        notify(id)
      }
    }
    reconcile()
    window.addEventListener('suite-config',reconcile)
    window.addEventListener('storage',reconcile)
    return ()=>{
      window.removeEventListener('suite-config',reconcile)
      window.removeEventListener('storage',reconcile)
      for(const id of ids){engines.get(id)?.stop();engines.delete(id);messages.delete(id)}
    }
  },[owner,ready,pendingFirstSync,recovery])
  return null
}
export function CloudControls({kind,owner,Records}){
  const id=channel(kind,owner)
  const [snap,setSnap]=useState(null)
  const [code,setCode]=useState('')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [,refresh]=useState(0)
  const notes=kind==='notes'
  const active=enabled(id)
  const { pendingFirstSync, recovery } = useAuth()
  useEffect(()=>{
    let alive=true
    function reload(e){
      if(e&&e.detail!==id)return
      refresh(x=>x+1)
      read(id,kind).then(s=>{if(alive)setSnap(old=>old?.seq>=s.seq?old:s)}).catch(()=>setError('تعذّر فتح تخزين الجهاز'))
    }
    reload();window.addEventListener('suite-update',reload)
    return ()=>{alive=false;window.removeEventListener('suite-update',reload)}
  },[id,kind])
  useEffect(()=>{if(!code)return;const timer=setTimeout(()=>setCode(''),600000);return ()=>clearTimeout(timer)},[code])
  const msg=messages.get(id)
  function toggle(on){
    localStorage.setItem(id,on?'on':'off')
    window.dispatchEvent(new Event('suite-config'))
    setCode('')
  }
  async function handle(fn){
    setBusy(true);setError('')
    try{return await fn()}catch{setError('لم تكتمل العملية. تحقق من الاتصال وأعد المحاولة.')}
    finally{setBusy(false)}
  }
  function mutate(fn){
    return handle(async()=>{
      const d=structuredClone(snap.doc)
      fn(d)
      await write(id,kind,snap,d)
      engines.get(id)?.run()
      return true
    })
  }
  const button='rounded-xl bg-sand-100 font-bold px-3 py-2 text-sm'
  if (pendingFirstSync || recovery) return <p>أكمل إعداد حساب رفيقي والمزامنة الأولى قبل ربط التطبيقات.</p>
  return <section className="my-3 p-3 border border-sand-200 rounded-xl text-sm space-y-2" dir="rtl">
    <h3 className="font-extrabold">مزامنة {name(kind)}</h3>
    <p>سجل خاص بحسابك عبر Supabase. المزامنة أثناء فتح التطبيق. تبقى النسخ المحلية على هذا الجهاز بعد الخروج، ولا تُرفع الملفات المستوردة يدويًا أو بيانات الأقسام الأخرى.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={button} disabled={busy} onClick={()=>handle(()=>toggle(!active))}>{active?'إيقاف على هذا الجهاز':'تفعيل على هذا الجهاز'}</button>
      {active && <>
        <button className={button} type="button" disabled={busy} onClick={()=>handle(async()=>{setCode((await rpc(kind,owner,'pair')).code)})}>إنشاء رمز ربط</button>
        <button className={button} type="button" onClick={()=>engines.get(id)?.run()}>مزامنة الآن</button>
        <button className={button} type="button" onClick={()=>handle(()=>downloadBackup(kind,owner))}>نسخة ما قبل المزامنة</button>
      </>}
      <button className={button} type="button" disabled={busy} onClick={()=>handle(async()=>{
        if(confirm('إبطال جميع رموز هذا التطبيق وفصل أجهزته دون حذف البيانات؟')){
          await rpc(kind,owner,'revoke');setCode('');setError('أُلغيت الرموز')
        }
      })}>فصل أجهزة {name(kind)}</button>
    </div>
    {code && <div className="p-2 border rounded-xl">
      <p>رمز خاص لجهاز واحد لمدة 10 دقائق. لا تشاركه. ألصقه في {notes?'Move داخل Notes':'قسم النسخ الاحتياطي في Salary'}.</p>
      <code dir="ltr" className="block break-all select-all">{code}</code>
      <button className="underline" type="button" onClick={()=>handle(()=>navigator.clipboard.writeText(code))}>نسخ الرمز</button>
    </div>}
    <p role="status">{error || (active ? msg?.text || 'بانتظار المزامنة' : 'متوقفة')}</p>
    {active && msg?.conflict && ['local','remote'].map(x=><button key={x} className={button} type="button" onClick={()=>{
      if(confirm('سيُعتمد الاختيار على جميع الأجهزة للسجلات المتعارضة. متابعة؟'))engines.get(id)?.run(x)
    }}>{x==='local'?'اعتماد المحلي':'اعتماد السحابة'}</button>)}
    {!Records && <Link className="underline" to={notes?'/agenda':'/finance'}>{notes?'فتح الدفتر الموحّد':'فتح السجل المالي'}</Link>}
    {Records && active && snap && <>
      <form className="space-y-2" onSubmit={async e=>{
        e.preventDefault()
        const form=e.currentTarget
        const text=form.elements.label.value.trim()
        const amount=Number(form.elements.amount?.value)
        if(!text)return
        const id=crypto.randomUUID(), now=new Date().toISOString()
        const saved=await mutate(d=>{
          if(notes)d.notes.unshift({id,content:text,createdAt:now,updatedAt:now,deletedAt:null,isPinned:false})
          else d.expenses.unshift({id,name:text,amount,date:todayISO()})
          validate(kind,d)
        })
        if(saved)form.reset()
      }}>
        <textarea name="label" rows={2} required maxLength={notes?100000:120} className="w-full p-2 border rounded-xl" placeholder={notes?'ملاحظة جديدة في Notes':'اسم المصروف في Salary'} />
        {!notes && <input name="amount" className="w-full p-2 border rounded-xl" type="number" required min="0.01" step="0.01" placeholder="المبلغ" />}
        <button className={button} disabled={busy} type="submit">{notes?'إضافة ملاحظة':'إضافة مصروف'}</button>
      </form>
      <Records key={snap.seq} busy={busy} notes={notes} imported={notes?snap.doc.notes.filter(n=>!n.deletedAt):snap.doc}
        edit={(field,row,value)=>mutate(d=>{
          const entry=d[field].find(x=>x.id===row)
          if(notes){entry.content=value;entry.updatedAt=new Date().toISOString()}
          else entry.paid=!entry.paid
        })}/>
    </>}
  </section>
}
