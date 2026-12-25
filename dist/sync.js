import {acknowledge,reconcile,enqueue,validateRecord} from './store.js'
export const retryDelay=(attempt)=>Math.min(600000,5000*2**Math.min(attempt,7))
export function transport(url,key,session,request=fetch,timeout=8500){
 return async(cmd,p={})=>{
  const controller=new AbortController(),alarm=setTimeout(()=>controller.abort(),timeout)
  try{
   const token=await session()
   if(!token)throw Error('401')
   const resp=await request(url+'/rest/v1/rpc/med6_api',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({cmd,p}),signal:controller.signal,cache:'no-store'})
   if(!resp.ok)throw Error(String(resp.status))
   const data=await resp.json()
   if(data?.limited)throw Error('429')
   return data
  }finally{clearTimeout(alarm)}
 }
}
export async function flush(state,call,persist,verify=()=>true){
 while(state.sync&&state.queue.length&&verify()){
  const group=[],ids=new Set();let size=0
  for(const x of state.queue){
   size+=new Blob([JSON.stringify(x)]).size
   if(size>120000||ids.has(x.id)||group.length===16)break
   ids.add(x.id);group.push(structuredClone(x))
  }
  if(!group.length)throw Error('size')
  const acks=await call('sync',{ops:group})
  if(!verify()||!state.sync)return
  if(!Array.isArray(acks)||!acks.length)throw Error('invalid ack')
  for(const [i,ack] of acks.entries()){
   if(ack.conflict){await persist();return ack}
   if(!Number.isInteger(ack.rev)||ack.event!==group[i].event)throw Error('bad receipt')
   acknowledge(state,ack.event,ack.rev)
  }
  await persist()
 }
}
export function stage(st,items,remote){
 const copy=structuredClone(st),conflicts=[]
 if(!Array.isArray(remote)||remote.length>Object.keys(items).length)throw Error('incompatible dataset')
 const seen=new Set()
 for(const row of remote){
  if(!Object.hasOwn(items,row.id)||!validateRecord(row.value)||!Number.isInteger(row.rev)||row.rev<1)throw Error('incompatible record')
  seen.add(row.id)
  if(copy.records[row.id]&&!copy.versions[row.id]||!reconcile(copy,row))conflicts.push(row)
 }
 return {copy,conflicts,localOnly:Object.keys(copy.records).filter(k=>!seen.has(k)&&!copy.queue.some(q=>q.id===k))}
}
export function resolve(st,conflict,useLocal){
 if(!validateRecord(conflict.value))throw Error('bad record')
 const {id,rev}=conflict
 st.queue=st.queue.filter(x=>x.id!==id)
 if(useLocal){st.versions[id]=rev;enqueue(st,id,'import')}
 else{st.versions[id]=-1;reconcile(st,conflict)}
}
export class BoardCache{
 constructor(ttl=60000){this.ttl=ttl;this.cache=new Map}
 async read(key,load,now=Date.now()){
  const old=this.cache.get(key)
  if(old&&now-old.at<this.ttl)return old
  try{const data=await load();const value={data,at:now,stale:false};this.cache.set(key,value);return value}
  catch(err){if(old)return { ...old,stale:true,data:[] };throw err}
 }
}
