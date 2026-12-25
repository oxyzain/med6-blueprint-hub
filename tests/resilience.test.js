import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {blank,mark,syllabus,totals,suggest} from '../dist/core.js'
import {enqueue,decode,portable} from '../dist/store.js'
import {flush,transport,BoardCache,stage,resolve,retryDelay} from '../dist/sync.js'
const {items,rows,subjects}=syllabus(JSON.parse(readFileSync('dist/blueprint.v1.json')))
const date='2026-12-25'
const fail=['timeout','offline','DNS',401,429,503,'paused','quota']
test('600 isolated journals through outages, ambiguous commit, replay and recovery',async()=>{
 const db=new Map()
 for(let i=0;i<600;i++){
  let st=blank();st.sync=true;st.minutes=60;st.estimate=30
  const r=rows[i%rows.length],s=subjects.find(s=>s.id===r.s),failure=fail[i%fail.length]
  mark(st,r,{status:2,note:'LOCAL'},subjects,date);enqueue(st,r.id,'study')
  const save=()=>db.set(i,structuredClone(st));save()
  const call=transport('https://test.invalid','public',async()=>'test',async(url,req)=>{
   if(failure==='timeout')return new Promise((_,reject)=>req.signal.addEventListener('abort',()=>reject(Error('timeout'))))
   if(failure==='DNS'||failure==='offline')throw TypeError(failure)
   if(failure==='paused')return new Response('{}',{status:400})
   if(failure==='quota')return new Response('{"limited":true}')
   return new Response(null,{status:failure})
  },2)
  await assert.rejects(flush(st,call,save))
  st=structuredClone(db.get(i))
  assert.equal(totals(st,s).done,1)
  mark(st,r,{status:0},subjects,date);enqueue(st,r.id)
  mark(st,r,{},subjects,date,'review');enqueue(st,r.id,'review')
  st.plan=suggest(st,rows,date);save()
  st=structuredClone(db.get(i));assert.equal(st.records[r.id].status,0);assert.ok(st.plan.length)
  const receipts=new Map();let attempts=0,cloud
  const receive=async(cmd,{ops})=>{
   const out=[]
   for(const o of ops){
    assert(!Object.hasOwn(o.value,'note'))
    if(!receipts.has(o.event)){
     assert.equal(o.base,receipts.size);cloud=o.value
     receipts.set(o.event,{event:o.event,rev:receipts.size+1})
    }
    out.push(receipts.get(o.event))
   }
   if(!attempts++)throw Error('lost ACK')
   return out
  }
  await assert.rejects(flush(st,receive,save))
  st=structuredClone(db.get(i));await flush(st,receive,save)
  assert.equal(receipts.size,3);assert.equal(cloud.status,0)
  assert.equal(cloud.reviews.length,1);assert.equal(st.queue.length,0)
  assert.equal(st.records[r.id].note,'LOCAL')
  assert.equal(decode(JSON.stringify(portable(st)),items).records[r.id].status,0)
 }
 assert.equal(db.size,600)
})
test('explicit conflict resolution keeps local uncheck and private notes',()=>{
 const s=blank(),r=rows[0];s.sync=true
 mark(s,r,{status:0,note:'mine'},subjects,date);enqueue(s,r.id)
 const {copy,conflicts}=stage(s,items,[{id:r.id,value:{status:2,note:'cloud'},rev:8}])
 assert.equal(conflicts.length,1);resolve(copy,conflicts[0],true)
 assert.equal(copy.records[r.id].status,0);assert.equal(copy.queue[0].base,8)
 resolve(copy,conflicts[0],false);assert.equal(copy.records[r.id].status,2)
 assert.equal(copy.records[r.id].note,'mine')
})
test('refresh throttle hides stale profiles after failure and caps backoff',async()=>{
 const cache=new BoardCache(5000);let calls=0
 const load=()=>{if(calls++)throw Error('outage');return ['row']}
 await cache.read('public',load,0)
 assert.equal((await cache.read('public',load,3000)).data.length,1)
 const stale=await cache.read('public',load,6000)
 assert.equal(calls,2);assert(stale.stale);assert.equal(stale.data.length,0)
 assert(retryDelay(3)>retryDelay(1));assert.equal(retryDelay(20),600000)
})

