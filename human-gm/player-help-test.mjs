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
const dir=mkdtempSync(join(tmpdir(),'help-review-')),path=join(dir,'table.json');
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
const label='Helping an ally attack';
const clone=(s,type,extra={})=>e.resolve(s,{id:'help-isolated-'+s.revision,expectedRevision:s.revision,type,...extra});
try{
 const a=join(dir,'a.json'),b=join(dir,'b.json');create(a,'Rook','fighter');create(b,'Wren','rogue');
 const initial=prepareParty(path,a,b);tableId=initial.localTableId;const pc=initial.actors.pc,ally=initial.actors['pc-two'],enemy=initial.actors.sentinel;
 pc.initiativeModifier=10;ally.initiativeModifier=5;enemy.initiativeModifier=0;
 pc.pos={x:2,y:4};enemy.pos={x:3,y:4};ally.pos={x:3,y:5};enemy.hp=enemy.maxHp=100;enemy.ac=10;
 writeSave(path,initial);await open();await ok(gm,initial.revision,'start','start',null,{participants:['pc','pc-two','sentinel']});
 let s=state();assert.deepEqual(s.combat.order,['pc','pc-two','sentinel']);
 let before=readFileSync(path),count=rolls;
 assert.deepEqual((await call(one))[1].combat.help,[]);
 assert.equal((await act(one,s.revision,'hidden','help','pc',{target:'sentinel'}))[0],403);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 await ok(gm,s.revision,'reveal','reveal-sentinel',undefined);s=state();
 const [,ready]=await call(one);assert.deepEqual(ready.combat.help,[{target:'sentinel',targetName:enemy.name}]);assert(!JSON.stringify(ready).includes(ally.name));
 const distant=structuredClone(s);distant.actors.pc.pos={x:1,y:4};assert.deepEqual(e.localHelpTargets(distant,'pc'),[]);
 const blind=structuredClone(s);blind.actors.pc.conditions.push('blinded');assert.deepEqual(e.localHelpTargets(blind,'pc'),[]);
 before=readFileSync(path);count=rolls;
 for(const [token,rev,id,actor,extra,status] of [
 [one,s.revision-1,'stale','pc',{target:'sentinel'},409],[two,s.revision,'spoof','pc',{target:'sentinel'},403],
 [gm,s.revision,'gm-spoof','pc',{target:'sentinel'},403],[two,s.revision,'other-turn','pc-two',{target:'sentinel'},409],
 [one,s.revision,'forge-ally','pc',{target:'sentinel',recipient:'pc-two'},400],
 [one,s.revision,'forge-duration','pc',{target:'sentinel',expiresRound:99},400],
 [one,s.revision,'forge-mode','pc',{target:'sentinel',mode:1},400],
 [one,s.revision,'forge-target','pc',{target:'pc-two'},403]
 ])assert.equal((await act(token,rev,id,'help',actor,extra))[0],status,id);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 const actionName='Help against '+enemy.name;
 if(process.env.DMGPT_HELP_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  assert.equal(await btn(pages[0],actionName).count(),0);assert.equal(await btn(pages[2],actionName).count(),0);
  assert(await pages[1].evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await btn(pages[1],actionName).click();await pages[1].locator('#scene').filter({hasText:label}).waitFor();
 }else await ok(one,s.revision,'help','help','pc',{target:'sentinel'});
 s=state();assert.equal(s.actors.pc.helpAgainst,'sentinel');assert.equal(s.combat.economy.action,false);assert.equal(s.combat.economy.bonus,true);assert.equal(s.combat.economy.move,ready.combat.movement);assert.equal(rolls,count);
 before=readFileSync(path);assert.equal((await act(one,s.revision,'spent','help','pc',{target:'sentinel'}))[0],409);assert.deepEqual(readFileSync(path),before);
 assert((await call(one))[1].self.helping);assert(!JSON.stringify((await call(two))[1]).includes('helping'));assert(!JSON.stringify((await call(two))[1]).includes(pc.name));
 const own=(await call(one))[1],other=(await call(two))[1];await close();await open();assert.deepEqual((await call(one))[1],own);assert.deepEqual((await call(two))[1],other);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[1].locator('#scene').filter({hasText:label}).waitFor();}
 await ok(one,s.revision,'end-helper','end-turn','pc');s=state();
 const attack=(await call(two))[1].combat.attacks[0];assert(attack);
 const attackName=attack.attackId||((await call(two))[1].combat.attacks.length>1)?attack.attackName+' → '+attack.targetName:'Attack '+attack.targetName;
 const payload={target:'sentinel',...(attack.attackId?{attackId:attack.attackId}:{})};
 // Isolated cancellation proves that Help is consumed even when disadvantage
 // negates it. No mutation of the actual table or its authoritative dice.
 const poison=structuredClone(s);poison.actors['pc-two'].conditions.push('poisoned');
 const local=engine(()=>0,{localPlayerSeats:true});const isolated=local.resolve(poison,{id:'isolated-cancel',expectedRevision:poison.revision,type:'attack',actor:'pc-two',...payload}).state;
 assert.equal(isolated.events.at(-1).details.mode,0);assert.equal(isolated.actors.pc.helpAgainst,undefined);
 nextRolls.push(0,.75);count=rolls;
 if(browser){await btn(pages[2],attackName).click();await pages[2].getByText(/Roll total /).waitFor();}
 else await ok(two,s.revision,'strike','attack','pc-two',payload);
 s=state();let hit=s.events.at(-1).details;assert.equal(hit.mode,1);assert.deepEqual(hit.dice,[1,16]);assert.equal(hit.hit,true);assert(hit.damage>0);assert(rolls>count+1);assert.equal(s.actors.pc.helpAgainst,undefined);
 assert(!((await call(one))[1].self.helping));assert(!JSON.stringify((await call(two))[1]).includes(pc.name));
 // Grant again and decline to use it: next helper turn expires.
 await ok(two,s.revision,'end-ally','end-turn','pc-two');s=state();await ok(gm,s.revision,'end-enemy','end-turn','sentinel');s=state();
 await ok(one,s.revision,'help-again','help','pc',{target:'sentinel'});s=state();
 const closed=clone(s,'endCombat',{dmReason:'Synthetic closure'}).state;assert.equal(closed.actors.pc.helpAgainst,undefined);
 await ok(one,s.revision,'end-helper2','end-turn','pc');s=state();await ok(two,s.revision,'skip-ally','end-turn','pc-two');s=state();await ok(gm,s.revision,'close-round','end-turn','sentinel');s=state();
 assert.equal(s.actors.pc.helpAgainst,undefined);assert(!((await call(one))[1].self.helping));
 const finalOwn=(await call(one))[1],finalOther=(await call(two))[1];await close();await open();assert.deepEqual((await call(one))[1],finalOwn);assert.deepEqual((await call(two))[1],finalOther);
 console.log('PASS reviewed combat Help: revealed adjacent foe, pure projections, one action, next allied attack advantage, cancellation, one-use and next-turn expiry, restricted seats and cold recovery'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
