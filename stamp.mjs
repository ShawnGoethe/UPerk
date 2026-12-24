import {writeFileSync} from 'node:fs'
writeFileSync('built.mjs','export default '+Date.now()+'\n')
