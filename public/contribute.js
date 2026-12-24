const form=document.querySelector('#send'),dialog=document.querySelector('#suggest')
window.suggest=x=>{
 form.reset()
 for(const k of ['platform','level','benefit_name','quota','high_value'])form.elements[k].value=x?.[k]??''
 for(const k of ['platform','level','benefit_name'])form.elements[k].readOnly=!!x?.benefit_name
 document.querySelector('#context').textContent=x?.benefit_name?'原规则：'+x.quota:'新增平台或会员权益'
 form.querySelector('output').textContent=''
 dialog.showModal()
}
async function photo(file){
 if(!file)return null
 if(file.size>12000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('请选用 12 MB 内的 PNG、JPEG 或 WebP')
 const bitmap=await createImageBitmap(file),canvas=document.createElement('canvas')
 for(let size=2200;size>=600;size-=300){
 const scale=Math.min(1,size/Math.max(bitmap.width,bitmap.height))
 canvas.width=bitmap.width*scale;canvas.height=bitmap.height*scale
 const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
 const url=canvas.toDataURL('image/jpeg',.79)
 if(url.length<520000){bitmap.close();return url}
 }
 bitmap.close();throw Error('图片过大，请裁剪后重试')
}
form.onsubmit=async e=>{
 e.preventDefault()
 const button=form.querySelector('[type=submit]'),out=form.querySelector('output')
 button.disabled=true;out.textContent='正在提交…'
 try{
 const d=Object.fromEntries(new FormData(form))
 d.high_value=d.high_value===''?null:Number(d.high_value)
 d.confirmed=true;d.image=await photo(form.querySelector('[type=file]').files[0])
 const r=await fetch('/api/submissions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)})
 const result=await r.json()
 if(!r.ok)throw Error(result.error)
 form.reset();dialog.close();alert('投稿 #'+result.id+' 已进入待审核列表。')
 }catch(e){out.textContent=e.message}finally{button.disabled=false}
}
