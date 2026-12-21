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
 if(!['index.html','style.css','editor.js','art.js','ink-assets.js','sw.js','prop-maker.js','asset-catalog.js','asset-suites.js','packs-homes.js','packs-town.js','packs-wild.js','packs-dungeon.js','packs-misc.js'].includes(name)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',types[name.split('.').at(-1)]);res.end(await readFile(join(root,name)));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const executablePath=process.env.CHROMIUM_EXECUTABLE,args=['--no-sandbox','--disable-dev-shm-usage'];
if(process.env.WAYMARK_SWIFTSHADER==='1'||executablePath==='/tmp/chromium')args.push('--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--single-process');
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
 await page.goto(url);
 const beforeGuide=await saveState();
 await page.locator('#quickGuide > summary').focus();await page.keyboard.press('Enter');
 await page.getByText('Draw a river or path',{exact:true}).click();
 assert.equal(await page.getByText('Pick Terrain → Water',{exact:false}).isVisible(),true);
 assert.deepEqual(await saveState(),beforeGuide);
 if(process.env.QA_ARTIFACTS){await mkdir(process.env.QA_ARTIFACTS,{recursive:true});await page.locator('#quickGuide').screenshot({path:join(process.env.QA_ARTIFACTS,'waymark-quick-guide.png')});}
 await page.locator('#quickGuide > summary').click();
 await page.locator('[data-terrain=water]').click();
 await drag(await locate(1.5,1.5),await locate(7.5,1.5));
 assert.deepEqual((await saveState()).tiles.slice(25,32),Array(7).fill('water'));
 await pick('path');await drag(await locate(2.5,2.5),await locate(9.5,5.5));assert.ok((await saveState()).paths[0].points.length>=8);
 await pick('room');await drag(await locate(3.5,6.5),await locate(7.5,9.5));
 assert.deepEqual((await saveState()).rooms[0],{x:3,y:6,w:5,h:4,shape:'rect',floor:'plank',wall:'stone',entrance:false});
 await page.locator('#roomShape').selectOption('oval');await drag(await locate(13.5,5.5),await locate(17.5,9.5));
 assert.equal((await saveState()).rooms[1].shape,'oval');
 // Add a tile path by moving diagonally with only one pointermove.
 await page.locator('#snapGrid').check();await pick('path');
 await drag(await locate(2.7,3.1),await locate(8.1,4.81),1);
 const tiled=(await saveState()).paths[1];assert.equal(tiled.tiled,true);
 assert.deepEqual(tiled.points[0],[2.5,3.5]);assert.deepEqual(tiled.points.at(-1),[8.5,4.5]);
 assert.ok(tiled.points.slice(1).every(([x,y],i)=>Math.abs(x-tiled.points[i][0])+Math.abs(y-tiled.points[i][1])===1));
 await pick('asset');await page.locator('[data-asset=oak]').click();
 let snapped=await locate(12.26,3.18);await page.mouse.click(snapped.x,snapped.y);
 assert.deepEqual([(await saveState()).assets[0].x,(await saveState()).assets[0].y],[12.5,3.5]);await page.locator('#undo').click();
 const roomPixels=async()=>await page.locator('#map').evaluate(c=>{const q=c.getContext('2d');return Array.from(q.getImageData(Math.round(c.width*5.5/24)-2,Math.round(c.height*9.88/16)-2,5,5).data);});
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const solid=await roomPixels();assert.ok(solid.length===100&&solid.every((v,i)=>i%4!==3||v===255));
 await page.locator('[data-asset=door]').click();let door=await locate(5.42,9.91);await page.mouse.click(door.x,door.y);
 const mounted=(await saveState()).assets[0];assert.equal(mounted.type,'door');assert.equal(mounted.x,5.5);assert.equal(mounted.y,9.88);assert.equal(mounted.rotation,0);
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 assert.notDeepEqual(await roomPixels(),solid);
 await page.locator('#undo').click();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 assert.deepEqual(await roomPixels(),solid);
 // A freestanding door sits on the nearest edge, not the tile centre.
 await pick('asset');await page.locator('[data-asset=door]').click();
 let freeDoor=await locate(2.1,12.46);await page.mouse.click(freeDoor.x,freeDoor.y);
 const placed=()=>saveState().then(m=>m.assets[0]);
 assert.deepEqual(await placed(),{type:'door',x:2,y:12.5,scale:1,rotation:90});
 await pick('select');let sel=await locate(2,12.5);await page.mouse.click(sel.x,sel.y);
 await page.locator('#selectedRotate').selectOption('0');
 assert.deepEqual(await placed(),{type:'door',x:2.5,y:13,scale:1,rotation:0});
 await page.locator('#selectedRotate').selectOption('180');assert.equal((await placed()).rotation,180);
 await page.locator('#fileTools summary').click();const [,assetJson]=await exported('#save');assert.deepEqual(JSON.parse(assetJson).assets[0],await placed());
 await page.reload();assert.equal((await placed()).rotation,180);
 await pick('erase');sel=await locate(2.5,13);await page.mouse.click(sel.x,sel.y);assert.equal((await saveState()).assets.length,0);
 // Draw two independent edge-aligned runs, and cut one with an explicit door.
 await pick('walls');await drag(await locate(13.1,12.1),await locate(20.1,12.03));
 const wallSolid=(await saveState()).walls[0];
 assert.deepEqual(wallSolid,{a:[13,12],b:[20,12],material:'stone'});
 await page.locator('#wallMaterial').selectOption('wood');
 await drag(await locate(20.1,12.1),await locate(20.13,15.0));
 assert.deepEqual((await saveState()).walls[1],{a:[20,12],b:[20,15],material:'wood'});
 assert.equal((await saveState()).assets.length,0,'wall must not auto-place a door');
 const [,beforeDoor]=await exported('#png');
 await pick('asset');await page.locator('[data-asset=door]').click();
 const opening=await locate(16.45,12.08);await page.mouse.click(opening.x,opening.y);
 const wallDoor=(await saveState()).assets[0];
 assert.deepEqual(wallDoor,{type:'door',x:16.5,y:12,scale:1,rotation:0});
 const [wallMap,afterDoor]=await exported('#png');assert.notDeepEqual(afterDoor,beforeDoor);
 if(process.env.QA_ARTIFACTS){await mkdir(process.env.QA_ARTIFACTS,{recursive:true});await wallMap.saveAs(join(process.env.QA_ARTIFACTS,'walls-with-door.png'));}
 await pick('erase');await page.mouse.click(opening.x,opening.y);
 const [,closedAgain]=await exported('#png');assert.deepEqual(closedAgain,beforeDoor);
 await page.locator('#undo').click();const [,doorRestored]=await exported('#png');assert.deepEqual(doorRestored,afterDoor);
 const eraseWall=await locate(20,13.5);await page.mouse.click(eraseWall.x,eraseWall.y);assert.equal((await saveState()).walls.length,1);
 await page.locator('#undo').click();await page.locator('#redo').click();assert.equal((await saveState()).walls.length,1);await page.locator('#undo').click();
 // The same exact wall+door survives JSON export, reload and import, then undo
 // the door and walls before continuing the existing regression sequence.
 await page.locator('#fileTools summary').click();const [,wallJSON]=await exported('#save');
 const wallState=JSON.parse(wallJSON);assert.deepEqual(wallState.walls[0],wallSolid);assert.deepEqual(wallState.assets[0],wallDoor);
 await page.reload();assert.deepEqual((await saveState()).walls,wallState.walls);
 assert.deepEqual((await saveState()).assets[0],wallDoor);
 await page.locator('#file').setInputFiles({name:'old-waymark.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...JSON.parse(assetJson),walls:undefined}))});
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('waymark-map-v1')).walls.length===0);
 await page.locator('#file').setInputFiles({name:'walls-waymark.json',mimeType:'application/json',buffer:wallJSON});
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('waymark-map-v1')).walls.length===2);
 const [,importedWall]=await exported('#png');assert.deepEqual(importedWall,afterDoor);
 // Remove the explicit door so the next asset becomes index zero.
 await pick('erase');await page.mouse.click(opening.x,opening.y);
 await pick('asset');await page.locator('#findStairs').click();
 const staircase=await page.locator('#assets button').allTextContents();
 assert.ok(staircase.includes('Straight stairs up')&&staircase.includes('Straight stairs down')&&staircase.includes('Turning stairs')&&staircase.includes('Dungeon ladder'));
 await page.locator('#assetSearch').clear();
 await page.locator('#snapGrid').uncheck();
 await pick('asset');await page.locator('[data-asset=oak]').click();let p=await locate(12.5,11.5);await page.mouse.click(p.x,p.y);
 await pick('select');await drag(p,await locate(11.5,10.5));assert.ok(Math.abs((await saveState()).assets[0].x-11.5)<.1);
 await page.locator('#selectedRotate').selectOption('90');await page.locator('#selectedScale').evaluate(el=>{el.value='2';el.dispatchEvent(new Event('change'));});
 assert.equal((await saveState()).assets[0].scale,2);await page.locator('#undo').click();assert.equal((await saveState()).assets[0].scale,1);
 await page.locator('#redo').click();assert.equal((await saveState()).assets[0].scale,2);
 await page.locator('#columns').fill('30');await page.locator('#rows').fill('20');await page.locator('#lighting').selectOption('night');
 await page.locator('#settings button').click();assert.deepEqual([(await saveState()).width,(await saveState()).height,(await saveState()).lighting],[30,20,'night']);
 const [image,gridless]=await exported('#png');assert.match(image.suggestedFilename(),/\.png$/);assert.equal(gridless.subarray(1,4).toString(),'PNG');assert.equal(gridless.readUInt32BE(16),1920);assert.equal(gridless.readUInt32BE(20),1280);
 await page.locator('#fileTools summary').click();await page.locator('#exportGrid').check();const [,withGrid]=await exported('#png');assert.notDeepEqual(gridless,withGrid);
 const [,saved]=await exported('#save');assert.equal(JSON.parse(saved).rooms.length,2);assert.deepEqual(JSON.parse(saved).paths[1],tiled);
 await page.reload();assert.equal((await saveState()).title,'Woodland crossing');assert.equal((await saveState()).assets[0].rotation,90);
 await page.locator('#fileTools summary').click();await page.locator('#sample').click();assert.equal((await saveState()).title,'The Willow Ford');
 if(process.env.QA_ARTIFACTS){const out=process.env.QA_ARTIFACTS;await mkdir(out,{recursive:true});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:join(out,'waymark-desktop.png')});const [sample]=await exported('#png');await sample.saveAs(join(out,'willow-ford.png'));}
 await page.locator('#file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Could not open map'));
 await page.locator('#file').setInputFiles({name:'valid.json',mimeType:'application/json',buffer:saved});await page.waitForFunction(()=>JSON.parse(localStorage.getItem('waymark-map-v1')).width===30);
 await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await context.setOffline(true);await page.reload();await page.locator('#map').waitFor({state:'visible'});assert.equal((await saveState()).width,30);
 await context.setOffline(false);
 await pick('asset');await page.locator('#maker summary').click();
 await page.locator('#makerName').fill('Brass altar');await page.locator('#makerShape').selectOption('octagon');
 await page.locator('#makerMaterial').selectOption('metal');await page.locator('#makerColour').fill('#b58b4a');
 const paintStroke=async()=>{
  const preview=page.locator('#makerPreview');await preview.scrollIntoViewIfNeeded();
  const b=await preview.boundingBox(),pt=(u,v)=>({x:b.x+b.width*u,y:b.y+b.height*v});
  await drag(pt(.3,.4),pt(.7,.6),1);
 };
 const [,plainProp]=await exported('#makerPng');
 await page.locator('#makerInk').fill('#cc1743');
 await paintStroke();
 const [,colouredProp]=await exported('#makerPng');assert.notDeepEqual(colouredProp,plainProp);
 await page.locator('#makerBrush').selectOption('erase');
 await paintStroke();
 assert.deepEqual((await exported('#makerPng'))[1],plainProp);
 await page.locator('#makerPaintUndo').click();
 assert.deepEqual((await exported('#makerPng'))[1],colouredProp);
 await page.locator('#makerSave').click();
 const custom=(await saveState()).customProps[0];assert.equal(custom.name,'Brass altar');assert.equal(custom.shape,'octagon');assert.ok(custom.paint.length>10);assert.ok(custom.paint.every(c=>c[1]==='#cc1743'));
 const field=page.locator('#map');await field.scrollIntoViewIfNeeded();
 const xy=await field.boundingBox();await field.click({position:{x:xy.width*4.5/30,y:xy.height*13.5/20}});
 assert.equal((await saveState()).assets.at(-1).type,custom.id);
 const [,propPng]=await exported('#makerPng');assert.equal(propPng.readUInt32BE(16),256);assert.equal(propPng[25],6);
 await page.locator('#fileTools summary').click();
 const [customMap,customBytes]=await exported('#save');assert.equal(JSON.parse(customBytes).customProps[0].id,custom.id);
 const [,gmBytes]=await exported('#gmLayout');const gm=JSON.parse(gmBytes);
 assert.equal(gm.customProps,undefined);assert.ok(gm.assets.every(a=>a.type!==custom.id));assert.deepEqual(gm.walls,JSON.parse(customBytes).walls);
 const [,customMapPng]=await exported('#png');
 if(process.env.QA_ARTIFACTS){
  await page.locator('#maker').screenshot({path:join(process.env.QA_ARTIFACTS,'asset-maker-desktop.png')});
  await customMap.saveAs(join(process.env.QA_ARTIFACTS,'asset-maker-example.waymark.json'));
 }
 await page.reload();assert.equal((await saveState()).assets.at(-1).type,custom.id);
 await pick('asset');await page.locator('#maker summary').click();await page.locator('#makerExisting').selectOption(custom.id);
 await page.locator('#makerName').fill('Altar revised');await page.locator('#makerSave').click();
 assert.equal((await saveState()).customProps[0].name,'Altar revised');
 await page.locator('#undo').click();assert.equal((await saveState()).customProps[0].name,'Brass altar');
 const current=await saveState();
 await page.locator('#file').setInputFiles({name:'bad-paint.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...current,customProps:[{...current.customProps[0],paint:[[576,'#cc1743']]}]}))});
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Invalid custom prop definitions'));
 assert.deepEqual(await saveState(),current);
 await page.locator('#file').setInputFiles({name:'invalid-custom.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...current,customProps:[]}))});
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Invalid asset data'));
 assert.deepEqual(await saveState(),current);
 await page.locator('#file').setInputFiles({name:'baseline.json',mimeType:'application/json',buffer:saved});
 await page.waitForFunction(()=>!JSON.parse(localStorage.getItem('waymark-map-v1')).customProps);
 await page.locator('#file').setInputFiles({name:'custom-waymark.json',mimeType:'application/json',buffer:customBytes});
 await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Map opened'));
 const [,reopenedCustom]=await exported('#png');assert.deepEqual(reopenedCustom,customMapPng);

 // Paint an S bank and overlapping snapped paths through the editor.
 if(!await page.locator('#fileTools').evaluate(el=>el.open))await page.locator('#fileTools summary').click();
 await page.locator('#reset').click();await page.waitForFunction(()=>document.querySelector('#mapInfo').textContent.startsWith('24 × 16'));
 await page.locator('#previewGrid').uncheck();await page.locator('#snapGrid').check();
 await pick('terrain');await page.locator('[data-terrain=water]').click();await page.locator('#brush').selectOption('3');
 const river=[[.5,3.5],[5.5,3.5],[8.5,5.5],[9.5,8.5],[12.5,10.5],[16.5,10.5],[18.5,8.5],[21.5,7.5],[23.5,7.5]];
 await page.mouse.move(...Object.values(await locate(...river[0])));await page.mouse.down();
 for(const xy of river.slice(1))await page.mouse.move(...Object.values(await locate(...xy)),{steps:8});await page.mouse.up();
 const water=(await saveState()).tiles;assert.ok(water.filter(t=>t==='water').length>70);
 assert.ok(water.some((t,i)=>t==='water'&&i%24===0)&&water.some((t,i)=>t==='water'&&i%24===23));
 await pick('path');await page.locator('#pathWidth').selectOption('1');
 await drag(await locate(2.5,12.5),await locate(11.5,12.5));
 await drag(await locate(6.5,14.5),await locate(6.5,12.5));
 await drag(await locate(9.5,12.5),await locate(9.5,14.5));
 const [bankMap,bankPNG]=await exported('#png');const [bankFile,bankJSON]=await exported('#save');
 assert.equal(JSON.parse(bankJSON).paths.length,3);
 await page.locator('#undo').click();assert.equal((await saveState()).paths.length,2);
 await page.locator('#redo').click();
 const [,redoneBank]=await exported('#png');assert.deepEqual(redoneBank,bankPNG);
 await page.locator('#exportGrid').check();const [,bankGrid]=await exported('#png');assert.notDeepEqual(bankGrid,bankPNG);await page.locator('#exportGrid').uncheck();
 await page.reload();const [,reopenedBank]=await exported('#png');assert.deepEqual(reopenedBank,bankPNG);
 await page.locator('#smoothEdges').check();
 const [smoothBank,smoothPNG]=await exported('#png');
 assert.notDeepEqual(smoothPNG,bankPNG);
 if(!await page.locator('#fileTools').evaluate(el=>el.open))await page.locator('#fileTools summary').click();
 const [,smoothJSON]=await exported('#save');assert.deepEqual(smoothJSON,bankJSON);
 await page.reload();assert.equal(await page.locator('#smoothEdges').isChecked(),true);
 const [,smoothReload]=await exported('#png');assert.deepEqual(smoothReload,smoothPNG);
 await page.locator('#mapStyle').selectOption('ink');
 const [inkBank,inkPNG]=await exported('#png');assert.notDeepEqual(inkPNG,smoothPNG);
 if(!await page.locator('#fileTools').evaluate(el=>el.open))await page.locator('#fileTools summary').click();
 await page.locator('#exportGrid').check();const [inkGrid,inkGridPNG]=await exported('#png');assert.notDeepEqual(inkGridPNG,inkPNG);
 await page.locator('#exportGrid').uncheck();
 if(!await page.locator('#fileTools').evaluate(el=>el.open))await page.locator('#fileTools summary').click();
 const [,inkJSON]=await exported('#save');assert.deepEqual(inkJSON,bankJSON);
 await page.reload();assert.equal(await page.locator('#mapStyle').inputValue(),'ink');
 const [,inkReload]=await exported('#png');assert.deepEqual(inkReload,inkPNG);
 await page.locator('#mapStyle').selectOption('classic');
 const [,classicReload]=await exported('#png');assert.deepEqual(classicReload,smoothPNG);
 if(process.env.QA_ARTIFACTS){
   await inkBank.saveAs(join(process.env.QA_ARTIFACTS,'waymark-ink-wash.png'));
   await inkGrid.saveAs(join(process.env.QA_ARTIFACTS,'waymark-ink-wash-grid.png'));
 }
 await page.locator('#smoothEdges').uncheck();
 if(!await page.locator('#fileTools').evaluate(el=>el.open))await page.locator('#fileTools summary').click();
 if(process.env.QA_ARTIFACTS)await smoothBank.saveAs(join(process.env.QA_ARTIFACTS,'waymark-smooth-diagonals.png'));
 const strokeData=JSON.parse(bankJSON);
 // Splitting the same material into separate path strokes must not draw a seam.
 const [main,...branches]=strokeData.paths;
 const split={...strokeData,paths:[{...main,points:main.points.slice(0,5)},{...main,points:main.points.slice(5)},...branches]};
 await page.locator('#file').setInputFiles({name:'split-path.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(split))});
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('waymark-map-v1')).paths.length===4);
 const [,splitPNG]=await exported('#png');assert.deepEqual(splitPNG,bankPNG);
 if(process.env.QA_ARTIFACTS){await bankMap.saveAs(join(process.env.QA_ARTIFACTS,'waymark-connected-edges.png'));await bankFile.saveAs(join(process.env.QA_ARTIFACTS,'waymark-connected-edges.waymark.json'));}
 // Compare a populated map through the same switch, thumbnails and export.
 await page.locator('#sample').click();await page.locator('#lighting').selectOption('day');
 await page.locator('#settings [type=submit]').click();
 await pick('asset');await page.locator('#category').selectOption('All');await page.locator('#assetSearch').fill('oak');
 const oak=page.locator('[data-asset=oak] img');
 const classicOak=await oak.getAttribute('src'),[,classicScene]=await exported('#png');
 const scene=await saveState();
 assert.equal(scene.lighting,'day');
 assert.ok(scene.assets.some(a=>a.type==='oak')&&scene.assets.some(a=>a.type==='table')&&scene.tiles.includes('sand')&&scene.rooms.length>0);
 if(!await page.locator('#fileTools').evaluate(el=>el.open))await page.locator('#fileTools summary').click();
 const [,classicLayout]=await exported('#gmLayout');
 await page.locator('#mapStyle').selectOption('ink');
 assert.notEqual(await oak.getAttribute('src'),classicOak);
 assert.deepEqual(await saveState(),scene);
 const [,inkLayout]=await exported('#gmLayout');assert.deepEqual(inkLayout,classicLayout);
 await page.locator('#smoothEdges').check();
 const [inkGallery,inkScene]=await exported('#png');assert.notDeepEqual(inkScene,classicScene);
 if(process.env.QA_ARTIFACTS)await inkGallery.saveAs(join(process.env.QA_ARTIFACTS,'waymark-ink-wash-gallery.png'));
 await page.locator('#smoothEdges').uncheck();await page.locator('#mapStyle').selectOption('classic');
 const [,restoredScene]=await exported('#png');assert.deepEqual(restoredScene,classicScene);
 assert.equal(await oak.getAttribute('src'),classicOak);
 await browser.close();browser=await chromium.launch({headless:true,executablePath,args});
 const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),phone=await mobile.newPage();
 phone.on('pageerror',e=>errors.push(e.message));phone.on('dialog',d=>d.accept());
 await phone.addInitScript(()=>{if(!localStorage.getItem('waymark-map-v1-map-style'))localStorage.setItem('waymark-map-v1-water-style','ink');});
 await phone.goto(url);
 const mobileGuide=phone.locator('#quickGuide > summary');
 await mobileGuide.tap();await phone.getByText('Make and paint a prop',{exact:true}).tap();
 assert.equal(await phone.getByText('Open Assets → Make a prop',{exact:false}).isVisible(),true);
 await mobileGuide.tap();
 assert.equal(await phone.locator('#mapStyle').inputValue(),'ink');
 await phone.locator('#mapStyle').selectOption('classic');
 await phone.reload();assert.equal(await phone.locator('#mapStyle').inputValue(),'classic');
 await phone.locator('[data-tool=asset]').tap();await phone.locator('#maker summary').tap();
 await phone.locator('#makerName').fill('Mossy stone block');await phone.locator('#makerMaterial').selectOption('stone');
 const pv=await phone.locator('#makerPreview').boundingBox();
 await phone.locator('#makerPreview').tap({position:{x:pv.width/2,y:pv.height/2}});
 await phone.locator('#makerSave').tap();
 assert.ok(await phone.evaluate(()=>JSON.parse(localStorage.getItem('waymark-map-v1')).customProps[0].paint.length));assert.equal(await phone.evaluate(()=>JSON.parse(localStorage.getItem('waymark-map-v1')).customProps[0].name),'Mossy stone block');
 assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),390);
 if(process.env.QA_ARTIFACTS)await phone.locator('#maker').screenshot({path:join(process.env.QA_ARTIFACTS,'asset-maker-mobile.png')});
 await phone.evaluate(()=>scrollTo(0,0));
 await phone.locator('[data-tool=room]').tap();const bbox=await phone.locator('#map').boundingBox();const touch=await mobile.newCDPSession(phone);
 const t=(x,y)=>({x:bbox.x+bbox.width*x/24,y:bbox.y+bbox.height*y/16});
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[t(2.5,2.5)]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[t(7.5,6.5)]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.equal(await phone.evaluate(()=>JSON.parse(localStorage.getItem('waymark-map-v1')).rooms[0].w),6);
 assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),390);
 // The first finger starts a room gesture; adding a second cancels it and
 // changes only the viewport. The remaining finger cannot paint after it.
 const view=await phone.locator('#map').boundingBox();
 const [mx,my]=[view.x+view.width*.55,view.y+view.height*.52];
 const before=await phone.evaluate(()=>localStorage.getItem('waymark-map-v1'));
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:mx-30,y:my}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:mx-31,y:my+3}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:mx-31,y:my+3},{id:2,x:mx+30,y:my-3}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:mx-68,y:my},{id:2,x:mx+68,y:my}]});
 await phone.waitForFunction(()=>document.querySelector('#zoom').value==='pinch');
 const after=await phone.locator('#map').boundingBox();assert.ok(after.width>view.width*2);
 const anchorX=after.x+(mx-.5-view.x)/view.width*after.width,anchorY=after.y+(my-view.y)/view.height*after.height;
 assert.ok(Math.abs(anchorX-mx)<2&&Math.abs(anchorY-my)<2,JSON.stringify({anchorX,anchorY,mx,my}));
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[{id:1,x:mx-68,y:my}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:mx-49,y:my+15}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.equal(await phone.evaluate(()=>localStorage.getItem('waymark-map-v1')),before);
 // The next single-finger gesture still edits normally.
 await phone.locator('#zoom').selectOption('fit');const b2=await phone.locator('#map').boundingBox();
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:3,x:b2.x+50,y:b2.y+70}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:3,x:b2.x+90,y:b2.y+90}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.equal(await phone.evaluate(()=>JSON.parse(localStorage.getItem('waymark-map-v1')).rooms.length),2);
 // Terrain mutates its in-memory layer on pointerdown. Pinch must roll it
 // back, not simply avoid saving; a later edit would otherwise save it.
 await phone.locator('[data-tool=terrain]').click();await phone.locator('[data-terrain=water]').click();await phone.evaluate(()=>scrollTo(0,0));
 const b3=await phone.locator('#map').boundingBox(),touchAt=(id,x,y)=>({id,x:b3.x+x,y:b3.y+y});
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touchAt(1,90,50)]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touchAt(1,90,50),touchAt(2,130,60)]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[touchAt(1,80,45),touchAt(2,140,65)]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await phone.locator('#zoom').selectOption('fit');
 const b4=await phone.locator('#map').boundingBox();await phone.touchscreen.tap(b4.x+200,b4.y+100);
 assert.equal(await phone.evaluate(()=>JSON.parse(localStorage.getItem('waymark-map-v1')).tiles.filter(t=>t==='water').length),1);


 // Use actual touch at the bank, and verify undo restores an identical render.
 const bankBeforeTouch=await phone.evaluate(()=>localStorage.getItem('waymark-map-v1'));
 await phone.locator('[data-terrain=grass]').tap();await phone.evaluate(()=>scrollTo(0,0));
 const edgeBox=await phone.locator('#map').boundingBox();
 await phone.touchscreen.tap(edgeBox.x+200,edgeBox.y+100);
 assert.equal(await phone.evaluate(()=>JSON.parse(localStorage.getItem('waymark-map-v1')).tiles.filter(t=>t==='water').length),0);
 await phone.locator('#undo').tap();
 assert.equal(await phone.evaluate(()=>localStorage.getItem('waymark-map-v1')),bankBeforeTouch);
 await phone.locator('#snapGrid').check();await phone.locator('[data-tool=walls]').tap();await phone.evaluate(()=>scrollTo(0,0));
 const wb=await phone.locator('#map').boundingBox(),wt=(x,y)=>({x:wb.x+wb.width*x/24,y:wb.y+wb.height*y/16});
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[wt(10.1,7.05)]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[wt(16.1,7.03)]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.deepEqual(await phone.evaluate(()=>JSON.parse(localStorage.getItem('waymark-map-v1')).walls[0]),{a:[10,7],b:[16,7],material:'stone'});
 if(process.env.QA_ARTIFACTS)await phone.screenshot({path:join(process.env.QA_ARTIFACTS,'walls-mobile.png')});
 if(process.env.QA_ARTIFACTS){await phone.locator('#fileTools summary').click();await phone.locator('#sample').click();await phone.waitForFunction(()=>document.querySelector('#mapInfo').textContent.startsWith('22 × 15'));await phone.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{scrollTo(0,0);resolve();}))));await phone.screenshot({path:join(process.env.QA_ARTIFACTS,'waymark-mobile.png')});}
 assert.deepEqual(errors,[]);
 console.log('PASS Waymark: textured paint, path drag, rectangle and oval rooms, move/scale/rotate, undo/redo, resize, lighting, gridded and gridless PNG, sample, JSON import/export, offline reload, orthogonal tiles, manual doors, standalone walls with exact PNG/JSON recovery, desktop and touch custom prop maker, GM layout export, and touch pinch without ghost edits.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
