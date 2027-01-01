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
const dir=mkdtempSync(join(tmpdir(),'player-posture-')),path=join(dir,'table.json');
const secret=()=>randomBytes(32).toString('hex'),gm=secret(),one=secret(),two=secret();
const seats=[{actor:'pc',token:one},{actor:'pc-two',token:two}];let rolls=0;
const nextRolls=[];const e=engine(()=>{rolls++;return nextRolls.length?nextRolls.shift():.75},{localPlayerSeats:true});
let table,browser,url,tableId,pages;
async function open(){table=createLocalHumanTable({path,tableId,gmToken:gm,seats,e});table.listen();await once(table.server,'listening');url='http://127.0.0.1:'+table.server.address().port;}
async function close(){if(table){const ended=once(table.server,'close');table.server.close();await ended;table=null;}}
async function call(token,cmd){const r=await fetch(url+(cmd?'/act':'/view'),{method:cmd?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(cmd?{body:JSON.stringify(cmd)}:{})});return[r.status,await r.json()];}
const act=(token,rev,id,type,actor,extra={})=>call(token,{expectedRevision:rev,id,type,actor,...extra});
async function ok(...args){const [status,view]=await act(...args);assert.equal(status,200,JSON.stringify(view));return view;}
const state=()=>JSON.parse(readFileSync(path,'utf8'));
async function joinSeats(){return Promise.all([gm,one,two].map(async token=>{const c=await browser.newContext({viewport:{width:390,height:740},isMobile:true,hasTouch:true});const p=await c.newPage();await p.goto(url);await p.locator('#credential').fill(token);await p.getByRole('button',{name:'Join table'}).click();await p.locator('#table').waitFor();return p;}));}
const btn=(p,name)=>p.getByRole('button',{name,exact:true});


