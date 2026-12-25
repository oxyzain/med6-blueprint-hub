const f=document.querySelector('#a'),doc=()=>f.contentDocument,out=document.querySelector('#out')
const $=s=>doc().querySelector(s),win=()=>f.contentWindow
const pause=(ms=50)=>new Promise(r=>setTimeout(r,ms))
const assert=(ok,s)=>{if(!ok)throw Error(s);out.textContent+=' · '+s}
async function wait(fn){for(let i=0;i<100;i++){if(fn())return;await pause()}throw Error('Timeout '+String(fn))}
async function route(v){win().location.hash=v;await pause(90)}
async function reload(){win().location.reload();await pause(350);await wait(()=>$('#main'))}
function input(s,v,ev='input'){const el=$(s);el.value=v;el.dispatchEvent(new Event(ev,{bubbles:true}))}
async function run(){
 const name='qa'+Date.now();f.src='./app/index.html?qa='+name
 await wait(()=>$('#main'))
 await win().navigator.serviceWorker.ready
 await wait(()=>win().navigator.serviceWorker.controller)
 await doc().fonts.ready
 assert(doc().querySelectorAll('.subject').length===4,'4 cards')
 for(const width of [320,390,768,1024,1280]){
  f.width=width;await pause()
  assert(doc().documentElement.scrollWidth<=width,'fit '+width)
 }
 f.width=390
 const scan=async()=>{const result=await win().axe.run(doc(),{runOnly:['wcag2a','wcag2aa','wcag21aa']})
 out.textContent+=' · axe '+JSON.stringify(result.violations.map(v=>[v.id,v.nodes.length,v.nodes[0].target,v.nodes[0].failureSummary?.slice(0,180)]))}
 await scan()
 await route('sur');const key='[data-check="sur.basic.1"]'
 $(key).focus();$(key).click();await pause()
 assert($(key).checked&&doc().activeElement=== $(key),'focus retained')
 await route('home')
 assert([...doc().querySelectorAll('.ring b')].map(x=>x.textContent).join()==='0%,0.9%,0%,0%','only Surgery')
 await route('sur');await scan();await reload()
 assert($(key).checked,'offline cache reload + IndexedDB')
 $(key).click();await pause();$('[data-a=undo]').click();assert($(key).checked,'undo')
 input('#search','الفتق');assert($('[data-check="sur.wall.1"]'),'Arabic')
 input('#search','hernia');assert($('[data-check="sur.wall.1"]'),'English')
 $('.topicname').click();input('#note','<img onerror="test">');$('#modal [data-a=review]').click()
 assert($('#due').value&&$('#status').value==='0','independent revision')
 await scan()
 $('#modal [data-a=close]').click();await pause();await reload()
 input('#search','hernia');$('.topicname').click();assert($('#note').value.startsWith('<img')&&!$('#modal img'),'escaped note persists')
 $('#modal [data-a=close]').click();await pause()
 await route('planner');input('#minutes','90');input('#estimate','30');$('[data-a=preview]').click()
 assert(!$('#main .planrow')&&$('#modal .planrow'),'preview first')
 $('[data-a=addPlan]').click();await pause();await reload()
 assert($('#main .planrow'),'planner saved');await route('profile')
 input('#theme','dark','change');assert(doc().documentElement.dataset.theme==='dark','dark')
 input('#lang','en','change');assert(doc().documentElement.dir==='ltr','English UI')
 await scan()
 $('[data-a=reset]').click();assert($('#modal [data-a=confirm]'),'reset guarded')
 $('#modal [data-a=confirm]').click();await pause();await route('home');await reload()
 assert([...doc().querySelectorAll('.ring b')].every(b=>b.textContent==='0%'),'clear')
 const b=document.createElement('iframe');b.width=768;b.height=1050;b.src='./app/index.html#sur';document.querySelector('#frames').append(b)
 out.textContent+=' · PASS'
}
run().catch(e=>out.textContent+=' · FAIL '+e.message+' '+e.stack)
