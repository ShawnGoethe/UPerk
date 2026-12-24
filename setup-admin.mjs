import {randomBytes,createHash} from 'node:crypto'
import {writeFileSync,readFileSync} from 'node:fs'
const config=JSON.parse(readFileSync('wrangler.jsonc','utf8'))
if(!/^\d+$/.test(config.vars.ADMIN_ID))throw Error('Configure ADMIN_ID first')
const code=randomBytes(32).toString('hex')
writeFileSync(process.argv[2]||'.admin-code.txt',code+'\n',{flag:'wx',mode:0o600})
writeFileSync('.admin-init.sql',readFileSync('review.sql','utf8')+"\nINSERT OR REPLACE INTO review_auth VALUES('setup','"+createHash('sha256').update(code).digest('hex')+"',unixepoch()+86400);\n")
