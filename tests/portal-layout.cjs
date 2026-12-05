// Geometry fixtures retain focus to stress text containment; focus-exit.cjs checks production auto-exit.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('fs'),http=require('http'),path=require('path'),assert=require('assert/strict');
(async()=>{
 assert.ok(process.env.METRONOM_WRAPPER,'Set METRONOM_WRAPPER to actual test_metronom.ps1 -RenderPath output');
 const html=fs.readFileSync(process.env.METRONOM_WRAPPER),root=process.env.DASHAMO_ROOT||path.resolve(__dirname,'../..');
 const server=http.createServer((q,r)=>{
  const asset=new URL(q.url,'http://fixture').searchParams.get('asset');if(asset&&/^[a-zA-Z0-9_-]+\.(png|mp3)$/.test(asset)){r.setHeader('Content-Type',asset.endsWith('.png')?'image/png':'audio/mpeg');r.end(fs.readFileSync(path.join(__dirname,'../assets',asset)));return}
  if(q.url.startsWith('/api/')){r.statusCode=503;r.setHeader('Content-Type','application/json');r.end('{}');return}
  if(['/dash_theme.js','/dash_theme.css'].includes(q.url)){r.setHeader('Content-Type',q.url.endsWith('.js')?'application/javascript':'text/css');r.end(fs.readFileSync(root+q.url));return}
  r.setHeader('Content-Type','text/html;charset=utf-8');r.end(html);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true});let cases=0;const failures=[];function check(value,message){if(!value)failures.push(message);}
 const phases=['prepare','countdown','work','paused','rest','parking','parkingMusic','eyesCue','positiveIntro','ready','positiveCountdown','positiveWork','parking2','meditation','dwelling','grounding0','grounding1','grounding2','grounding3','done'].filter(x=>!process.env.METRONOM_PHASES||process.env.METRONOM_PHASES.split(',').includes(x));
 try{
  for(const [width,height] of [[320,568],[390,844],[568,256],[1440,1000]].filter(v=>!process.env.METRONOM_VIEWPORT_WIDTH||v[0]===Number(process.env.METRONOM_VIEWPORT_WIDTH))){
   const p=await b.newPage({viewport:{width,height},hasTouch:width<1000}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+server.address().port+'/metronom');const f=p.frameLocator('iframe');await f.locator('#pageLoader').waitFor({state:'hidden'});
   await f.locator('body').evaluate(()=>{options.volume=options.musicVolume=0;startRecorded=()=>{};startMeditation=()=>{};playMusic=()=>{};fadeMusic=()=>{};leaveFocusForText=()=>{};beliefs=[{id:'n',text:'Синтетическая негативная установка',group:'negative',selected:true},{id:'p',text:'Синтетическая позитивная установка',group:'positive',selected:true}];renderBeliefs()});
   for(const step of ['intro','negative','positive']){await f.locator('body').evaluate((body,step)=>setFlow(step),step);await f.locator(step==='intro'?'#beginFlow':'#flowNext').click({trial:true});cases++;}
   for(const phase of phases)for(const focus of [false,true])for(const scale of [1,2]){
    await f.locator('body').evaluate((body,{phase,focus,scale})=>{
     document.querySelectorAll('[data-geometry-scaled]').forEach(e=>{e.style.fontSize='';delete e.dataset.geometryScaled});
     setFlow('work');setFocus(focus);const positive=phase.startsWith('positive')||['ready','parking2','meditation','dwelling','done'].includes(phase)||phase.startsWith('grounding');
     const kind=phase==='positiveCountdown'?'countdown':phase==='positiveWork'||phase==='paused'?'work':phase.startsWith('grounding')?'grounding':phase;
     const job={group:positive?'positive':'negative',text:positive?'Синтетическая позитивная установка':'Синтетическая негативная установка',number:1,total:1,repeat:1,repeats:1};
     const task=phase.startsWith('grounding')?Number(phase.slice(-1)):0;
     state='running';sequence=[{kind,job,step:kind==='parking'?'intro':undefined,duration:kind==='countdown'?5000:kind==='rest'?20000:kind==='parkingMusic'?60000:45000,task,text:groundingTasks[task]}];cursor=0;
     if(phase==='prepare'){state='idle';sequence=[];showBelief();updateState()}else if(phase==='done')finish();else{enterStage(performance.now());if(phase==='paused'){state='paused';updateState()}}
     if(scale===2)for(const id of ['parkingInstructionText','parkingInstructionTitle','overlayCaption','overlayValue','workInstruction']){const e=document.getElementById(id);if(e.getClientRects().length&&getComputedStyle(e).display!=='none'){e.dataset.geometryScaled='1';e.style.fontSize=parseFloat(getComputedStyle(e).fontSize)*2+'px'}}
    },{phase,focus,scale});
    await p.waitForTimeout(100);if(!focus)await p.waitForFunction(()=>{const e=document.querySelector('iframe');return e.contentDocument.documentElement.scrollHeight<=e.clientHeight+1},{},{timeout:2000}).catch(()=>{});
    const result=await p.locator('iframe').evaluate(e=>{
     const d=e.contentDocument,stage=d.getElementById('stage').getBoundingClientRect(),main=d.querySelector('main').getBoundingClientRect();
     const fields=['parkingInstructionTitle','parkingInstructionText','overlayValue','overlayCaption','workInstruction'].flatMap(id=>{
      const field=d.getElementById(id);if(!field.getClientRects().length||getComputedStyle(field).visibility==='hidden'||!field.textContent.trim())return[];
      const range=d.createRange();range.selectNodeContents(field);const text=range.getBoundingClientRect(),r=field.getBoundingClientRect();
      return[{id,bottom:text.bottom,right:text.right,fieldBottom:r.bottom,allowsOverflow:getComputedStyle(field).overflowY==='visible',inStage:field.closest('#stage')!==null,stageBottom:stage.bottom,mainBottom:main.bottom}];
     });
     return{frame:e.clientHeight,scroll:d.documentElement.scrollHeight,main:main.height,mainScrollable:['auto','scroll'].includes(getComputedStyle(d.querySelector('main')).overflowY),width:d.documentElement.clientWidth,scrollWidth:d.documentElement.scrollWidth,fields};
    });
    const context=JSON.stringify({phase,focus,scale,width,height,result});
    check(result.scrollWidth<=result.width+1,'Horizontal overflow '+context);
    if(!focus)check(result.scroll<=result.frame+1,'Nested iframe scrollbar '+context);
    for(const field of result.fields){check(field.bottom<=field.fieldBottom+1||field.allowsOverflow,'Text clipped in its field '+context);if(field.inStage)check(field.bottom<=field.stageBottom+1,'Text below stage edge '+context);check(field.bottom<=field.mainBottom+1||result.mainScrollable,'Text below non-scrollable main edge '+context)}
    if(process.env.METRONOM_ARTIFACTS&&!focus&&scale===1){fs.mkdirSync(process.env.METRONOM_ARTIFACTS,{recursive:true});await p.screenshot({path:path.join(process.env.METRONOM_ARTIFACTS,width+'-'+phase+'.png'),fullPage:true});}
    const manual=['parking','positiveIntro','parking2','dwelling','grounding0','grounding1','grounding2','grounding3'].includes(phase),audio=['parkingMusic','eyesCue','meditation'].includes(phase),button=f.locator(manual?'#parkingStart':audio?'#audioPause':'#start');
    await button.click({trial:true,timeout:3000}).catch(e=>failures.push("Unreachable action "+context+"\n"+e.message.slice(-1200)));if(manual)assert.equal(await button.innerText(),'Далее');
    if(!focus){const first=await p.locator('iframe').evaluate(e=>e.clientHeight);await p.waitForTimeout(30);check(Math.abs((await p.locator('iframe').evaluate(e=>e.clientHeight))-first)<=1,'Unstable iframe height '+context)}
    if(!focus&&scale===1&&['parking','parking2'].includes(phase))console.log('PASS full text and reachable Next',width,phase);cases++;
   }
   assert.deepEqual(errors,[]);await p.close();console.log('PASS every stage in real Dash wrapper',width,height);
  }
  if(failures.length){fs.writeFileSync(process.env.METRONOM_AUDIT_REPORT||'work/metronom-audit-failures.json',JSON.stringify(failures,null,2));throw new Error(failures.length+' geometry issues; see audit report');}console.log('PASS',cases,'wizard/work/pause/rest/parking/meditation/grounding/completion cases, normal/focus/200%; all required buttons reachable');
 }finally{await b.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});