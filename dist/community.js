import {esc,btn,opt,pair,panel,pc,icon} from './ui.js'
import {merge,preview,enqueue,publicRecord} from './store.js'
import {transport,stage,resolve,flush,retryDelay,BoardCache} from './sync.js'
export function community(ctx){
 const {t,dialog,toast,label,subjects,items}=ctx, $=s=>document.querySelector(s)
 const avatars=['🌱','🌙','🌊','🪐','🦉','🌻']
 const b=(key,name,id='',cl='')=>btn('cloud-'+key,name,'',cl,id)
 const group=(...args)=>'<div class="actions">'+args.join('')+'</div>'
 const text=v=>'<p class="muted">'+esc(v)+'</p>'
 const field=(id,title,value='',len=40)=>`<label>${title}<input dir="auto" maxlength="${len}" id="cloud-${id}" value="${esc(value)}"></label>`
 const select=(id,title,values,sel)=>`<label>${title}<select id="cloud-${id}">${values.map(([k,v])=>opt(k,v,sel)).join('')}</select></label>`
 const value=id=>$('#cloud-'+id)?.value.trim()
 const cache=new BoardCache()
 let config,client,rpc,summary,account,running=false,primed=false,conflict,attempt=0,backoff,stopAt=0,initPromise,board,selection={scope:'public',period:'all',subject:'all',page:0},busy=false
 const update=()=>{if($('#online'))$('#online').innerHTML=view()}
 const refresh=async()=>{const u=account,info=await rpc('summary');if(account!==u)return;summary=info;update()}
 const getConfig=async()=>{
  const r=await fetch('./social.json',{cache:'no-store',signal:AbortSignal.timeout(5500)})
  const c=await r.json()
  if(!c.enabled)return {enabled:false}
  if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(c.url)||!c.key.startsWith('sb_publishable_'))throw Error('configuration')
  return c
 }
 async function connect(){
  try{
   config=await getConfig()
   if(!config.enabled){if(ctx.st.sync)ctx.warn(true);return}
   const {createClient}=await import('./auth-client.js')
   client=createClient(config.url,config.key,{auth:{flowType:'pkce',detectSessionInUrl:false,persistSession:true,autoRefreshToken:false,storageKey:'med6-session'}})
   const code=new URLSearchParams(location.search).get('code')
   if(code){const {error}=await client.auth.exchangeCodeForSession(code);history.replaceState({},'',location.pathname+'#community');if(error)throw error;window.dispatchEvent(new Event('hashchange'))}
   const session=(await client.auth.getSession()).data.session
   if(!session||session.user.is_anonymous){if(ctx.st.sync)ctx.warn(true);return}
   account=session.user.id
   rpc=transport(config.url,config.key,async()=>{
    const token=(await client.auth.getSession()).data.session
    if(token?.user.id===account)return token.access_token
   })
   if(ctx.who!==account)await ctx.switchTo(account)
   await refresh()
   if(ctx.st.sync){primed=true;schedule(true)}
  }catch{ctx.warn(true)}finally{update()}
 }
 function init(){return initPromise??=connect()}
 function schedule(immediate=false){
  if(!ctx.writable||!ctx.st.sync||ctx.who!==account||!rpc||running||conflict||!primed||Date.now()<stopAt||(!immediate&&!ctx.st.queue.length))return
  clearTimeout(backoff);backoff=setTimeout(run,immediate?0:1800)
 }
 async function run(){
  const st=ctx.st,owner=ctx.who,valid=()=>ctx.writable&&ctx.who===owner&&account===owner&&ctx.st===st&&st.sync&&primed
  if(!valid()||running||conflict)return
  running=true;clearTimeout(backoff)
  try{
   if(!(await getConfig()).enabled)throw Error('paused')
   conflict=await flush(st,rpc,()=>ctx.save(false),valid)
   if(!valid())return
   if(!conflict){
    const remote=await rpc('pull')
    if(!valid())return
    const changes=stage(st,items,remote)
    st.records=changes.copy.records;st.versions=changes.copy.versions
    conflict=changes.conflicts[0]
    for(const id of changes.localOnly)enqueue(st,id,'import')
    await ctx.save(false)
   }
   attempt=0;stopAt=0;ctx.warn(false)
   if(!$('#modal').open&&$('#online'))update()
   if(conflict)toast(t('تعارض مزامنة، اختر النسخة من المجتمع','Sync conflict. Choose a version in Community.'))
   else if(st.queue.length)setTimeout(()=>schedule(true),30)
  }catch(err){
   if(!valid())return
   ctx.warn(true);const delay=retryDelay(attempt++);stopAt=Date.now()+delay
   if(attempt<=4&&err.message!=='401')backoff=setTimeout(()=>schedule(true),delay+100)
  }finally{running=false;update()}
 }
 async function link(useGuest){
  if(!ctx.writable||running)return
  const st=ctx.st,guest=useGuest?await ctx.read('guest'):null,cloud=await rpc('pull')
  const incoming=stage(st,items,cloud)
  const n=guest?preview(incoming.copy,guest):null
  const options=incoming.conflicts.map(x=>`<p dir="ltr">${esc(items[x.id].en)}</p>`+text(t('محلي / سحابة','Local / cloud')+' · '+(st.records[x.id]?.status||0)+' / '+(x.value.status||0))).join('')
  const snapshot=JSON.stringify(st.records)
  dialog(t('معاينة المزامنة','Sync preview'),text(t('سجلات السحابة','Cloud rows')+' '+cloud.length+' · '+t('محلي فقط','Local only')+' '+incoming.localOnly.length+' · '+t('تعارضات','Conflicts')+' '+incoming.conflicts.length)
   + (n?text(t('من الضيف تُضاف السجلات الجديدة فقط. لن يتغير أي سجل موجود.','Only new guest rows will be added. Existing records are retained.')+' '+n.added+' · '+t('متعارض','Conflicting')+' '+n.conflicts.length):'')
   + text(t('تُزامَن حالة الموضوع والثقة والحفظ والمراجعات وتقدير الوقت. الخطة محلية. الملاحظات تتطلب موافقة مستقلة.','Sync status, confidence, bookmarks, reviews and time estimates. Plans stay local. Private notes require opt-in.'))
   +options+group(b('useLocal',incoming.conflicts.length?t('تفضيل المحلي','Prefer local'):t('تأكيد','Confirm'),'','primary'),incoming.conflicts.length?b('useRemote',t('تفضيل السحابة','Prefer cloud')):''))
  for(const btn of document.querySelectorAll('#modal [data-a^="cloud-use"]'))btn.onclick=async e=>{
   e.stopPropagation()
   if(st!==ctx.st||snapshot!==JSON.stringify(st.records))return $('#modal').close()
   const next=incoming.copy;next.sync=true
   for(const c of incoming.conflicts)resolve(next,c,btn.dataset.a==='cloud-useLocal')
   const merged=guest?merge(next,guest):next
   for(const id of Object.keys(merged.records))if(!merged.versions[id]&&!merged.queue.some(x=>x.id===id))enqueue(merged,id,'import')
   Object.assign(st,merged);conflict=null;primed=true;$('#modal').close();await ctx.save();schedule(true)
  }
 }
 const user=m=>`<bdi>${avatars[m.avatar]||''} ${esc(m.alias)}</bdi>`
 const actions=m=>group(...(m.state==='received'?[b('accept',t('قبول','Accept'),m.handle)]:[]),b('unfriend',m.state==='accepted'?t('إزالة','Unfriend'):t('إلغاء','Dismiss'),m.handle),b('block',t('حظر','Block'),m.handle))
 const invite=(code)=>`<code dir="ltr">${esc(code)}</code>`+b('copy',t('نسخ الرمز','Copy code'),code)
 function view(){
  const local=ctx.who!=='guest'?group(b('logout',t('العودة للضيف','Back to guest'))):''
  if(!config?.enabled)return panel(t('الدراسة متاحة بدون حساب','Study without an account'),text(t('المزامنة والأصدقاء والغرف والترتيب غير مفعّلة حالياً. التحدّي الشخصي يعمل على هذا الجهاز.','Sync, friends, rooms and leaderboards are currently off. Your personal challenge works on this device.'))+local)
  if(!summary)return panel(t('حساب اختياري','Optional profile'),text(t('حسابك خاص مبدئياً. للمزامنة والحساب ملف منفصل عن الضيف.','Your profile starts private. Accounts use separate local storage.'))+group(b('login',t('الدخول عبر Google','Continue with Google'),'','primary'),b('retry',t('إعادة المحاولة','Retry')))+local)
  const m=summary.me,st=ctx.st
  return `<div class="grid2 top"><div>`+
  panel(t('الملف الشخصي','Profile'),field('alias',t('اسم مستعار','Pseudonym'),m.alias,32)+field('campus',t('الكلية أو المجموعة للأصدقاء · اختياري','College or group for friends · optional'),m.campus,48)+
  select('avatar',t('الرمز','Icon'),avatars.map((v,i)=>[i,v]),m.avatar)+
  select('visibility',t('عرض التقدّم','Progress visibility'),[['private',t('خاص','Private')],['friends',t('الأصدقاء والغرف','Friends & rooms')],['public',t('الترتيب العام والأصدقاء والغرف','Public, friends & rooms')]],m.visibility)+
  text(t('بالحفظ يُعتمد تحدّيك الشخصي للأسبوع. تُشارك نتيجة تحقيقه فقط وفق خصوصيتك.','Save to adopt your weekly challenge. Only its success is shared according to privacy.'))+
  group(b('profile',t('حفظ','Save'),'','primary'),b('private',t('إيقاف المشاركة','Go private'))))+
  panel(t('المزامنة','Sync'),text(t('تعديلات بانتظار الإرسال','Queued changes')+' · '+st.queue.length)+group(st.sync?b('sync',t('زامن الآن','Sync now')):b('enable',t('ربط السحابة','Connect cloud')),b('guest',t('استيراد من الضيف','Import from guest')),st.sync?b('disable',t('إيقاف','Pause')):'',st.sync?b('notes',st.notesSync?t('إيقاف إرسال الملاحظات','Stop syncing notes'):t('مزامنة الملاحظات…','Sync notes…')):'',conflict?b('resolve',t('حل التعارض','Resolve conflict'),'','primary'):'')+group(b('export',t('تصدير الحساب','Export account')),b('logout',t('خروج','Log out')),b('delete',t('حذف الحساب','Delete account'),'','danger'))) +
  panel(t('الأصدقاء','Friends'),invite(m.invite)+b('rotate',t('تغيير الرمز','Rotate code'))+field('friend',t('رمز الصديق','Friend code'))+group(b('request',t('إرسال طلب','Send request')),b('refresh',t('تحديث','Refresh')))+
  summary.friends.map(f=>`<details><summary>${user(f)} · ${({received:t('طلب وارد','Incoming'),accepted:t('صديق','Friend'),sent:t('تم الإرسال','Sent')})[f.state]}</summary>`+
  (f.scores?text(f.campus)+subjects.map(s=>pair(label(s),pc(+f.scores[s.id]))).join('')+text((f.badges||[]).join(' · '))+group(...['👏','🙌','💪'].map((ic,i)=>b('react',ic,f.handle+'|'+(i+1)))):'')+(f.reaction?text(['','👏','🙌','💪'][f.reaction]):'')+actions(f)+'</details>').join('')+summary.blocked.map(f=>group(user(f),b('unblock',t('إلغاء الحظر','Unblock'),f.handle))).join(''))+
  '</div><div>'+panel(t('غرف خاصة','Private rooms'),text(t('يعرف أعضاء الغرفة اسمك المستعار ورمزك.','Members see your pseudonym and icon.'))+field('roomName',t('اسم الغرفة','Room name'))+b('create',t('إنشاء','Create'))+field('invite',t('رمز الغرفة','Room code'))+b('join',t('انضمام','Join'))+summary.rooms.map(r=>`<details><summary>${esc(r.title)}</summary>${r.owner?invite(r.invite):''}${group(b('roster',t('الأعضاء','Members'),r.id),b('leave',r.owner?t('حذف الغرفة…','Delete room…'):t('مغادرة','Leave'),r.id))}</details>`).join(''))+
  panel(t('الترتيب','Rankings'),select('scope',t('المجموعة','Board'),[['public',t('العالم','Global')],['friends',t('أصدقاء','Friends')],...summary.rooms.map(r=>[r.id,r.title])],selection.room||selection.scope)+select('period',t('الفترة','Period'),[['all',t('التقدّم الكلي','All time')],['week',t('الأسبوع','This week')]],selection.period)+select('subject',t('المادة','Subject'),[['all',t('المواد الأربع','Four subjects')],...subjects.map(s=>[s.id,label(s)])],selection.subject)+
  text(t('تقدّم ذاتي وليس درجة. متوسط المواد الأربع أو نسبة المادة. يبدأ الأسبوع الاثنين بتوقيت بغداد. 10 نقاط لأول إكمال، بحد 30 موضوعاً يومياً، ونقطتان لأول مراجعة للموضوع في الأسبوع، حتى 20 مراجعة. التعادل بنفس المركز.','Self-reported. Equal subject mean or subject percentage. Monday Baghdad reset. 10 points per first completion up to 30 daily and 2 per unique weekly review up to 20 weekly. Equal scores share rank.'))+
  b('board',t('عرض الترتيب','Load board'))+boardView())+'</div></div>'
 }
 function boardView(){
  if(!board)return ''
  return text((board.stale?t('تعذّر التحديث · آخر قراءة','Stale · last read'):t('تحديث','Updated'))+' '+new Date(board.at).toLocaleTimeString())+
   (board.data.length?board.data.map(m=>pair(`<span>${m.place} · ${user(m)} ${m.challenge?'🏅':''}</span>`,`<bdi>${m.score}${selection.period==='week'?'':'%'}</bdi>`+(summary.me.handle!==m.handle?b('block',t('حظر','Block'),m.handle):''))).join(''):text(t('لا توجد نتائج متاحة','No results available')))+group(selection.page?b('prev',t('السابق','Previous')):'',board.data.length===25?b('next',t('التالي','Next')):'')
 }
 function change(){
  const scope=value('scope')
  selection={scope:['friends','public'].includes(scope)?scope:'room',room:['friends','public'].includes(scope)?undefined:scope,subject:value('subject'),period:value('period'),page:0}
  board=null
 }
 async function logout(){
  clearTimeout(backoff);primed=false;account=summary=rpc=conflict=board=null;cache.cache.clear()
  const auth=client?.auth
  await ctx.switchTo('guest')
  try{await auth?.signOut({scope:'local'})}catch{}
  try{localStorage.removeItem('med6-session');localStorage.removeItem('med6-session-code-verifier')}catch{}
  client=null;initPromise=null;update()
 }
 async function action(key,id,el){
  if(busy&&key!=='cloud-logout')return
  const cmd=key.slice(6),s=ctx.st
  try{
   busy=true;el.disabled=true
   if(cmd==='logout')return await logout()
   if(cmd==='retry'){initPromise=null;return await init()}
   if(cmd==='login'){
    if(!client){initPromise=null;await init()}
    if(!client)throw Error()
    const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}})
    if(error)throw error
    return
   }
   if(cmd==='copy'){await navigator.clipboard.writeText(id);toast(t('تم النسخ','Copied'));return}
   if(cmd==='enable'||cmd==='guest')return await link(cmd==='guest')
   if(cmd==='disable'){s.sync=false;primed=false;await ctx.save();return}
   if(cmd==='sync'){attempt=0;stopAt=0;schedule(true);return}
   if(cmd==='notes'&&!s.notesSync)return dialog(t('مزامنة الملاحظات الخاصة','Private note sync'),text(t('رفع ملاحظاتك إلى السحابة الخاصة؟ قد يحل نص الجهاز محل نص السحابة. الإيقاف لاحقاً يترك النص السابق في السحابة.','Upload private notes? Device notes can replace cloud notes. Turning off later leaves previously synced notes in the cloud.'))+b('allowNotes',t('موافقة صريحة','Enable note sync')))
   if(cmd==='notes'||cmd==='allowNotes'){
    s.notesSync=cmd==='allowNotes'
    if(!s.notesSync){for(const op of s.queue)delete op.value.note}
    else for(const k of Object.keys(s.records))if(s.records[k].note)enqueue(s,k)
    $('#modal').close();await ctx.save();return
   }
   if(cmd==='resolve'&&conflict)return dialog(esc(items[conflict.id].en),text(t('حالة الدراسة من 0 لم أبدأ إلى 2 مكتمل. الاختيار يخص سجل الموضوع كاملاً.','Study status 0 not started, 1 studying, 2 done. Choice applies to the whole record.'))+text(JSON.stringify(publicRecord(s.records[conflict.id],s.notesSync)))+text(JSON.stringify(publicRecord(conflict.value,s.notesSync)))+group(b('local',t('احتفظ بالمحلي','Keep local')),b('remote',t('استخدم السحابة','Use cloud'))))
   if(['local','remote'].includes(cmd)&&conflict){resolve(s,conflict,cmd==='local');conflict=null;$('#modal').close();await ctx.save();schedule(true);return}
   if(cmd==='export'){ctx.download(await rpc('export'),'Med6-account');return}
   if(cmd==='delete')return dialog(t('حذف نهائي','Permanent deletion'),text(t('يحذف حساب السحابة والتقدم السحابي والصداقات والغرف المملوكة. يبقى الملف المحلي على الجهاز. صدّره قبل الخروج.','Removes the cloud account, progress, friendships and owned rooms. Local copy remains on device. Export it before leaving.'))+group(btn('export',t('تصدير نسخة محلية','Export local copy')),b('erase',t('تأكيد حذف الحساب','Confirm account deletion'),'','danger')))
   if(cmd==='erase'){
    const res=await rpc('delete')
    if(res.deleted){
     s.sync=s.notesSync=false;s.queue=[];s.versions={};primed=false
     await ctx.save(false)
     clearTimeout(backoff);account=summary=rpc=conflict=board=null;cache.cache.clear()
     try{await client?.auth.signOut({scope:'local'})}catch{}
     localStorage.removeItem('med6-session');$('#modal').close();ctx.render()
     toast(t('بقيت نسخة الجهاز متاحة. صدّرها قبل العودة للضيف.','Local copy retained. Export before returning to guest.'))
    }return
   }
   if(['prev','next','board'].includes(cmd)){
    if(cmd==='board')change();else selection.page+=cmd==='prev'?-1:1
    const params={...selection}
    board=await cache.read(JSON.stringify(params),()=>rpc('board',params))
    update();return
   }
   if(cmd==='roster'){
    const list=await rpc('roster',{room:id}),room=summary.rooms.find(r=>r.id===id)
    return dialog(esc(room.title),list.map(m=>group(user(m),m.handle!==summary.me.handle&&room.owner?b('remove',t('إزالة','Remove'),m.handle+'|'+id):'')).join(''))
   }
   if(cmd==='leave'&&summary.rooms.find(r=>r.id===id)?.owner)return dialog(t('حذف الغرفة للجميع؟','Delete room for all members?'),b('leaveConfirmed',t('تأكيد الحذف','Confirm deletion'),id,'danger'))
   const [handle,param]=id.split('|')
   const updates={profile:{alias:value('alias'),campus:value('campus'),avatar:Number(value('avatar')),visibility:value('visibility'),goal:s.goal},create:{title:value('roomName')},request:{invite:value('friend')},join:{invite:value('invite')},leave:{room:id},leaveConfirmed:{room:id},remove:{handle,room:param},react:{handle,icon:Number(param)}}
   const active=account,res=await rpc(({leaveConfirmed:'leave',refresh:'summary'})[cmd]||cmd,updates[cmd]||{handle})
   if(active!==account)return
   summary=res;board=null;cache.cache.clear();$('#modal').close();update();ctx.warn(false)
  }catch{ctx.warn(true);toast(t('تعذّرت العملية. تحقق من الاتصال والمدخلات.','Action failed. Check connection and inputs.'))}
  finally{busy=false;el.disabled=false}
 }
 return {view,action,init,schedule,change}
}
