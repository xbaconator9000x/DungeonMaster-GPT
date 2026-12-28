import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { engine } from '../engine.mjs';
import { createLocalHumanTable } from './local-table.mjs';
import { prepareParty } from './prepare-party.mjs';
import { create } from './reviewed-pc-test-fixture.mjs';
import { createEncounterEditor } from './author-encounter.mjs';

const quarry=process.argv.includes('--quarry');
const custom=process.argv.includes("--custom");
const authored=process.argv.includes('--author');
const mixed=process.argv.includes('--mixed');
const boundaryCover=process.argv.includes('--cover');
assert(!boundaryCover||custom&&!authored,'Use --cover with --custom only');
assert(!mixed||authored,'Use --mixed with --author');
const expectedRough=authored?[{x:4,y:4}]:[];
const expectedWalls=mixed?[{x:5,y:5},{x:8,y:6}]:[];
assert(!authored||custom,'Use --author with --custom');
let form=new URL('./examples/glasshouse.json',import.meta.url),labels,opponent,destination,returned;

const dir=mkdtempSync(join(tmpdir(),'dmgpt-waypost-browser-'));
const path=join(dir,'private.json'),first=join(dir,'fighter.json'),second=join(dir,'rogue.json');
const credentialsPath=join(dir,'seats.json');
let gmToken,one,two,seats,credentials,tableId;
const received=[],errors=[];
let browser,table,url;
async function restart(){
 const files=readdirSync(dir).sort();
 const before=readFileSync(path);
 const check=execFileSync(process.execPath,[fileURLToPath(new URL('./local-cli.mjs',import.meta.url)),'--check',path,credentialsPath],{encoding:'utf8',timeout:5000});
 assert.equal(check,'Private save and both seat assignments passed the resume check. No table started.\n');
 assert.deepEqual(readdirSync(dir).sort(),files);
 assert.deepEqual(readFileSync(path),before);
 assert.equal(readFileSync(credentialsPath,'utf8'),credentials);
 table=createLocalHumanTable({path,gmToken,seats,tableId,e:engine(()=>0.99,{localPlayerSeats:true})});
 table.listen();await once(table.server,'listening');url='http://127.0.0.1:'+table.server.address().port;
 browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined});
}
async function close(){
 await browser?.close();browser=null;
 if(table){table.server.close();await once(table.server,'close');table=null;}
}
async function joinSeat(token,player,name){
 const page=await browser.newPage(player?{viewport:{width:360,height:740},isMobile:true,hasTouch:true}:{});
 page.on('pageerror',e=>errors.push(e.message));
 if(player)page.on('response',async r=>{if(/\/(view|act)$/.test(r.url()))await r.json().then(v=>received.push(v),()=>{});});
 await page.goto(url);
 await page.locator('#credential').fill(token);
 await page.locator('#credential').press('Enter');
 await page.getByRole('heading',{name}).waitFor();
 return page;
}
const read=()=>JSON.parse(readFileSync(path,'utf8'));
const click=(p,name)=>p.getByRole('button',{name,exact:true}).click();
async function author(){
 const editor=createEncounterEditor();editor.listen();await once(editor.server,'listening');
 let b;
 try{
  b=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined});
  const p=await b.newPage({acceptDownloads:true,viewport:{width:360,height:740},isMobile:true,hasTouch:true});
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+editor.server.address().port+'/');
  const button=p.getByRole('button',{name:'Download encounter JSON'});
  assert(await button.isDisabled());
  await p.getByRole('button',{name:'Fill with an example'}).press('Enter');
  const title=p.getByRole('textbox',{name:'Adventure title'});
  const picker=p.getByLabel('Encounter JSON file');
  const column=p.getByLabel('Terrain square column (1–10)'),row=p.getByLabel('Terrain square row (1–8)');
  const grid=p.getByRole('group',{name:'Opening map squares'});
  const square=(c,r)=>grid.getByRole('button',{name:new RegExp('^Column '+c+', row '+r+', ')});
  const kind=p.getByLabel('Terrain type'),setTool=type=>kind.selectOption(type);
  assert.equal(await grid.getByRole('button',{includeHidden:true}).count(),80);
  const input=Buffer.from(readFileSync(form));
  const original=JSON.parse(input.toString('utf8'));
  const roughDraft=Buffer.from(JSON.stringify({...original,roughSquare:{column:6,row:4}}));
  const requests=[];p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.method()+' '+r.url());});
  await title.fill('Keep this unsaved draft');
  const select=buffer=>picker.setInputFiles({name:'private-encounter-fixture.json',mimeType:'application/json',buffer});
  const apply=p.getByRole('button',{name:'Replace editor fields with this preview'});
  const preview=p.getByRole('region',{name:'Import preview'});
  await select(roughDraft);
  await preview.getByText(original.title,{exact:true}).waitFor();
  await preview.getByText(original.opponent,{exact:true}).waitFor();
  await preview.getByText('Column 6, row 4',{exact:true}).waitFor();
  assert.equal(await column.inputValue(),'');
  assert.equal(await title.inputValue(),'Keep this unsaved draft');
  await p.getByRole('button',{name:'Discard preview'}).press('Enter');
  assert(await preview.isHidden());
  assert.equal(await title.inputValue(),'Keep this unsaved draft');
  for(const [bad,message] of [[Buffer.from('{'),/valid UTF-8 encounter JSON/],
    [Buffer.from([0xff]),/valid UTF-8 encounter JSON/],
    [Buffer.from(JSON.stringify({...original,hp:31})),/Invalid local encounter stat: hp/],
    [Buffer.from(JSON.stringify({...original,unexpected:true})),/Expected exactly the fields/],
    [Buffer.from(JSON.stringify({...original,roughSquare:{column:4,row:6}})),/must be unoccupied/],
    [Buffer.alloc(8193),/no larger than 8 KiB/]]){
   await select(bad);
   await p.locator('#import-status').filter({hasText:message}).waitFor();
   assert(await preview.isHidden());assert.equal(await title.inputValue(),'Keep this unsaved draft');
  }
  await select(roughDraft);
  await apply.waitFor();
  await p.locator('#import-file').dispatchEvent('cancel');
  assert(await apply.isVisible());assert.equal(await title.inputValue(),'Keep this unsaved draft');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  await apply.press('Enter');
  assert(await title.evaluate(el=>document.activeElement===el));
  assert.equal(await title.inputValue(),original.title);
  assert.equal(await column.inputValue(),'');assert.equal(await row.inputValue(),'');
  assert(await preview.isHidden());
  assert.equal(await square(6,4).getAttribute('aria-pressed'),'true');
  await setTool('erase');
  await square(6,4).press('Enter');
  assert.equal(await square(6,4).getAttribute('aria-pressed'),'false');
  assert.equal(await square(6,4).getAttribute('aria-label'),'Column 6, row 4, Open ground');
  await setTool('rough');
  await square(5,5).tap();
  assert.equal(await column.inputValue(),'5');assert.equal(await row.inputValue(),'5');
  await square(5,5).press('ArrowRight');
  assert(await square(6,5).evaluate(el=>el===document.activeElement));
  await square(6,5).press('Space');
  assert.equal(await square(5,5).getAttribute('aria-pressed'),'true');
  assert.equal(await square(6,5).getAttribute('aria-pressed'),'true');
  await setTool('erase');
  await square(6,5).press('Enter');
  const blocked=grid.getByRole('button',{name:'Column 5, row 6, Player two start',exact:true});
  assert.equal(await blocked.getAttribute('aria-disabled'),'true');
  await square(5,5).press('ArrowDown');assert(await blocked.evaluate(el=>el===document.activeElement));
  await blocked.press('Enter');assert.equal(await row.inputValue(),'5');
  assert.equal(await square(5,5).getAttribute('aria-pressed'),'true');
  await title.fill('The Orchard Lantern');
  await p.getByRole('textbox',{name:'Opponent name'}).fill('Orchard Bronze Watcher');
  const hp=p.getByRole('spinbutton',{name:'Opponent HP (1–30)'});
  await hp.fill('31');assert(await button.isDisabled());
  assert.match(await p.locator('#validation').innerText(),/check opponent hp/i);
  await hp.fill('6');assert(await button.isEnabled());
  const applyTerrain=p.getByRole('button',{name:'Apply terrain tool'});
  await row.fill('');await applyTerrain.press('Enter');
  assert.match(await p.locator('#rough-action').innerText(),/Enter a column/);
  assert(await button.isEnabled(),'incomplete coordinate draft does not corrupt placed terrain');
  await column.fill('5');await row.fill('6');await applyTerrain.press('Enter');
  assert.match(await p.locator('#rough-action').innerText(),/must be unoccupied/);
  assert.equal(await square(5,5).getAttribute('aria-pressed'),'true');
  if(mixed){
   // Legacy walls can be reopened, then the editor writes the new mixed list.
   const wallDraft=Buffer.from(JSON.stringify({...original,title:'Legacy wall',wallSquare:{column:6,row:4}}));
   await select(wallDraft);await preview.getByText('Solid wall',{exact:true}).waitFor();
   await apply.press('Enter');assert.equal(await square(6,4).innerText(),'■');
   const draft=Buffer.from(JSON.stringify({...original,title:'The Orchard Lantern',opponent:'Orchard Bronze Watcher',hp:6,terrainSquares:[
    {column:5,row:5,kind:'rough'},{column:6,row:6,kind:'wall'},{column:9,row:7,kind:'rough'},
   ]}));
   await select(draft);
   await preview.getByText('Column 6, row 6',{exact:true}).waitFor();
   assert.equal(await preview.getByText('Difficult ground',{exact:true}).count(),2);
   assert.equal(await square(6,4).innerText(),'■','file preview does not change placed terrain');
   await apply.press('Enter');
   assert.equal(await square(6,4).innerText(),'·');
   assert.equal(await square(6,6).innerText(),'■');
   assert.equal(await square(9,7).innerText(),'✓');
   await setTool('wall');
   const shape=p.getByLabel('Apply to',{exact:true});
   await shape.selectOption('line');
   await square(1,3).press('Enter');await square(2,4).tap();
   assert.match(await p.locator('#rough-action').innerText(),/same row or column/);
   await p.getByRole('button',{name:'Cancel line'}).press('Enter');
   assert.equal(await square(1,3).innerText(),'·');
   await square(3,6).press('Enter');await square(6,6).tap();
   assert.match(await p.locator('#rough-action').innerText(),/crosses a starting square/);
   assert.equal(await square(3,6).innerText(),'·');
   await p.getByRole('button',{name:'Cancel line'}).tap();
   await square(9,7).press('Space');await square(9,8).tap();
   assert.equal(await square(9,7).innerText(),'■','a stroke replaces existing rough ground');
   assert.equal(await square(9,8).innerText(),'■');
   await p.getByRole('button',{name:'Undo terrain edit'}).press('Enter');
   assert.equal(await square(9,7).innerText(),'✓','undo restores the previous type');
   assert.equal(await square(9,8).innerText(),'·','undo removes the whole stroke');
   await square(9,7).press('Enter');await square(9,8).tap();
   await shape.selectOption('square');await setTool('erase');await square(9,8).press('Enter');
   await setTool('wall');
   await square(1,2).tap();await square(2,1).tap();
   assert(await button.isDisabled());
   assert.match(await p.locator('#validation').innerText(),/open squares connected/);
   await setTool('erase');await square(1,2).press('Enter');await square(2,1).press('Enter');
   assert(await button.isEnabled());
   // A Waymark v1 editable painted map, not an encounter or a PNG.
   const waymark=process.env.DMGPT_WAYMARK_EXPORT?JSON.parse(readFileSync(process.env.DMGPT_WAYMARK_EXPORT,'utf8')):{
    version:1,title:'Orchard',width:10,height:8,lighting:'day',tone:50,
    tiles:Array.from({length:80},(_,index)=>index===44?'mud':[55,68].includes(index)?'rock':'grass'),
    paths:[],rooms:[],walls:[],assets:[],
   };
   await p.getByText('Import from Waymark',{exact:true}).click();
   const wayPick=p.getByLabel('Waymark editable JSON file');
   const waySelect=value=>wayPick.setInputFiles({name:'orchard.waymark.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
   const wayApply=p.getByRole('button',{name:'Replace opening terrain'});
   const wayStatus=p.locator('#waymark-status');
   const wayRough=p.getByLabel('Material for difficult ground'),wayWall=p.getByLabel('Material for solid wall');
   await setTool('rough');await square(2,2).tap();
   await waySelect({...waymark,walls:[{a:[1,2],b:[1,3],material:'wood'}]});
   const paintOnly=p.getByRole('checkbox',{name:'Use painted tiles only and leave those layers out'});
   await p.getByText(/Not imported with painted terrain: 1 drawn wall/).waitFor();
   await wayRough.selectOption('mud');
   assert(await wayApply.isDisabled());
   assert.equal(await square(2,2).innerText(),'✓');
   await paintOnly.check();assert(await wayApply.isEnabled());
   await paintOnly.uncheck();assert(await wayApply.isDisabled());
   await p.getByRole('button',{name:'Discard Waymark preview'}).press('Enter');
   assert.equal(await square(2,2).innerText(),'✓');
   await waySelect({...waymark,width:11});
   await wayStatus.filter({hasText:'Resize your Waymark map'}).waitFor();
   const occupiedTiles=waymark.tiles.slice();occupiedTiles[53]='rock';
   await waySelect({...waymark,tiles:occupiedTiles});
   await wayWall.selectOption('rock');
   await wayStatus.filter({hasText:'must be unoccupied'}).waitFor();
   assert(await wayApply.isDisabled());
   await waySelect(waymark);
   await wayRough.selectOption('mud');await wayWall.selectOption('mud');
   await wayStatus.filter({hasText:'Choose different materials'}).waitFor();
   assert(await wayApply.isDisabled());
   await p.getByRole('button',{name:'Discard Waymark preview'}).press('Enter');
   assert.equal(await square(2,2).innerText(),'✓');
   await waySelect(waymark);
   await wayRough.selectOption('mud');await wayWall.selectOption('rock');
   await p.getByRole('list',{name:'Terrain preview'}).getByText('Column 9, row 7: Solid wall').waitFor();
   assert.equal(await square(2,2).innerText(),'✓','Waymark preview has not replaced the current terrain');
   await wayApply.press('Enter');
   assert.equal(await title.inputValue(),'The Orchard Lantern');
   assert.equal(await hp.inputValue(),'6');
   assert.equal(await square(2,2).innerText(),'·');
   assert.equal(await square(5,5).innerText(),'✓');
   assert.equal(await square(9,7).innerText(),'■');
   await p.getByRole('button',{name:'Undo terrain edit'}).press('Enter');
   assert.equal(await square(2,2).innerText(),'✓');
   await waySelect({...waymark,walls:[{a:[1,2],b:[1,3],material:'wood'}],assets:[{id:'tree'}]});
   await p.getByText(/1 drawn wall, 1 placed prop/).waitFor();
   assert(!await paintOnly.isChecked(),'New file clears previous consent');
   await wayRough.selectOption('mud');await wayWall.selectOption('rock');assert(await wayApply.isDisabled());
   await paintOnly.check();await wayApply.press('Enter');
  }
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  const edgeAdd=p.getByRole('button',{name:'Add wall between squares'});
  const edgeColumn=p.getByLabel('Wall column'),edgeRow=p.getByLabel('Wall row');
  const walls=p.getByRole('list',{name:'Walls between squares'});
  await edgeColumn.selectOption('10');await edgeAdd.press('Enter');
  assert.match(await p.locator('#edge-status').innerText(),/outside of the map/);
  const edgeGrid=p.getByRole('group',{name:'Opening map wall edges'});
  const right=edgeGrid.getByRole('button',{name:'Column 5, row 6, right edge',exact:true});
  const bottom=edgeGrid.getByRole('button',{name:'Column 5, row 6, bottom edge',exact:true});
  const remove=walls.getByRole('button',{name:'Remove wall at Column 5, row 6, right edge',exact:true});
  assert.equal(await edgeGrid.getByRole('button').count(),142,'only internal edges are offered');
  await right.tap();
  assert.equal(await right.getAttribute('aria-pressed'),'true');
  assert.equal(await edgeColumn.inputValue(),'5');assert.equal(await edgeRow.inputValue(),'6');
  assert.equal(await p.getByLabel('Wall side').inputValue(),'east');
  await edgeAdd.press('Enter');
  assert.match(await p.locator('#edge-status').innerText(),/already placed/);
  await bottom.click();assert.equal(await walls.locator('li').count(),2);
  assert.equal(await p.getByLabel('Wall side').inputValue(),'south');
  await bottom.tap();assert.equal(await bottom.getAttribute('aria-pressed'),'false');
  await remove.press('Enter');assert.equal(await right.getAttribute('aria-pressed'),'false');
  assert.equal(await walls.locator('li').count(),0);
  const run=p.getByLabel('Place a straight run of walls');
  await run.check();
  await right.tap();assert.equal(await walls.locator('li').count(),0);
  await bottom.tap();assert.equal(await walls.locator('li').count(),0);
  assert.match(await p.locator('#edge-status').innerText(),/same grid line/);
  const other=edgeGrid.getByRole('button',{name:'Column 5, row 4, right edge',exact:true});
  await other.tap();assert.equal(await walls.locator('li').count(),3);
  await p.getByRole('button',{name:'Undo wall edit'}).press('Enter');
  assert.equal(await walls.locator('li').count(),0);
  await right.tap();await other.tap();
  const erase=p.getByLabel('Erase walls along the run');
  await erase.check();
  const row5=edgeGrid.getByRole('button',{name:'Column 5, row 5, right edge',exact:true});
  await row5.tap();await other.tap();assert.equal(await walls.locator('li').count(),1);
  await p.getByRole('button',{name:'Undo wall edit'}).press('Enter');assert.equal(await walls.locator('li').count(),3);
  await other.tap();await row5.tap();assert.equal(await walls.locator('li').count(),1);
  await run.uncheck();assert(await erase.isDisabled());
  assert.equal(await right.getAttribute('aria-pressed'),'true');
  if(mixed){
   let exported=process.env.DMGPT_WAYMARK_WALL_EXPORT;
   if(process.env.DMGPT_WAYMARK_UI){
    const context=await b.newContext({viewport:{width:1150,height:820},acceptDownloads:true});
    try{
     const way=await context.newPage();
     await way.goto(process.env.DMGPT_WAYMARK_UI);
     await way.locator('#columns').fill('10');await way.locator('#rows').fill('8');
     way.once('dialog',dialog=>dialog.accept());
     await way.locator('#settings button').click();
     await way.locator('#mapInfo').filter({hasText:'10 × 8'}).waitFor();
     await way.locator('#snapGrid').check();await way.locator('[data-tool=walls]').click();
     const canvas=await way.locator('#map').boundingBox();
     const pt=(x,y)=>[canvas.x+canvas.width*x/10,canvas.y+canvas.height*y/8];
     await way.mouse.move(...pt(5.05,5.05));await way.mouse.down();
     await way.mouse.move(...pt(5.05,6.05),{steps:5});await way.mouse.up();
     await way.locator('#fileTools summary').click();
     const [download]=await Promise.all([way.waitForEvent('download'),way.locator('#save').click()]);
     exported=join(dir,'real-waymark-wall.json');await download.saveAs(exported);
    }finally{await context.close();}
   }
   const transfer=exported?JSON.parse(readFileSync(exported,'utf8')):{
    version:1,title:'Orchard wall',width:10,height:8,lighting:'day',tone:50,
    tiles:Array(80).fill('grass'),paths:[],rooms:[],assets:[],
    walls:[{a:[5,5],b:[5,6],material:'stone'}],
   };
   const selectWalls=value=>p.getByLabel('Waymark editable JSON file').setInputFiles({
    name:'wall.waymark.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value)),
   });
   if(process.env.DMGPT_WAYMARK_UI)assert.deepEqual(transfer.walls,[{a:[5,5],b:[5,6],material:'stone'}]);
   const selectTransfer=()=>exported?p.getByLabel('Waymark editable JSON file').setInputFiles(exported):selectWalls(transfer);
   const replace=p.getByRole('button',{name:'Replace opening movement walls'});
   await selectWalls({...transfer,walls:[{a:[5.05,5],b:[5.05,6],material:'stone'}]});
   await p.locator('#waymark-edge-status').filter({hasText:'must be grid-snapped'}).waitFor();
   assert(await replace.isDisabled());assert.equal(await walls.locator('li').count(),1);
   await selectTransfer();
   await p.getByRole('list',{name:'Movement wall preview'}).getByText('Column 5, row 6, right edge').waitFor();
   await p.getByRole('button',{name:'Discard Waymark preview'}).press('Enter');
   assert.equal(await walls.locator('li').count(),1);
   await remove.press('Enter');assert.equal(await walls.locator('li').count(),0);
   await selectTransfer();await replace.press('Enter');
   await p.locator('#waymark-status').filter({hasText:'Movement walls replaced'}).waitFor();
   assert.equal(await walls.locator('li').count(),1);
   assert.equal(await right.getAttribute('aria-pressed'),'true');
  }
  const [file]=await Promise.all([p.waitForEvent('download'),button.press('Enter')]);
  form=join(dir,'from-editor.json');await file.saveAs(form);
  const saved=JSON.parse(readFileSync(form,'utf8'));
  assert.equal(saved.title,'The Orchard Lantern');assert.equal(saved.opponent,'Orchard Bronze Watcher');
  assert.deepEqual(saved,{...original,title:'The Orchard Lantern',opponent:'Orchard Bronze Watcher',hp:6,terrainSquares:[
   {column:5,row:5,kind:'rough'},...(mixed?[{column:6,row:6,kind:'wall'},{column:9,row:7,kind:'wall'}]:[]),
  ],movementEdges:[{x:4,y:5,axis:'east'}]});
  await select(Buffer.from(JSON.stringify(saved)));
  await preview.getByText('Movement wall',{exact:true}).waitFor();
  await remove.press('Enter');assert.equal(await walls.locator('li').count(),0);
  await apply.press('Enter');assert.equal(await walls.locator('li').count(),1);
  assert.equal(await right.getAttribute('aria-pressed'),'true');
  assert.deepEqual(JSON.parse(readFileSync(new URL('./examples/glasshouse.json',import.meta.url),'utf8')),original);
  assert.deepEqual(requests,[],'choosing, previewing and exporting a file makes no HTTP requests');
 }finally{await b?.close();editor.server.close();await once(editor.server,'close');}
}
try{
 if(authored)await author();
 const edges=custom?[...(boundaryCover?[{x:3,y:4,axis:'east'},{x:3,y:4,axis:'south'}]:[]),{x:4,y:5,axis:'east'}]:undefined;
 if(edges&&!authored){
  const source=JSON.parse(readFileSync(form,'utf8'));
  form=join(dir,'movement-boundary.json');writeFileSync(form,JSON.stringify({...source,movementEdges:edges}));
 }
 labels=custom?JSON.parse(readFileSync(form,'utf8')):null;
 opponent=labels?.opponent??(quarry?'Slate Construct':'Scrap Sentinel');
 destination=labels?.returnSite??(quarry?'Quarry Office':'Warden’s Shelter');
 returned=labels?.outcome??(quarry?'Bell returned':'Lantern returned');
 create(first,'Rowan','fighter');create(second,'Briar','rogue');
 const scenario=custom?'--encounter':quarry?'quarry':'waypost';
 if(authored){
  const cli=fileURLToPath(new URL('./prepare-party.mjs',import.meta.url));
  const args=[path,first,second,scenario,form];
  const before=readdirSync(dir);
  const source=[first,second,form].map(file=>readFileSync(file));
  const run=(...command)=>execFileSync(process.execPath,[cli,...command],{encoding:'utf8'});
  assert.match(run('--check',...args),/Ready to create The Orchard Lantern with two reviewed PCs\. Nothing was saved/);
  assert.deepEqual(readdirSync(dir),before);
  assert.deepEqual([first,second,form].map(file=>readFileSync(file)),source);
  assert.match(run(...args),/Created The Orchard Lantern/);
 }
 const state=authored?read():prepareParty(path,first,second,scenario,custom?form:undefined);
 const seatSetup=execFileSync(process.execPath,[fileURLToPath(new URL('./local-cli.mjs',import.meta.url)),'--generate-seats',path,credentialsPath],{encoding:'utf8',timeout:5000});
 assert.match(seatSetup,/No table started/);
 credentials=readFileSync(credentialsPath,'utf8');
 ({gmToken,seats,tableId}=JSON.parse(credentials));
 [one,two]=seats.map(seat=>seat.token);
 for(const token of [gmToken,one,two])assert(!seatSetup.includes(token));
 assert.equal(state.maps.waypost.width,(quarry||custom)?10:9);
 assert.deepEqual(state.map.difficult,expectedRough);
 assert.deepEqual(state.maps.waypost.difficult,state.map.difficult);
 assert.deepEqual(state.maps.warden.difficult,[]);
 assert.deepEqual(state.maps.waypost.walls,expectedWalls);
 assert.deepEqual(state.maps.warden.walls,[]);
 if(custom){assert.equal(state.actors.sentinel.hp,labels.hp);assert.equal(state.actors.sentinel.ac,labels.ac);}
 if(boundaryCover){
  const e=engine(()=>{throw Error('Cover queries must not roll');},{localPlayerSeats:true});
  for(const [a,b] of [[{x:3,y:5},{x:3,y:4}],[{x:2,y:5},{x:6,y:5}]]){
   assert.equal(e.coverBetween(state,a,b).total,true);
   assert.equal(e.coverBetween(state,b,a).total,true);
  }
  for(const [a,b,total] of [
   [{x:4,y:5},{x:3,y:4},true], // Both sides of a shared corner are walled.
   [{x:2,y:5},{x:3,y:4},false], // One touching endpoint is not total cover.
   [{x:5,y:5},{x:3,y:4},true], // The off-axis ray crosses an edge interior.
   [{x:2,y:6},{x:6,y:6},false], // Parallel to the walls.
  ]){
   for(const [from,to] of [[a,b],[b,a]]){
    assert.equal(e.coverBetween(state,from,to).total,total);
    assert.equal(e.coverBetween(state,from,to).visible,!total);
   }
  }
 }
 state.world.rumours.push({name:'SECRET_TABLE_RUMOUR'});
 state.maps.waypost.features.push({id:'hidden-waypost-chest',kind:'chest',x:0,y:0,label:'SECRET_WAYPOST_CHEST',hidden:true});
 writeFileSync(path,JSON.stringify(state));
 await restart();
 let [gm,p1,p2]=await Promise.all([joinSeat(gmToken,false,'Game Master'),joinSeat(one,true,'Rowan'),joinSeat(two,true,'Briar')]);
 for(const [p,own,other] of [[p1,'Rowan','Briar'],[p2,'Briar','Rowan']]){
  const markers=p.locator('#map-tokens');
  await markers.getByText(own+' (you)',{exact:false}).waitFor();
  assert(!(await markers.innerText()).includes(other));
  assert(!(await markers.innerText()).includes(opponent));
  assert.equal(await markers.locator('li').count(),1);
  assert(await p.locator('#seat').evaluate(elem=>elem===document.activeElement));
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 }
 await gm.locator('#map-tokens').getByText(opponent,{exact:false}).waitFor();
 for(const id of ['pc','pc-two','sentinel'])await gm.locator('#participants input[value="'+id+'"]').check();
 await click(gm,'Start encounter');
 await p2.getByText('Round 1 · Your turn',{exact:true}).waitFor();
 const act=async(token,body)=>fetch(url+'/act',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
 const hidden=read();
 for(const p of [p1,p2]){
  assert.equal(await p.locator('#map-tokens li').count(),1);
  assert.equal(await p.locator('#table-notice').innerText(),'');
  assert.equal(await p.getByRole('button',{name:'Reveal '+opponent+' to players'}).count(),0);
 }
 const reveal={type:'reveal-sentinel',id:'revealer-check',expectedRevision:hidden.revision};
 assert.equal((await act(two,reveal)).status,403);
 assert.equal((await act(gmToken,{...reveal,expectedRevision:hidden.revision-1})).status,409);
 assert.equal(read().revision,hidden.revision);
 await gm.getByRole('button',{name:'Reveal '+opponent+' to players',exact:true}).press('Enter');
 for(const p of [p1,p2]){
  await p.locator('#table-notice').getByText('The GM revealed '+opponent+' on the map.').waitFor();
  await p.locator('#map-tokens').getByText(opponent,{exact:false}).waitFor();
 }
 const shared=read();assert.equal(shared.revision,hidden.revision+1);
 assert.deepEqual(shared.combat,hidden.combat);
 assert.equal((await act(gmToken,{...reveal,expectedRevision:shared.revision})).status,409);
 assert.equal(read().revision,shared.revision);
 await p2.locator('#map-tokens').getByText(opponent,{exact:false}).waitFor();
 if(edges&&!mixed){
  const initial=read(),request={type:'set-movement-opening',id:'wall-open-check',expectedRevision:initial.revision,x:4,y:5,axis:'east',open:true};
  async function assertWallOverlay(state){
   const edge=gm.locator('#grid line.gm-edge.is-'+state+'[x1="5"][y1="5"][x2="5"][y2="6"]');
   await edge.waitFor({state:'attached'}); // Vertical SVG lines have a zero-width geometric box.
   const style=await edge.evaluate(node=>{
    const s=getComputedStyle(node);
    return {stroke:s.stroke,width:parseFloat(s.strokeWidth),dashes:s.strokeDasharray};
   });
   assert.equal(style.stroke,state==='open'?'rgb(134, 230, 176)':'rgb(227, 232, 237)');
   assert(style.width>0);
   assert.equal(style.dashes==='none',state==='closed');
  }
  await assertWallOverlay('closed');
  await gm.getByRole('list',{name:'GM terrain and walls'}).getByText('Closed wall at column 5, row 6, right edge',{exact:true}).waitFor();
  for(const player of [p1,p2]){
   assert.equal(await player.locator('#grid .gm-edge, #map-terrain li').count(),0);
  }
  const label=' wall at column 5, row 6, right edge';
  const e=engine(()=>{throw Error('A sight check must not roll');},{localPlayerSeats:true});
  const cover=s=>e.coverBetween(s,{x:4,y:5},{x:5,y:5});
  assert.equal(cover(initial).total,true);
  assert.equal(cover(initial).visible,false);
  assert.equal(await p1.getByRole('button',{name:'Open'+label,exact:true}).count(),0);
  assert.equal(await p2.getByRole('button',{name:'Open'+label,exact:true}).count(),0);
  assert.equal((await act(two,request)).status,403);
  assert.equal((await act(gmToken,{...request,expectedRevision:initial.revision-1})).status,409);
  assert.equal((await act(gmToken,{...request,x:1,y:1})).status,409);
  assert.equal(read().revision,initial.revision);
  await gm.getByRole('button',{name:'Open'+label,exact:true}).press('Enter');
  await gm.getByRole('button',{name:'Close'+label,exact:true}).waitFor();
  await p2.getByRole('button',{name:'Move east',exact:true}).waitFor();
  await assertWallOverlay('open');
  await gm.getByRole('list',{name:'GM terrain and walls'}).getByText('Open passage at column 5, row 6, right edge',{exact:true}).waitFor();
  const opened=read();
  assert.deepEqual(opened.maps.waypost.movementOpening,{x:4,y:5,axis:'east'});
  assert.deepEqual(opened.combat,initial.combat);
  assert.equal(cover(opened).total,false);
  assert.equal(cover(opened).visible,true);
  const replay=opened.events.at(-1).id.slice('table-gm-'.length);
  assert.equal((await act(gmToken,{...request,id:replay,expectedRevision:opened.revision})).status,409);
  assert.equal(read().revision,opened.revision);
  await close();await restart();
  [gm,p1,p2]=await Promise.all([joinSeat(gmToken,false,'Game Master'),joinSeat(one,true,'Rowan'),joinSeat(two,true,'Briar')]);
  await p2.getByRole('button',{name:'Move east',exact:true}).waitFor();
  await assertWallOverlay('open');
  await gm.getByRole('button',{name:'Close'+label,exact:true}).press('Enter');
  await gm.getByRole('button',{name:'Open'+label,exact:true}).waitFor();
  await p2.getByRole('button',{name:'Move east',exact:true}).waitFor({state:'hidden'});
  await assertWallOverlay('closed');
  assert.equal(read().maps.waypost.movementOpening,undefined);
  assert.deepEqual(read().combat,initial.combat);
  assert.equal(cover(read()).total,true);
  assert.equal(cover(read()).visible,false);
  console.log('GM wall opening passed: both roles, stale/replayed actions, sight, movement, and cold restore.');
 }
 const current=read(),startPos=current.actors['pc-two'].pos;
 const request={id:'browser-move-check',type:'step',actor:'pc-two',direction:'west',expectedRevision:current.revision};
 assert(await p2.getByRole('button',{name:'Move west',exact:true}).isHidden(),'occupied square unavailable');
 assert(await p1.getByRole('button',{name:/^Move /}).count()===0,'waiting seat has no movement controls');
 assert.equal((await act(two,request)).status,409);
 assert.equal((await act(one,{...request,actor:'pc',direction:'south'})).status,409);
 assert.equal(read().revision,current.revision);
 if(mixed||edges){
  assert(await p2.getByRole('button',{name:'Move east',exact:true}).isHidden(),'authored obstacle blocks east');
  assert.equal((await act(two,{...request,direction:'east'})).status,409);
  assert.equal(read().revision,current.revision);
  assert.equal(read().combat.economy.move,current.combat.economy.move);
 }
 const mapSteps=p=>p.locator('#grid [data-step]');
 assert.equal(await mapSteps(p1).count(),0,'waiting player has no map movement marks');
 assert.equal(await mapSteps(gm).count(),0,'GM has no player movement marks');
 const steps=await mapSteps(p2).evaluateAll(nodes=>nodes.map(n=>n.dataset.step).sort());
 const controls=await p2.getByRole('button',{name:/^Move /}).allTextContents();
 assert.deepEqual(steps,controls.map(s=>s.slice(5)).sort());
 assert(!steps.includes('west')&&steps.includes('north'));
 if(mixed||edges)assert(!steps.includes('east'));
 await p2.locator('#grid [data-step="north"] rect').tap();
 await p2.getByText('Action saved.',{exact:true}).waitFor();
 const moved=read(),movedPos={x:startPos.x,y:startPos.y-1};
 assert.deepEqual(moved.actors['pc-two'].pos,movedPos);
 assert.equal(moved.combat.economy.move,current.combat.economy.move-(authored?10:5));
 assert.equal(moved.combat.economy.action,current.combat.economy.action);
 const stale=await act(two,{...request,direction:'south'});
 assert.equal(stale.status,409);
 assert.equal(read().revision,moved.revision);
 await gm.locator('#map-tokens').getByText('Briar · Column '+(movedPos.x+1)+', row '+(movedPos.y+1),{exact:true}).waitFor();
 assert(!(await p1.locator('#map-tokens').innerText()).includes('Briar'));
 await close();await restart();
 [gm,p1,p2]=await Promise.all([joinSeat(gmToken,false,'Game Master'),joinSeat(one,true,'Rowan'),joinSeat(two,true,'Briar')]);
 await p2.locator('#map-tokens').getByText('Briar (you) · Column '+(movedPos.x+1)+', row '+(movedPos.y+1),{exact:true}).waitFor();
 await p2.getByText('Campaign revision '+moved.revision,{exact:true}).waitFor();
 if(expectedRough.length){
  assert.equal(await gm.locator('#grid .gm-terrain-rough').count(),expectedRough.length);
  assert.equal(await gm.locator('#grid .gm-terrain-wall').count(),expectedWalls.length);
  for(const player of [p1,p2])assert.equal(await player.locator('#grid [class^="gm-terrain-"], #map-terrain li').count(),0);
 }
 assert.deepEqual(read().maps.waypost.difficult,expectedRough);
 assert.deepEqual(read().maps.waypost.walls,expectedWalls);
 assert.deepEqual(read().maps.waypost.movementEdges,edges);
 assert.equal(await p2.locator('#grid [data-step="north"] rect').getAttribute('y'),String(movedPos.y-1+.07));
 if(edges)assert(await p2.getByRole('button',{name:'Move east',exact:true}).isVisible(),'east is open from the square north of the boundary');
 await p2.locator('#table-notice').getByText('The GM revealed '+opponent+' on the map.').waitFor();
 assert.match(await p2.locator('#economy').innerText(),new RegExp('Move: '+moved.combat.economy.move+' ft'));
 const dodge=p2.getByRole('button',{name:'Dodge',exact:true});
 assert((await dodge.boundingBox()).y+44<=740,'player’s primary action fits the phone viewport');
 await dodge.focus();
 await p2.waitForTimeout(800);
 assert(await dodge.evaluate(elem=>elem===document.activeElement));
 await dodge.press('Enter');
 await p2.getByText('Action saved.',{exact:true}).waitFor();
 assert(await p2.locator('#action-title').evaluate(elem=>elem===document.activeElement));
 assert.match(await p2.locator('#economy').innerText(),/Action: spent/);
 await p2.getByRole('button',{name:'End turn',exact:true}).press('Enter');
 if(boundaryCover){
  await p1.getByText(/Your turn/).waitFor();
  async function assertDenied(){
   const before=readFileSync(path,'utf8');
   // A totally covered target must no longer offer an attack control.
   // Still submit the same illegal action from this browser's authenticated
   // seat to verify that the server cannot be bypassed by a forged request.
   assert.equal(await p1.getByRole('button',{name:'Attack '+opponent,exact:true}).count(),0);
   const denial=await p1.evaluate(async({credential,expectedRevision})=>{
    const response=await fetch('/act',{method:'POST',headers:{Authorization:'Bearer '+credential,'Content-Type':'application/json'},
     body:JSON.stringify({type:'attack',actor:'pc',target:'sentinel',id:crypto.randomUUID(),expectedRevision})});
    return {status:response.status,body:await response.json()};
   },{credential:one,expectedRevision:read().revision});
   assert.equal(denial.status,409);
   assert.deepEqual(denial.body,{error:'That attack is unavailable.'});
   assert.equal(readFileSync(path,'utf8'),before,'blocked attack neither spends an action nor writes the save');
  }
  async function step(direction){
   await click(p1,'Move '+direction);
   await p1.getByText('Action saved.',{exact:true}).waitFor();
   assert.equal(read().combat.economy.action,true);
  }
  await assertDenied(); // Straight across the wall.
  await step('east');   // Now diagonal from the revealed opponent.
  await assertDenied();
  const before=readFileSync(path,'utf8');
  await close();await restart();
  [gm,p1,p2]=await Promise.all([joinSeat(gmToken,false,'Game Master'),joinSeat(one,true,'Rowan'),joinSeat(two,true,'Briar')]);
  await p1.getByText(/Your turn/).waitFor();
  await assertDenied();
  assert.equal(readFileSync(path,'utf8'),before,'diagonal wall occlusion survives a cold reload');
  // Capture a real poll before the click, but deliver its old snapshot last.
  let entered, release, delivered, processed, seen=0;
  const held=new Promise(resolve=>{entered=resolve;});
  const gate=new Promise(resolve=>{release=resolve;});
  const responseSent=new Promise(resolve=>{delivered=resolve;});
  const laterPoll=new Promise(resolve=>{processed=resolve;});
  const poll=async route=>{
   const ordinal=++seen;
   if(ordinal===1){
    const snapshot=await route.fetch();
    entered(await snapshot.json());
    await gate;
    await route.fulfill({response:snapshot});
    delivered();
   }else{
    await route.continue();
    if(ordinal===2)processed();
   }
  };
  await p1.route(url+'/view',poll);
  try{
   const oldRevision=read().revision;
   const oldSnapshot=await held;
   assert.equal(oldSnapshot.revision,oldRevision);
   await p1.evaluate(()=>{
    const revision=document.querySelector('#revision');
    window.observedSeatRevisions=[];
    new MutationObserver(()=>window.observedSeatRevisions.push(revision.textContent))
     .observe(revision,{childList:true,characterData:true,subtree:true});
   });
   const post=p1.waitForResponse(r=>r.url()===url+'/act'&&r.request().method()==='POST',{timeout:3500});
   await click(p1,'Move west');
   assert.equal((await post).status(),200,'movement must not wait for read-only refresh');
   await p1.getByText('Action saved.',{exact:true}).waitFor();
   assert.equal(read().revision,oldRevision+1);
   assert.equal(read().combat.economy.action,true);
   release();
   await responseSent;
   await laterPoll;
   const observed=await p1.evaluate(()=>window.observedSeatRevisions);
   assert(observed.length>0 && observed.every(text=>text==='Campaign revision '+(oldRevision+1)),
    'late poll must not repaint the older revision');
   assert.equal(read().revision,oldRevision+1,'no duplicate movement');
  }finally{
   release();
   if(seen)await responseSent;
   await p1.unroute(url+'/view',poll);
  }
  console.log('Delayed refresh passed: one move saved, stale view discarded.');
  await step('west'); // A glance past a single endpoint is clear.
 }
 await click(p1,'Attack '+opponent);
 if(boundaryCover){
  await p1.getByText(/: Critical hit, \d+ damage\. Roll total \d+\./).waitFor();
  assert.equal(read().actors.sentinel.hp,0,'the diagonal attack succeeds from around the edge');
 }
 await click(gm,'Record victory');
 await click(gm,labels?.travel??(quarry?"Return to the quarry office":"Return to the warden"));
 await p1.locator('#scene').filter({hasText:destination}).waitFor();
 await p2.locator('#scene').filter({hasText:destination}).waitFor();
 await click(gm,labels?.report??(quarry?"Hand over the bell":"Hand over the lantern"));
 await click(gm,'Save completed session');
 await p2.locator('#scene').filter({hasText:returned+' · Session saved'}).waitFor();
 const saved=read(),rev=saved.revision;
 assert.equal(saved.activeMap,'warden');assert.equal(saved.actors.sentinel.hp,0);
 for(const id of ['pc','pc-two'])assert.equal(saved.actors[id].mapId,'warden');
 assert.notDeepEqual(saved.actors.pc.pos,saved.actors['pc-two'].pos);
 assert.equal(saved.quests.lantern.status,'completed');
 assert.equal(saved.events.at(-1).details.checkpoint.encounter,'victory');
 await close();await restart();
 [gm,p1,p2]=await Promise.all([joinSeat(gmToken,false,'Game Master'),joinSeat(one,true,'Rowan'),joinSeat(two,true,'Briar')]);
 for(const p of [gm,p1,p2])await p.getByText('Campaign revision '+rev,{exact:true}).waitFor();
 for(const [p,forbidden] of [[p1,'Briar'],[p2,'Rowan']]){
  await p.locator('#scene').filter({hasText:'Session saved'}).waitFor();
  assert(!(await p.locator('main').innerText()).includes(forbidden));
  assert(await p.getByRole('button',{name:'Save completed session'}).isHidden());
  assert(!(await p.locator('#map-tokens').innerText()).includes(opponent));
  assert.equal(await p.locator('#map-tokens li').count(),1);
 }
 assert(received.length>=12);
 for(const value of received){
  assert.doesNotMatch(JSON.stringify(value),/SECRET_|world|events|maps|inventory|ruleReference|terrain|walls|movementEdges|movementOpening|discovered/i);
  for(const marker of value.board?.tokens??[]){
   assert.deepEqual(Object.keys(marker).sort(),['kind','name','x','y']);
   assert(marker.kind==='self'?marker.name===value.self.name:marker.kind==='opponent'&&marker.name===opponent);
  }
 }
 assert.deepEqual(errors,[]);
 console.log('Browser '+(custom?"Custom":quarry?"Quarry":"Waypost")+' complete: two reviewed PCs and a GM, keyboard movement and cold turn resume, real attack and victory, shared travel and session checkpoint, cold restart with scoped roles.');
}finally{await close();rmSync(dir,{recursive:true,force:true});}
