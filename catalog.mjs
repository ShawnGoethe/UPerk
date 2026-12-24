const query = `SELECT t.id AS level_id,t.platform,t.level,
 COALESCE(b.benefit_name,c.benefit_name,j.benefit_name,m.benefit_name,t.benefit_name) AS benefit_name,
 COALESCE(b.quota,c.quota,j.quota,m.quota,CAST(t.times AS TEXT)) AS quota,
 COALESCE(b.high_value,c.high_value,j.high_value,m.high_value,t.high_value) AS high_value
 FROM catalog_templates t LEFT JOIN meituan_details m
 ON t.platform='美团会员' AND m.level=t.level
 LEFT JOIN jd_details j ON t.platform='京东 PLUS 会员' AND t.level='PLUS 会员'
 LEFT JOIN ctrip_details c ON t.platform='携程会员' AND c.level=t.level
 LEFT JOIN card_details b ON b.platform=t.platform AND b.level=t.level
 ORDER BY t.id,m.rowid,j.rowid,c.rowid,b.rowid`

export async function catalog(env) {
 const {results}=await env.DB.prepare(query).all()
 const changes=await env.DB.prepare("SELECT reviewed,original,result,state FROM proposals WHERE state IN ('approved','deleted') ORDER BY reviewed").all()

 const levels=new Map(results.map(r=>[JSON.stringify([r.platform,r.level]),r.level_id]))
 const key=x=>JSON.stringify([x.platform,x.level,x.benefit_name])
 const rows=new Map(results.map(x=>[key(x),x]))
 let next=Math.max(0,...levels.values())
 for(const event of changes.results){
  const old=JSON.parse(event.original),x=JSON.parse(event.result)
  if(old)rows.delete(key(old))
  if(!x)continue
  const group=JSON.stringify([x.platform,x.level])
  if(!levels.has(group))levels.set(group,++next)
  rows.delete(key({...x,benefit_name:null}))
  rows.set(key(x),{level_id:levels.get(group),...x})
 }
 return [...rows.values()].sort((a,b)=>a.level_id-b.level_id).map(r=>{
  const limit=r.quota?.match(/^每(天|年)(?:限|至高)([0-9]+)次$/)
  if(limit)return {...r,times:Number(limit[2]),period:limit[1]}
  const parts=r.quota?.match(/^(\d+)次\/(年|半年|季度|月)$/)
  return {...r,times:parts?Number(parts[1]):(/^共\d+次$/.test(r.quota)?Number(r.quota.slice(1,-1)):null),period:parts?.[2]??null}
 })
}
export async function publicAPI(req,env,path){
 if(!['GET','HEAD','OPTIONS'].includes(req.method))return new Response(null,{status:405})
 const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, HEAD, OPTIONS','Cache-Control':'no-cache'}
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
 const updated_ms=(await env.DB.prepare('SELECT updated_ms FROM catalog_clock WHERE id=1').all()).results[0].updated_ms
 headers['X-UPerk-Updated']=String(updated_ms)
 headers['Access-Control-Expose-Headers']='X-UPerk-Updated'
 headers['Cache-Control']='no-store'
 if(path==='/api/catalog/version')return Response.json({updated_ms,updated_at:new Date(updated_ms).toISOString()},{headers})
 const rows=await catalog(env)
 if(path==='/api/catalog.csv'){
  const escape=v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"'
  const lines=rows.map(r=>[r.platform,r.level,r.benefit_name,r.quota,r.times,r.period,r.high_value===1?'是':r.high_value===0?'否':''].map(escape).join(','))
  return new Response('\uFEFF平台,等级,权益名称,额度说明,次数,周期,高价值建议\r\n'+lines.join('\r\n'),{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="uperk.csv"'}})
 }
 return Response.json(rows,{headers})
}
