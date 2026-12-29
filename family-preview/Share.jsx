import {useEffect,useState} from 'react'
import {id} from './data.js'
import {Check,Copy,Users,Plus,Trash2} from 'lucide-react'
const key='family-sandbox-room'
const roles={owner:'المنظّم',read:'مشاهدة',edit:'تعديل'}
async function call(op,data={}){
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,token:sessionStorage.getItem(key),...data})})
 if(!r.ok)throw Error(r.status===409?'تغيّرت القائمة. حدّثها ثم أعد المحاولة.':r.status===401?'انتهت الصلاحية أو أُلغي الوصول.':'تعذر الاتصال بالخادم التجريبي')
 return r.json()
}
export const invite=location.hash.startsWith('#join=')?location.hash.slice(6):''
if(invite)history.replaceState(null,'',location.pathname)
export default function Share({notify,rows}){
 const [room,set]=useState(null),[url,link]=useState(''),[err,error]=useState(''),[name,label]=useState(''),[role,roleSet]=useState('read'),[text,edit]=useState(''),[busy,lock]=useState(false)
 const [kind,setKind]=useState('shop'),[date,setDate]=useState(''),[time,setTime]=useState('')
 const channels={shop:'المقاضي',calendar:'المواعيد',tasks:'المهام'}
 const local=rows.filter(r=>r.k===kind&&!r.done)
 const server=location.protocol!=='file:'&&location.pathname==='/'
 async function refresh(){
 const token=sessionStorage.getItem(key);if(!token)return
 try{const res=await call('get');if(token===sessionStorage.getItem(key)){set(prev=>prev&&prev.rev>res.rev?prev:res);error('')}}catch(e){set(null);error(e.message)}
 }
 useEffect(()=>{if(!server)return;refresh();const t=setInterval(refresh,3500);return()=>clearInterval(t)},[])
 async function perform(fn){if(busy)return;lock(true);try{await fn();await refresh()}catch(e){error(e.message)}finally{lock(false)}}
 const put=items=>perform(async()=>{await call('put',{items,rev:room.rev});edit('')})
 const create=op=>perform(async()=>{const d=await call(op,{token:invite});sessionStorage.setItem(key,d.token);set(null);link('')})
 const copy=async s=>{try{await navigator.clipboard.writeText(s);notify('نُسخ النص')}catch{window.prompt('انسخ النص',s)}}
 const simple=local.map(x=>[x.title,x.qty,x.date,x.time].filter(Boolean).join(' ')).join('\n')
 return <><article><Users/><h3>مساحة العائلة المشتركة</h3><div className="tabs">{Object.entries(channels).map(([k,v])=><button key={k} className={kind===k?'active':''} onClick={()=>{setKind(k);edit('');setDate('');setTime('')}}>{v}</button>)}</div><p>تسري صلاحية الضيف على القوائم الثلاث المشتركة. لا يطّلع على بياناتك المحلية. لا تُرفع ملفات الأشخاص أو صورهم أو سجلاتهم. الدعوة لمرة واحدة خلال 15 دقيقة. صلاحية الجلسة 7 أيام كحد أقصى، وتنتهي في هذا المتصفح بإغلاق التبويب.</p>
 {!server&&<p className="tip">في هذا الملف تقدر تنسخ نص القائمة المختارة. الدعوات والتحديث بين الأجهزة يحتاجان خادم التجربة المرفق.</p>}
 {simple&&<button className="soft" onClick={()=>copy(simple)}><Copy/> نسخ {channels[kind]} المحلية</button>}
 {server&&invite&&!room&&<button className="primary" disabled={busy} onClick={()=>create('claim')}>انضمام بالدعوة</button>}
 {server&&!room&&!invite&&<button className="primary" disabled={busy} onClick={()=>create('create')}>إنشاء قائمة مشتركة فارغة</button>}
 {err&&<p role="alert">{err}</p>}</article>
 {room&&<><article><h3>{channels[kind]} · {roles[room.role]}</h3>
 {room.items.filter(x=>(x.kind||"shop")===kind).sort((a,b)=>(a.date||"").localeCompare(b.date||"")).map(x=><div className="row" key={x.id}><button aria-label={'حالة '+x.title} disabled={busy||room.role==='read'} className={'check '+(x.done?'done':'')} onClick={()=>put(room.items.map(y=>x===y?{...y,done:!y.done}:y))}>{x.done&&<Check/>}</button><b>{x.title} {x.qty}<small>{x.date} {x.time}</small></b>{room.role==='owner'&&<button aria-label="إزالة" onClick={()=>put(room.items.filter(y=>y!==x))}><Trash2/></button>}</div>)}
 {!room.items.some(x=>(x.kind||"shop")===kind)&&<p>القائمة فارغة</p>}
 {room.role!=='read'&&<>{kind!=='shop'&&<><label>التاريخ<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>الوقت<input type="time" value={time} onChange={e=>setTime(e.target.value)}/></label></>}<form className="row" onSubmit={e=>{e.preventDefault();if(kind==="calendar"&&!date){notify("اختر التاريخ");return}if(text.trim())put([...room.items,{id:id(),title:text.trim(),qty:'',done:false,kind,date,time}])}}><input maxLength="150" value={text} onChange={e=>edit(e.target.value)} placeholder={kind==="shop"?"صنف مشترك":kind==="calendar"?"موعد مشترك":"مهمة مشتركة"}/><button disabled={busy} className="primary"><Plus/>إضافة</button></form></>}
 {room.role==='owner'&&local.length>0&&<button onClick={()=>{let fresh=local.filter(x=>!x.done&&!room.items.some(y=>y.id===x.id));if(fresh.length&&confirm('مشاركة العناوين والكميات والتواريخ التالية مع المدعوين؟\n'+fresh.map(x=>[x.title,x.date,x.time,x.qty].filter(Boolean).join(' ')).join('\n')))put([...room.items,...fresh.map(({id,title,qty,date,time})=>({id,title,qty:qty||'',date:date||'',time:time||'',kind,done:false}))]);else if(!fresh.length)notify('لا أصناف جديدة')}} className="soft">اختيار مشاركة {channels[kind]} المحلية</button>}</article>
 {room.role==='owner'&&<article><h3>دعوة فرد</h3><label>اسم الدعوة<input value={name} onChange={e=>label(e.target.value)}/></label><label>الصلاحية<select value={role} onChange={e=>roleSet(e.target.value)}><option value="read">مشاهدة فقط</option><option value="edit">إضافة وتحديد الإنجاز</option></select></label>
 <button className="primary" disabled={busy} onClick={()=>perform(async()=>link(location.origin+'/#join='+(await call('invite',{role,label:name})).code))}>إنشاء رابط دعوة</button>
 {url&&<><input dir="ltr" readOnly value={url}/><button className="soft" onClick={()=>copy(url)}>نسخ الرابط</button></>}
 {room.members.map(m=><div className="row" key={m.handle}><b>{m.label} · {roles[m.role]} {m.pending?'· معلّقة':''}</b><button className="danger" onClick={()=>perform(async()=>{await call('revoke',{handle:m.handle});link('')})}>إلغاء</button></div>)}</article>}
 </>}</>
}
