'use strict';
const $=id=>document.getElementById(id), login=$('login'), dash=$('dashboard');
let token=sessionStorage.getItem('benefits-token')||'', benefits=[], messageTimer;
const cards=()=>Object.fromEntries(benefits.map(b=>[b.id,b]));
function notice(msg,error=false){const el=$('message');el.textContent=msg;el.className=error?'error':'';el.hidden=false;clearTimeout(messageTimer);messageTimer=setTimeout(()=>{el.hidden=true},5500)}
async function api(path,method='GET',data){
 const opts={method,headers:{Authorization:'Bearer '+token}};
 if(data!==undefined){opts.headers['Content-Type']='application/json';opts.body=JSON.stringify(data)}
 const response=await fetch(path,opts), result=await response.json();
 if(!response.ok){if(response.status===401&&token){clearSession();}throw new Error(result.error||'请求失败')}
 return result
}
function clearSession(){token='';sessionStorage.removeItem('benefits-token');dash.hidden=true;login.hidden=false;$('account').hidden=true;$('username').textContent='';$('api-key').textContent='';$('api-key').hidden=true;benefits=[];$('rows').replaceChildren();$('editor').hidden=true;$('benefit-form').reset();}
function td(tr,txt){const cell=document.createElement('td');cell.textContent=txt;tr.append(cell);return cell}
function small(parent,txt){if(txt){const el=document.createElement('small');el.textContent=txt;parent.append(el)}}
function action(label,fn,style='secondary',disabled=false){const b=document.createElement('button');b.textContent=label;b.className=style;b.disabled=disabled;b.addEventListener('click',fn);return b}
function render(){
 const q=$('search').value.trim().toLowerCase();
 const show=benefits.filter(b=>(!q||[b.platform,b.membership,b.name,b.notes].join(' ').toLowerCase().includes(q))&&(!$('only-alerts').checked||b.catalog_flags.length));
 $('total').textContent=benefits.length;
 $('available').textContent=benefits.filter(b=>b.catalog_available>0).length;
 $('alerts').textContent=benefits.filter(b=>b.catalog_flags.length).length;
 $('empty').hidden=show.length>0;$('empty').textContent=benefits.length?'没有符合筛选条件的权益':'还没有权益，添加一条开始吧。';
 $('rows').replaceChildren(...show.map(b=>{
 const tr=document.createElement('tr');small(td(tr,b.platform),b.membership);const info=td(tr,b.name);if(b.high_value===1)small(info,'★ 高价值');small(info,b.notes);
 const amount=td(tr,b.baseline_remaining+' / '+b.total);amount.className='remaining';small(amount,'已用 '+b.used+' 次'+(b.catalog_available!==b.baseline_remaining?' · 暂不可用':''));
 const dates=td(tr,b.expires||'未设置到期');small(dates,b.reset?'重置：'+b.reset+(b.cycle?' · '+b.cycle:''):b.cycle);
 const alert=td(tr,'');if(!b.catalog_flags.length) alert.textContent='—';for(const r of b.catalog_flags){const span=document.createElement('span');span.className='pill';span.textContent=r;alert.append(span)}
 const ops=td(tr,'');ops.append(action('编辑',()=>edit(b)),action('删除',()=>remove(b),'danger'));return tr
 }));
}
async function refresh(){
 benefits=await api('/api/benefits');render();

}
async function start(){try{const me=await api('/api/me');$('username').textContent=me.username;$('account').hidden=false;login.hidden=true;dash.hidden=false;await refresh()}catch(e){clearSession();notice(e.message,true)}}
$('login-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,data=Object.fromEntries(new FormData(form));try{const result=await api('/api/'+e.submitter.value,'POST',data);token=result.token;sessionStorage.setItem('benefits-token',token);form.reset();await start()}catch(e){notice(e.message,true)}});
$('logout').addEventListener('click',async()=>{try{await api('/api/logout','POST')}catch(e){notice(e.message,true)}finally{clearSession()}});
$('search').addEventListener('input',render);$('only-alerts').addEventListener('change',render);
function edit(b=null){const form=$('benefit-form');form.reset();form.elements.id.value=b?.id||'';if(b)for(const el of form.elements){if(el.name&&Object.hasOwn(b,el.name))el.value=b[el.name]??""}$('edit-title').textContent=b?'编辑权益':'添加权益';$('editor').hidden=false;$('editor').scrollIntoView({behavior:'smooth',block:'start'})}
$('add').addEventListener('click',()=>edit());$('cancel').addEventListener('click',()=>{$('editor').hidden=true});
$('benefit-form').addEventListener('submit',async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));const id=d.id;delete d.id;d.high_value=d.high_value===''?null:Number(d.high_value);for(const k of ['total','used','lead','threshold'])d[k]=Number(d[k]);try{await api('/api/benefits'+(id?'/'+id:''),id?'PATCH':'POST',d);$('editor').hidden=true;await refresh();notice('已保存权益')}catch(e){notice(e.message,true)}});
async function remove(b){if(!confirm('确认删除「'+b.platform+' · '+b.name+'」？Agent 本地使用记录不受影响。'))return;try{await api('/api/benefits/'+b.id,'DELETE');await refresh();notice('已删除')}catch(e){notice(e.message,true)}}
$('import-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,file=$('csv-file').files[0];if(!file)return;if(file.size>95000){notice('文件过大，建议分批导入',true);return}try{const result=await api('/api/import','POST',{csv:await file.text()});await refresh();form.reset();notice('成功导入 '+result.inserted+' 条权益')}catch(e){notice(e.message,true)}});
$('create-key').addEventListener('click',async()=>{try{const result=await api('/api/keys','POST');$('api-key').hidden=false;$('api-key').textContent='仅本次展示，请妥善保管：\n'+result.token+'\nUTC 有效期至 '+result.expires_at;notice('只读密钥已生成')}catch(e){notice(e.message,true)}});
$('revoke-keys').addEventListener('click',async()=>{if(!confirm('撤销此账号为 OpenClaw 等生成的全部只读密钥？'))return;try{await api('/api/keys','DELETE');$('api-key').hidden=true;$('api-key').textContent='';notice('密钥已撤销')}catch(e){notice(e.message,true)}});
if(token)start();
$('templates').addEventListener('toggle',async()=>{
 if(!$('templates').open||$('tpl-body').children.length)return
 try{
 const items=await api('/api/templates')
 $('tpl-count').textContent=new Set(items.map(x=>x.platform)).size+' 个平台 · '+new Set(items.map(x=>x.id)).size+' 组等级'
 const filter=$('tpl-filter')
 for(const t of items.filter(t=>t.quota))if(!Array.from(filter.options).some(o=>o.value===t.level))filter.add(new Option(t.platform+' · '+t.level,t.level))
 filter.onchange=()=>{for(const row of $('tpl-body').rows)row.hidden=!!filter.value&&row.cells[1].textContent!==filter.value}
 $('tpl-body').replaceChildren(...items.map(t=>{
 const tr=document.createElement('tr')
 for(const v of [t.platform,t.level,t.benefit_name,t.quota??t.times,t.high_value==null?'':t.high_value?'是':'否'])td(tr,v??'')
 const count=t.quota?.match(/^(\d+)次\/(年|半年|季度|月)$/)
 if(t.quota&&!count){td(tr,'仅供查阅');return tr}
 td(tr,'').append(action('填写权益',()=>{
 $('templates').open=false
 edit()
 const f=$('benefit-form').elements
 f.namedItem('platform').value=t.platform
 f.namedItem('membership').value=t.level
 f.namedItem('total').value=count?.[1]??''
 if(count){
 f.namedItem('name').value=t.benefit_name
 f.namedItem('cycle').value='每'+count[2]
 f.namedItem('high_value').value=t.high_value??''
 f.namedItem('notes').value='美团会员权益总览 · '+t.quota
 }
 f.namedItem('name').focus({preventScroll:true})
 }))
 return tr
 }))
 }catch(e){notice(e.message,true)}
})
