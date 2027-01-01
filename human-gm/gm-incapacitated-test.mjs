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
const dir=mkdtempSync(join(tmpdir(),'gm-incapacitated-')),path=join(dir,'table.json');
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
 writeSave(path,initial);await open();
 let s=state(),seq=0;
 const sync=(p,rev)=>p.locator('#revision').filter({hasText:'Campaign revision '+rev}).waitFor();
 if(process.env.DMGPT_INCAPACITATED_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
 }
 await ok(gm,s.revision,'size','gm-opponent-size','sentinel',{size:'medium',reason:'One-cell fixture'});s=state();
 await ok(gm,s.revision,'start','start',null,{participants:['pc','pc-two','sentinel']});s=state();
 const reason='Synthetic incapacitation ruling - private';
 async function ruling(actor,change){
  s=state();const prior=rolls,old=structuredClone(s.combat.economy);
  if(browser){await sync(pages[0],s.revision);await pages[0].locator('#gm-condition-choice').selectOption(JSON.stringify([actor,'incapacitated',change]));await pages[0].locator('#gm-condition-reason').fill(reason);await btn(pages[0],'Record condition ruling').click();await sync(pages[0],s.revision+1);}
  else await ok(gm,s.revision,'ruling-'+(++seq),'gm-condition',actor,{condition:'incapacitated',change,reason});
  s=state();assert.equal(rolls,prior);assert.equal(s.combat.economy.action,old.action);assert.equal(s.combat.economy.bonus,old.bonus);
  assert.equal(s.actors[actor].conditions.includes('incapacitated'),change==='apply');
  for(const token of [one,two]){const v=(await call(token))[1];assert(!JSON.stringify(v).includes(reason));assert(!('gmConditions' in v));}
 }
 async function perform(token,id,type,label,extra={}){
  s=state();if(browser){const p=pages[token===gm?0:token===one?1:2];await sync(p,s.revision);await btn(p,label).click();await sync(p,s.revision+1);}
  else await ok(token,s.revision,'step-'+(++seq),type,id,extra);s=state();
 }
 const extra={condition:'incapacitated',change:'apply',reason};
 let before=readFileSync(path),count=rolls;
 for(const [token,rev,actor,opts,status] of [[one,s.revision,'pc',extra,403],[gm,s.revision-1,'pc',extra,409],[gm,s.revision,'pc',{...extra,roll:20},400]])assert.equal((await act(token,rev,'bad-'+(++seq),'gm-condition',actor,opts))[0],status);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 // Hidden creature's incapacitation remains private until deliberately revealed.
 await ruling('sentinel','apply');assert(!JSON.stringify((await call(one))[1]).includes(enemy.name));
 await ruling('sentinel','remove');await ok(gm,s.revision,'reveal','reveal-sentinel',null);s=state();
 await perform(one,'pc','dodge','Dodge');assert(s.actors.pc.dodging);
 const initialMove=s.combat.economy.move;
 await ruling('pc','apply');assert(!s.actors.pc.dodging);assert.equal(s.combat.economy.move,initialMove);
 const v=(await call(one))[1];assert(v.combat.steps.includes('west'));assert(v.self.conditions.includes('incapacitated'));assert(!JSON.stringify((await call(two))[1]).includes('incapacitated'));
 before=readFileSync(path);count=rolls;assert.equal((await act(gm,s.revision,'dupe','gm-condition','pc',extra))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 const coldOne=(await call(one))[1],coldTwo=(await call(two))[1];await close();await open();assert.deepEqual((await call(one))[1],coldOne);assert.deepEqual((await call(two))[1],coldTwo);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[1].locator('#scene').filter({hasText:'incapacitated'}).waitFor();assert.equal(await btn(pages[1],'Move west').count(),1);}
 // Movement away from able enemy still provokes; declining resumes while incapacitated.
 await perform(one,'pc','step','Move west',{direction:'west'});assert.equal(s.combat.pending.reactors[0],'sentinel');
 await perform(gm,'sentinel','decline-reaction','Decline reaction');assert.deepEqual(s.actors.pc.pos,{x:1,y:4});assert.equal(s.combat.economy.move,initialMove-5);assert.equal(s.combat.pending??null,null);
 await perform(one,'pc','step','Move east',{direction:'east'});assert.deepEqual(s.actors.pc.pos,{x:2,y:4});assert.equal(s.combat.economy.move,initialMove-10);
 await perform(one,'pc','drop-prone','Drop prone');assert(s.actors.pc.conditions.includes('prone'));
 await perform(one,'pc','stand','Stand (15 ft)');assert(!s.actors.pc.conditions.includes('prone'));assert.equal(s.combat.economy.move,initialMove-25);
 await perform(one,'pc','end-turn','End turn');await perform(two,'pc-two','end-turn','End turn');await perform(gm,'sentinel','end-turn','End turn');
 // The incapacitated player cannot Dash, attack, or spend a bonus action, but a fresh turn restores ordinary movement.
 const cView=(await call(one))[1].combat;assert.equal(cView.action,false);assert.equal(cView.bonus,false);
 if(browser){assert.equal(await btn(pages[1],'Dash').count(),0);assert.equal(await btn(pages[1],'Disengage').count(),0);}
 before=readFileSync(path);count=rolls;
 for(const type of ['dash','disengage','second-wind']) assert.equal((await act(one,s.revision,'unable-'+(++seq),type,'pc'))[0],409);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 assert.equal(s.combat.economy.move,initialMove);
 await ruling('pc','remove');assert.equal(s.combat.economy.move,initialMove);assert.equal((await call(one))[1].combat.action,true);
 await perform(one,'pc','end-turn','End turn');
 await ruling('sentinel','apply');
 // Incapacitated alone grants neither advantage nor automatic critical hits.
 count=rolls;nextRolls.push(.75);await perform(two,'pc-two','unarmed-strike','Unarmed Strike → '+enemy.name,{target:'sentinel'});
 let d=s.events.at(-1).details;assert.equal(d.mode,0);assert.equal(d.value,16);assert(d.hit&&!d.critical);assert.equal(rolls,count+1);
 await perform(two,'pc-two','end-turn','End turn');assert.equal(s.combat.economy.move,30);await perform(gm,'sentinel','end-turn','End turn');
 // A incapacitated defender cannot take opportunity attacks, even with an unused reaction.
 const enemyReaction=s.combat.reactions.sentinel;
 await perform(one,'pc','step','Move west',{direction:'west'});assert.equal(s.combat.pending??null,null);assert.deepEqual(s.actors.pc.pos,{x:1,y:4});assert.equal(s.combat.reactions.sentinel,enemyReaction);
 await perform(one,'pc','step','Move east',{direction:'east'});
 const dc=8+pc.ability.str+pc.proficiency;
 await perform(one,'pc','shove-prone','Shove prone → '+enemy.name,{target:'sentinel'});
 before=readFileSync(path);count=rolls;assert.equal((await act(gm,s.revision,'pending-ruling','gm-condition','sentinel',{...extra,change:'remove'}))[0],409);assert.deepEqual(readFileSync(path),before);
 nextRolls.push(0);await perform(gm,'sentinel','shove-save','Dexterity save (DC '+dc+')',{ability:'dex'});
 d=s.events.at(-1).details;assert.notEqual(d.automaticFailure,true);assert.equal(d.success,false);assert(d.shoved);assert.equal(rolls,count+1);assert(s.actors.sentinel.conditions.includes('prone'));
 await ruling('sentinel','remove');assert(s.actors.sentinel.conditions.includes('prone'));
 // Another movement-stopping condition is not bypassed by Incapacitated.
 await perform(one,'pc','end-turn','End turn');await ruling('pc-two','apply');
 const simultaneous={condition:'restrained',change:'apply',reason};await ok(gm,s.revision,'restraint','gm-condition','pc-two',simultaneous);s=state();assert.equal(s.combat.economy.move,0);assert.deepEqual((await call(two))[1].combat.steps,[]);
 before=readFileSync(path);count=rolls;assert.equal((await act(two,s.revision,'blocked-by-restraint','step','pc-two',{direction:'west'}))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 await ruling('pc-two','remove');assert(s.actors['pc-two'].conditions.includes('restrained'));assert.equal(s.combat.economy.move,0);
 const f1=(await call(one))[1],f2=(await call(two))[1];await close();await open();assert.deepEqual((await call(one))[1],f1);assert.deepEqual((await call(two))[1],f2);
 console.log('PASS reviewed incapacitation: private ruling, movement and opportunity resume, blocked actions, ordinary attack and rolled Dexterity save, cold and role/pending guards'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
