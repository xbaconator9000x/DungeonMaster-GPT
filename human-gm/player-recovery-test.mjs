import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {engine} from '../engine.mjs';
import {create} from './reviewed-pc-test-fixture.mjs';
import {prepareParty} from './prepare-party.mjs';
import {createLocalHumanTable} from './local-table.mjs';
import {writeSave} from '../save-store.mjs';
const dir=mkdtempSync(join(tmpdir(),'recovery-test-')),path=join(dir,'table.json');
const secret=()=>randomBytes(32).toString('hex'),gm=secret(),one=secret(),two=secret();
const seats=[{actor:'pc',token:one},{actor:'pc-two',token:two}];
let rolls=0;const e=engine(()=>{rolls++;return .25},{localPlayerSeats:true});
let table,browser,url,tableId,pages;
async function open(){
 table=createLocalHumanTable({path,tableId,gmToken:gm,seats,e});
 table.listen();await once(table.server,'listening');url='http://127.0.0.1:'+table.server.address().port;
}
async function close(){if(table){const closed=once(table.server,'close');table.server.close();await closed;table=null;}}
async function call(token,cmd){
 const r=await fetch(url+(cmd?'/act':'/view'),{method:cmd?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(cmd?{body:JSON.stringify(cmd)}:{})});return [r.status,await r.json()];
}
const act=(token,rev,id,type,actor,extra={})=>call(token,{expectedRevision:rev,id,type,actor,...extra});
async function ok(...args){const [status,view]=await act(...args);assert.equal(status,200,JSON.stringify(view));return view;}
const saved=()=>JSON.parse(readFileSync(path,'utf8'));
async function joinSeats(){
 return Promise.all([gm,one,two].map(async token=>{const c=await browser.newContext({viewport:{width:390,height:740},isMobile:true,hasTouch:true});const p=await c.newPage();await p.goto(url);await p.locator('#credential').fill(token);await p.getByRole('button',{name:'Join table'}).click();await p.locator('#table').waitFor();return p;}));
}
const btn=(p,name)=>p.getByRole('button',{name,exact:true});
try{
 const first=join(dir,'first.json'),second=join(dir,'second.json');
 create(first,'Rook','fighter');create(second,'Wren','rogue');
 const initial=prepareParty(path,first,second);tableId=initial.localTableId;
 const a=initial.actors.pc; a.initiativeModifier=10;a.hp=1;a.conditions.push('prone');
 a.inventory.push({id:'healing-potion',qty:1});
 writeSave(path,initial);await open();
 const g=await ok(gm,initial.revision,'start','start',null,{participants:['pc','pc-two','sentinel'],revealSentinel:true});
 assert.equal(g.state.combat.order[0],'pc');
 const [,v]=await call(one),cost=Math.floor(a.speed/2),before=readFileSync(path),count=rolls;
 assert.deepEqual(v.combat.recovery,{standCost:cost,secondWind:a.resources.secondWind.current,healingPotions:1});
 assert(!('recovery' in (await call(two))[1].combat));assert(!('state' in v));
 await call(one);assert.equal(rolls,count);
 for(const [token,rev,id,type,actor,status] of [
 [two,g.revision,'spoof','second-wind','pc',403],[gm,g.revision,'gm','healing-potion','pc',403],
 [one,g.revision-1,'stale','stand','pc',409],[two,g.revision,'early','healing-potion','pc-two',409]
 ])assert.equal((await act(token,rev,id,type,actor))[0],status);
 assert.deepEqual(readFileSync(path),before);
 if(process.env.DMGPT_RECOVERY_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  for(const p of [pages[0],pages[2]])assert.equal(await p.getByRole('button',{name:/Stand \(|Second Wind \(|Drink healing potion/}).count(),0);
  await btn(pages[1],'Stand ('+cost+' ft)').click();
  await pages[1].getByText('Stood up. Remaining movement: '+(v.combat.movement-cost)+' ft.',{exact:true}).waitFor();
 }else await ok(one,g.revision,'stand','stand','pc');
 const [,standing]=await call(one);
 assert(!standing.self.conditions.includes('prone'));assert.equal(standing.combat.movement,v.combat.movement-cost);
 assert.equal(standing.combat.action,true);assert.equal(standing.combat.bonus,true);assert.equal(rolls,count);
 assert(!('standCost' in standing.combat.recovery));
 assert.equal((await act(one,standing.revision,'repeat-stand','stand','pc'))[0],409);
 if(browser){
  await btn(pages[1],'Second Wind ('+standing.combat.recovery.secondWind+' left)').click();
  await pages[1].getByText(/Recovered \d+ HP/).waitFor();
 }else await ok(one,standing.revision,'wind','second-wind','pc');
 const [,healed]=await call(one);
 assert.equal(healed.self.hp,1+3+1);assert.equal(healed.combat.bonus,false);assert.equal(healed.combat.action,true);
 assert.equal(saved().actors.pc.resources.secondWind.current,a.resources.secondWind.current-1);assert.deepEqual(healed.combat.recovery,{});
 assert.equal(rolls,count+1);
 const after=readFileSync(path);
 assert.equal((await act(one,healed.revision,'spent','healing-potion','pc'))[0],409);assert.deepEqual(readFileSync(path),after);
 // Server cold restart preserves completed healing and spent bonus action.
 await close();await open();assert.deepEqual((await call(one))[1],healed);
 for(let i=0;i<3;i++){const s=saved(),id=s.combat.order[s.combat.index];await ok(id==='pc'?one:id==='pc-two'?two:gm,s.revision,'end-'+i,'end-turn',id);}
 const [,ready]=await call(one);assert.equal(ready.combat.bonus,true);assert.equal(ready.combat.recovery.healingPotions,1);
 if(browser){
  for(const p of pages)await p.context().close();pages=await joinSeats();
  await btn(pages[1],'Drink healing potion (1 left)').click();await pages[1].getByText(/Recovered \d+ HP/).waitFor();
 }else await ok(one,ready.revision,'potion','healing-potion','pc');
 const [,final]=await call(one);
 assert.equal(final.self.hp,Math.min(a.maxHp,ready.self.hp+6));assert.equal(saved().actors.pc.inventory.find(i=>i.id==='healing-potion').qty,0);
 assert.equal(final.combat.bonus,false);assert.equal(final.combat.action,true);assert.equal(rolls,count+3);
 assert.equal(saved().actors['pc-two'].hp,initial.actors['pc-two'].hp);
 await close();await open();assert.deepEqual((await call(one))[1],final);
 console.log('PASS player recovery: Stand spends movement, Second Wind and potion spend bonus action and exact resources, private previews and cold reconnect'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
