import {createHash,randomBytes} from 'node:crypto'
import {catalog} from './catalog.mjs'
const hash=x=>createHash('sha256').update(x).digest('hex'), rand=()=>randomBytes(32).toString('hex')
const reply=(v,status=200,h={})=>Response.json(v,{status,headers:{'Cache-Control':'no-store',...h}})
function fail(message,status=400){throw reply({error:message},status)}
const cookie=(k,v,ttl)=>'__Host-'+k+'='+v+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+ttl
const redirect=(location,c)=>new Response(null,{status:303,headers:{Location:location,'Set-Cookie':c,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})
const ghHeaders={'User-Agent':'UPerk','Accept':'application/json'}
function clean(s,max,required=true){
 if(typeof s!=='string'||s.length>max||(required&&!s.trim()))fail('请检查必填项和长度')
 return s.trim()
}
function entry(x){
 if(!x)fail('缺少权益信息')
 const out={}
 for(const k of ['platform','level','benefit_name','quota']){
  out[k]=clean(x[k],k==='quota'?300:80)
  if(/^[=+@-]|[\x00-\x1F]/.test(out[k]))fail('权益字段含有无效字符')
 }
 out.high_value=x.high_value===1?1:x.high_value===0?0:null
 return out
}
const same=(a,b)=>a.platform===b.platform&&a.level===b.level&&a.benefit_name===b.benefit_name
async function body(req){
 if(!req.headers.get('content-type')?.startsWith('application/json'))fail('需要 JSON',415)
 let size=0,s='',dec=new TextDecoder()
 for await(const b of req.body||[]){size+=b.length;if(size>550000)fail('附件过大',413);s+=dec.decode(b,{stream:true})}
 try{const d=JSON.parse(s+dec.decode());if(d&&typeof d==='object')return d}catch{}
 fail('JSON 无效')
}
export async function review(req,env){
 const url=new URL(req.url),p=url.pathname.slice(5),post=req.method==='POST'
 const db=(q,...args)=>env.DB.prepare(q).bind(...args)
 const read=k=>db('SELECT v FROM review_auth WHERE k=? AND expires>unixepoch()',k).first('v')
 const set=(k,v,ttl)=>db('INSERT OR REPLACE INTO review_auth VALUES(?,?,unixepoch()+?)',k,v,ttl).run()
 const getCookie=k=>req.headers.get('Cookie')?.split(/; */).find(x=>x.startsWith('__Host-'+k+'='))?.split('=')[1]||''
 const admin='session:'+hash(getCookie('admin'))
 async function session(){
  const s=rand()
  await set('session:'+hash(s),env.ADMIN_ID,28800)
  return cookie('admin',s,28800)
 }
 if(post&&req.headers.has('origin')&&req.headers.get('origin')!==url.origin&&p!=='submissions')fail('来源不匹配',403)
 if(post&&(p==='submissions'||p==='admin/unlock')){
  const hour=Math.floor(Date.now()/3600000)
  const key=hash((req.headers.get('CF-Connecting-IP')||'local')+hour+p)
  const n=await db('INSERT INTO throttle VALUES(?,1,unixepoch()+3600) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n',key).first('n')
  if(n>15)fail('提交过于频繁，请下一小时再试',429)
  if(n===1)await env.DB.batch(['DELETE FROM throttle WHERE expires<unixepoch()','DELETE FROM review_auth WHERE expires<unixepoch()',"UPDATE proposals SET image=NULL WHERE image IS NOT NULL AND created<unixepoch()-2592000"].map(q=>env.DB.prepare(q)))
  const d=await body(req)
  if(p==='admin/unlock'){
   if(!env.ADMIN_ID||!await db("DELETE FROM review_auth WHERE k='setup' AND v=? AND expires>unixepoch() RETURNING k",hash(clean(d.code,100))).first())fail('初始化码无效或已使用',403)
   return reply({ok:true},200,{'Set-Cookie':await session()})
  }
  if(d.trap||d.confirmed!==true)fail('请先确认已脱敏并同意提交')
  const x=entry(d),note=clean(d.note||'',600,false),img=d.image||null
  if(img&&(typeof img!=='string'||img.length>520000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(img)))fail('请上传压缩后的 JPEG')
  const old=(await catalog(env)).find(y=>same(x,y))
  if(old&&old.quota===x.quota&&old.high_value===x.high_value)fail('与现有记录一致',409)
  const json=JSON.stringify(x)
  const row=await db("INSERT INTO proposals(source,original,proposal,note,image) SELECT ?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM proposals WHERE proposal=? AND state='pending') RETURNING id",d.source==='ai'?'AI':'网页',old?JSON.stringify(old):null,json,note,img,json).first()
  if(!row)fail('相同建议已在审核中',409)
  return reply({id:row.id,status:'pending'},201)
 }
 if(!env.ADMIN_ID||!/^\d+$/.test(env.ADMIN_ID))fail('管理员未配置',503)
 if(p==='admin/login'||p==='admin/callback'){
  const config=JSON.parse(await read('github')||'null')
  if(!config)return redirect('/admin?setup=1',cookie('state','',0))
  const callback=url.origin+'/api/admin/callback'
  if(p==='admin/login'){
   const state=rand()
   return redirect('https://github.com/login/oauth/authorize?'+new URLSearchParams({client_id:config.id,redirect_uri:callback,state}),cookie('state',state,600))
  }
  const state=getCookie('state')
  if(!state||state!==url.searchParams.get('state')||!url.searchParams.get('code'))fail('授权已失效',403)
  const token=await fetch('https://github.com/login/oauth/access_token',{method:'POST',headers:ghHeaders,body:new URLSearchParams({client_id:config.id,client_secret:config.secret,code:url.searchParams.get('code'),redirect_uri:callback})}).then(r=>r.json())
  if(!token.access_token)fail('GitHub 授权失败',403)
  const user=await fetch('https://api.github.com/user',{headers:{...ghHeaders,Authorization:'Bearer '+token.access_token}}).then(r=>r.json())
  if(String(user.id)!==env.ADMIN_ID)fail('仅限站点管理员',403)
  return redirect('/admin',await session())
 }
 if(!getCookie('admin')||await read(admin)!==env.ADMIN_ID)fail('请先登录',401)
 if(p==='admin/list'&&!post){
  const list=await db("SELECT id,source,issue,original,proposal,note,created,state,result,reviewed,image IS NOT NULL AS attached FROM proposals ORDER BY state='pending' DESC,id DESC LIMIT 100 OFFSET ?",Math.max(0,Number(url.searchParams.get('page'))||0)*100).all()
  return reply({list:list.results,configured:!!await read('github')})
 }
 if(p==='admin/image'&&!post)return reply({image:await db('SELECT image FROM proposals WHERE id=?',Number(url.searchParams.get('id'))).first('image')})
 if(!post)fail('请求无效')
 const d=await body(req)
 if(p==='admin/logout'){
  await db('DELETE FROM review_auth WHERE k=?',admin).run()
  return reply({},200,{'Set-Cookie':cookie('admin','',0)})
 }
 if(p==='admin/config'){
  await set('github',JSON.stringify({id:clean(d.id,100),secret:clean(d.secret,150)}),315360000)
  return reply({ok:true})
 }
 if(p==='admin/issues'){
  const res=await fetch('https://api.github.com/repositories/'+env.REPO_ID+'/issues?state=open&per_page=100',{headers:ghHeaders})
  if(!res.ok)fail('GitHub 暂不可用',502)
  let count=0
  for(const i of (await res.json()).filter(i=>!i.pull_request&&/^【权益】/.test(i.title)).slice(0,40)){
   const added=await db("INSERT OR IGNORE INTO proposals(source,issue,proposal,note) VALUES('GitHub',?,'{}',?)",i.number,(i.title+' '+(i.body||'')).slice(0,900)).run()
   count+=added.meta.changes
  }
  return reply({count})
 }
 if(p==='admin/decide'){
  const item=await db("SELECT * FROM proposals WHERE id=? AND state='pending'",d.id).first()
  if(!item)fail('已处理或不存在',409)
  if(!['approved','rejected','deleted'].includes(d.state))fail('无效操作')
  let old=JSON.parse(item.original),x=d.state==='approved'?entry(d):null
  const version=await env.DB.prepare('SELECT max(reviewed) AS v FROM proposals').first('v')||0
  if(d.state!=='rejected'){
   const rows=await catalog(env)
   if(!old&&item.issue&&x&&d.replace===true)old=rows.find(y=>same(x,y))||null
   if(old&&x&&same(old,x)&&old.quota===x.quota&&old.high_value===x.high_value)fail('权益未发生变化',409)
   if(old&&!rows.some(y=>same(y,old)&&y.quota===old.quota&&y.high_value===old.high_value))fail('原记录已变更，请驳回后重新提交',409)
   if(!old&&d.state==='deleted')fail('只能删除已有权益')
   if(x&&rows.some(y=>same(x,y)&&(!old||!same(y,old))))fail('权益重复，请从原记录纠错',409)
  }
  const r=await db("UPDATE proposals SET original=?,state=?,result=?,image=NULL,actor=?,reviewed=? WHERE id=? AND state='pending' AND (SELECT coalesce(max(reviewed),0) FROM proposals)=?",old?JSON.stringify(old):null,d.state,x?JSON.stringify(x):null,env.ADMIN_ID,Math.max(Date.now(),version+1),item.id,version).run()
  if(!r.meta.changes)fail('请刷新重试',409)
  return reply({ok:true})
 }
 fail('未找到',404)
}

