const $=s=>document.querySelector(s)
async function api(path,data){
 const r=await fetch('/api/admin/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 const json=await r.json()
 if(!r.ok){if(r.status===401){$('#login').hidden=false;$('main').hidden=true;throw Error('')}throw Error(json.error||'请求失败')}
 return json
}
window.onunhandledrejection=e=>{if(e.reason.message)alert(e.reason.message)}
const callback=location.origin+'/api/admin/callback'
$('code').textContent=callback
$('#newapp').href='https://github.com/settings/applications/new?'+new URLSearchParams({oauth_application_name:'UPerk',oauth_application_url:location.origin,oauth_application_callback_url:callback})
for(const [name,path] of [['unlock','unlock'],['credentials','config']])$('#'+name).onsubmit=async e=>{
 e.preventDefault();await api(path,Object.fromEntries(new FormData(e.target)));location.replace('/admin')
}
$('#exit').onclick=async()=>{await api('logout',{});location.reload()}
$('#import').onclick=async()=>{alert('新增待审 '+(await api('issues',{})).count+' 条');location.reload()}
const describe=x=>x?[x.platform,x.level,x.benefit_name,x.quota,x.high_value===1?'高价值':''].filter(Boolean).join(' · '):''
if(location.search.includes('setup=1')){document.querySelector('#login details').open=true}
async function init(){
 const page=Math.max(0,parseInt(new URL(location.href).searchParams.get('page'))||0)
 const {list,configured}=await api('list?page='+page)
 for(const n of [page-1,page+1])if(n>=0&&(n<page||list.length===100)){
 const a=document.createElement('a');a.href='/admin?page='+n;a.textContent=n<page?' 上一页 ':' 下一页 ';$('main').append(a)
 }
 $('main').hidden=false;$('#config').open=!configured
 for(const item of list){
 const box=$('template').content.firstElementChild.cloneNode(true),f=box.querySelector('form')
 const old=JSON.parse(item.original),x=JSON.parse(item.proposal),final=JSON.parse(item.result)
 box.querySelector('small').textContent='#'+item.id+' · '+item.source+(item.issue?' #'+item.issue:'')+' · '+new Date(item.created*1000).toLocaleString()+' · '+({approved:'已发布',deleted:'已下架',rejected:'已驳回',pending:'待审核'})[item.state]
 box.querySelector('p').textContent=[old&&'原记录 '+describe(old),item.note,'建议 '+describe(x),final&&'发布 '+describe(final)].filter(Boolean).join('\n')
 if(item.attached){
 const b=document.createElement('button');b.textContent='查看私有截图';box.querySelector('div').append(b)
 b.onclick=async()=>{const img=new Image();img.src=(await api('image?id='+item.id)).image;b.replaceWith(img)}
 }
 if(item.state!=='pending'){f.remove();$('#history').append(box);continue}
 for(const k of ['platform','level','benefit_name','quota','high_value'])f.elements[k].value=x[k]??''
 if(item.issue){
 const label=document.createElement('label'),check=document.createElement('input')
 check.type='checkbox';check.name='replace';label.append(check,' 同名权益按纠错覆盖');f.prepend(label)
 }
 if(!old)f.querySelector('[value=deleted]').remove()
 f.onsubmit=async e=>{
 e.preventDefault()
 const d=Object.fromEntries(new FormData(f));d.replace=d.replace==='on';d.high_value=d.high_value===''?null:Number(d.high_value)
 if(!confirm('确认'+e.submitter.textContent+' #'+item.id+'？'))return
 await api('decide',{...d,id:item.id,state:e.submitter.value});location.reload()
 }
 $('#pending').append(box)
 }
 if(!$('#pending').children.length)$('#pending').textContent='暂无待审核投稿'
}
init()
