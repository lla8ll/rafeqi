import {encryptBackup,decryptBackup} from './backup.js'
import {unpack,merge,validParents,agenda} from './data.js'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const secret='sample-pass', payload={app:'rafeqi',version:1,data:{'rafeqi:family:members':JSON.stringify([{id:'p1',name:'تجربة',relation:'أخ',sizes:{clothes:'L',shoes:'40'},notes:'بيانات اختبار'}]),'rafeqi:family:gifts':JSON.stringify([{id:'g1',title:'قلم',memberId:'p1',status:'idea',budget:16}]),'rafeqi:finance:items':'[{"secret":"ignore"}]'},files:{}}
const bytes=await encryptBackup(payload,secret)
writeFileSync('/tmp/sample.rafeqi',bytes)
await assert.rejects(()=>decryptBackup(bytes,'incorrect'))
const rows=unpack((await decryptBackup(bytes,secret)).payload)
assert.equal(rows.length,2);assert.equal(rows[0].shoes,'40');assert.equal(rows[1].member,'p1')
assert.equal(merge(rows,rows).fresh.length,0)
assert.equal(merge(rows,[{...rows[1],title:'آخر'}]).conflicts,1)
assert(!validParents([{id:'a',parents:['b']}],{id:'b',parents:['a']}))
assert.equal(agenda([{k:'people',birthDate:'2020-02-29'}],'2027-02-01')[0].date,'2027-02-28')
console.log('encrypted import, conflict, date and cycle checks passed')
