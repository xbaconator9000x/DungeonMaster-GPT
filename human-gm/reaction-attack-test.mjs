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
const dir=mkdtempSync(join(tmpdir(),'reaction-attack-')),path=join(dir,'table.json');
const secret=()=>randomBytes(32).toString('hex'),gm=secret(),one=secret(),two=secret();
const seats=[{actor:'pc',token:one},{actor:'pc-two',token:two}];let rolls=0;
const e=engine(()=>{rolls++;return .75},{localPlayerSeats:true});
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
 const initial=prepareParty(path,a,b);tableId=initial.localTableId;
 initial.actors.sentinel.speed=30;initial.actors.sentinel.hp=initial.actors.sentinel.maxHp=20;initial.actors.sentinel.initiativeModifier=10;
 initial.actors.pc.initiativeModifier=5;initial.actors['pc-two'].pos={x:6,y:5};
 writeSave(path,initial);await open();
 const started=await ok(gm,initial.revision,'start','start',null,{participants:['pc','pc-two','sentinel']});
 assert.equal(started.state.combat.order[0],'sentinel');
 const hidden=await ok(gm,started.revision,'hidden-move','move','sentinel',{x:3,y:3});
 assert.equal(hidden.state.combat.pending.reactors[0],'pc');
 const [,hiddenView]=await call(one);assert.equal(hiddenView.combat.reaction,'opportunity');assert(!hiddenView.combat.opportunityAttack);
 assert(!JSON.stringify(hiddenView).includes('Scrap Sentinel'));
 const pre=readFileSync(path),beforeRolls=rolls;
 assert.equal((await act(one,hidden.revision,'hidden-attack','opportunity-attack','pc'))[0],403);
 assert.deepEqual(readFileSync(path),pre);assert.equal(rolls,beforeRolls);
 if(process.env.DMGPT_REACTION_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  assert.equal(await btn(pages[1],'Opportunity attack').count(),0);assert.equal(await btn(pages[2],'Opportunity attack').count(),0);
  await btn(pages[1],'Decline reaction').click();await pages[1].getByText('Action saved.',{exact:true}).waitFor();
 }else await ok(one,hidden.revision,'hidden-decline','decline-reaction','pc');
 assert.equal(state().combat.reactions.pc,true);assert.deepEqual(state().actors.sentinel.pos,{x:3,y:3});
 await ok(gm,state().revision,'reveal','reveal-sentinel',null);
 await ok(gm,state().revision,'return','move','sentinel',{x:3,y:4});
 const pending=await ok(gm,state().revision,'leave','move','sentinel',{x:3,y:3});assert.equal(pending.state.combat.pending.reactors[0],'pc');
 const [,view]=await call(one);assert.equal(view.combat.opportunityAttack,true);
 assert(!('opportunityAttack' in (await call(two))[1].combat));
 assert(!('reactionResult' in view));
 const held=readFileSync(path),random=rolls;
 for(const [token,rev,id,actor,extra,status] of [
 [two,view.revision,'other','pc',{},403],[gm,view.revision,'gm','pc',{},403],
 [one,view.revision-1,'stale','pc',{},409],[one,view.revision,'target','pc',{target:'pc-two'},400],[one,view.revision,'mode','pc',{mode:1},400]
 ])assert.equal((await act(token,rev,id,'opportunity-attack',actor,extra))[0],status);
 assert.deepEqual(readFileSync(path),held);assert.equal(rolls,random);
 await close();await open();assert.deepEqual((await call(one))[1],view);
 if(browser){
  for(const p of pages)await p.context().close();pages=await joinSeats();
  assert.equal(await btn(pages[0],'Opportunity attack').count(),0);assert.equal(await btn(pages[2],'Opportunity attack').count(),0);
  await btn(pages[1],'Opportunity attack').click();await pages[1].getByText(/Hit, \d+ damage\. Roll total/).waitFor();
 }else{
  const after=await ok(one,view.revision,'strike','opportunity-attack','pc');
  assert(after.reactionResult.hit);assert(!('targetHp' in after.reactionResult));assert(!('state' in after));
 }
 let s=state();assert.equal(s.combat.reactions.pc,false);assert.equal(s.combat.pending??null,null);assert.deepEqual(s.actors.sentinel.pos,{x:3,y:3});assert(s.actors.sentinel.hp<20);assert.equal(s.combat.economy.action,true);assert.equal(s.combat.economy.move,15);
 assert.equal((await act(one,s.revision,'second-strike','opportunity-attack','pc'))[0],409);
 await ok(gm,s.revision,'return-again','move','sentinel',{x:3,y:4});
 await ok(gm,state().revision,'end','end-turn','sentinel');assert.equal(state().combat.order[state().combat.index],'pc');
 const beforeHp=state().actors.pc.hp;
 await ok(one,state().revision,'leave-gm','step','pc',{direction:'south'});
 assert.equal(state().combat.pending.reactors[0],'sentinel');
 if(browser){
  await btn(pages[0],'Opportunity attack').waitFor();assert.equal(await btn(pages[2],'Opportunity attack').count(),0);
  await btn(pages[0],'Opportunity attack').click();await pages[0].getByText(/Hit, \d+ damage\. Roll total/).waitFor();
 }else await ok(gm,state().revision,'gm-strike','opportunity-attack','sentinel');
 s=state();assert.equal(s.combat.reactions.sentinel,false);assert.equal(s.combat.pending??null,null);assert.deepEqual(s.actors.pc.pos,{x:3,y:6});assert(s.actors.pc.hp<beforeHp);assert.equal(s.combat.economy.action,true);
 assert(!('reactionResult' in (await call(one))[1].combat));
 await close();await open();assert.deepEqual((await call(gm))[1].state,s);
 console.log('PASS opportunity actions: hidden opponent declined, revealed player attack and GM counterattack consume reaction and resume movement, role and stale refusal, cold reconnect'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
