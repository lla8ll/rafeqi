import {nextBirthday} from './family.js'
import {createStore,get,update} from 'idb-keyval'
export const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
export function day(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export const date=s=>new Date(s+'T12:00:00')
export function shift(s,n){let a=date(s);a.setDate(a.getDate()+n);return day(a)}
export const fmt=(s,opts={day:'numeric',month:'long'})=>s&&isFinite(date(s))?date(s).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn',opts):'دون تاريخ'
export const money=x=>Number(x||0).toLocaleString('en-US',{maximumFractionDigits:2})+' ر.س'
export function demo(t){
 let rows=[]
 const add=(k,title,rest={})=>rows.push({id:id(),k,title,...rest})
 ;[['نور','أم'],['عمر','أب'],['ليان','ابنة'],['سامي','ابن']].forEach(([title,relation],i)=>add('people',title,{relation,id:'m'+i,parents:i>=2?['m0','m1']:[],birthDate:i===2?('2016'+shift(t,6).slice(4)):''}))
 add('calendar','عشاء العائلة',{date:t,time:'19:30',type:'تجمّع',note:'في الحديقة'})
 add('calendar','زيارة الجدّة',{date:shift(t,2),time:'17:00',type:'زيارة'})
 add('calendar','رحلة نهاية الأسبوع',{date:shift(t,4),type:'إجازة'})
 add('tasks','ترتيب غرفة الألعاب',{member:'m3',date:t})
 add('tasks','تجهيز طاولة العشاء',{member:'m2',date:t})
 add('tasks','ريّ النباتات',{member:'m1',date:t,done:true})
 ;['حليب','خبز أسمر','تفاح','قهوة'].forEach((title,i)=>add('shop',title,{qty:['٢ لتر','كيس','١ كجم','علبة'][i],done:i===3}))
 add('money','ميزانية الشهر',{type:'ميزانية',amount:5000,date:t})
 add('money','تموين المنزل',{type:'مصروف',amount:850,date:t})
 add('money','اشتراك الإنترنت',{type:'التزام',amount:250,date:t})
 add('health','موعد طبيب الأسنان',{type:'موعد',member:'m3',date:shift(t,1),time:'16:00'})
 add('school','قراءة قصة قصيرة',{type:'واجب',member:'m2',date:t,points:5})
 add('school','مراجعة جدول الضرب',{type:'واجب',member:'m3',date:t,points:10,done:true})
 add('docs','جواز السفر',{member:'m1',date:shift(t,17)})
 add('memories','أول رحلة إلى البحر',{album:'رحلاتنا',date:shift(t,-12),note:'شاهدنا الغروب من الشاطئ.'})
 add('gifts','ألوان مائية',{member:'m2',budget:90,status:'idea'})
 return rows
}
export function agenda(rows,t){
 return rows.flatMap(r=>{
 if(r.k==='people'){const b=nextBirthday(r.birthDate,t);return b?[{...r,date:b.date,title:'ميلاد '+r.title}]:[]}
 if(!r.date||!['calendar','school','tasks','health','docs','money'].includes(r.k)||r.done||(r.k==='money'&&r.type!=='التزام'))return []
 return [{...r,title:r.k==='docs'?'انتهاء '+r.title:r.title}]
 }).sort((a,b)=>(a.date+(a.time||'23:59')).localeCompare(b.date+(b.time||'23:59')))
}
let db
function store(){return db??=createStore('family-preview-2026-v1','private')}
export const load=key=>get(key,store())
export async function commit(key,old,rows){
 const rev=old.rev+1
 await update(key,prev=>{
 if((prev?.rev||0)!==old.rev)throw Error('تغيّرت البيانات في نافذة ثانية. حدّث الصفحة قبل إعادة المحاولة.')
 return {rev,rows,previous:old.rows}
 },store())
 return {rev,rows,previous:old.rows}
}
export const kinds=['people','tasks','calendar','shop','money','health','school','docs','memories','emergency','gifts']
export function unpack(payload){
 const read=k=>JSON.parse(payload.data['rafeqi:family:'+k]||'[]')
 const out=payload.data['rafeqi:family:previewV1']?read('previewV1'):[
 ...read('members').map(r=>({...r,k:'people',title:r.name,note:r.notes||'',clothes:r.sizes?.clothes||'',shoes:r.sizes?.shoes||''})),
 ...read('gifts').map(r=>({...r,k:'gifts',member:r.memberId}))]
 if(!Array.isArray(out)||out.some(r=>!r||!kinds.includes(r.k)||!r.id||!r.title||typeof r.title!=='string'||typeof r.id!=='string'||Object.entries(r).some(([k,v])=>v!=null&&!['sizes','parents'].includes(k)&&!['string','number','boolean'].includes(typeof v))||(r.parents&&(!Array.isArray(r.parents)||r.parents.some(x=>typeof x!=='string')))||(r.birthDate&&!/^\d{4}-\d{2}-\d{2}$/.test(r.birthDate))||(r.photo&&!/^data:image\/(jpeg|png|webp);base64,/.test(r.photo))))throw Error('تعذرت قراءة بنية النسخة')
 if(new Set(out.map(r=>r.id)).size!==out.length)throw Error('تعارض معرّفات داخل الملف')
 return out
}
export function merge(old,incoming){
 let same=0,conflicts=0;const by=new Map(old.map(r=>[r.id,r]))
 const blocked=new Set(incoming.filter(r=>r.k==='people'&&by.has(r.id)&&by.get(r.id).title!==r.title).map(r=>r.id))
 const fresh=incoming.filter(r=>{if(blocked.has(r.member)||r.parents?.some(p=>blocked.has(p))){conflicts++;return false}const prev=by.get(r.id);if(!prev)return true;if(JSON.stringify(prev)===JSON.stringify(r))same++;else conflicts++;return false})
 return {fresh,same,conflicts}
}
export function validParents(rows,r){
 const visited=new Set(),q=[...(r.parents||[])]
 while(q.length){const p=q.pop();if(p===r.id)return false;if(visited.has(p))continue;visited.add(p);q.push(...(rows.find(x=>x.id===p)?.parents||[]))}
 return true
}
