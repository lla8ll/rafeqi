// Isolated trial. Bind to loopback. External access only behind a trusted TLS proxy.
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
process.umask(0o077)
const port=Number(process.env.PORT||4328),origin=process.env.PUBLIC_ORIGIN||'http://127.0.0.1:'+port
if(origin!=='http://127.0.0.1:'+port&&!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(origin))throw Error('HTTPS required')
const db=new DatabaseSync(process.env.DB||'family-demo.sqlite')
db.exec('CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY, rev INTEGER, items TEXT); CREATE TABLE IF NOT EXISTS members(key TEXT PRIMARY KEY,room TEXT,role TEXT,expire INTEGER,pending INTEGER,label TEXT,handle TEXT UNIQUE)')
const token=()=>randomBytes(24).toString('hex'),hash=s=>createHash('sha256').update(s).digest('hex')
const run=(q,...args)=>db.prepare(q).run(...args)
function grant(room,role,pending,label){
 const value=token();run('INSERT INTO members VALUES(?,?,?,?,?,?,?)',hash(value),room,role,Date.now()+(pending?900000:604800000),pending,label,token());return value
}
const html=readFileSync('Family.html')
const rate=new Map()
createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('X-Content-Type-Options','nosniff')
 const send=(status,obj)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(obj))}
 if(req.url==='/'&&req.method==='GET'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(html)}
 if(req.url!=='/api'||req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return send(403,{})
 try{
 let raw='';req.setEncoding('utf8')
 for await(const s of req){raw+=s;if(raw.length>120000)return send(413,{})}
 const a=JSON.parse(raw),now=Date.now(),client=req.socket.remoteAddress
 if(['create','claim','invite'].includes(a.op)){
 const count=(rate.get(client)||[]).filter(x=>now-x<60000);if(count.length>=25)return send(429,{})
 rate.set(client,[...count,now])
 }
 if(a.op==='create'){
 const room=token();run('INSERT INTO rooms VALUES(?,0,?)',room,'[]')
 return send(200,{token:grant(room,'owner',0,'المنظّم')})
 }
 const key=hash(String(a.token)),m=db.prepare('SELECT * FROM members WHERE key=? AND expire>?').get(key,now)
 if(!m)return send(401,{})
 const {room,role}=m
 if(a.op==='claim'&&m.pending){
 db.exec('BEGIN IMMEDIATE')
 try{if(run('DELETE FROM members WHERE key=? AND pending=1',key).changes!==1)throw Error()
 const access=grant(room,role,0,m.label);db.exec('COMMIT');return send(200,{token:access})}catch{db.exec('ROLLBACK');return send(401,{})}
 }
 if(m.pending)return send(401,{})
 if(a.op==='invite'&&role==='owner'&&['read','edit'].includes(a.role))return send(200,{code:grant(room,a.role,1,String(a.label||'ضيف').slice(0,50))})
 if(a.op==='revoke'&&role==='owner'){run("DELETE FROM members WHERE room=? AND handle=? AND role!='owner'",room,String(a.handle));return send(200,{})}
 if(a.op==='put'&&role!=='read'){
 if(!Array.isArray(a.items)||a.items.length>300||a.items.some(x=>!x||typeof x.id!=='string'||typeof x.title!=='string'||!x.title.trim()||x.title.length>150||typeof x.qty!=='string'||x.qty.length>80||typeof x.done!=='boolean'||(x.kind&&!['tasks','shop','calendar'].includes(x.kind))||(x.date&&!/^\d{4}-\d{2}-\d{2}$/.test(String(x.date)))||(x.time&&!/^\d{2}:\d{2}$/.test(String(x.time))))||new Set(a.items.map(x=>x.id)).size!==a.items.length)return send(400,{})
 const items=a.items.map(({id,title,qty,done,kind,date,time})=>({id,title,qty,done,kind:kind||'shop',date:String(date||''),time:String(time||'')}))
 if(!run('UPDATE rooms SET items=?,rev=rev+1 WHERE id=? AND rev=?',JSON.stringify(items),room,a.rev).changes)return send(409,{})
 }else if(a.op!=='get')return send(403,{})
 const r=db.prepare('SELECT * FROM rooms WHERE id=?').get(room)
 send(200,{role,rev:r.rev,items:JSON.parse(r.items),members:role==='owner'?db.prepare("SELECT handle,label,role,pending FROM members WHERE room=? AND role!='owner' AND expire>?").all(room,now):[]})
 }catch{send(400,{})}
}).listen(port,'127.0.0.1',()=>console.log(origin))
