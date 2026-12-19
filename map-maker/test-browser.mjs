// Run: npm install --no-save playwright && npx playwright install chromium
// Then: node map-maker/test-browser.mjs (optional CHROMIUM_EXECUTABLE override).
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile, mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=dirname(fileURLToPath(import.meta.url));const types={html:'text/html',js:'text/javascript',css:'text/css'};
const server=createServer(async(req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.split('/').at(-1)||'index.html';
 if(!['index.html','style.css','editor.js','art.js','sw.js'].includes(name)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',types[name.split('.').at(-1)]);res.end(await readFile(join(root,name)));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const executablePath=process.env.CHROMIUM_EXECUTABLE,args=['--no-sandbox','--disable-dev-shm-usage'];
if(executablePath==='/tmp/chromium')args.push('--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--single-process');
let browser=await chromium.launch({headless:true,executablePath,args});
const context=await browser.newContext({viewport:{width:1150,height:820},acceptDownloads:true}),page=await context.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
const url='http://127.0.0.1:'+server.address().port+'/map-maker/';
const pick=tool=>page.locator('[data-tool='+tool+']').click();
const saveState=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('waymark-map-v1')));
const locate=async(x,y,w=24,h=16)=>{const b=await page.locator('#map').boundingBox();return {x:b.x+b.width*x/w,y:b.y+b.height*y/h};};
async function drag(a,b,steps=8){await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps});await page.mouse.up();}
async function exported(selector){
 const pp=page.waitForEvent('download');await page.locator(selector).click();const d=await pp;return [d,await readFile(await d.path())];
}
try{
 await page.goto(url);await page.locator('[data-terrain=water]').click();
 await drag(await locate(1.5,1.5),await locate(7.5,1.5));
 assert.deepEqual((await saveState()).tiles.slice(25,32),Array(7).fill('water'));
 await pick('path');await drag(await locate(2.5,2.5),await locate(9.5,5.5));assert.ok((await saveState()).paths[0].points.length>=8);
 await pick('room');await drag(await locate(3.5,6.5),await locate(7.5,9.5));
 assert.deepEqual((await saveState()).rooms[0],{x:3,y:6,w:5,h:4,shape:'rect',floor:'plank',wall:'stone',entrance:true});
 await page.locator('#roomShape').selectOption('oval');await drag(await locate(13.5,5.5),await locate(17.5,9.5));
 assert.equal((await saveState()).rooms[1].shape,'oval');
 await pick('asset');await page.locator('[data-asset=oak]').click();let p=await locate(12.5,11.5);await page.mouse.click(p.x,p.y);
 await pick('select');await drag(p,await locate(11.5,10.5));assert.ok(Math.abs((await saveState()).assets[0].x-11.5)<.1);
 await page.locator('#selectedRotate').selectOption('90');await page.locator('#selectedScale').evaluate(el=>{el.value='2';el.dispatchEvent(new Event('change'));});
 assert.equal((await saveState()).assets[0].scale,2);await page.locator('#undo').click();assert.equal((await saveState()).assets[0].scale,1);
 await page.locator('#redo').click();assert.equal((await saveState()).assets[0].scale,2);
 await page.locator('#columns').fill('30');await page.locator('#rows').fill('20');await page.locator('#lighting').selectOption('night');
 await page.locator('#settings button').click();assert.deepEqual([(await saveState()).width,(await saveState()).height,(await saveState()).lighting],[30,20,'night']);
 const [image,gridless]=await exported('#png');assert.match(image.suggestedFilename(),/\.png$/);assert.equal(gridless.subarray(1,4).toString(),'PNG');assert.equal(gridless.readUInt32BE(16),1920);assert.equal(gridless.readUInt32BE(20),1280);
 await page.locator('#fileTools summary').click();await page.locator('#exportGrid').check();const [,withGrid]=await exported('#png');assert.notDeepEqual(gridless,withGrid);
 const [,saved]=await exported('#save');assert.equal(JSON.parse(saved).rooms.length,2);
 await page.reload();assert.equal((await saveState()).title,'Woodland crossing');assert.equal((await saveState()).assets[0].rotation,90);
 await page.locator('#fileTools summary').click();await page.locator('#sample').click();assert.equal((await saveState()).title,'The Willow Ford');
 if(process.env.QA_ARTIFACTS){const out=process.env.QA_ARTIFACTS;await mkdir(out,{recursive:true});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:join(out,'waymark-desktop.png')});const [sample]=await exported('#png');await sample.saveAs(join(out,'willow-ford.png'));}
 await page.locator('#file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Could not open map'));
 await page.locator('#file').setInputFiles({name:'valid.json',mimeType:'application/json',buffer:saved});await page.waitForFunction(()=>JSON.parse(localStorage.getItem('waymark-map-v1')).width===30);
 await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await context.setOffline(true);await page.reload();await page.locator('#map').waitFor({state:'visible'});assert.equal((await saveState()).width,30);
 await context.setOffline(false);
 await browser.close();browser=await chromium.launch({headless:true,executablePath,args});
 const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),phone=await mobile.newPage();
 phone.on('pageerror',e=>errors.push(e.message));phone.on('dialog',d=>d.accept());await phone.goto(url);
 await phone.locator('[data-tool=room]').tap();const bbox=await phone.locator('#map').boundingBox();const touch=await mobile.newCDPSession(phone);
 const t=(x,y)=>({x:bbox.x+bbox.width*x/24,y:bbox.y+bbox.height*y/16});
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[t(2.5,2.5)]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[t(7.5,6.5)]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.equal(await phone.evaluate(()=>JSON.parse(localStorage.getItem('waymark-map-v1')).rooms[0].w),6);
 assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),390);
 if(process.env.QA_ARTIFACTS){await phone.locator('#sample').click();await phone.waitForFunction(()=>document.querySelector('#mapInfo').textContent.startsWith('22 × 15'));await phone.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{scrollTo(0,0);resolve();}))));await phone.screenshot({path:join(process.env.QA_ARTIFACTS,'waymark-mobile.png')});}
 assert.deepEqual(errors,[]);
 console.log('PASS Waymark: textured paint, path drag, rectangle and oval rooms, move/scale/rotate, undo/redo, resize, lighting, gridded and gridless PNG, sample, JSON import/export, offline reload, and touch drawing.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
