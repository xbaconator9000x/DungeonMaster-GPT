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
const dir=mkdtempSync(join(tmpdir(),'player-shove-')),path=join(dir,'table.json');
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
 const initial=prepareParty(path,a,b);tableId=initial.localTableId;
 const pc=initial.actors.pc,ally=initial.actors['pc-two'],enemy=initial.actors.sentinel;
 pc.initiativeModifier=10;ally.initiativeModifier=5;enemy.initiativeModifier=0;
 pc.pos={x:2,y:4};ally.pos={x:3,y:5};enemy.pos={x:3,y:4};enemy.hp=enemy.maxHp=50;enemy.ac=10;enemy.speed=30;enemy.saveModifiers={str:5,dex:-2,con:0,int:0,wis:0,cha:0};
 assert.equal(enemy.size,undefined);assert.equal(pc.size,'medium');
 writeSave(path,initial);await open();
 let s=state(),seq=0;
 const sync=(p,rev)=>p.locator('#revision').filter({hasText:'Campaign revision '+rev}).waitFor();
 if(process.env.DMGPT_SHOVE_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  assert.equal(await pages[0].locator('#gm-size-form').isVisible(),true);
  assert.equal(await pages[1].locator('#gm-size-form').isVisible(),false);
  assert(await pages[0].evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 const reason='Synthetic local size review - private';
 async function size(size){
  s=state();const prior=rolls,eco=structuredClone(s.combat?.economy);
  if(browser){await sync(pages[0],s.revision);await pages[0].locator('#gm-size-choice').selectOption(size);await pages[0].locator('#gm-size-reason').fill(reason);await btn(pages[0],'Record opponent size').click();await sync(pages[0],s.revision+1);await pages[0].getByText('Opponent size saved.',{exact:true}).waitFor();}
  else await ok(gm,s.revision,'size-'+(++seq),'gm-opponent-size','sentinel',{size,reason});
  s=state();assert.equal(rolls,prior);assert.deepEqual(s.combat?.economy,eco);assert.equal(s.actors.sentinel.size,size==='unknown'?undefined:size);
  for(const token of [one,two]){const v=(await call(token))[1];assert(!('gmOpponentSize' in v));assert(!JSON.stringify(v).includes(reason));}
 }
 assert.equal((await call(gm))[1].gmOpponentSize.size,'unknown');
 const unreviewed=structuredClone(s);unreviewed.actors.sentinel.size='medium';assert.equal(e.localOpponentSize(unreviewed).size,'unknown');
 let before=readFileSync(path),count=rolls;
 for(const [token,rev,actor,opts,status] of [[one,s.revision,'sentinel',{size:'medium',reason},403],[gm,s.revision-1,'sentinel',{size:'medium',reason},409],[gm,s.revision,'sentinel',{size:'medium',reason,roll:20},400],[gm,s.revision,'pc',{size:'small',reason},409],[gm,s.revision,'sentinel',{size:'incorrect',reason},400]])assert.equal((await act(token,rev,'bad-'+(++seq),'gm-opponent-size',actor,opts))[0],status);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 await size('large');await ok(gm,s.revision,'start','start',null,{participants:['pc','pc-two','sentinel']});s=state();
 assert.deepEqual((await call(one))[1].combat.shove,[]);await ok(gm,s.revision,'reveal','reveal-sentinel',null);s=state();
 assert.deepEqual((await call(one))[1].combat.shove,[]);await size('medium');
 const extra={target:'sentinel'},label='Shove prone → '+enemy.name,dc=8+pc.ability.str+pc.proficiency;
 assert.deepEqual((await call(one))[1].combat.shove,[{target:'sentinel',targetName:enemy.name}]);
 // An already-used defender reaction is not a barrier to a saving throw.
 const isolated=structuredClone(s);isolated.combat.reactions.sentinel=false;const e2=engine(()=>0.75,{localPlayerSeats:true});
 const pending=e2.resolve(isolated,{type:'localShove',actor:'pc',target:'sentinel',playerApproved:true,expectedRevision:isolated.revision,id:'isolated-shove'}).state;
 const resolved=e2.resolve(pending,{type:'localShoveSave',actor:'sentinel',dmApproved:true,ability:'str',expectedRevision:pending.revision,id:'isolated-save'}).state;
 assert.equal(resolved.combat.reactions.sentinel,false);assert.equal(resolved.combat.pending,null);

 for(const change of [x=>x.actors.pc.size='tiny',x=>delete x.actors.sentinel.size,x=>x.actors.pc.pos={x:1,y:4},x=>x.actors.sentinel.conditionImmunities=['prone'],x=>x.actors.sentinel.conditions=['prone'],x=>x.combat.economy.action=false]){
  const x=structuredClone(s);change(x);assert.deepEqual(e.localShoveTargets(x,'pc'),[]);
 }
 before=readFileSync(path);count=rolls;
 for(const [token,rev,actor,opts,status] of [[two,s.revision,'pc',extra,403],[gm,s.revision,'pc',extra,403],[one,s.revision-1,'pc',extra,409],[one,s.revision,'pc',{...extra,ability:'str'},400],[one,s.revision,'pc',{target:'pc-two'},403]])assert.equal((await act(token,rev,'bad-'+(++seq),'shove-prone',actor,opts))[0],status);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 async function perform(token,id,type,label,extra={},feedback=null){
  s=state();
  if(browser){const p=pages[token===gm?0:token===one?1:2];await sync(p,s.revision);await btn(p,label).click();await sync(p,s.revision+1);if(feedback)await p.getByText(feedback,{exact:true}).waitFor();}
  else await ok(token,s.revision,'step-'+(++seq),type,id,extra);
  s=state();
 }
 let prior=rolls,reactions=structuredClone(s.combat.reactions),oldHP=s.actors.sentinel.hp,eco=structuredClone(s.combat.economy);
 await perform(one,'pc','shove-prone',label,extra,'Shove saved. Waiting for defender.');
 assert.equal(rolls,prior);assert.deepEqual(s.combat.economy,{...eco,action:false});assert.deepEqual(s.combat.reactions,reactions);assert.deepEqual(s.combat.pending,{type:'shove',attacker:'pc',target:'sentinel',reactors:['sentinel'],dc});
 let v1=(await call(one))[1],v2=(await call(two))[1];assert(v1.combat.shovePending);assert(!('shovePending' in v2.combat));assert(!JSON.stringify(v2).includes('shove'));
 before=readFileSync(path);
 assert.equal((await act(one,s.revision,'forgedsave','shove-save','sentinel',{ability:'str'}))[0],403);
 assert.equal((await act(gm,s.revision,'wrongability','shove-save','sentinel',{ability:'con'}))[0],400);
 assert.equal((await act(gm,s.revision,'forgery','shove-save','sentinel',{ability:'dex',roll:1}))[0],400);
 assert.equal((await act(gm,s.revision,'reaction-not-save','decline-reaction','sentinel'))[0],409);
 assert.equal((await act(gm,s.revision,'size-pending','gm-opponent-size','sentinel',{size:'tiny',reason}))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(rolls,prior);
 // Reload exact pending state prior to the defender's actual choice.
 await close();await open();assert.deepEqual((await call(one))[1],v1);assert.deepEqual((await call(two))[1],v2);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await btn(pages[0],'Dexterity save (DC '+dc+')').waitFor();assert.equal(await btn(pages[1],'Dexterity save (DC '+dc+')').count(),0);}
 nextRolls.push(.25);await perform(gm,'sentinel','shove-save','Dexterity save (DC '+dc+')',{ability:'dex'},'Shove resolved: target prone.');
 let d=s.events.at(-1).details;assert.equal(d.ability,'dex');assert.equal(d.total,4);assert(d.shoved);assert.equal(rolls,prior+1);assert(!s.combat.pending);assert.deepEqual(s.combat.reactions,reactions);assert.equal(s.actors.sentinel.hp,oldHP);assert(s.actors.sentinel.conditions.includes('prone'));
 v1=(await call(one))[1];v2=(await call(two))[1];assert.deepEqual(v1.combat.lastShove,{shoved:true});assert(!('lastShove' in v2.combat));assert(!JSON.stringify(v1).includes('"dc"'));
 await perform(one,'pc','end-turn','End turn');
 // The allied PC uses its actual ordinary unarmed advantage against prone.
 prior=rolls;nextRolls.push(0,.99);await perform(two,'pc-two','unarmed-strike','Unarmed Strike → '+enemy.name,extra);
 d=s.events.at(-1).details;assert.equal(d.mode,1);assert(d.hit&&d.critical);assert.equal(rolls,prior+2);
 await perform(two,'pc-two','end-turn','End turn');
 await perform(gm,'sentinel','stand','Stand (15 ft)');assert(!s.actors.sentinel.conditions.includes('prone'));assert.equal(s.combat.economy.move,15);
 await perform(gm,'sentinel','end-turn','End turn');prior=rolls;
 await perform(one,'pc','shove-prone',label,extra);assert.equal(rolls,prior);
 nextRolls.push(.75);await perform(gm,'sentinel','shove-save','Strength save (DC '+dc+')',{ability:'str'},'Shove resolved: target resisted.');
 d=s.events.at(-1).details;assert.equal(d.total,21);assert.equal(d.ability,'str');assert(!d.shoved);assert.equal(rolls,prior+1);assert(!s.actors.sentinel.conditions.includes('prone'));assert(!s.combat.economy.action);
 assert.deepEqual((await call(one))[1].combat.lastShove,{shoved:false});
 await perform(one,'pc','end-turn','End turn');
 await perform(two,'pc-two','end-turn','End turn');
 await perform(gm,'sentinel','end-turn','End turn');
 // The push option exposes no destination or occupancy before the save.
 assert.deepEqual((await call(one))[1].combat.push,[{target:'sentinel',targetName:enemy.name}]);
 const pushStart=structuredClone(s);
 const push=e2.resolve(pushStart,{type:'localShove',effect:'push',actor:'pc',target:'sentinel',playerApproved:true,expectedRevision:pushStart.revision,id:'push-pure'}).state;
 const failed=engine(()=>0,{localPlayerSeats:true});
 function pureSave(x){
  return failed.resolve(x,{type:'localShoveSave',actor:'sentinel',dmApproved:true,ability:'dex',expectedRevision:x.revision,id:'save-pure'});
 }
 for(const change of [x=>{x.map.walls.push({x:4,y:4});x.maps[x.activeMap].walls=structuredClone(x.map.walls);},x=>x.actors['pc-two'].pos={x:4,y:4},x=>{x.actors['pc-two'].pos={x:4,y:4};x.actors['pc-two'].hp=0;x.actors['pc-two'].conditions=['unconscious'];}]){
  const x=structuredClone(push);change(x);const {state:y}=pureSave(x);assert.equal(y.events.at(-1).details.outcome,'blocked');assert.deepEqual(y.actors.sentinel.pos,{x:3,y:4});assert.deepEqual(y.combat.reactions,x.combat.reactions);
 }
 const resist=e2.resolve(push,{type:'localShoveSave',actor:'sentinel',dmApproved:true,ability:'str',expectedRevision:push.revision,id:'resist-pure'}).state;
 assert.equal(resist.events.at(-1).details.outcome,'resisted');assert.deepEqual(resist.actors.sentinel.pos,{x:3,y:4});
 const pronePush=structuredClone(pushStart);pronePush.actors.sentinel.conditions.push('prone');
 assert.equal(e.localShoveTargets(pronePush,'pc').length,0);assert.equal(e.localShoveTargets(pronePush,'pc','push').length,1);
 before=readFileSync(path);prior=rolls;
 for(const [token,rev,opts,status] of [[two,s.revision,extra,403],[one,s.revision-1,extra,409],[one,s.revision,{...extra,destination:{x:1,y:1}},400],[one,s.revision,{...extra,effect:'prone'},400]])assert.equal((await act(token,rev,'bad-push-'+(++seq),'shove-push','pc',opts))[0],status);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,prior);
 eco=structuredClone(s.combat.economy);reactions=structuredClone(s.combat.reactions);oldHP=s.actors.sentinel.hp;
 await perform(one,'pc','shove-push','Shove away → '+enemy.name,extra,'Shove saved. Waiting for defender.');
 assert.equal(rolls,prior);assert.deepEqual(s.combat.economy,{...eco,action:false});assert.equal(s.combat.pending.effect,'push');assert.deepEqual(s.actors.sentinel.pos,{x:3,y:4});
 v1=(await call(one))[1];v2=(await call(two))[1];
 await close();await open();assert.deepEqual((await call(one))[1],v1);assert.deepEqual((await call(two))[1],v2);assert(!('shovePending' in v2.combat));
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();}
 nextRolls.push(.25);await perform(gm,'sentinel','shove-save','Dexterity save (DC '+dc+')',{ability:'dex'},'Shove resolved: target pushed 5 ft.');
 assert.equal(rolls,prior+1);assert.deepEqual(s.actors.sentinel.pos,{x:4,y:4});assert.equal(s.actors.sentinel.hp,oldHP);assert(!s.actors.sentinel.conditions.includes('prone'));assert.equal(s.combat.pending,null);assert.deepEqual(s.combat.reactions,reactions);assert.deepEqual(s.combat.economy,{...eco,action:false});
 v1=(await call(one))[1];v2=(await call(two))[1];
 assert.deepEqual(v1.combat.lastShove,{shoved:true,outcome:'moved'});assert(!('lastShove' in v2.combat));assert(!JSON.stringify(v1.combat.lastShove).includes('dc'));
 before=readFileSync(path);assert.equal((await act(gm,s.revision,'duplicate-save','shove-save','sentinel',{ability:'dex'}))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(rolls,prior+1);
 // Optional size record can be explicitly cleared; no silent guess.
 await size('unknown');assert.equal((await call(gm))[1].gmOpponentSize.size,'unknown');
 const f1=(await call(one))[1],f2=(await call(two))[1];await close();await open();assert.deepEqual((await call(one))[1],f1);assert.deepEqual((await call(two))[1],f2);
 console.log('PASS reviewed shove prone and forced push: explicit private size, one action and no initial RNG, authoritative GM STR/DEX choice, failure/success, prone attack/stand mechanics, forced 5-ft movement, blocked landing and no reaction expenditure, pending cold recovery and private projections'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
