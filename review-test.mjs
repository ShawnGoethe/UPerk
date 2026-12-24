import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import worker from './worker.mjs'
const sqlite=new DatabaseSync(':memory:')
for(const file of ['schema','templates','meituan','jd','ctrip','cards','review','catalog-clock'])sqlite.exec(readFileSync(file+'.sql','utf8'))
const env={ADMIN_ID:'123',DB:{batch:arr=>arr.map(s=>s.run()),prepare(q){
 const s=sqlite.prepare(q);let a=[]
 return {bind(...v){a=v;return this},all(){return {results:s.all(...a)}},run(){return {meta:s.run(...a)}},first(key){const x=s.get(...a);return key?x?.[key]:x}}
}}}
let cookie=''
async function call(p,d,status=200){
 const r=await worker.fetch(new Request('https://example.com/api/'+p,{method:d?'POST':'GET',body:d?JSON.stringify(d):undefined,headers:{'Content-Type':'application/json',cookie}}),env)
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 const data=await r.json()
 assert.equal(r.status,status,JSON.stringify(data).slice(0,150))
 return data
}
const changed={...(await call('catalog'))[5],quota:'7次/月',confirmed:true,source:'ai'}
const {id}=await call('submissions',changed,201)
await call('submissions',changed,409)
await call('admin/list',null,401)
await call('admin/decide',{id,state:'approved'},401)
assert.equal((await call('catalog')).some(r=>r.quota==='7次/月'),false)
sqlite.prepare("INSERT INTO review_auth VALUES('setup',?,unixepoch()+120)").run(createHash('sha256').update('test').digest('hex'))
await call('admin/unlock',{code:'test'})
await call('admin/unlock',{code:'test'},403)
assert.equal((await call('admin/list')).list.length,1)
await call('admin/decide',{...changed,id,state:'approved',quota:'8次/月'})
await call('admin/decide',{...changed,id,state:'approved'},409)
assert((await call('catalog')).some(r=>r.times===8&&r.period==='月'))
const add={...changed,platform:'test',image:'data:image/jpeg;base64,/9j/AA=='}
for(const state of ['rejected','approved','deleted']){
 const d={...add,quota:state==='deleted'?'expired':add.quota}
 const {id}=await call('submissions',d,201)
 assert((await call('admin/image?id='+id)).image)
 await call('admin/decide',{...d,id,state})
 assert(!(await call('admin/image?id='+id)).image)
 assert.equal((await call('catalog')).some(r=>r.platform==='test'),state==='approved')
}
await call('admin/logout',{})
await call('admin/list',null,401)
console.log('moderation tests passed')

