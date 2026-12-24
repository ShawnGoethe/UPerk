import {review} from './review.mjs'
import {publicAPI} from './catalog.mjs'
import {randomBytes,createHash,timingSafeEqual,pbkdf2Sync} from 'node:crypto'
import {Buffer} from 'node:buffer'
const random=()=>randomBytes(32).toString('hex')
const digest=t=>createHash('sha256').update(t).digest('hex')
const reply=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}})
function fail(error,status=400){throw reply({error},status)}
function str(v,n,required=false){
 if(typeof v!=='string'||v.trim().length>n||required&&!v.trim())fail('请检查必填项和文字长度')
 return v.trim()
}
function num(v,max=1000000){
 if(!Number.isInteger(v)||v<0||v>max)fail('次数或提醒天数无效')
 return v
}
function date(v=''){
 if(v!==''&&(typeof v!=='string'||!/^\d{4}-\d\d-\d\d$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v))fail('日期格式应为 YYYY-MM-DD')
 return v
}
const fields='platform,membership,name,total,used,starts,expires,reset,cycle,lead,threshold,notes,checked,external_id,updated,high_value'
function values(d){
 const tag=d.high_value
 if(tag!=null&&tag!==0&&tag!==1)fail("标签无效")
 const total=num(d.total),used=num(d.used??0),start=date(d.starts),end=date(d.expires)
 if(used>total||start&&end&&start>end)fail('已用次数超过总次数或日期顺序错误')
 return [str(d.platform,100,true),str(d.membership??'',100),str(d.name,100,true),total,used,start,end,date(d.reset),str(d.cycle??'',50),num(d.lead??14,365),num(d.threshold??1),str(d.notes??'',1000),date(d.checked),str(d.external_id??'',100),new Date().toISOString(),tag??null]
}
function view(d){
 if(!d)fail('未找到此权益',404)
 delete d.user_id
 const today=new Date(Date.now()+28800000).toISOString().slice(0,10)
 const days=v=>v?(Date.parse(v)-Date.parse(today))/86400000:null
 const e=days(d.expires),r=days(d.reset),left=d.total-d.used,f=[]
 if(e!==null&&e<=d.lead)f.push(e<0?'已到期':d.lead+' 天内到期')
 if(d.starts>today)f.push('尚未生效')
 if(r!==null&&r<=0)f.push('请确认周期重置')
 if(left<=d.threshold)f.push('剩余次数较低')
 return {...d,baseline_used:d.used,baseline_remaining:left,days_until_expiry:e,days_until_reset:r,catalog_flags:f,catalog_available:e<0||d.starts>today?0:left}
}
function parseCSV(s){
 const rows=[]
 let row=[],cell='',quoted=false
 for(let i=0;i<=s.length;i++){
  const c=s[i]??'\n'
  if(c==='"'){
   if(quoted&&s[i+1]==='"'){cell+='"';i++}
   else quoted=!quoted
  }else if(!quoted&&(',\r\n'.includes(c))){
   row.push(cell.trim());cell=''
   if(c!==','){if(row.some(Boolean))rows.push(row);row=[]}
  }else cell+=c
 }
 if(quoted)fail('CSV 引号未闭合')
 const header=rows.shift()||[]
 if(!['平台或银行','权益名称','总次数','已用次数'].every(k=>header.includes(k)))fail('CSV 表头不匹配')
 const map={'平台或银行':'platform','会员/卡种':'membership','权益名称':'name','生效日期':'starts','到期日期':'expires','重置周期':'cycle','下次重置日':'reset','使用条件/备注':'notes','最后核对日期':'checked','权益ID（可选）':'external_id'}
 const out=[]
 for(const row of rows){
  const get=k=>row[header.indexOf(k)]||''
  if(!get('总次数'))continue
  const d={}
  for(const [k,v] of Object.entries(map))d[v]=get(k)
  for(const [k,v,def] of [['总次数','total'],['已用次数','used'],['提醒提前天数','lead',14],['低余量阈值','threshold',1]]){
   const raw=get(k)
   d[v]=raw===''?def:/^\d+$/.test(raw)?Number(raw):NaN
   if(d[v]===undefined)fail(k+' 不能为空')
  }
  out.push(d)
 }
 return out
}
async function handle(req,env){
 const url=new URL(req.url),p=url.pathname,m=req.method,route=m+' '+p
 if(p==='/admin'||p==='/admin/'){
  const asset=await env.ASSETS.fetch(new URL('/admin',url).href,{redirect:'manual'})
  if(asset.status===200){
   const res=new Response(asset.body,asset)
   res.headers.set('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'")
   res.headers.set('Cache-Control','no-store')
   return res
  }
 }
 if(p==='/api/submissions'||p.startsWith('/api/admin/'))return review(req,env)
 if(['/api/catalog','/api/catalog.csv','/api/catalog/version'].includes(p))return publicAPI(req,env,p)
 if(p==='/api/register')return reply({error:'请直接使用公共目录'},403)
 if(!p.startsWith('/api/'))return env.ASSETS.fetch(req)
 const sql=(s,...args)=>env.DB.prepare(s).bind(...args)
 let d={}
 if(req.body){
  if(+req.headers.get('content-length')>500000)fail('请求过大',413)
  try{d=JSON.parse((await req.text())||'{}')}catch{fail('JSON 无效')}
  if(!d||typeof d!=='object')fail('数据无效')
 }
 async function issue(id,scope='full',days=1){
  const token=random(),expires_at=new Date(Date.now()+days*86400000).toISOString()
  await sql('INSERT OR REPLACE INTO tokens VALUES(?,?,?,?)',digest(token),id,scope,expires_at).run()
  return {token,expires_at,scope}
 }
 if(route==='POST /api/register'||route==='POST /api/login'){
  const name=str(d.username,40,true)
  if(typeof d.password!=='string'||d.password.length<8||d.password.length>256)fail('密码长度为 8 至 256 字')
  const reg=p.endsWith('register')
  const u=reg?null:await sql('SELECT * FROM users WHERE name=?',name).first()
  const salt=u?.salt||random()
  let hash=Buffer.from(d.password)
  for(let i=0;i<6;i++)hash=pbkdf2Sync(hash,Buffer.from(salt,'hex'),100000,32,'sha256')
  if(!reg&&(!u||!timingSafeEqual(hash,Buffer.from(u.password,'hex'))))fail('用户名或密码错误',401)
  const id=reg?(await sql('INSERT INTO users(name,salt,password) VALUES(?,?,?) RETURNING id',name,salt,hash.toString('hex')).first()).id:u.id
  return reply({...await issue(id),username:name})
 }
 const auth=req.headers.get('authorization')||''
 if(!auth.startsWith('Bearer '))fail('请先登录',401)
 const a=await sql('SELECT t.*,u.name FROM tokens t JOIN users u ON t.user_id=u.id WHERE digest=? AND expires_at>?',digest(auth.slice(7)),new Date().toISOString()).first()
 if(!a)fail('请重新登录',401)
 const id=a.user_id
 if(a.scope!=='full'&&m!=='GET')fail('此密钥仅允许查询',403)
 if(route==='GET /api/templates')return reply((await env.DB.prepare('SELECT t.id,t.platform,t.level,COALESCE(m.benefit_name,t.benefit_name) AS benefit_name,t.times,COALESCE(m.high_value,t.high_value) AS high_value,m.quota FROM catalog_templates t LEFT JOIN meituan_details m ON t.platform=\'美团会员\' AND m.level=t.level ORDER BY t.id,m.rowid').all()).results)
 if(route==='GET /api/me')return reply({username:a.name,scope:a.scope})
 if(route==='POST /api/keys')return reply(await issue(id,'read',30),201)
 if(route==='DELETE /api/keys'||route==='POST /api/logout'){
  await (m==='DELETE'?sql("DELETE FROM tokens WHERE user_id=? AND scope='read'",id):sql('DELETE FROM tokens WHERE digest=?',a.digest)).run()
  return reply({ok:true})
 }
 if(route==='GET /api/benefits'){
  const q=(url.searchParams.get('q')||'').trim().toLowerCase()
  const rows=await sql('SELECT * FROM benefits WHERE user_id=? ORDER BY updated DESC,id DESC',id).all()
  return reply(rows.results.filter(r=>[r.platform,r.membership,r.name,r.notes].join(' ').toLowerCase().includes(q)).map(view))
 }
 const insert=x=>sql('INSERT INTO benefits(user_id,'+fields+') VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING *',id,...values(x))
 if(route==='POST /api/benefits')return reply(view(await insert(d).first()),201)
 if(route==='POST /api/import'){
  const batch=parseCSV(str(d.csv,95000,true)).map(insert)
  if(batch.length)await env.DB.batch(batch)
  return reply({inserted:batch.length},201)
 }
 const bid=p.match(/^\/api\/benefits\/(\d{1,12})$/)?.[1]
 if(bid){
  const old=await sql('SELECT * FROM benefits WHERE user_id=? AND id=?',id,bid).first()
  if(!old)fail('未找到此权益',404)
  if(m==='GET')return reply(view(old))
  if(m==='PATCH')return reply(view(await sql('UPDATE benefits SET '+fields.split(',').map(k=>k+'=?').join(',')+' WHERE user_id=? AND id=? RETURNING *',...values({...old,...d}),id,bid).first()))
  if(m==='DELETE'){await sql('DELETE FROM benefits WHERE user_id=? AND id=?',id,bid).run();return reply({ok:true})}
 }
 fail('未找到页面',404)
}
export default {async fetch(req,env){
 try{return await handle(req,env)}catch(e){
  if(e instanceof Response)return e
  if(String(e).includes('UNIQUE'))return reply({error:'用户名、权益名称组合或权益 ID 已存在'},new URL(req.url).pathname==='/api/import'?400:409)
  console.error(e.name,e.code)
  return reply({error:'服务器发生错误'},500)
 }
}}

