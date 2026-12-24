import {readFileSync as read,writeFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {catalog} from './catalog.mjs'
const db=new DatabaseSync(':memory:')
for(const name of ['schema','templates','meituan','jd','ctrip','cards','review']) db.exec(read(name+'.sql','utf8'))
const rows=await catalog({DB:{prepare:q=>({all:()=>({results:db.prepare(q).all()})})}})
const html=read('public/editor.html','utf8')
new Function(html.split('<script>')[1].split('</script>')[0])
writeFileSync(process.argv[2]||'UPerk-local.html',html.replace('<link rel="stylesheet" href="/style.css">',()=>'<style>'+read('public/style.css','utf8')+'</style><script>window.seed='+JSON.stringify(rows).replaceAll('<','\\u003c')+'</script>'))
