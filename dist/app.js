import {syllabus,keys,today,add,day,week,between,complete,due,totals,mean,blank,mark,stats,index,matches,weight,recommend,suggest} from './core.js'
import {openStore,portable,decode,merge,preview,enqueue} from './store.js'
import {icon,esc,btn,ib,opt,pc,ring,bar,pair,panel} from './ui.js'
const $=s=>document.querySelector(s), shell=$('#shell'),modal=$('#modal'),snack=$('#snack')
let st=blank(),db,items,subjects,rows,who='guest',fault='',social,reg,ready=false,storageWarning=false
let cacheError=false
let d=today(),route='',q='',filter='',heavy='',sort=false,openGroups=new Set(),taskPreview,upload,toastTimer,undo,saveTail=Promise.resolve()
const t=(ar,en)=>st.lang==='ar'?ar:en, label=x=>x[st.lang], sub=k=>subjects.find(s=>s.id===k), rec=r=>st.records[r.id]||{}, done=r=>complete(st,r)
const nDue=()=>rows.filter(r=>due(rec(r),d)).length
const dateLabel=(v,format={weekday:'long',day:'numeric',month:'long'})=>new Intl.DateTimeFormat(t('ar-IQ-u-nu-latn','en-GB'),{...format,timeZone:'Asia/Baghdad'}).format(new Date(v+'T12:00Z'))
const dark=()=>st.theme==='dark'||(st.theme==='system'&&matchMedia('(prefers-color-scheme:dark)').matches)
const controls=(...buttons)=>'<div class="actions">'+buttons.join('')+'</div>'
const nav=(p,txt,ic='',cl='')=>`<a href="#${p}" class="${cl}">${ic?icon(ic):''}${txt}</a>`
const tag=(str,cls='')=>`<span class="tag ${cls}">${str}</span>`
const small=str=>`<p class="muted">${str}</p>`
const source=(n)=>t('ص. ','p. ')+n
const status=()=>[t('لم أبدأ','Not started'),t('قيد الدراسة','Studying'),t('مكتمل','Completed')]
const confidence=()=>[t('بدون تقييم','Unrated'),t('ضعيف','Weak'),t('متوسط','Fair'),t('قوي','Strong')]
const field=(name,txt,options)=>`<label>${txt}<select id="${name}">${options}</select></label>`
const numField=(name,txt,value,min=1,max=600)=>`<label>${txt}<input id="${name}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${value||''}"></label>`
const ls=(name,v)=>{try{if(v===undefined)return localStorage.getItem('med6.'+name);localStorage.setItem('med6.'+name,v)}catch{}}
function toast(txt,undoable=false){
 clearTimeout(toastTimer);snack.innerHTML=esc(txt)+(undoable?btn('undo',t('تراجع','Undo')):'')
 snackbar(true);toastTimer=setTimeout(()=>snackbar(false),5500)
}
function snackbar(v){snack.classList.toggle('show',v)}
function dialog(title,body){
 modal.innerHTML=`<div class="dlghead"><h2 id="dlgtitle">${title}</h2>${ib('close','close',t('إغلاق','Close'))}</div><div class="dlgbody">${body}</div>`
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function save(redraw=true){
 if(redraw)render()
 const key=who,copy=structuredClone(st)
 saveTail=saveTail.then(async()=>{
  if(!db||storageWarning)return
  await db.write(key,copy)
  if(key===who&&copy.sync)social?.schedule()
 }).catch(e=>{
  storageWarning=true;fault=e.message==='stale'?t('هناك تعديل في نافذة أخرى. صدّر نسخة من هذه النافذة قبل إعادة تحميلها.','Another window wrote changes. Export this copy before reloading.'):t('الحفظ غير متاح. صدّر نسخة قبل إغلاق التطبيق.','Storage unavailable. Export a backup before closing.')
  banner()
 })
 return saveTail
}
function banner(){
 const el=$('#banner');if(!el)return
 el.innerHTML=(fault?`<div role="alert">${esc(fault)} ${storageWarning?btn('export',t('تصدير','Export')):''}</div>`:'')+(reg?.waiting?btn('upgrade',t('تحديث جاهز · إعادة فتح التطبيق','Update ready · Reload')):'')
}
function edit(r,patch,action='edit'){
 const old=rec(r),badges=mark(st,r,patch,subjects,d,action)
 if(!('note'in patch)||st.notesSync)enqueue(st,r.id,action==='review'?'review':patch.status===2&&old.status!==2?'study':'edit')
 if(st.haptic&&('status'in patch||action==='review'))navigator.vibrate?.(14)
 if(badges.length){
  toast(label(sub(r.s))+' · '+badges.join('%, ')+'% '+t('وسام جديد','New badge'),true)
  if(st.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches)for(let i=0;i<25;i++){
   const e=document.createElement('i');e.className='confetti';e.style.left=Math.random()*100+'%';e.style.animationDelay=Math.random()*.4+'s';e.style.background=['#e3ab53','#19c19a','#7977eb','#eb7692'][i%4];document.body.append(e);setTimeout(()=>e.remove(),2400)
  }
 }
 save();return badges.length
}
const wtxt=r=>r.questions?`<bdi>${r.questions[0]===r.questions[1]?r.questions[0]:r.questions.join('–')}</bdi> ${t('سؤال','Q')}`:r.percent?r.percent+'%':t('مشترك','Shared')+' '+r.g.percent+'%'
const cov=(s,z)=>s.id==='med'?t('نطاقات الأسئلة','Question ranges'):t('تغطية مؤكدة','Confirmed coverage')+' '+z.coverage+'%'
function card(s){
 const z=totals(st,s),next=recommend(st,s.rows,d)[0]
 return `<article class="subject ${s.id}">
 <a href="#${s.id}" class="bodycard">
 <div class="pair"><span class="symbol">${icon(s.id,28)}</span>${ring(z.pct)}</div>
 <h3>${label(s)}</h3><div class="latin" dir="${t('ltr','rtl')}">${t(s.en,s.ar)}</div>
 <div class="pair counter"><span><bdi>${z.done} / ${z.total}</bdi> ${t('موضوع','topics')}</span><span>${z.total-z.done} ${t('متبقي','left')}</span></div>
 <div class="coverage">${cov(s,z)}</div></a>
 ${next?btn('topic',`<span>${t('التالي','Next')}</span><bdi dir="ltr">${esc(next.en)}</bdi>`,'','next',next.id):`<div class="next">${t('أتممت كل المواضيع','All topics completed')}</div>`}</article>`
}
const cards=()=>`<div class="cards">${subjects.map(card).join('')}</div>`
function activity(){
 const {days,study,review,streak}=stats(st,d)
 return panel(pair(t('نشاط الأسبوع','Weekly activity'),nav('stats',t('التفاصيل','Details'),'','link')),`<div class="week">${days.map(v=>{const a=st.activity[v],n=a?a.study.length+a.review.length:0;return `<div class="${v===d?'now':''}" title="${v}"><small>${dateLabel(v,{weekday:'short'})}</small><b class="${n?'active':''}">${n||'–'}</b></div>`}).join('')}</div>${pair(`<span>${study} ${t('دراسة','studied')} · ${review} ${t('مراجعة','reviewed')}</span>`,tag(icon('fire',17)+streak+' '+t('يوم','days')))}`)
}
function home(){
 const next=items[st.last]||recommend(st,rows,d)[0]
 const exams=subjects.filter(s=>st.exams[s.id]>=d).sort((a,b)=>st.exams[a.id].localeCompare(st.exams[b.id]))
 const todo=st.plan.filter(x=>x.date===d)
 return `<section class="hero"><img src="assets/study.svg" alt=""><div>
 <div class="eyebrow">${icon('spark',18)} ${t('المرحلة السادسة','Sixth year')} <i></i> <bdi>2024–2025</bdi></div>
 <h1>${st.last?t('نكمّل من آخر موضوع؟','Ready to continue?'):t('أهلاً دكتور، خلّينا نبدأ','Welcome, Doctor')}</h1>
 <p>${next&&st.last?`<bdi dir="ltr">${esc(next.en)}</bdi>`:t('أربع مواد، كل مادة إلها تقدّمها الخاص.','Four subjects, each with its own progress.')}</p>
 ${controls(st.last&&next?btn('topic',t('متابعة الدراسة','Continue'),'subjects','bright',next.id):nav('subjects',t('ابدأ الدراسة','Start studying'),'subjects','bright'),btn('timer',st.timer?'<bdi id="miniClock"></bdi>':t('جلسة تركيز','Focus'),'focus','glass'))}
 </div></section>
 ${pair(`<h2>${t('موادي','My subjects')}</h2>`,nav('subjects',t('عرض الكل','View all'),'list','link'))}
 ${cards()}
 <div class="grid2">${panel(pair(t('خطة اليوم','Today’s focus'),nav('planner',t('المخطّط','Planner'),'planner','link')),`${todo.length?todo.map(x=>planRow(x,false)).join(''):next?`<div class="rec">${icon('target',24)}<div><small>${t('مقترح','Suggested')} · ${label(sub(next.s))} · ${wtxt(next)}</small>${btn('topic',esc(next.en),'','textbtn',next.id,'dir="ltr"')}</div></div>`:''}
 ${pair(nav('review',t('مراجعات مستحقة','Reviews due'),'review','link'),tag(nDue()))}
 ${exams.length?small(label(exams[0])+' · '+between(d,st.exams[exams[0].id])+' '+t('يوم للامتحان','days until exam')):''}`)}
 ${activity()}</div>`
}
function row(r){
 const x=rec(r),c=done(r)
 return `<div class="topic ${r.s} ${c?'checked':''}">
 <label class="check"><input data-check="${r.id}" type="checkbox" aria-label="${esc(r.en)}" ${c?'checked':''}><span>${icon('check',17)}</span></label>
 <button data-a="topic" data-id="${r.id}" class="topicname">
 <strong dir="ltr">${r.no?'<span>'+r.no+'. </span>':''}${esc(r.en)}</strong>
 ${st.lang==='ar'?`<span class="arname">${esc(r.ar)}</span>`:''}
 <span class="tags">${tag(wtxt(r))}${x.status?tag(status()[x.status]):''}${x.confidence?tag(confidence()[x.confidence]):''}${x.due?tag((due(x,d)?t('حان الموعد','Due'):t('مراجعة','Review'))+' '+x.due):''}${x.note?tag(t('ملاحظة','Note')):''}${r.flag?tag(t('ملاحظة مصدر','Source note')):''}</span>
 </button>${ib('star','star',t('حفظ الموضوع','Bookmark')+' '+r.en,r.id,x.star?'starred':'')}</div>`
}
function picker(){
 const s=sub(route),inReview=route==='review'
 return `<div class="sticky ${s?.id||''}">${pair(s?`<div class="rowtitle">${ring(totals(st,s).pct)}<div><h1>${label(s)}</h1><small><bdi>${totals(st,s).done} / ${s.rows.length}</bdi> · ${cov(s,totals(st,s))}</small></div></div>`:`<h1>${inReview?t('المراجعة','Review'):t('المواد','Subjects')}</h1>`,controls(ib('timer','focus',t('تركيز','Focus')),ib('compact','list',t('العرض المضغوط','Compact mode')),ib('filters','target',t('تصفية وترتيب','Filter and sort'))))}
 <div class="find">${icon('search')}<input id="search" type="search" value="${esc(q)}" placeholder="${t('ابحث بالعربي أو الإنكليزي','Search in Arabic or English')}" aria-label="${t('بحث','Search')}"></div>
 <div class="toolbar"><select aria-label="${t('المادة','Subject')}" id="subject">${opt('',t('كل المواد','All subjects'),route)}${subjects.map(x=>opt(x.id,label(x),route)).join('')}</select>
 <select aria-label="${t('الحالة','Status')}" id="filter">${filters().map(([v,l])=>opt(v,l,filter)).join('')}</select>
 ${s?`<select id="jump" aria-label="${t('انتقال','Jump to group')}">${opt('',t('انتقال','Jump'),null)}${s.groups.map(g=>opt(g.id,label(g))).join('')}</select>`:''}</div></div>
 <div id="results"></div>`
}
const filters=()=>[['',t('الكل','All')],...status().map((v,i)=>[String(i),v]),['due',t('مستحق','Due')],['weak',t('ضعيف','Weak')],['star',t('المحفوظات','Bookmarks')],['rev',t('تمت مراجعته','Reviewed')],['todo',t('المتبقي','Unfinished')]]
function results(){
 const el=$('#results');if(!el)return
 const s=sub(route)
 const shortlist=(s?s.rows:rows).filter(r=>{
  const a=rec(r),f={due:due(a,d),weak:a.confidence===1,star:a.star,rev:a.reviews?.length,todo:!done(r)}
  return matches(r,q)&&(!filter||(filter in f?f[filter]:String(a.status||0)===filter))&&(!heavy||(heavy==='group'?r.g.shared:!r.g.shared&&weight(r)>=+heavy))
 })
 const active=q||filter||heavy||sort
 const count=shortlist.length+' '+t('موضوع','topics')
 $('#announce').textContent=count
 const progress=rs=>`<bdi>${rs.filter(done).length} / ${rs.length}</bdi>`
 const groups=s?Array.from(new Set((sort?[...shortlist].sort((a,b)=>weight(b)-weight(a)):shortlist).map(r=>r.g))):[]
 const shown=new Set()
 const title=pair(`<small>${count} ${sort?t('· حسب الوزن','· by weight'):''}</small>`,controls(active?btn('clear',t('مسح الفلاتر','Clear filters'),'close','link'):nav('review',t('المراجعة','Review'),'review','link'),s?btn('expand',openGroups.size>=groups.length?t('طي الكل','Collapse'):t('فتح الكل','Expand'),'','link'):''))
 let body=''
 if(!shortlist.length)body=panel(t('لا توجد مواضيع مطابقة','No matching topics'),route==='review'?small(t('افتح أي موضوع وسجّل مراجعتك ليظهر موعده التالي هنا.','Record a review in any topic to schedule the next one.')):btn('clear',t('عرض الكل','Show all')))
 else if(!s&&!active)body=cards()
 else if(!s)body=subjects.map(ss=>{
  const rs=shortlist.filter(r=>r.s===ss.id);if(sort)rs.sort((a,b)=>weight(b)-weight(a))
  return rs.length?panel(label(ss),rs.map(row).join('')):''
 }).join('')
 else body=groups.map(g=>{
  const rs=shortlist.filter(r=>r.g===g),all=s.rows.filter(r=>r.g===g)
  if(sort)rs.sort((a,b)=>weight(b)-weight(a))
  let heading=''
  const branch=rs[0].branch
  if(branch&&!shown.has(branch.id)){
   shown.add(branch.id)
   heading=`<h2 class="branch">${label(branch)} · ${branch.percent}% · ${progress(s.rows.filter(r=>r.branch===branch))}</h2>`
  }
  const pages=[...new Set(all.map(r=>r.page).concat(g.totalPage||[]))]
  return heading+`<details class="group ${s.id}" id="g-${g.id}" ${openGroups.has(g.id)?'open':''}>
  <summary><span>${icon('down',17)}<b>${label(g)}</b>${g.percent?tag(g.percent+'%'):g.totalQuestions?tag(g.totalQuestions+' '+t('سؤال','Q')):''}<bdi>${progress(all)}</bdi></span>
  ${bar(all.filter(done).length,all.length)}</summary><div class="source">${esc(g.en)} · ${source(pages.join('–'))} ${g.shared?t('· وزن مشترك للمجموعة كاملة','· weight shared by the entire group'):''}</div>
  ${g.id==='id'&&s.id==='med'?small(t('المطبوع 10، والحد الأدنى للصفوف 11.','Printed total 10, minimum across rows 11.')):''}
  ${rs.map(row).join('')}</details>`
 }).join('')
 el.className=st.compact?'compact':''
 el.innerHTML=title+body
 el.querySelectorAll('details').forEach(e=>e.ontoggle=()=>{if(e.isConnected)openGroups[e.open?'add':'delete'](e.id.slice(2))})
}

function topic(r){
 const x=rec(r),s=sub(r.s)
 st.last=r.id;save(false)
 const warnings={incomplete:t('ينتهي النص بكلمة Vitamin دون تحديد النوع.','The source ends at “Vitamin”.'),typo:t('صُحّح خطأ إملائي للعرض فقط.','Spelling normalized for display.'),L:t('حرف منفصل بجوار الرقم في الأصل.','Stray L beside the number.'),'trailing-and':t('ينتهي النص بعلامة عطف.','Trailing ampersand in source.'),'stray-mark':t('توجد علامة زائدة بجانب الرقم 1.','Stray mark next to 1.')}
 dialog(label(s)+' · '+label(r.g),`<div class="${r.s}"><h3 dir="ltr">${esc(r.en)}</h3>${st.lang==='ar'?small(r.ar):''}
 <div class="tags">${tag(wtxt(r))}${tag(source(r.page))}${r.no?tag('#'+r.no):''}</div>
 ${r.g.shared?small(t('وزن المجموعة يُضاف عند إكمال جميع مواضيعها.','Confirmed only after completing the full group.')):''}
 <div class="grid2">${field('status',t('الدراسة','Study'),status().map((v,i)=>opt(i,v,x.status||0)).join(''))}
 ${field('confidence',t('الثقة','Confidence'),confidence().map((v,i)=>opt(i,v,x.confidence||0)).join(''))}</div>
 <label>${t('ملاحظاتي الخاصة','Private notes')}<textarea id="note" dir="auto" maxlength="3000" rows="3" placeholder="${t('تجنّب أي بيانات عن المرضى','Do not enter patient information')}">${esc(x.note)}</textarea></label>
 <div class="grid2">${numField('duration',t('تقديرك بالدقائق','Estimated minutes'),x.estimate)}<label>${t('المراجعة القادمة','Next review')}<input type="date" id="due" value="${x.due||''}" min="2000-01-01" max="2099-12-31"></label></div>
 ${small(t('أيام المراجعة المسجّلة','Review days')+' · '+(x.reviews?.length||0)+' &nbsp; '+t('بعد التسجيل، الموعد التالي','After logging, next due')+' '+add(d,st.intervals[Math.min(3,(x.reviews||[]).filter(v=>v!==d).length)]))}
 ${controls(btn('review',x.reviews?.includes(d)?t('سجّلت مراجعة اليوم','Reviewed today'):t('سجّل مراجعة','Log review'),'review','',r.id,x.reviews?.includes(d)?'disabled':''),btn('timer',t('تركيز','Focus'),'focus','',r.id),btn('star',x.star?t('إلغاء الحفظ','Unbookmark'):t('حفظ','Bookmark'),'star',x.star?'starred':'',r.id))}
 <details><summary>${t('النص الأصلي والمصطلحات','Source & terminology')}</summary><p dir="ltr">${esc(r.original)} · ${esc(r.printedQuestions??(r.percent??r.g.percent)+'%')}</p>
 ${r.flag?small(warnings[r.flag]):''}${r.hints.map(([a,b])=>`<p dir="ltr"><b>${a}</b> · ${b}</p>`).join('')}
 <small dir="ltr">${s.source} · p. ${r.page}</small></details>
 ${controls(btn('close',t('تم','Done'),'check','primary'),btn('modalUndo',t('تراجع','Undo'),'review','',r.id,'hidden id="modalUndo"'),tag(t('حفظ تلقائي','Autosave')))}</div>`)
 modal.dataset.topic=r.id
}
function planRow(x,remove=true){
 const r=items[x.id]
 return `<div class="planrow ${r.s}">${icon(r.s)}<div>${btn('topic',esc(r.en),'','textbtn',r.id,'dir="ltr"')}<small>${dateLabel(x.date)} · ${x.time} ${t('دقيقة','min')} · ${status()[rec(r).status||0]}</small></div>${remove?ib('remove','close',t('حذف الجلسة','Remove session'),x.id):''}</div>`
}
function planner(){
 return `<h1>${t('مخطّط الدراسة','Study planner')}</h1>
 <div class="grid2 top">${panel(t('أيامي المتاحة','My availability'),`<form id="schedule">
 <div class="grid2">${numField('minutes',t('دقائق يومياً','Daily minutes'),st.minutes,1,1440)}
 ${numField('estimate',t('دقائق للموضوع','Minutes per topic'),st.estimate)}</div>
 <div class="days">${Array.from({length:7},(_,v)=>`<label><input type="checkbox" name="days" value="${v}" ${st.days.includes(v)?'checked':''}>${dateLabel(add('2025-01-05',v),{weekday:'short'})}</label>`).join('')}</div>
 <h3>${t('امتحاناتي وأولوياتي','Exams and priorities')}</h3>
 ${subjects.map(s=>`<div class="exam ${s.id}"><label>${label(s)}<input type="date" id="date-${s.id}" value="${st.exams[s.id]||''}" min="2000-01-01" max="2099-12-31"></label>${field('priority-'+s.id,t('الأولوية','Priority'),[t('عادية','Normal'),t('متوسطة','Medium'),t('عالية','High')].map((v,i)=>opt(i,v,st.priority[s.id]||0)).join(''))}</div>`).join('')}
 ${small(t('الاقتراح للأيام السبعة القادمة بتوقيت بغداد. نراعي وقتك والامتحانات والضعف ووزن الموضوع أو مجموعته والحد الأعلى للأسئلة. نترك جلساتك السابقة بمواعيدها.','Seven days in Baghdad time. We use your estimates, exam dates, confidence and the row or group weight or upper question bound. Existing dates stay fixed.'))}
 ${controls(btn('prefs',t('حفظ التفضيلات','Save settings')),btn('preview',t('معاينة الأسبوع','Preview week'),'planner','primary'))}</form>`)}
 <div>${panel(t('جلساتي','My sessions'),st.plan.length?[...st.plan].sort((a,b)=>a.date.localeCompare(b.date)).map(x=>planRow(x)).join(''):small(t('أدخل وقتك المقدر ثم عاين الأسبوع قبل إضافة الجلسات.','Enter your estimates and preview the week before adding sessions.')))}
 ${panel(t('فواصل المراجعة بالأيام','Review intervals in days'),`<div class="grid4">${st.intervals.map((v,i)=>numField('interval'+i,'#'+(i+1),v,1,365)).join('')}</div>${small(t('الفاصل الأخير يتكرر. التعديلات تخص المراجعات القادمة.','The final interval repeats. Changes apply to future logs.'))}${btn('intervals',t('حفظ الفواصل','Save intervals'))}`)}</div></div>`
}
function setPrefs(){
 if(!$('#schedule').reportValidity())return false
 const days=[...document.querySelectorAll('[name=days]:checked')].map(el=>+el.value)
 for(const s of subjects){
  st.exams[s.id]=$('#date-'+s.id).value
  st.priority[s.id]=+$('#priority-'+s.id).value
 }
 st.minutes=+$('#minutes').value;st.estimate=+$('#estimate').value;st.days=days;save(false);return true
}
let timerId=''
function timeLeft(){return !st.timer?1500:st.timer.until?Math.max(0,Math.ceil((st.timer.until-Date.now())/1000)):st.timer.left}
function tick(){
 const el=modal.open?$("#modal #clock"):$("#miniClock");if(!el)return
 const n=timeLeft()
 el.textContent=[Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':')
 if(!n&&st.timer?.until){st.timer.until=0;st.timer.left=0;save(false);if(modal.open&&$('#timerStart'))timer()}
}
function timer(id){
 timerId=id||st.timer?.id||st.last
 const r=items[timerId]
 dialog(t('جلسة تركيز','Focus session'),`<div class="center">${r?btn('topic',esc(r.en),'','textbtn',r.id,'dir="ltr"'):''}
 <strong class="time" dir="ltr" id="clock"></strong>
 ${numField('length',t('مدة الجلسة بالدقائق','Session length in minutes'),Math.ceil((st.timer?.duration||1500)/60),1,180)}
 ${controls(btn('start',st.timer?.until?t('إيقاف مؤقت','Pause'):st.timer?.left?t('استئناف','Resume'):t('ابدأ','Start'),st.timer?.until?'pause':'play','primary','','id="timerStart"'),btn('resetTime',t('إعادة ضبط','Reset'),'review'),btn('break',t('استراحة 5 دقائق','5 min break')))}
 ${small(t('المؤقت لا يغيّر حالة الدراسة. عدّل المدة بعد إعادة الضبط.','The timer never completes topics. Reset to change duration.'))}</div>`)
 tick()
}
function analytics(){
 const a=stats(st,d)
 return `<h1>${t('تحليل الدراسة','Study insights')}</h1><div class="grid2">${activity()}
 ${panel(t('آخر 28 يوماً','Last 28 days'),`<div class="heat">${Array.from({length:28},(_,i)=>{const v=add(d,i-27),x=st.activity[v],n=x?x.study.length+x.review.length:0;return `<span title="${v} · ${n}" class="heat${Math.min(3,n)}" aria-label="${v} · ${n}">${Number(v.slice(-2))}</span>`}).join('')}</div>${small(t('كلما غمق اللون زاد عدد المواضيع والمراجعات.','Darker days have more study and review activity.'))}`)}</div>
 ${small(t('المتوسط المتساوي للمواد الأربع','Equal mean across four subjects')+' · '+pc(mean(st,subjects)))}
 <div class="grid2">${subjects.map(s=>{
  const z=totals(st,s),rem=s.rows.filter(r=>!done(r)),minutes=rem.reduce((n,r)=>n+(rec(r).estimate||st.estimate),0)
  return panel(pair(label(s),ring(z.pct)),`${progressLine(z)}${small(cov(s,z)+' · '+s.rows.filter(r=>rec(r).reviews?.length).length+' '+t('تمت مراجعتها','reviewed'))}
  ${st.estimate?small(minutes+' '+t('دقيقة متبقية حسب تقديراتك','min left at your estimates')):''}
  ${btn('weak',s.rows.filter(r=>rec(r).confidence===1).length+' '+t('بحاجة لتقوية','weak topics'),'target','link',s.id)}
  <div class="tags">${[25,50,75,100].map(v=>tag(icon('award',16)+v+'%',st.badges.includes(s.id+v)?'won':'locked')).join('')}</div>`,s.id)
 }).join('')}</div>`
}
const progressLine=z=>`<bdi>${z.done} / ${z.total}</bdi> · ${z.total-z.done} ${t('متبقي','remaining')}`
function challenge(){
 const a=stats(st,d),study=st.goal==='study',n=study?a.study:a.review,max=study?5:3
 return panel(t('تحدّي الأسبوع الشخصي','Personal weekly challenge'),`${controls(...[['study',t('5 مواضيع','5 topics')],['review',t('3 مراجعات','3 reviews')]].map(([v,l])=>btn('goal',l,'',v===st.goal?'primary':'',v)))}
 ${small(week(d)+' · '+t('من الاثنين بتوقيت بغداد، كل موضوع مرة واحدة.','Monday start in Baghdad. Each topic counts once.'))}
 ${bar(Math.min(n,max),max)}<bdi>${n} / ${max}</bdi>`)
}

function settings(){
 return `<h1>${t('ملفي والإعدادات','Profile & settings')}</h1><div class="grid2 top"><div>
 ${panel(t('تفضيلاتي','Preferences'),`${field('theme',t('المظهر','Appearance'),[['system',t('النظام','System')],['light',t('فاتح','Light')],['dark',t('داكن','Dark')]].map(([v,l])=>opt(v,l,st.theme)).join(''))}
 ${field('lang',t('اللغة','Language'),opt('ar','العربية',st.lang)+opt('en','English',st.lang))}
 ${[['compact',t('عرض مضغوط','Compact list')],['motion',t('الحركة','Animations')],['haptic',t('اهتزاز عند الدعم','Haptics where supported')]].map(([v,l])=>`<label class="toggle"><input type="checkbox" id="${v}" ${st[v]?'checked':''}>${l}</label>`).join('')}
 ${controls(nav('stats',t('إحصائياتي','My statistics'),'stats'),nav('community',t('الحساب الاختياري','Optional account'),'profile'))}`)}
 ${panel(t('الحفظ والنسخ الاحتياطي','Storage & backup'),`${small((who==='guest'?t('ملف الضيف','Guest workspace'):t('ملف الحساب','Account workspace'))+' · '+t('احتفظ بنسخة قبل مسح بيانات المتصفح أو تغيير الجهاز. الملف يحتوي ملاحظاتك الخاصة.','Keep a copy before clearing site data or switching devices. It includes private notes.'))}
 ${controls(btn('export',t('تصدير نسخة','Export backup'),'download'),btn('import',t('استيراد','Import'),'plus'),btn('reset',t('تصفير محلي','Local reset'),'','danger'))}<input hidden aria-label="Import backup" id="file" type="file" accept="application/json,.json">`)}</div><div>
 ${panel(t('تثبيت التطبيق','Install app'),`<p>${t('على آيفون افتح الموقع في سفاري، اضغط مشاركة ثم إضافة إلى الشاشة الرئيسية. على أندرويد افتح قائمة كروم واختر تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية.','On iPhone use Safari, Share, Add to Home Screen. On Android open the Chrome menu and choose Install app or Add to Home screen.')}</p>${tag(ready?t('جاهز دون اتصال','Ready offline'):cacheError?t('تعذّر الحفظ دون اتصال، أعد التحميل مع اتصال جيد','Offline installation failed. Reload while connected.'):t('جارٍ تجهيز النسخة دون اتصال','Preparing offline mode'))}`)}
 ${panel('Med6 Hub',`<p dir="ltr">Sixth Year Blueprint · 2024–2025</p><strong dir="ltr">Developed by Zain Basim</strong>${controls(nav('about',t('المصادر والخصوصية','Sources & privacy'),'info'),btn('practice',t('التدريب','Practice'),'subjects'))}`)}</div></div>`
}
function about(){
 return `<h1>${t('عن التطبيق','About Med6 Hub')}</h1>${panel(t('المصادر وحساب التقدّم','Sources & progress'),`<p>${t('قوائم تعليمية مشتقة من مخططات امتحانات المرحلة السادسة في العراق لنسخة 2024–2025. راجع كليتك للسياسة الحالية. نسبة الدراسة هي عدد المواضيع المكتملة من إجمالي مواضيع المادة. التغطية تجمع الأوزان المؤكدة مرة واحدة. لا تتنبأ النسب بدرجة الامتحان ولا تقيس المهارة السريرية.','Derived from the Iraqi sixth-year examination blueprints for 2024–2025. Check current policy with your college. Progress counts completed rows in each subject. Coverage counts confirmed weights once. Neither predicts a mark or assesses clinical competence.')}</p>
 ${subjects.map(s=>`<p dir="ltr">${s.source} · ${s.pages} pages · ${s.rows.length} topics ${s.printed?'· '+s.printed:''}</p>`).join('')}
 <p>${t('الباطنية تتضمن نطاقات، والصف 60 غير مكتمل. مجموع الحد الأدنى للانتقالية 11 رغم طباعة 10. في الجراحة تُحتسب المجموعات المشتركة بعد إكمالها فقط. النمو والتطور والعقم كل منهما وحدة مستقلة بلا ترقيم.','Medicine uses ranges. Row 60 is incomplete. Infectious disease minima add to 11 despite a printed 10. Shared surgery weights require the whole group. Growth and development and infertility are unnumbered single units.')}</p>`)}
 ${panel(t('الخصوصية وشروط الاستخدام','Privacy & terms'),`<p>${t('للدراسة فقط. لا تدخل بيانات المرضى. لا إعلانات أو تتبّع. يُحفظ تقدّمك وخطتك محلياً في هذا المتصفح، وقد يتمكن مستخدم الجهاز من رؤيتها. التصفير يمسح الملف المحلي النشط فقط. عند اختيار المزامنة تُرسل حالات المواضيع والمراجعات والثقة والمحـفوظات وتقدير الوقت إلى Supabase، وتظل الملاحظات محلية إلا عند تفعيلها. لا تُنشر الخطط أو الملاحظات.','Study use only. Do not enter patient data. No ads or tracking. This browser stores your progress and plans. Others with device access may see them. Reset clears only the active local workspace. Opt-in Supabase sync sends topic status, reviews, confidence, bookmarks and time estimates. Notes require a separate opt-in. Schedules and notes never appear on boards.')}</p>
 <p>${t('الحساب خاص افتراضياً. يظهر الاسم المستعار والرمز والإحصائيات بحسب إذنك. بعد إلغاء المشاركة تختفي النتائج من الطلبات الجديدة. حذف الحساب يمسح الحساب وبياناته السحابية وعضوياتك وغرفك المملوكة. تسجيل الخروج والحذف يبقيان الملف المحلي.','Profiles start private. Your alias, icon and summary follow your sharing choice. Opting out removes you from new board reads. Account deletion removes the cloud identity, records, connections, memberships and rooms you own. Logout and deletion retain your local copy.')}</p>
 <p dir="ltr">Developed by Zain Basim</p>${btn('feedback',t('إعداد ملاحظة للمطوّر','Prepare feedback'),'subjects')}`)}`
}
function render(){
 const active=document.activeElement
 const keep=active?.dataset.check||active?.dataset.id,attr=active?.dataset.a
 d=today()
 document.documentElement.lang=st.lang;document.documentElement.dir=t('rtl','ltr')
 document.documentElement.dataset.theme=dark()?'dark':'light'
 document.body.classList.toggle('still',!st.motion)
 const menu=[['home',t('الرئيسية','Home')],['subjects',t('المواد','Subjects')],['planner',t('المخطّط','Planner')],['community',t('المجتمع','Community')],['profile',t('ملفي','Profile')]]
 const current=sub(route)||route==='review'?'subjects':route
 const links=menu.map(([p,v])=>`<a href="#${p}" ${p===current?'aria-current="page"':''}>${icon(p,23)}${v}</a>`).join('')
 const logo=`<a class="logo" href="#home" dir="ltr"><img src="assets/mark.svg" alt="">Med6 <em>Hub</em></a>`
 const view=sub(route)||['subjects','review'].includes(route)?picker:({stats:analytics,planner,profile:settings,about,community:()=>`<h1>${t('المجتمع','Community')}</h1>${challenge()}<div id="online">${social?.view()||panel(t('الحساب اختياري','Optional account'),small(t('يمكنك متابعة الدراسة دون تسجيل.','Study without signing in.')))}</div>`})[route]||home
 shell.innerHTML=`<aside>${logo}<p class="edition">Sixth Year Blueprint</p><nav>${links}</nav><div class="extra">${nav('review',t('المراجعة','Review'),'review')+nav('stats',t('الإحصائيات','Insights'),'stats')+nav('about',t('عن التطبيق','About'),'info')}</div><div class="signature" dir="ltr">Developed by <b>Zain Basim</b></div></aside>
 <main tabindex="-1" id="main"><header>${logo}<div class="date">${icon('planner',20)}${dateLabel(d)}</div>${controls(ib('search','search',t('بحث','Search')),ib('theme',dark()?'sun':'moon',t('تبديل المظهر','Toggle theme')),nav('profile',who==='guest'?t('ضيف','Guest'):t('حسابي','Account'),'profile','guest'))}</header>
 <div id="banner"></div>${view()}<footer>Med6 Hub · 2024–2025 <span dir="ltr">Developed by Zain Basim</span></footer></main>
 <nav class="bottom">${links}</nav>`
 $('.skip').textContent=t('انتقل إلى المحتوى','Skip to content')
 banner();results();tick()
 if(keep&&!modal.open&&/^[a-z0-9.-]+$/.test(keep))$(attr?`[data-a="${attr}"][data-id="${keep}"]`:`[data-check="${keep}"]`)?.focus({preventScroll:true})
}
let navFilter='',jumpSearch=false
function navigate(){
 modal.close();route=location.hash.slice(1);if(![...keys,'home','subjects','stats','planner','community','review','profile','about'].includes(route))route='home'
 q=heavy='';sort=false;filter=navFilter||(route==='review'?'due':'');navFilter=''
 const s=sub(route);openGroups=new Set(s?(filter?s.groups.map(g=>g.id):[s.groups[0].id]):[])
 render();scrollTo(0,0);$('#main').focus({preventScroll:true})
 if(jumpSearch){$('#search')?.focus();jumpSearch=false}
 if(route==='community')loadSocial()
}
function showAll(){openGroups=new Set(sub(route)?.groups.map(g=>g.id)||[]);results()}
function download(obj,name='Med6'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));a.download=name+'-'+d+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
async function readBackup(input){
 try{
  const f=input.files[0];if(!f)return
  if(f.size>8000000)throw Error()
  upload=decode(await f.text(),items);const changes=preview(st,upload)
  dialog(t('معاينة الاستيراد','Import preview'),small(t('جديد','New')+' '+changes.added+' · '+t('تعارض','Conflicts')+' '+changes.conflicts.length)+subjects.map(s=>pair(label(s),`<bdi>${totals(st,s).done} → ${totals(upload,s).done}</bdi>`)).join('')+
   small(t('الأرقام الحالية ثم أرقام الملف. الدمج يُبقي حالتك المحلية عند التعارض، بما فيها إلغاء الإنجاز. الاستبدال يمسح هذا الملف المحلي. تتوقف المزامنة حتى إعادة ربطها.','Current then incoming counts. Merge preserves your local value on conflicts, including unchecked rows. Replace clears this workspace. Sync pauses until re-enabled.'))+
   controls(btn('merge',t('تأكيد الدمج','Confirm merge'),'check','primary'),btn('replace',t('استبدال…','Replace…'),'','danger')))
 }catch{dialog(t('تعذّر الاستيراد','Import failed'),small(t('نسخة غير صالحة أو غير متوافقة. لم تتغير بياناتك.','Invalid or incompatible file. No changes made.')))}finally{input.value=''}
}
function changeStatus(r,status){
 undo={r,status:rec(r).status||0}
 if(!edit(r,{status}))toast(status===2?t('أكملت الموضوع','Topic completed'):t('تغيّرت حالة الدراسة','Study status updated'),true)
}
document.addEventListener('input',e=>{
 const a=e.target
 if(a.id==='search'){q=a.value;showAll()}
 if(a.id==='note'){const r=items[modal.dataset.topic];mark(st,r,{note:a.value},subjects,d);save(false)}
})
document.addEventListener('change',e=>{
 const a=e.target,id=a.id,v=a.value,r=items[modal.dataset.topic]
 if(a.dataset.check)return changeStatus(items[a.dataset.check],a.checked?2:0)
 if(id==='subject'){navFilter=filter;location.hash=v||'subjects';return}
 if(id==='filter'){filter=v;showAll();return}
 if(id==='jump'&&v){
  const group=$('#g-'+v)
  if(group){group.open=true;group.scrollIntoView();group.querySelector('summary').focus({preventScroll:true})}
  else toast(t('القسم مخفي بالفلاتر','Section hidden by filters'))
  a.value='';return
 }
 if(id==='theme'||id==='lang'){st[id]=v;save()}
 if(['compact','motion','haptic'].includes(id)){st[id]=a.checked;save()}
 if(id==='file')readBackup(a)
 if(id==='status'){changeStatus(r,+v);const u=$('#modalUndo');if(u)u.hidden=false}
 if(id==='confidence')edit(r,{confidence:+v})
 if(id==='note'&&st.notesSync)edit(r,{note:v})
 if(id==='due'&&a.reportValidity())edit(r,{due:v})
 if(id==='duration'&&a.reportValidity())edit(r,{estimate:+v})
 if(id.startsWith('cloud-'))social?.change(a)
})
modal.onclose=()=>{if(!modal.open){if(modal.dataset.topic&&route==='home')render();delete modal.dataset.topic;modal.replaceChildren()}}
document.addEventListener('click',async e=>{
 const el=e.target.closest('button[data-a]');if(!el)return
 const {a,id}=el.dataset,r=items[id]
 switch(a){
 case 'search':if($('#search'))$('#search').focus();else{jumpSearch=true;location.hash='subjects'}break
 case 'theme':st.theme=dark()?'light':'dark';save();break
 case 'close':modal.close();render();break
 case 'topic':topic(r);break
 case 'clear':q=filter=heavy='';sort=false;render();break
 case 'compact':st.compact=!st.compact;save();break
 case 'expand':if(openGroups.size>=document.querySelectorAll('.group').length){openGroups.clear();results()}else showAll();break
 case 'filters':
 dialog(t('تصفية وترتيب','Filter & sort'),field('weight',t('وزن الموضوع أو أعلى عدد أسئلة','Weight or upper question count'),[['',t('الكل','All')],['2','≥ 2'],['3','≥ 3'],['4','≥ 4'],['group',t('وزن مشترك','Shared group')]].map(([k,l])=>opt(k,l,heavy)).join(''))+field('order',t('الترتيب','Order'),opt(0,t('ترتيب المصدر','Source order'),+sort)+opt(1,t('الأعلى وزناً أولاً','High yield first'),+sort))+small(t('تبقى الصفوف ضمن أقسامها. يُستخدم الحد الأعلى للنطاق أو وزن المجموعة لترتيبها فقط.','Rows stay grouped. Upper bounds and shared weights are used only for sorting.'))+btn('apply',t('تطبيق','Apply'),'check','primary'));break
 case 'apply':sort=$('#order').value==='1';heavy=$('#weight').value;modal.close();showAll();break
 case 'weak':navFilter='weak';location.hash=id;break
 case 'star':edit(r,{star:!rec(r).star});if(modal.open)topic(r);break
 case 'review':edit(r,{},'review');topic(r);break
 case 'modalUndo':if(undo?.r===r){edit(r,{status:undo.status});undo=null;topic(r);snackbar(false)}break
 case 'undo':if(undo){edit(undo.r,{status:undo.status});undo=null}snackbar(false);break
 case 'prefs':if(setPrefs())toast(t('حُفظت التفضيلات','Preferences saved'));break
 case 'preview':
 if(!setPrefs())break
 taskPreview=suggest(st,rows,d)
 dialog(t('معاينة الأسبوع','Weekly preview'),taskPreview.length?btn('addPlan',t('إضافة الجلسات','Add sessions')+' · '+taskPreview.length,'check','primary')+taskPreview.map(x=>planRow(x,false)).join(''):small(t('لا توجد جلسات مناسبة. راجع الأيام والوقت وموعد الامتحان والمواضيع المتبقية.','No sessions fit. Check days, time, deadlines and unfinished topics.')));break
 case 'addPlan':st.plan.push(...taskPreview);taskPreview=[];modal.close();save();break
 case 'remove':st.plan=st.plan.filter(x=>x.id!==id);save();break
 case 'intervals':{
  const ns=st.intervals.map((v,i)=>+$('#interval'+i).value)
  if(ns.every(x=>Number.isInteger(x)&&x>0&&x<=365)){st.intervals=ns;save();toast(t('تم الحفظ','Saved'))}else toast(t('أدخل 1 إلى 365','Enter 1 to 365'));break}
 case 'timer':timer(id);break
 case 'resetTime':st.timer=null;save();timer();break
 case 'break':case 'start':{
  if(a==='start'&&(!$('#length').reportValidity()||!$('#length').value))break
  const secs=a==='break'?300:+$('#length').value*60
  if(st.timer?.until&&a!=='break'){st.timer.left=timeLeft();st.timer.until=0}
  else {const left=a==='break'?300:st.timer?.left||secs;st.timer={id:timerId,duration:a==='break'?300:st.timer?.left?st.timer.duration:secs,left,until:Date.now()+left*1000}}
  save();timer(timerId);break}
 case 'goal':st.goal=id;save();break
 case 'export':download(portable(st));break
 case 'import':$('#file').click();break
 case 'replace':case 'reset':dialog(t('تأكيد مسح الملف المحلي','Confirm local erasure'),small(t('سيُمسح تقدّم وملاحظات وخطة الملف النشط والتعديلات غير المرسلة على هذا الجهاز فقط. لن تتغيّر السحابة.','Clears progress, notes, plan and pending edits only in this local workspace. Cloud data stays unchanged.'))+controls(btn('export',t('نسخة احتياطية','Back up'),'download'),btn('confirm',a==='replace'?t('تأكيد الاستبدال','Confirm replacement'):t('تأكيد التصفير','Confirm reset'),'','danger',a)));break
 case 'confirm':case 'merge':
 st=a==='merge'?merge(st,upload):id==='replace'?upload:blank()
 st.sync=false;st.notesSync=false;undo=upload=null;modal.close();save();snackbar(false);break
 case 'practice':dialog(t('التدريب السريري','Practice'),small(t('لا توجد حالياً أسئلة أو محطات سريرية مُراجعة. التدريب منفصل عن نسب الدراسة.','No reviewed question sets or clinical stations available. Practice is separate from study progress.')));break
 case 'feedback':dialog(t('ملاحظة للمطوّر','Feedback'),`<label>${t('اكتب اقتراحك بدون معلومات خاصة','Write feedback without private information')}<textarea id="feedback" rows="4" maxlength="600"></textarea></label>`+btn('share',t('مشاركة أو نسخ','Share or copy')));break
 case 'share':{
  const text='Med6 Hub · '+$('#feedback').value
  try{if(navigator.share)await navigator.share({text});else{await navigator.clipboard.writeText(text);el.textContent=t('تم النسخ','Copied')}}catch{$('#feedback').select()}break}
 case 'upgrade':await saveTail;reg.waiting?.postMessage('activate');break
 default:if(a.startsWith('cloud'))social?.action(a,id,el)
 }
})
async function loadSocial(){
 try{
 if(!social){
 const module=await import('./community.js');if(social)return
 social=module.community({t,label,dialog,toast,render,download,items,subjects,get st(){return st},get who(){return who},get writable(){return !storageWarning},
 warn(v){if(storageWarning)return;fault=v?t('المزامنة متوقفة مؤقتاً، تقدّمك محفوظ على جهازك','Sync paused. Changes saved on this device.') :'';banner()},
 async switchTo(key){await saveTail;const data=await db.read(key);st=data;who=key;ls('workspace',key);undo=null;upload=null;modal.close();render()},
 async read(k){await saveTail;return db.read(k)},save})
 }
 if($('#online'))$('#online').innerHTML=social.view()
 await social.init()
 }catch{if($('#online'))$('#online').innerHTML=small(t('خدمات المجتمع غير متاحة حالياً. يمكنك الدراسة كالمعتاد.','Community unavailable. You can keep studying.'))}
}
async function install(){
 if(!('serviceWorker'in navigator)){cacheError=true;return}
 try{
  let updating=!!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(updating)location.reload()})
  reg=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
  reg.onupdatefound=()=>reg.installing?.addEventListener('statechange',()=>banner())
  await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(reject,45000))]);ready=true;cacheError=false;banner()
  if(route==='profile'&&!modal.open)render()
 }catch{ready=false;cacheError=true;if(route==='profile'&&!modal.open)render()}
}
async function boot(){
 try{
 const data=await (await fetch('./blueprint.v1.json')).json()
 ;({items,subjects,rows}=syllabus(data));rows.forEach(index)
 try{db=await openStore();who=ls('workspace')||'guest';st=await db.read(who)}
 catch{db=null;storageWarning=true;fault=t('التخزين غير متاح. صدّر بياناتك قبل الخروج.','Storage unavailable. Export before closing.')}
 navigate();install()
 if(who!=='guest'||location.search.includes('code=')||location.hash.startsWith('#access_token'))loadSocial()
 addEventListener('online',()=>social?.schedule(true))
 addEventListener('hashchange',navigate)
 $('.skip').onclick=e=>{e.preventDefault();$('#main')?.focus()}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();if(today()!==d&&!modal.open)render()}})
 matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>{if(st.theme==='system')render()})
 setInterval(()=>{tick();if(today()!==d&&!modal.open)render()},1000)
 }catch(e){shell.innerHTML='<p class="loading">تعذّر فتح المخطط. اتصل بالإنترنت وأعد التحميل. <a href="./">إعادة المحاولة</a></p>';console.error(e.name)}
}
boot()
