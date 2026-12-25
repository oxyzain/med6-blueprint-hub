export const schema=2, edition='iq6-2025.1', keys=['med','sur','ped','ob']
export function syllabus(data){
 const items={}, subjects=data.subjects
 for(const s of subjects){
  s.rows=s.groups.flatMap(g=>g.rows.map(r=>{
   if(items[r.id])throw Error('duplicate ID')
   const branch=s.branches.find(b=>b.id===g.branch)
   return items[r.id]={...r,s:s.id,g,branch}
  }))
 }
 return {items,subjects,rows:Object.values(items)}
}
export const today=(now=Date.now())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Baghdad',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)
export const add=(d,n)=>new Date(Date.parse(d+'T12:00Z')+86400000*n).toISOString().slice(0,10)
export const day=d=>new Date(d+'T12:00Z').getUTCDay()
export const week=d=>add(d,-((day(d)+6)%7))
export const between=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000)
export const complete=(st,r)=>st.records[r.id]?.status===2
export const due=(x,d)=>!!x?.due&&x.due<=d
export function totals(st,s){
 const done=s.rows.filter(r=>complete(st,r)).length,total=s.rows.length
 const coverage=s.id==='med'?null:s.groups.reduce((sum,g)=>sum+(g.shared?
   (g.rows.every(r=>complete(st,r))?g.percent:0):
   g.rows.reduce((v,r)=>v+(complete(st,r)?r.percent??r.questions[0]:0),0)),0)
 return {done,total,pct:100*done/total,coverage}
}
export const mean=(st,subjects)=>subjects.reduce((n,s)=>n+totals(st,s).pct,0)/4
export function blank(){
 return {schema,edition,records:{},activity:{},badges:[],plan:[],exams:{},priority:{},days:[0,1,2,3,4,5,6],minutes:0,estimate:0,intervals:[1,3,7,14],lang:'ar',theme:'system',last:'',goal:'study',compact:false,motion:true,haptic:false,timer:null,queue:[],versions:{},sync:false,notesSync:false}
}
export function mark(st,r,change,subjects,d=today(),action='edit'){
 const old=st.records[r.id]||{}, next={...old,...change,updated:Date.now()}
 if(action==='review'){
  next.reviews=[...new Set([...(old.reviews||[]),d])].sort()
  next.due=add(d,st.intervals[Math.min(next.reviews.length,st.intervals.length)-1])
 }
 st.records[r.id]=next
 const earned=[]
 const first=old.status!==2&&next.status===2
 if(first||action==='review'){
  const a=st.activity[d]??={study:[],review:[]}
  if(first&&!a.study.includes(r.id))a.study.push(r.id)
  if(action==='review'&&!a.review.includes(r.id))a.review.push(r.id)
 }
 if(first){
  const pct=totals(st,subjects.find(s=>s.id===r.s)).pct
  for(const n of [25,50,75,100])if(pct>=n&&!st.badges.includes(r.s+n)){st.badges.push(r.s+n);earned.push(n)}
 }
 st.last=r.id
 return earned
}
export function stats(st,d=today()){
 let streak=0,cur=st.activity[d]?d:add(d,-1)
 while(st.activity[cur]){streak++;cur=add(cur,-1)}
 const days=Array.from({length:7},(_,i)=>add(week(d),i))
 const unique=k=>new Set(days.flatMap(x=>st.activity[x]?.[k]||[])).size
 return {streak,days,study:unique('study'),review:unique('review')}
}
export const norm=(q='')=>q.toLowerCase().normalize('NFKD').replace(/[\u064b-\u065f\u0640\u0300-\u036f]/g,'').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/ae/g,'e').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
export const aliases={
 CPR:'cardiopulmonary resuscitation',HT:'hypertension',STEMI:'ST elevation myocardial infarction',NSTEMI:'non ST elevation myocardial infarction',ACS:'acute coronary syndrome',AF:'atrial fibrillation',SVT:'supraventricular tachycardia',VSD:'ventricular septal defect',ASD:'atrial septal defect',TOF:'tetralogy of Fallot',PDA:'patent ductus arteriosus',TB:'tuberculosis',PE:'pulmonary embolism',ARDS:'adult respiratory distress syndrome',GERD:'gastroesophageal reflux disease',GIT:'gastrointestinal tract',IBD:'inflammatory bowel disease',IBS:'irritable bowel syndrome',NAFLD:'non-alcoholic fatty liver disease',G6PD:'glucose-6-phosphate dehydrogenase',ITP:'immune thrombocytopenia',IDA:'iron deficiency anemia',DM:'diabetes mellitus',CN:'cranial nerve',CVA:'cerebrovascular accident',MS:'multiple sclerosis',CAPD:'continuous ambulatory peritoneal dialysis',UTI:'urinary tract infection',HIV:'human immunodeficiency virus',SIRS:'systemic inflammatory response syndrome',SLE:'systemic lupus erythematosus',ATLS:'advanced trauma life support',MEN:'multiple endocrine neoplasia',BPH:'benign prostatic hyperplasia',LUTS:'lower urinary tract symptoms',CNS:'central nervous system',GCS:'Glasgow Coma Scale',ENT:'ear nose and throat',RDS:'respiratory distress syndrome',TORCH:'toxoplasmosis, other infections, rubella, cytomegalovirus and herpes simplex',GE:'gastroenteritis',ORS:'oral rehydration solution',CVS:'cardiovascular system',TGA:'transposition of the great arteries',CHD:'congenital heart disease',URTI:'upper respiratory tract infection',RTI:'respiratory tract infection',IUGR:'intrauterine growth restriction',IUFD:'intrauterine fetal death',APH:'antepartum hemorrhage',PPH:'postpartum hemorrhage',PROM:'prelabour rupture of membranes',PCOS:'polycystic ovary syndrome',AUB:'abnormal uterine bleeding',AKI:'acute renal failure',CKD:'chronic renal failure',FUO:'fever of unknown origin',APGAR:'Appearance, Pulse, Grimace, Activity, Respiration'}
