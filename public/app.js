const el=id=>document.getElementById(id),base=location.origin
const promptBox=el('prompt')
promptBox.value=`请为我接入 UPerk，无需登录或配对。读取 ${base}/skill.md?v=sync2 。首次接入及每次查询、提醒前，先读取 ${base}/api/catalog/version 的 updated_ms。无缓存或时间不同就从 ${base}/api/catalog 全量更新权益目录，成功后保存版本，时间相同复用缓存。保留个人设置、使用历史及提醒。先报告平台和等级数量，再问我持有哪些平台、等级、到期日、本期已用次数和提醒偏好。将个人记录保存在我的私有工作区，不上传给 UPerk。缺少信息先问我，不能把总额度当作余额。如果我要求贡献权益，先展示脱敏内容并得到我明确确认，再按说明提交。按我确认的时间设置未用完提醒，只有定时任务创建成功才说已开启。若不能联网、保存或定时，请说明限制。`
el('show').onclick=()=>{promptBox.hidden=!promptBox.hidden;el('show').textContent=promptBox.hidden?'查看指令':'收起指令'}
el('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(promptBox.value);el('msg').textContent='已复制，粘贴到助手对话即可。'}
 catch{promptBox.hidden=false;promptBox.select();el('msg').textContent='请手动复制已选中的文字。'}
}
const platform=el('platform'),level=el('level')
function options(select,label,values){select.replaceChildren(new Option(label,''),...Array.from(new Set(values),x=>new Option(x,x)))}
async function init(){
 const response=await fetch('/api/catalog?v=sync2')
 const stamp=Number(response.headers.get('X-UPerk-Updated'))
 if(stamp){
 const date=new Date(stamp)
 el('updated').dateTime=date.toISOString()
 el('updated').textContent=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date)
 }else el('updated').textContent='暂不可用'
 if(!response.ok)throw Error()
 const rows=await response.json()
 options(platform,'全部平台',rows.map(x=>x.platform))
 el('stats').textContent=[platform.length-1+' 个平台',new Set(rows.map(x=>x.level_id)).size+' 组等级',rows.filter(x=>x.benefit_name).length+' 条明细',rows.filter(x=>!x.benefit_name).length+' 组待补充'].join('  ·  ')
 const categories={
  '快递':/快递|寄件|寄递|寄送|寄包裹|寄快件|顺丰|邮寄/,
  '外卖':/外卖|餐补券|餐食配送/,
 }
 let current=''
 const tabs=Object.keys(categories).map(name=>{
  const button=document.createElement('button')
  button.type='button'
  button.textContent=name
  button.onclick=()=>{current=current===name?'':name;render()}
  el('quick').append(button)
  return button
 })
 function render(){
 for(const tab of tabs)tab.setAttribute('aria-pressed',String(current===tab.textContent))
 const q=el('q').value.trim().toLowerCase()
 const items=rows.filter(x=>(!current||categories[current].test([x.benefit_name,x.quota].join(" ")))&&(!platform.value||x.platform===platform.value)&&(!level.value||x.level===level.value)&&(!el('high').checked||x.high_value===1)&&[x.platform,x.level,x.benefit_name,x.quota].join(' ').toLowerCase().includes(q))
 document.querySelector('tbody').replaceChildren(...items.map(x=>{
 const tr=document.createElement('tr')
 for(const v of [x.platform,x.level,x.benefit_name||'待补充',x.quota??'—',x.high_value===1?'★ 高价值':'—'])tr.insertCell().textContent=v
 const btn=document.createElement('button')
 btn.textContent=x.benefit_name?'纠错':'补充';btn.onclick=()=>window.suggest(x)
 tr.insertCell().append(btn)
 return tr
 }))
 el('info').textContent=items.length?'显示 '+items.length+' 行 · 下载始终包含全量目录':'没有匹配结果，请调整筛选条件。'
 }
 platform.onchange=()=>{options(level,'全部等级',rows.filter(x=>!platform.value||x.platform===platform.value).map(x=>x.level));render()}
 platform.onchange();level.onchange=el('high').onchange=el('q').oninput=render
}
init().catch(()=>{el('stats').textContent='目录加载失败，请刷新重试。';el('updated').textContent='暂不可用'})


