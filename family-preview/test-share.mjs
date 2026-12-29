import assert from 'node:assert/strict'
const origin='http://127.0.0.1:4328'
async function request(op,token,extra={},status=200){
 const res=await fetch(origin+'/api',{method:'POST',headers:{'Content-Type':'application/json',origin},body:JSON.stringify({op,token,...extra})})
 assert.equal(res.status,status,op)
 return res.json()
}
const owner=(await request('create')).token,other=(await request('create')).token
const guest=async role=>{const {code}=await request('invite',owner,{role});await request('get',code,{},401);const {token}=await request('claim',code);await request('claim',code,{},401);return token}
const reader=await guest('read'),editor=await guest('edit')
const change={rev:0,items:[{id:'1',qty:'2',title:'مثال',done:false,privateData:123}]}
await request('put',reader,change,403)
await request('invite',editor,{role:'edit'},403)
await request('put',editor,change)
await request('put',owner,change,409)
const a=await request('get',reader)
assert.equal(a.items[0].privateData,undefined);assert.equal(a.items[0].qty,'2');assert.equal(a.members.length,0)
assert.equal((await request('get',other)).items.length,0)
const handle=(await request('get',owner)).members.find(m=>m.role==='edit').handle
await request('revoke',owner,{handle})
await request('get',editor,{},401)
console.log('room isolation, role, stale update, single use and revocation passed')
