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
const dir=mkdtempSync(join(tmpdir(),'gm-condition-')),path=join(dir,'table.json');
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
 pc.pos={x:2,y:4};ally.pos={x:3,y:5};enemy.pos={x:3,y:4};enemy.hp=enemy.maxHp=50;enemy.ac=10;enemy.attack={...enemy.attack,bonus:20,fixedDamage:2,mod:0};enemy.conditionImmunities=['prone'];
 writeSave(path,initial);await open();assert((await call(gm))[1].gmConditions.every(q=>['incapacitated','deafened'].includes(q.condition)));assert((await call(gm))[1].gmConditions.some(q=>q.actor==='pc'));
 await ok(gm,initial.revision,'start','start',undefined,{participants:['pc','pc-two','sentinel']});let s=state(),seq=0;
 assert.deepEqual(s.combat.order,['pc','pc-two','sentinel']);
 const sync=(p,rev)=>p.locator('#revision').filter({hasText:'Campaign revision '+rev}).waitFor();
 if(process.env.DMGPT_GM_CONDITION_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  assert.equal(await pages[1].locator('#gm-condition-form').isVisible(),false);assert.equal(await pages[2].locator('#gm-condition-choice option').count(),0);assert(await pages[0].evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 const reason='Synthetic GM toxin ruling - private';
 const gmForm=(await call(gm))[1];assert(gmForm.gmConditions.some(q=>q.actor==='sentinel'&&q.condition==='poisoned'));assert(!gmForm.gmConditions.some(q=>q.actor==='sentinel'&&q.condition==='prone'));assert(!('gmConditions' in (await call(one))[1]));
 let before=readFileSync(path),count=rolls;
 for(const [token,rev,id,actor,extra,status] of [
 [one,s.revision,'player-own','pc',{condition:'poisoned',change:'apply',reason},403],
 [two,s.revision,'player-spoof','pc',{condition:'poisoned',change:'apply',reason},403],
 [gm,s.revision-1,'stale','pc',{condition:'poisoned',change:'apply',reason},409],
 [gm,s.revision,'forge','pc',{condition:'poisoned',change:'apply',reason,roll:20},400],
 [gm,s.revision,'unsupported','pc',{condition:'frightened',change:'apply',reason},400],
 [gm,s.revision,'immune','sentinel',{condition:'prone',change:'apply',reason},409],
 [gm,s.revision,'missing','ghost',{condition:'poisoned',change:'apply',reason},409],
 [gm,s.revision,'blank','pc',{condition:'poisoned',change:'apply',reason:' '},400]
 ])assert.equal((await act(token,rev,id,'gm-condition',actor,extra))[0],status,id);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 async function ruling(actor,condition,change,why=reason){
  s=state();const old=structuredClone(s.combat.economy),prior=rolls;
  if(browser){await sync(pages[0],s.revision);await pages[0].locator('#gm-condition-choice').selectOption(JSON.stringify([actor,condition,change]));await pages[0].locator('#gm-condition-reason').fill(why);await btn(pages[0],'Record condition ruling').click();await sync(pages[0],s.revision+1);await pages[0].getByText('Condition ruling saved.',{exact:true}).waitFor();assert.equal(await pages[0].locator('#gm-condition-reason').inputValue(),'');}
  else await ok(gm,s.revision,'ruling-'+(++seq),'gm-condition',actor,{condition,change,reason:why});
  s=state();assert.equal(rolls,prior);assert.deepEqual(s.combat.economy,old);assert.equal(s.actors[actor].conditions.includes(condition),change==='apply');assert.equal(s.events.at(-1).command.reason,why);assert.equal(s.events.at(-1).command.dmApproved,true);
  for(const [token,id] of [[one,'pc'],[two,'pc-two']]){const v=(await call(token))[1];assert(!JSON.stringify(v).includes(why));assert(!('gmConditions' in v));assert.deepEqual(v.self.conditions,s.actors[id].conditions);}
 }
 await ruling('pc','poisoned','apply');await ruling('sentinel','poisoned','apply');await ruling('pc-two','prone','apply','Synthetic fall - private');
 let v1=(await call(one))[1],v2=(await call(two))[1];assert.deepEqual(v1.self.conditions,['poisoned']);assert.deepEqual(v2.self.conditions,['prone']);assert(!JSON.stringify(v1).includes(ally.name));assert(!JSON.stringify(v1).includes(enemy.name));
 before=readFileSync(path);count=rolls;
 assert.equal((await act(gm,s.revision,'duplicate-state','gm-condition','pc',{condition:'poisoned',change:'apply',reason}))[0],409);
 const receipt=s.events.at(-1).id.split('table-gm-')[1];assert.equal((await act(gm,s.revision,receipt,'gm-condition','pc-two',{condition:'prone',change:'remove',reason}))[0],409);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 // Cold reconnect before any roll retains all three conditions and private reasons.
 await close();await open();assert.deepEqual((await call(one))[1],v1);assert.deepEqual((await call(two))[1],v2);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[1].locator('#scene').filter({hasText:'poisoned'}).waitFor();await pages[2].locator('#scene').filter({hasText:'prone'}).waitFor();assert.equal(await pages[1].locator('#gm-condition-choice option').count(),0);}
 await ok(gm,s.revision,'reveal','reveal-sentinel',undefined);s=state();
 async function end(token,id){
  s=state();const prior=rolls;
  if(browser){const p=pages[token===gm?0:token===one?1:2];await sync(p,s.revision);await btn(p,'End turn').click();await sync(p,s.revision+1);}
  else await ok(token,s.revision,'end-'+(++seq),'end-turn',id);
  s=state();assert.equal(rolls,prior);
 }
 async function playerAttack(expectedMode){
  s=state();const v=(await call(one))[1],choice=v.combat.attacks.find(t=>t.target==='sentinel'&&t.attackName.toLowerCase().includes('sword'))??v.combat.attacks[0];assert(choice);
  const name=choice.attackId||v.combat.attacks.length>1?choice.attackName+' → '+choice.targetName:'Attack '+choice.targetName;
  const prior=rolls;nextRolls.push(...(expectedMode===-1?[.99,0]:[0]));
  if(browser){await sync(pages[1],s.revision);await btn(pages[1],name).click();await sync(pages[1],s.revision+1);await pages[1].getByText(/Miss\. Roll total/).waitFor();}
  else await ok(one,s.revision,'attack-'+(++seq),'attack','pc',{target:choice.target,...(choice.attackId?{attackId:choice.attackId}:{})});
  s=state();const d=s.events.at(-1).details;assert.equal(d.mode,expectedMode);assert.deepEqual(d.dice,expectedMode===-1?[20,1]:[1]);assert(!d.hit);assert.equal(rolls,prior+(expectedMode===-1?2:1));
 }
 await playerAttack(-1);await end(one,'pc');
 const w=(await call(two))[1],cost=w.combat.recovery.standCost;assert.equal(cost,Math.floor(ally.speed/2));
 if(browser){await sync(pages[2],s.revision);await btn(pages[2],'Stand ('+cost+' ft)').click();await sync(pages[2],s.revision+1);await pages[2].getByText(/Stood up/).waitFor();}
 else await ok(two,s.revision,'stand','stand','pc-two');
 s=state();assert(!s.actors['pc-two'].conditions.includes('prone'));assert.equal(s.combat.economy.move,ally.speed-cost);await end(two,'pc-two');
 // GM-owned poisoned opponent also rolls disadvantage, without revealing
 // its condition, attack dice or private reason to either player.
 count=rolls;nextRolls.push(.99,0);
 if(browser){await sync(pages[0],s.revision);await btn(pages[0],enemy.attack.name+' → '+pc.name).click();await sync(pages[0],s.revision+1);await pages[0].getByText(/Miss\. Roll total/).waitFor();}
 else await ok(gm,s.revision,'gm-strike','attack','sentinel',{target:'pc'});
 s=state();assert.deepEqual(s.events.at(-1).details.dice,[20,1]);assert.equal(s.events.at(-1).details.mode,-1);assert.equal(rolls,count+2);assert.equal(s.actors.pc.hp,pc.hp);
 assert(!JSON.stringify((await call(two))[1]).includes('poisoned'));assert(!('attackResult' in (await call(one))[1]));
 await ruling('pc','poisoned','remove','Synthetic toxin ends');await ruling('sentinel','poisoned','remove','Synthetic toxin ends');
 await end(gm,'sentinel');await playerAttack(0);
 // An isolated pending reaction blocks the ruling form and the engine.
 const x=structuredClone(s);x.combat.pending={type:'opportunity',mover:'pc',reactors:['sentinel'],path:[{x:1,y:4}]};assert.deepEqual(e.localConditionChoices(x),[]);
 v1=(await call(one))[1];v2=(await call(two))[1];assert.deepEqual(v1.self.conditions,[]);assert.deepEqual(v2.self.conditions,[]);
 await close();await open();assert.deepEqual((await call(one))[1],v1);assert.deepEqual((await call(two))[1],v2);
 console.log('PASS GM conditions: private reason, reviewed apply/remove, poison actual disadvantage for both player and GM attacks, prone stand cost, no condition RNG/economy, immunity/role/stale/duplicate/forgery guards and cold recovery'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
