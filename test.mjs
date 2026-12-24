import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from './worker.mjs'
const db=new DatabaseSync(':memory:')
for(const f of ['schema','templates','meituan','jd'])db.exec(readFileSync(f+'.sql','utf8'))
const env={DB:{prepare(q){const stmt=db.prepare(q);return {all:()=>({results:stmt.all()})}}}}
const get=(p,method='GET')=>worker.fetch(new Request('https://example.org/api/'+p,{method}),env)
const rows=await (await get('catalog')).json()
assert.equal(rows.length,115)
assert.equal(new Set(rows.map(x=>x.platform)).size,12)
assert.equal(new Set(rows.map(x=>x.level_id)).size,39)
assert.equal(rows.filter(x=>x.benefit_name).length,83)
const jd=rows.filter(x=>x.platform==='京东 PLUS 会员')
assert.equal(jd.length,17)
assert.equal(jd.filter(x=>x.times!==null).length,1)
assert.equal(jd.find(x=>x.times===1).period,'月')
const room=rows.find(x=>x.level==='黑金会员'&&x.benefit_name==='免费升房')
assert.equal(room.times,3)
assert.equal(room.period,'季度')
assert.equal((await (await get('catalog.csv')).text()).trim().split('\n').length,116)
for(const p of ['me','benefits','keys'])assert.equal((await get(p)).status,401)
assert.equal((await get('catalog','POST')).status,405)
assert.equal((await get('register','POST')).status,403)
console.log('catalog, CSV and authorization OK')
