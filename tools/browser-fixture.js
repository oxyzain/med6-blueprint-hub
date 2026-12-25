import {cpSync,copyFileSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {createRequire} from 'node:module'
const base='dist/__qa/'
rmSync(base,{recursive:true,force:true})
if(process.argv.includes('--clean'))process.exit()
mkdirSync(base+'app',{recursive:true})
const files=JSON.parse(readFileSync('dist/sw.js','utf8').split('\n')[0].split('=')[1])
for(const file of files.concat('sw.js','social.json'))cpSync('dist/'+file,base+'app/'+file)
const replace=(file,a,b)=>writeFileSync(base+'app/'+file,readFileSync(base+'app/'+file,'utf8').replaceAll(a,b))
replace('store.js','med6.iq.blueprint','med6.qa.'+Date.now())
replace('app.js',"'med6.'+name","'med6.qa.'+name")
replace('index.html','<script type="module"', '<script src="../axe.min.js"></script><script type="module"')
replace('sw.js','r||fetch(req)','r||Response.error()')
replace('sw.js','if(assets.includes(path))','if(!assets.includes(path))return event.respondWith(Response.error());if(assets.includes(path))')
replace('sw.js','med6-','qa-'+Date.now()+'-')
copyFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'),base+'axe.min.js')
for(const file of ['browser.html','checks.js'])copyFileSync('tests/'+file,base+file)
console.log('Open __qa/browser.html on an isolated local origin only. Remove fixture before any build.')
