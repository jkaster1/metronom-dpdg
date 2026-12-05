const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('fs'),path=require('path'),http=require('http'),os=require('os'),assert=require('assert/strict'),{spawn}=require('child_process');
const root=path.join(__dirname,'..'),python=process.env.METRONOM_PYTHON||'python3',directory=fs.mkdtempSync(path.join(os.tmpdir(),'metronom-sync-'));
function store(payload){return new Promise((resolve,reject)=>{const code='import sys,json,importlib.util;from pathlib import Path;s=importlib.util.spec_from_file_location("store",sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);r=m.apply(json.loads(sys.stdin.buffer.read()),Path(sys.argv[2]));sys.stdout.buffer.write(json.dumps({"ok":True,**r},ensure_ascii=False).encode("utf-8"))';const p=spawn(python,['-c',code,path.join(root,'store.py'),directory],{windowsHide:true});let out='',err='';p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);p.on('close',code=>{if(code)reject(new Error(err));else resolve(JSON.parse(out))});p.on('error',reject);p.stdin.end(JSON.stringify(payload));})}
(async()=>{
 let offline=false;const html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace('<head>','<head><meta name="metronom-sync" content="/api/metronom/state">');
 const server=http.createServer(async(req,res)=>{try{res.setHeader('Cache-Control','no-store');if(req.url==='/api/metronom/state'){res.setHeader('Content-Type','application/json');if(offline){res.statusCode=503;res.end('{}');return}let body='';for await(const chunk of req)body+=chunk;const result=await store(req.method==='POST'?JSON.parse(body):{action:'get'});if(result.conflict)res.statusCode=409;res.end(JSON.stringify(result));return}res.setHeader('Content-Type','text/html;charset=utf-8');res.end(html);}catch(e){res.statusCode=500;res.end(JSON.stringify({error:e.message}));}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true});
 try{
  const a=await browser.newContext(),b=await browser.newContext(),p=await a.newPage(),q=await b.newPage();const errors=[];for(const page of [p,q])page.on('pageerror',e=>errors.push(e.message));
  const saved=page=>page.waitForFunction(()=>document.querySelector('#beliefStorageStatus').textContent.startsWith('Сохранено на всех устройствах'));
  const refresh=async page=>{const response=page.waitForResponse(r=>r.url().endsWith('/api/metronom/state'));await page.evaluate(()=>window.dispatchEvent(new Event('online')));await (await response).finished();await saved(page)};
  await Promise.all([p.goto(url),q.goto(url)]);await Promise.all([saved(p),saved(q)]);
  await p.locator('#negativeText').fill('Отмеченная\nНеотмеченная');await p.locator('#addNegative').click();await p.locator('#negativeList input').nth(1).uncheck();
  await q.locator('#positiveText').fill('Позитивная');await q.locator('#addPositive').click();await Promise.all([saved(p),saved(q)]);
  await refresh(p);await refresh(q);assert.equal(await p.locator('#positiveList input').count(),1);assert.equal(await q.locator('#negativeList input').count(),2);
  await p.locator('#parkingText').fill('Моя первая парковка');await saved(p);await q.locator('#parking2Text').fill('Моя вторая парковка');await saved(q);await refresh(p);await refresh(q);
  assert.equal(await p.locator('#parking2Text').inputValue(),'Моя вторая парковка');assert.equal(await q.locator('#parkingText').inputValue(),'Моя первая парковка');
  const sequence=await p.evaluate(()=>buildSequence());assert.deepEqual([...new Set(sequence.filter(x=>x.kind==='work').map(x=>x.job.text))],['Отмеченная','Позитивная']);assert.equal(sequence.filter(x=>x.kind==='parking').length,2);assert.equal(sequence.at(-2).kind,'parking2');
  await p.locator('#negativeList .delete-belief').nth(1).click();await saved(p);await refresh(q);assert.equal(await q.locator('#negativeList input').count(),1);
  offline=true;await p.locator('#positiveText').fill('Добавленная без сети');await p.locator('#addPositive').click();await p.waitForFunction(()=>document.querySelector('#beliefStorageStatus').textContent.includes('нет связи'));
  await p.reload();assert.equal(await p.locator('#positiveList input').count(),2);offline=false;await refresh(p);await refresh(q);assert.equal(await q.locator('#positiveList input').count(),2);assert.equal(await q.locator('#negativeList input').count(),1);
  const c=await browser.newContext(),fresh=await c.newPage();await fresh.goto(url);await saved(fresh);assert.equal(await fresh.locator('#positiveList input').count(),2);assert.equal(await fresh.locator('#parking2Text').inputValue(),'Моя вторая парковка');
  // The final parking is a manual stop, not an automatic finish.
  await fresh.locator('#negativeList input').uncheck();await fresh.locator('#positiveList input').nth(1).uncheck();await fresh.locator('#settings').evaluate(el=>el.open=true);await fresh.locator('#duration').fill('1');await fresh.locator('#repeats').fill('1');await fresh.locator('#sound').selectOption('none');
  await fresh.evaluate(()=>Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],speak:u=>setTimeout(()=>u.onend(),10),cancel(){},pause(){},resume(){}}}));
  await fresh.clock.install({time:new Date('2026-12-05T12:00:00Z')});await fresh.clock.pauseAt(new Date('2026-12-05T12:00:00Z'));await fresh.locator('#start').click();await fresh.clock.runFor(6100);assert.equal(await fresh.locator('#overlayValue').innerText(),'Парковка 2');await fresh.clock.runFor(60000);assert.equal(await fresh.locator('#start').innerText(),'Начать');await fresh.locator('#start').click();await fresh.clock.runFor(120100);assert.equal(await fresh.locator('#start').innerText(),'Начать снова');
  assert.deepEqual(errors,[]);await Promise.all([a.close(),b.close(),c.close()]);console.log('PASS: independent devices, simultaneous writes/CAS, shared selection/parking, deletion, offline reload/outbox/reconnect, fresh device, only checked beliefs, final manual parking');
 }finally{await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
