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
const dir=mkdtempSync(join(tmpdir(),'player-unarmed-')),path=join(dir,'table.json');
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
 pc.pos={x:2,y:4};ally.pos={x:3,y:5};enemy.pos={x:3,y:4};enemy.hp=enemy.maxHp=50;enemy.ac=10;enemy.resistances=['bludgeoning'];
 writeSave(path,initial);await open();await ok(gm,initial.revision,'start','start',null,{participants:['pc','pc-two','sentinel']});
 let s=state(),seq=0;
 assert.deepEqual(s.combat.order,['pc','pc-two','sentinel']);
 const sync=(p,rev)=>p.locator('#revision').filter({hasText:'Campaign revision '+rev}).waitFor();
 if(process.env.DMGPT_UNARMED_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  assert(!await btn(pages[1],'Unarmed Strike → '+enemy.name).count());assert(!await btn(pages[0],'Unarmed Strike → '+enemy.name).count());assert(await pages[1].evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 assert.deepEqual((await call(one))[1].combat.unarmed,[]);assert(!JSON.stringify((await call(one))[1]).includes(enemy.name));
 let before=readFileSync(path),count=rolls;
 assert.equal((await act(one,s.revision,'hidden','unarmed-strike','pc',{target:'sentinel'}))[0],403);assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 await ok(gm,s.revision,'reveal','reveal-sentinel',null);s=state();
 const extra={target:'sentinel'};
 assert.deepEqual((await call(one))[1].combat.unarmed,[{target:'sentinel',targetName:enemy.name}]);assert(!('unarmed' in (await call(two))[1].combat));
 before=readFileSync(path);count=rolls;
 for(const [token,rev,id,actor,opts,status] of [
 [two,s.revision,'spoof','pc',extra,403],[gm,s.revision,'gm-spoof','pc',extra,403],
 [one,s.revision-1,'stale','pc',extra,409],[two,s.revision,'wrong-turn','pc-two',extra,409],
 [one,s.revision,'forge','pc',{...extra,damage:99},400],[one,s.revision,'wrong-target','pc',{target:'pc-two'},403]
 ])assert.equal((await act(token,rev,id,'unarmed-strike',actor,opts))[0],status,id);
 for(const change of [x=>x.actors.pc.pos={x:1,y:4},x=>x.actors.pc.conditions=['incapacitated'],x=>x.actors.pc.feats=['tavern-brawler'],x=>x.actors.pc.class='monk',x=>x.combat.economy.action=false,x=>x.actors.sentinel.hp=0,x=>x.combat.pending={type:'opportunity',mover:'pc',reactors:['sentinel'],path:[{x:1,y:4}]}]){
  const x=structuredClone(s);change(x);assert.deepEqual(e.localUnarmedTargets(x,'pc'),[]);
 }
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 const forged={type:'localUnarmedStrike',actor:'pc',target:'sentinel',expectedRevision:s.revision,id:'forged-engine',playerApproved:true,mode:1};
 assert.throws(()=>e.resolve(s,forged),/reviewed unarmed strike unavailable/);
 assert.throws(()=>e.resolve(s,{...forged,mode:undefined}),/reviewed unarmed strike unavailable/);
 assert.throws(()=>e.resolve(s,{type:'localUnarmedStrike',actor:'pc',target:'sentinel',expectedRevision:s.revision,id:'no-approval',playerApproved:false}),/reviewed unarmed strike unavailable/);
 assert.equal(rolls,count);
 async function perform(token,id,type,label,extra={},feedback=null){
  s=state();
  if(browser){const p=pages[token===gm?0:token===one?1:2];await sync(p,s.revision);await btn(p,label).click();await sync(p,s.revision+1);if(feedback)await p.getByText(feedback,{exact:true}).waitFor();}
  else return ok(token,s.revision,'unarmed-'+(++seq),type,id,extra);
 }
 async function strike(token,id,die,hit,critical){
  s=state();const actor=s.actors[id],prior=rolls,old=structuredClone(actor),oldHp=s.actors.sentinel.hp,oldEco=structuredClone(s.combat.economy);
  const raw=Math.max(0,1+actor.ability.str),damage=hit?Math.floor(raw/2):0;
  const total=(die===20?20:die===1?1:16)+actor.ability.str+actor.proficiency;
  const message='Unarmed Strike: '+(hit?(critical?'Critical hit, ':'Hit, ')+damage+' damage.':'Miss.')+' Roll total '+total+'.';
  if(die===20)nextRolls.push(.99);else if(die===1)nextRolls.push(.99,0);else nextRolls.push(.75);
  const r=await perform(token,id,'unarmed-strike','Unarmed Strike → '+enemy.name,extra,message);
  s=state();const d=s.events.at(-1).details;
  assert.equal(d.attackName,'Unarmed Strike');assert.equal(d.attackId,null);assert.equal(d.total,total);assert.equal(d.hit,hit);assert.equal(d.critical,critical);assert.equal(d.damage,damage);assert.deepEqual(d.damageDice,[]);
  assert.equal(rolls,prior+(die===1?2:1));assert.equal(s.actors.sentinel.hp,oldHp-damage);
  assert.deepEqual(s.actors[id].attack,old.attack);assert.deepEqual(s.actors[id].inventory,old.inventory);assert.deepEqual(s.actors[id].equipment,old.equipment);assert.deepEqual(s.actors[id].slots,old.slots);
  assert.deepEqual(s.combat.economy,{...oldEco,action:false});assert.equal(s.actors.sentinel.sapUntil,undefined);
  if(r){assert.deepEqual(r.attackResult,{attackName:'Unarmed Strike',hit,critical,damage,total});assert(!JSON.stringify(r).includes('targetHp'));}
  assert(!('attackResult' in (await call(token===one?two:one))[1]));
  assert.deepEqual((await call(token))[1].combat.unarmed,[]);
  if(browser)assert.equal(await btn(pages[token===one?1:2],'Unarmed Strike → '+enemy.name).count(),0);
 }
 await strike(one,'pc',16,true,false);
 before=readFileSync(path);count=rolls;assert.equal((await act(one,s.revision,'spent','unarmed-strike','pc',extra))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 await perform(one,'pc','end-turn','End turn');s=state();
 await strike(two,'pc-two',20,true,true); // critical fixed damage, no extra dice
 const v1=(await call(one))[1],v2=(await call(two))[1];await close();await open();assert.deepEqual((await call(one))[1],v1);assert.deepEqual((await call(two))[1],v2);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();assert.equal(await btn(pages[2],'Unarmed Strike → '+enemy.name).count(),0);}
 await perform(two,'pc-two','end-turn','End turn');await perform(gm,'sentinel','end-turn','End turn');s=state();
 const reason='Synthetic private poison ruling';
 if(browser){await sync(pages[0],s.revision);await pages[0].locator('#gm-condition-choice').selectOption(JSON.stringify(['pc','poisoned','apply']));await pages[0].locator('#gm-condition-reason').fill(reason);await btn(pages[0],'Record condition ruling').click();await sync(pages[0],s.revision+1);}
 else await ok(gm,s.revision,'poison','gm-condition','pc',{condition:'poisoned',change:'apply',reason});
 await strike(one,'pc',1,false,false);assert.equal(s.events.at(-1).details.mode,-1);assert.deepEqual(s.events.at(-1).details.dice,[20,1]);
 console.log('PASS ordinary unarmed strike: hidden/role/stale/forged/spent guards, fixed Strength damage and resistance, critical with zero damage dice, poisoned miss, no equipment or resource mutation, private receipt and cold recovery'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
