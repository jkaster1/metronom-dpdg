const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const workspace=async page=>page.evaluate(()=>{if(typeof setFlow==='function'){setFlow('work');document.getElementById('library').open=true;const style=document.createElement('style');style.textContent='.flow-work #library{display:block!important}';document.head.append(style);fitBeliefInputs();}});
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const input=process.env.METRONOM_HTML||path.join(__dirname,'../index.html');
const output=process.env.METRONOM_ARTIFACTS||fs.mkdtempSync(path.join(require('os').tmpdir(),'metronom-mobile-'));
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const html=fs.readFileSync(input,'utf8'),escaped=html.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html;charset=utf-8');res.end(req.url==='/portal'?`<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}iframe{display:block;width:100%;height:100dvh;border:0}</style><iframe allowfullscreen srcdoc="${escaped}"></iframe>`:html)});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const results=[];
 async function run(browser,label){
  try{
   for(const [width,height] of [[320,568],[360,800],[375,667],[390,844],[414,896],[500,800],[700,900],[768,1024],[844,390],[667,320],[568,256]]){
    const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2,acceptDownloads:true});const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await workspace(page);await page.locator('#settings').evaluate(el=>el.open=true);
    const overflow=async()=>page.evaluate(()=>Array.from(document.querySelectorAll('main,header,.toolbar,.actions,#library,#settings,.belief-group,.add-form,.group-heading,textarea,.setting,button,select,input,.belief-copy')).filter(el=>el.getClientRects().length).flatMap(el=>{const r=el.getBoundingClientRect();return r.left<-.6||r.right>innerWidth+.6?[el.id||el.className||el.tagName]:[]}));
    assert.deepEqual(await overflow(),[],`${label} overflow ${width}x${height}`);
    for(const id of ['negativeText','positiveText']){
     const metrics=await page.locator('#'+id).evaluate(el=>({h:el.clientHeight,scroll:el.scrollHeight,font:parseFloat(getComputedStyle(el).fontSize)}));assert.ok(metrics.h>=66);assert.ok(metrics.scroll<=metrics.h+1,`${id} placeholder clipped`);assert.ok(metrics.font>=16);
    }
    await page.locator('#negativeText').fill('Я могу спокойно замечать свои чувства\nДлинная установка '+ 'оченьдлинноесловобезпробелов'.repeat(12));
    assert.ok(await page.locator('#negativeText').evaluate(el=>el.clientHeight>68),'textarea must grow');await page.locator('#addNegative').click();
    await page.locator('#positiveText').fill('Я выбираю заботу о себе');await page.locator('#addPositive').click();
    await page.reload();await workspace(page);assert.equal(await page.locator('#negativeList input').count(),2);assert.equal(await page.locator('#positiveList input').count(),1);
    assert.deepEqual(await overflow(),[],`${label} long text overflow ${width}`);
    for(const id of ['addNegative','addPositive','fullscreen','toggleSettings'])assert.ok((await page.locator('#'+id).boundingBox()).height>=44,`${id} touch target`);
    const primary=await page.locator('#start').boundingBox();await page.locator('#start').click();assert.equal(await page.locator('#start').innerText(),'Пауза');assert.equal((await page.locator('#start').boundingBox()).width,primary.width);await page.locator('#start').click();assert.equal(await page.locator('#start').innerText(),'Продолжить');assert.equal((await page.locator('#start').boundingBox()).width,primary.width);
    await page.locator('#fullscreen').click();await page.waitForTimeout(100);
    assert.ok(await page.locator('body').evaluate(el=>el.classList.contains('focus-mode')));
    const visible=await page.evaluate(()=>{const ids=['stage','fullscreen','start','currentCopy'];return ids.map(id=>{const r=document.getElementById(id).getBoundingClientRect();return {id,x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}})});
    for(const r of visible){assert.ok(r.height>0&&r.x>=-.6&&r.right<=width+.6,`${label} focus horizontal clipping ${width}x${height} ${JSON.stringify(r)}`)}
    for(const id of ['start','fullscreen','toggleSettings']){await page.locator('#'+id).scrollIntoViewIfNeeded();const r=await page.locator('#'+id).boundingBox();assert.ok(r.y>=-.6&&r.y+r.height<=height+1,`${label} unreachable focus control ${id} ${width}x${height}`);}
    await page.locator('#fullscreen').click();assert.equal(await page.locator('body').evaluate(el=>el.classList.contains('focus-mode')),false);await page.evaluate(()=>reset());await workspace(page);
    // Text enlargement must not be hidden by main's overflow rule.
    await page.addStyleTag({content:'#library h2{font-size:30px!important}#library .add-form label{font-size:26px!important}#library .file-actions button{font-size:24px!important}'});assert.deepEqual(await overflow(),[],`${label} enlarged text overflow ${width}`);
    if(width===390){await page.screenshot({path:path.join(output,label+'-390-enlarged.png'),fullPage:true});await page.reload();await workspace(page);await page.screenshot({path:path.join(output,label+'-390.png'),fullPage:true});}
    assert.deepEqual(errors,[]);results.push(`${label} ${width}x${height}`);await ctx.close();
   }
   const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const page=await ctx.newPage();await page.goto(url+'/portal');await workspace(page);const frame=page.frameLocator('iframe');await frame.locator('body').evaluate(()=>{setFlow('work');document.getElementById('library').open=true;fitBeliefInputs()});await frame.locator('#negativeText').fill('Из мобильного портала');await frame.locator('#addNegative').click();await page.reload();await workspace(page);assert.equal(await frame.locator('#negativeList input').count(),1);await ctx.close();results.push(label+' srcdoc persistence');
  }finally{await browser.close()}
 }
 try{
  await run(await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true}),'chrome');
  if(fs.existsSync(webkit.executablePath()))await run(await webkit.launch({headless:true}),'webkit');else results.push('WebKit runtime unavailable; real iOS device not tested');
  fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(results,null,2));console.log('PASS',results);
 }finally{await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
