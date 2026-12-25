import {readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const files=readdirSync('dist',{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).map(f=>(f.parentPath+'/'+f.name).slice(5)).filter(f=>!['sw.js','.nojekyll','social.json','auth-client.js'].includes(f)).sort()
if(files.some(f=>/\.pdf$|\.env|\.zip$|\.sql$|^test/i.test(f)))throw Error('Unexpected asset')
const source=readFileSync('tools/service-worker.txt','utf8')
const hash=createHash('sha256').update(source)
for(const path of files)hash.update(path).update(readFileSync('dist/'+path))
writeFileSync('dist/sw.js',source.replace('FILES',JSON.stringify(files)).replace('VERSION',hash.digest('hex').slice(0,16)))
console.log('Offline assets',files.length)
