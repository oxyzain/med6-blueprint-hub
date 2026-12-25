import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {syllabus,keys,blank,today,add,week,stats,mark,totals,mean,index,matches,suggest} from '../dist/core.js'
import {decode,portable,merge,preview,enqueue,reconcile,acknowledge} from '../dist/store.js'
const {items,subjects,rows}=syllabus(JSON.parse(fs.readFileSync('dist/blueprint.v1.json')))
const [med,sur,ped,ob]=subjects,d='2026-12-25'
const sum=l=>l.reduce((a,b)=>a+b,0)
test('source counts, numbers, ranges and totals',()=>{
 assert.deepEqual(subjects.map(s=>s.rows.length),[108,113,60,55]);assert.equal(rows.length,336)
 assert.deepEqual(med.rows.map(r=>r.no),Array.from({length:108},(_,i)=>i+1))
 assert.deepEqual(med.groups.map(g=>g.totalQuestions||null),[null,null,null,null,null,null,10,10,8,2,2])
 assert.deepEqual(med.rows[58].questions,[1,4]);assert.equal(med.rows[59].flag,'incomplete')
 assert.equal(sum(med.groups[7].rows.map(r=>r.questions[0])),11)
 assert.deepEqual(sur.groups.map(g=>g.percent),[2,2,2,3,1,18,5,3,3,1,24,14,6,6,3,2,2,2,1])
 assert.deepEqual(ped.groups.map(g=>g.percent),[8,10,13,7,9,13,8,7,8,2,2,3,3,7])
 assert.deepEqual(ob.groups.map(g=>g.percent),[2,19,7,20,2,2,6,9,12,2,10,7,2])
 for(const s of [sur,ped,ob]){
 assert.equal(sum(s.groups.map(g=>g.percent)),100)
 for(const b of s.branches)assert.equal(sum(s.groups.filter(g=>g.branch===b.id).map(g=>g.percent)),b.percent)
 for(const g of s.groups)assert.equal(sum(g.rows.map(r=>r.percent??r.questions?.[0]??0)),g.shared?0:g.percent)
 }
 for(const r of rows){assert.ok(r.ar&&r.en&&r.original&&r.page&&r.id.startsWith(r.s+'.'));if(r.g.shared)assert.ok(!r.percent)}
})
for(const s of subjects)test(s.id+' independent, reversible, milestones once',()=>{
 const st=blank(),pct=()=>subjects.map(x=>totals(st,x).pct)
 assert.deepEqual(pct(),[0,0,0,0]);const first=s.rows[0]
 mark(st,first,{status:2},subjects,d);assert.equal(mean(st,subjects),25/s.rows.length)
 assert.deepEqual(pct(),keys.map(k=>k===s.id?100/s.rows.length:0))
 mark(st,first,{status:0},subjects,d);assert.deepEqual(pct(),[0,0,0,0])
 for(const r of s.rows)mark(st,r,{status:2},subjects,d)
 assert.equal(totals(st,s).pct,100);assert.equal(totals(st,s).coverage,s===med?null:100)
 mark(st,first,{status:0},subjects,d);assert.deepEqual(mark(st,first,{status:2},subjects,d),[])
 assert.equal(st.badges.length,4);assert.equal(stats(st,d).study,s.rows.length)
})
test('shared credit and exact row credit',()=>{
 for(const g of sur.groups.filter(g=>g.shared)){
 const st=blank();for(const base of g.rows){const r=items[base.id];assert.equal(totals(st,sur).coverage,0);mark(st,r,{status:2},subjects,d)}
 assert.equal(totals(st,sur).coverage,g.percent)
 }
 const st=blank();mark(st,med.rows[38],{status:2},subjects,d);assert.equal(totals(st,ped).done,0)
 mark(st,ped.rows[0],{status:2},subjects,d);assert.equal(totals(st,ped).coverage,5)
})
test('Baghdad rollover, review, planner time left and aliases',()=>{
 assert.equal(today(Date.parse('2026-12-24T21:01:00Z')),d);assert.equal(week(d),'2026-12-21')
 const st=blank();const r=med.rows[38];index(r);assert(matches(r,'IDA'));assert(matches(r,'فقر الدم'))
 mark(st,r,{},subjects,d,'review');mark(st,r,{},subjects,d,'review')
 assert.equal(stats(st,d).review,1);assert.equal(st.records[r.id].due,add(d,1))
 mark(st,r,{},subjects,add(d,1),'review');assert.equal(st.records[r.id].due,add(d,4))
 assert.equal(suggest(st,rows,d).length,0)
 Object.assign(st,{minutes:60,estimate:25,days:[5],exams:{sur:d}})
 const proposed=suggest(st,rows,d)
 assert.equal(proposed.length,2);assert(proposed.every(x=>x.date===d&&!x.id.startsWith('sur')))
 assert(!st.plan.length&&!mean(st,subjects))
})
test('malformed files rejected, migration and merge preserve deliberate uncheck',()=>{
 const a=blank(),b=blank(),r=rows[0]
 mark(a,r,{status:0},subjects,d);mark(b,r,{status:2},subjects,d)
 const v=decode(JSON.stringify({...portable(a),schema:1}),items);assert.equal(v.schema,2)
 assert.equal(preview(a,b).conflicts.length,1);assert.equal(merge(a,b).records[r.id].status,0)
 for(const obj of [{},{...b,plan:[{}]},{...b,records:{other:{}}},{...b,theme:'bad'},{...b,records:{[r.id]:{status:3}}},{...b,days:[17]}])assert.throws(()=>decode(JSON.stringify(obj),items))
 assert.throws(()=>decode('{"__proto__":{}}',items));assert.throws(()=>decode(']',items))
})
test('durable queue excludes notes, handles replay and detects conflicts',()=>{
 const a=blank(),r=rows[0];a.sync=true
 mark(a,r,{status:2,note:'private'},subjects,d);enqueue(a,r.id,'study')
 mark(a,r,{status:0},subjects,d);enqueue(a,r.id)
 const b=JSON.parse(JSON.stringify(a)),ev=b.queue[0].event
 assert(!JSON.stringify(b.queue).includes('private'))
 acknowledge(b,ev,1);acknowledge(b,ev,1);assert.equal(b.queue.length,1);assert.equal(b.queue[0].base,1)
 assert.equal(reconcile(b,{id:r.id,value:{status:2},rev:2}),false)
 assert.equal(b.records[r.id].status,0)
})
