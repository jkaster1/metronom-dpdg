const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const os=require('os');
const output=fs=>fs.mkdtempSync(path.join(os.tmpdir(),'metronom-test-'));
const {pathToFileURL}=require('url'),path=require('path'),fs=require('fs'),assert=require('assert/strict');
(async()=>{
 const artifacts=output(fs);
 const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true});
 try{
 const context=await browser.newContext({acceptDownloads:true,viewport:{width:1280,height:1000}}),page=await context.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const url=pathToFileURL(path.join(__dirname,'../index.html')).href;
 await page.goto(url);await page.evaluate(()=>localStorage.removeItem('ritm-beliefs-v1'));await page.reload();
 await page.locator('#beliefText').fill('Я могу ошибаться и учиться');await page.locator('#addBelief').click();
 assert.equal(await page.locator('#beliefSelect').inputValue(),'Я могу ошибаться и учиться');
 await page.reload();assert.equal(await page.locator('#beliefSelect').inputValue(),'Я могу ошибаться и учиться');
 await page.locator('#beliefText').fill('Я могу ошибаться и учиться');await page.locator('#addBelief').click();assert.equal(await page.locator('#beliefSelect option').count(),2);
 await page.locator('#beliefText').fill('<img src=x onerror=alert(1)>');await page.locator('#addBelief').click();assert.equal(await page.locator('#selectedBelief img').count(),0);
 await page.locator('#beliefSelect').selectOption('Я могу ошибаться и учиться');
 const downloadPromise=page.waitForEvent('download');await page.locator('#exportBeliefs').click();const download=await downloadPromise;
 const exported=path.join(artifacts,'test-beliefs.json');await download.saveAs(exported);
 await page.locator('#deleteBelief').click();assert.equal(await page.locator('#beliefSelect').inputValue(),'');
 await page.reload();assert.equal(await page.locator('#beliefSelect option').count(),2);
 await page.locator('#beliefFile').setInputFiles(exported);await page.waitForFunction(()=>document.getElementById('beliefSelect').value==='Я могу ошибаться и учиться');
 await page.locator('#beliefFile').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"items":[5]}')});await page.waitForFunction(()=>document.getElementById('beliefMessage').textContent.startsWith('Не удалось загрузить'));
 assert.equal(await page.locator('#beliefSelect option').count(),3);
 await page.locator('#duration').fill('1');await page.locator('#start').click();assert.equal(await page.locator('#beliefSelect').isDisabled(),true);await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Завершено'));
 assert.equal(await page.locator('#beliefSelect').isDisabled(),false);
 await page.locator('#reset').click();await page.locator('#duration').fill('60');await page.locator('#start').click();await page.locator('#pause').click();assert.equal(await page.locator('#deleteBelief').isDisabled(),true);await page.locator('#reset').click();assert.equal(await page.locator('#deleteBelief').isEnabled(),true);
 await page.screenshot({path:path.join(artifacts,'metronom-desktop.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:path.join(artifacts,'metronom-mobile.png'),fullPage:true});
 await page.evaluate(()=>{localStorage.removeItem('ritm-beliefs-v1');localStorage.removeItem('ritm-settings')});
 assert.deepEqual(errors,[]);console.log('PASS: add, select, duplicate, persistence, delete, export/import, invalid import, text escaping, completion, pause/reset, mobile overflow; no JS errors');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