export function index(r){
 const text=[r.ar,r.en,r.original,r.g.ar,r.g.en,r.branch?.ar,r.branch?.en].join(' ')
 const words=norm(text).split(' ')
 r.hints=Object.entries(aliases).filter(([abbr,phrase])=>words.includes(abbr.toLowerCase())||norm(text).includes(norm(phrase)))
 r.search=norm(text+' '+r.hints.flat().join(' ')+' '+(text.includes('stroke')||text.includes('Cerebrovascular')?'stroke جلطة':'')+' '+(text.includes('فقر الدم')?'انيميا anemia':''))
}
export const matches=(r,q)=>norm(q).split(' ').every(w=>r.search.includes(w))
export const weight=r=>r.questions?.[1]??r.percent??r.g.percent
// For joint weights, prioritize a whole section. No fractional official row values.
export function recommend(st,list,d=today()){
 const score=r=>{
  const x=st.records[r.id],delta=between(d,st.exams[r.s])
  return (Number.isFinite(delta)&&delta>=0?20/(delta+1):0)+(st.priority[r.s]||0)*2+(x?.confidence===1?5:0)+(x?.status===1?4:0)+Math.min(6,weight(r))+(r.g.shared?weight(r)/100:0)
 }
 return list.filter(r=>!complete(st,r)).sort((a,b)=>score(b)-score(a))
}
export function suggest(st,rows,start,span=7){
 const agenda=[],taken=new Set(st.plan.map(x=>x.id))
 if(!st.minutes||!st.estimate)return []
 for(let i=0;i<span;i++){
  const d=add(start,i)
  if(!st.days.includes(day(d)))continue
  let free=st.minutes-st.plan.filter(x=>x.date===d).reduce((n,x)=>n+x.time,0)
  for(const r of recommend(st,rows,d)){
   const time=st.records[r.id]?.estimate||st.estimate
   if((st.exams[r.s]&&st.exams[r.s]<=d)||taken.has(r.id)||time>free)continue
   agenda.push({id:r.id,date:d,time});free-=time;taken.add(r.id)
  }
 }
 return agenda
}
