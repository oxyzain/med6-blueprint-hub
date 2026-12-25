import {blank,schema,edition,keys,add} from './core.js'
const assert=ok=>{if(!ok)throw Error('Invalid Med6 data')}
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)
const arr=(x,test,max=5000)=>Array.isArray(x)&&x.length<=max&&x.every(test)
const num=(v,max,min=0)=>Number.isInteger(v)&&v>=min&&v<=max
const date=x=>typeof x==='string'&&/^20\d\d-\d\d-\d\d$/.test(x)&&add(x,0)===x
const dict=(x,k,v)=>obj(x)&&Object.entries(x).every(([a,b])=>k(a)&&v(b))
export function validateRecord(x){
 const checks={status:v=>num(v,2),confidence:v=>num(v,3),star:v=>typeof v==='boolean',note:v=>typeof v==='string'&&v.length<=3000,due:v=>v===''||date(v),reviews:v=>arr(v,date),updated:v=>num(v,9e15),estimate:v=>num(v,600)}
 return dict(x,k=>Object.hasOwn(checks,k),()=>true)&&Object.entries(x).every(([k,v])=>checks[k](v))
}
export function portable(st){
 const {versions,queue,sync,notesSync,timer,...copy}=st
 return structuredClone(copy)
}
export function decode(str,items){
 assert(typeof str==='string'&&str.length<=8e6)
 const o=JSON.parse(str,(k,v)=>{assert(!['__proto__','constructor','prototype'].includes(k));return v})
 assert(obj(o)&&o.edition===edition&&[1,schema].includes(o.schema)&&obj(o.records))
 const x={...blank(),...o,schema,versions:{},queue:[],sync:false,notesSync:false,timer:null}
 const valid=k=>typeof k==='string'&&Object.hasOwn(items,k),subject=k=>keys.includes(k)
 assert(Object.keys(x).every(k=>Object.hasOwn(blank(),k)))
 assert(dict(x.records,valid,validateRecord))
 assert(dict(x.activity,date,a=>obj(a)&&arr(a.study,valid,500)&&arr(a.review,valid,500)))
 assert(arr(x.badges,v=>typeof v==='string'&&/^(med|sur|ped|ob)(25|50|75|100)$/.test(v),16))
 assert(arr(x.plan,a=>obj(a)&&date(a.date)&&valid(a.id)&&num(a.time,600,1),1000))
 assert(dict(x.exams,subject,v=>v===''||date(v))&&dict(x.priority,subject,v=>num(v,3)))
 assert(arr(x.days,v=>num(v,6),7)&&num(x.minutes,1440)&&num(x.estimate,600))
 assert(arr(x.intervals,v=>num(v,365,1),4)&&x.intervals.length===4)
 assert(['ar','en'].includes(x.lang)&&['light','dark','system'].includes(x.theme)&&(!x.last||valid(x.last)))
 assert(['study','review'].includes(x.goal)&&[x.compact,x.motion,x.haptic].every(a=>typeof a==='boolean'))
 return x
}
export function preview(a,b){
 const incoming=Object.keys(b.records), conflicts=incoming.filter(k=>a.records[k]&&JSON.stringify(a.records[k])!==JSON.stringify(b.records[k]))
 return {incoming:incoming.length,conflicts,added:incoming.filter(k=>!a.records[k]).length}
}
export function merge(a,b,preferIncoming=false){
 const out=structuredClone(a)
 out.records=preferIncoming?{...a.records,...b.records}:{...b.records,...a.records}
 for(const [d,v] of Object.entries(b.activity)){
  const old=out.activity[d]??={study:[],review:[]}
  for(const k of ['study','review'])old[k]=[...new Set([...old[k],...v[k]])]
 }
 out.badges=[...new Set([...a.badges,...b.badges])]
 out.plan=[...a.plan,...b.plan.filter(p=>!a.plan.some(x=>p.id===x.id))]
 for(const k of ['exams','priority'])out[k]={...b[k],...a[k]}
 if(!out.minutes){for(const k of ['minutes','estimate','days','intervals'])out[k]=b[k]}
 return out
}
export const publicRecord=(x,notes)=>{const {note,...base}=x;return notes?{...base,note:note||''}:base}
export function enqueue(s,id,kind='edit'){
 if(!s.sync)return
 const value=publicRecord(s.records[id],s.notesSync)
 s.queue.push({event:crypto.randomUUID(),id,kind,value,base:s.versions[id]||0})
}
export function reconcile(s,change){
 if(!validateRecord(change.value))throw Error('Unknown data')
 const {id,rev}=change
 const pending=s.queue.filter(x=>x.id===id)
 if(pending.length&&rev>pending[0].base)return false
 if(rev>(s.versions[id]||0)){
  s.records[id]={...change.value,...(s.notesSync?{}:{note:s.records[id]?.note||''})};s.versions[id]=rev
 }
 return true
}
export function acknowledge(st,event,rev){
 const q=st.queue.find(x=>x.event===event)
 if(!q)return
 st.queue=st.queue.filter(x=>x.event!==event)
 st.versions[q.id]=rev
 for(const x of st.queue)if(x.id===q.id)x.base=rev
}
// One atomic snapshot per workspace. Compare the serial inside the same write transaction.
export async function openStore(){
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open('med6.iq.blueprint',2)
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('profiles'))req.result.createObjectStore('profiles')}
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('blocked'))
 })
 const versions=new Map()
 const read=key=>new Promise((resolve,reject)=>{
  const req=db.transaction('profiles').objectStore('profiles').get(key)
  req.onsuccess=()=>{
   const row=req.result;versions.set(key,row?.serial||0)
   if(row&&(row.data.schema>schema||row.data.edition!==edition)){reject(Error('edition'));return}
   resolve({...blank(),...row?.data,schema})
  };req.onerror=()=>reject(req.error)
 })
 function write(key,data){
  const copy=structuredClone(data)
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('profiles','readwrite'),store=tx.objectStore('profiles'),req=store.get(key)
   let serial
   req.onsuccess=()=>{
    const prior=req.result?.serial||0
    if(prior!==versions.get(key)){tx.abort();return}
    serial=prior+1;store.put({serial,data:copy},key)
   }
   tx.oncomplete=()=>{versions.set(key,serial);resolve()}
   tx.onabort=()=>reject(tx.error||Error('stale'))
  })
 }
 return {read,write}
}