try{
 const a=join(dir,'a.json'),b=join(dir,'b.json');create(a,'Rook','fighter');create(b,'Wren','rogue');
 const initial=prepareParty(path,a,b);tableId=initial.localTableId;const pc=initial.actors.pc,ally=initial.actors['pc-two'],enemy=initial.actors.sentinel;
 pc.initiativeModifier=10;ally.initiativeModifier=5;enemy.initiativeModifier=0;
 pc.pos={x:2,y:4};ally.pos={x:4,y:5};enemy.pos={x:3,y:4};enemy.hp=enemy.maxHp=50;enemy.ac=10;enemy.speed=30;
 initial.maps.waypost.difficult=[{x:2,y:6}];initial.map.difficult=[{x:2,y:6}];
 writeSave(path,initial);await open();
 await ok(gm,initial.revision,'start','start',undefined,{participants:['pc','pc-two','sentinel'],revealSentinel:true});
 let s=state(),seq=0;
 assert.deepEqual(s.combat.order,['pc','pc-two','sentinel']);
 const sync=(p,rev)=>p.locator('#revision').filter({hasText:'Campaign revision '+rev}).waitFor();
 if(process.env.DMGPT_POSTURE_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  assert.equal(await btn(pages[0],'Drop prone').count(),0);assert.equal(await btn(pages[2],'Drop prone').count(),0);assert(await pages[1].evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 assert((await call(one))[1].combat.dropProne);assert(!('dropProne' in (await call(two))[1].combat));
 let before=readFileSync(path),count=rolls;
 for(const [token,rev,id,actor,extra,status] of [
 [two,s.revision,'spoof','pc',{},403],[gm,s.revision,'gm-spoof','pc',{},403],
 [one,s.revision-1,'stale','pc',{},409],[two,s.revision,'wrong-turn','pc-two',{},409],
 [one,s.revision,'forge','pc',{target:'sentinel'},400]
 ])assert.equal((await act(token,rev,id,'drop-prone',actor,extra))[0],status,id);
 for(const change of [x=>x.actors.pc.conditions=['restrained'],x=>x.actors.pc.conditions=['incapacitated','restrained'],x=>x.actors.pc.hp=0,x=>x.actors.pc.conditionImmunities=['prone']]){
  const x=structuredClone(s);change(x);assert(!e.localPostureState(x,'pc').dropProne);
 }
 const incapacitated=structuredClone(s);incapacitated.actors.pc.conditions=['incapacitated'];assert(e.localPostureState(incapacitated,'pc').dropProne);
 const noMovement=structuredClone(s);noMovement.combat.economy.move=0;noMovement.combat.economy.action=false;assert(e.localPostureState(noMovement,'pc').dropProne);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 async function perform(token,id,type,label,extra={},feedback=null){
  s=state();const prior=rolls;
  if(browser){const p=pages[token===gm?0:token===one?1:2];await sync(p,s.revision);await btn(p,label).click();await sync(p,s.revision+1);if(feedback)await p.getByText(feedback,{exact:true}).waitFor();}
  else await ok(token,s.revision,'posture-'+(++seq),type,id,extra);
  s=state();assert.equal(rolls,prior);
 }
 const budget=pc.speed,oldEconomy=structuredClone(s.combat.economy);
 await perform(one,'pc','drop-prone','Drop prone',{},'Dropped prone. No action or movement spent.');
 assert.deepEqual(s.combat.economy,oldEconomy);assert(s.actors.pc.conditions.includes('prone'));assert(!((await call(one))[1].combat.dropProne));
 assert(!JSON.stringify((await call(two))[1]).includes('prone'));
 before=readFileSync(path);assert.equal((await act(one,s.revision,'repeat','drop-prone','pc'))[0],409);assert.deepEqual(readFileSync(path),before);
 // The existing authoritative weapon attack now actually uses disadvantage.
 const v=(await call(one))[1],choice=v.combat.attacks.find(t=>t.attackName.toLowerCase().includes('sword'))??v.combat.attacks[0];assert(choice);
 const label=choice.attackId||v.combat.attacks.length>1?choice.attackName+' → '+choice.targetName:'Attack '+choice.targetName;
 count=rolls;nextRolls.push(.99,0);
 if(browser){await sync(pages[1],s.revision);await btn(pages[1],label).click();await sync(pages[1],s.revision+1);await pages[1].getByText(/Miss\. Roll total/).waitFor();}
 else await ok(one,s.revision,'prone-attack','attack','pc',{target:choice.target,...(choice.attackId?{attackId:choice.attackId}:{})});
 s=state();assert.deepEqual(s.events.at(-1).details.dice,[20,1]);assert.equal(s.events.at(-1).details.mode,-1);assert.equal(rolls,count+2);assert(!s.combat.economy.action);
 await perform(one,'pc','step','Crawl south',{direction:'south'});assert.deepEqual(s.actors.pc.pos,{x:2,y:5});assert.equal(s.combat.economy.move,budget-10);
 // Crawl out of reach onto rough ground. The existing reaction must
 // resolve first; no movement is spent until the authoritative continuation.
 await perform(one,'pc','step','Crawl south',{direction:'south'});
 assert.equal(s.combat.pending.type,'opportunity');assert.equal(s.combat.pending.reactors[0],'sentinel');assert.deepEqual(s.actors.pc.pos,{x:2,y:5});assert.equal(s.combat.economy.move,budget-10);
 assert(!e.localPostureState(s,'pc').dropProne);
 before=readFileSync(path);assert.equal((await act(one,s.revision,'pending-drop','drop-prone','pc'))[0],409);assert.deepEqual(readFileSync(path),before);
 await perform(gm,'sentinel','decline-reaction','Decline reaction');assert.deepEqual(s.actors.pc.pos,{x:2,y:6});assert.equal(s.combat.economy.move,budget-25);
 assert(!('standCost' in (await call(one))[1].combat.recovery));
 const privateOne=(await call(one))[1],privateTwo=(await call(two))[1];await close();await open();assert.deepEqual((await call(one))[1],privateOne);assert.deepEqual((await call(two))[1],privateTwo);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[1].locator('#scene').filter({hasText:'prone'}).waitFor();assert.equal(await pages[1].getByRole('button',{name:/Stand \(/}).count(),0);}
 await perform(one,'pc','end-turn','End turn');await perform(two,'pc-two','end-turn','End turn');
 // The human GM can voluntarily change only the current non-player actor.
 assert((await call(gm))[1].gmPosture.dropProne);
 await perform(gm,'sentinel','drop-prone','Drop prone',{},'Dropped prone. No action or movement spent.');
 assert(s.actors.sentinel.conditions.includes('prone'));assert.equal(s.combat.economy.move,30);
 assert(!JSON.stringify((await call(two))[1]).includes('prone'));
 await perform(gm,'sentinel','step','Crawl east',{direction:'east'});assert.deepEqual(s.actors.sentinel.pos,{x:4,y:4});assert.equal(s.combat.economy.move,20);
 await perform(gm,'sentinel','stand','Stand (15 ft)',{},'Stood up. Remaining movement: 5 ft.');assert(!s.actors.sentinel.conditions.includes('prone'));assert.equal(s.combat.economy.move,5);
 await perform(gm,'sentinel','end-turn','End turn');assert(s.actors.pc.conditions.includes('prone'));assert.equal(s.combat.economy.move,budget);
 await perform(one,'pc','stand','Stand ('+Math.floor(budget/2)+' ft)',{},'Stood up. Remaining movement: '+(budget-Math.floor(budget/2))+' ft.');
 assert(!s.actors.pc.conditions.includes('prone'));
 await perform(one,'pc','dash','Dash',{},'Dash saved. Remaining movement: '+(budget+budget-Math.floor(budget/2))+' ft.');assert(!s.combat.economy.action);
 const afterDash=structuredClone(s.combat.economy);await perform(one,'pc','drop-prone','Drop prone',{},'Dropped prone. No action or movement spent.');
 assert.deepEqual(s.combat.economy,afterDash);assert(s.actors.pc.conditions.includes('prone'));
 const final=(await call(one))[1];await close();await open();assert.deepEqual((await call(one))[1],final);
 console.log('PASS reviewed posture: player and GM voluntary prone, zero action/move, actual attack disadvantage, crawl 10/15 ft, real opportunity pause/decline, stand cost and eligibility, cross-seat guards and cold recovery'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
