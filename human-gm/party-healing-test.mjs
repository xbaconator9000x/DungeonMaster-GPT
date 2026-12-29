import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {engine} from '../engine.mjs';
import {waypostDemo} from '../web/waypost-demo.mjs';
import {srdCreationProjection} from '../srd-character.mjs';
import {prepareParty} from './prepare-party.mjs';
import {createLocalHumanTable} from './local-table.mjs';
import {writeSave} from '../save-store.mjs';
const dir=mkdtempSync(join(tmpdir(),'party-healing-')),path=join(dir,'table.json');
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
function caster(file,name,cls){
 const creator=engine(()=>.99);let s=waypostDemo(creator);s.srdCreation={step:'identity'};
 const exec=cmd=>{s=creator.resolve(s,{id:'creation-'+s.revision,expectedRevision:s.revision,playerApproved:true,...cmd}).state;};
 const pick=(step,value)=>exec({type:'srdCreationStep',step,value});
 pick('identity',{name,class:cls,species:'dwarf',background:'criminal'});
 const scores={str:12,dex:14,con:13,int:cls==='wizard'?15:10,wis:cls==='cleric'?15:10,cha:8};
 pick('scores',{method:'standard',scores,boosts:{dex:1,con:2}});
 pick('training',{size:'medium',skills:cls==='wizard'?['arcana','history']:['medicine','religion'],languages:['elvish','gnomish'],features:{class:cls==='cleric'?{divineOrder:'protector'}:{}}});
 pick('gear',{classPackage:'cash',backgroundPackage:'cash',purchases:[{id:'dagger',qty:1}],weapon:'dagger'});
 const opts=srdCreationProjection(s).options;
 const choose=(options,preferred,count)=>[...preferred,...options.filter(x=>!preferred.includes(x))].slice(0,count);
 const cantrips=choose(opts.cantrips.map(x=>x.id),cls==='wizard'?['fire-bolt']:[],opts.cantripCount);
 const rank=opts.rankOne.map(x=>x.id),preferred=cls==='wizard'?['magic-missile']:['cure-wounds','healing-word'];
 const spellbook=choose(rank,preferred,opts.bookCount);
 const prepared=choose(spellbook.length?spellbook:rank,preferred,opts.preparedCount);
 pick('spells',{cantrips,spellbook,prepared});
 exec({type:'finalizeSRDCharacter'});writeSave(file,s,{create:true});
}
try{
 const a=join(dir,'a.json'),b=join(dir,'b.json');caster(a,'Rook','cleric');caster(b,'Wren','wizard');
 const initial=prepareParty(path,a,b);tableId=initial.localTableId;
 const pc=initial.actors.pc,ally=initial.actors['pc-two'],enemy=initial.actors.sentinel;
 pc.initiativeModifier=10;ally.initiativeModifier=5;enemy.initiativeModifier=0;
 enemy.hp=enemy.maxHp=50;enemy.ac=10;ally.hp=1;enemy.attack={...enemy.attack,bonus:20,fixedDamage:2,mod:0};
 pc.pos={x:2,y:4};ally.pos={x:5,y:4};enemy.pos={x:5,y:5};
 assert(pc.spells.includes('cure-wounds')&&pc.spells.includes('healing-word'));
 writeSave(path,initial);await open();
 const started=await ok(gm,initial.revision,'start','start',null,{participants:['pc','pc-two','sentinel']});
 assert.deepEqual(started.state.combat.order,['pc','pc-two','sentinel']);
 const [,hidden]=await call(one);assert.deepEqual(hidden.combat.spells.map(x=>x.target),['pc','pc','pc']);
 assert(!JSON.stringify(hidden).includes(ally.name));assert(!JSON.stringify(hidden).includes(enemy.name));
 const count=rolls,pre=readFileSync(path);
 assert.equal((await act(one,started.revision,'hidden','cast','pc',{spell:'healing-word',level:1,target:'pc-two'}))[0],403);
 assert.equal((await act(one,started.revision,'unauthorized-share','set-party-healing',undefined,{shared:true}))[0],403);
 assert.equal((await act(gm,started.revision-1,'stale-share','set-party-healing',undefined,{shared:true}))[0],409);
 assert.deepEqual(readFileSync(path),pre);assert.equal(rolls,count);
 const label='Healing Word (L1, 2 slots) → '+ally.name;
 if(process.env.DMGPT_PARTY_HEAL_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  assert.equal(await btn(pages[1],label).count(),0);
  assert.equal(await btn(pages[1],'Share party healing targets').count(),0);
  await btn(pages[0],'Share party healing targets').click();
  await btn(pages[1],label).waitFor();
 }else await ok(gm,started.revision,'share','set-party-healing',undefined,{shared:true});
 const [,shared]=await call(one);
 assert.deepEqual(shared.combat.spells.filter(x=>!x.targets).map(({spell,target})=>[spell,target]),[['cure-wounds','pc'],['healing-word','pc'],['healing-word','pc-two'],['bless','pc'],['bless','pc-two']]);
 assert(!('spells' in (await call(two))[1].combat));assert(!JSON.stringify(shared).includes(enemy.name));
 const choice=shared.combat.spells.find(x=>x.target==='pc-two');
 assert.deepEqual(Object.keys(choice).sort(),['level','name','remaining','spell','target','targetName']);
 assert.equal(choice.targetName,ally.name);
 const before=readFileSync(path);
 for(const [token,rev,id,actor,extra,status] of [
 [one,shared.revision-1,'stale','pc',{spell:'healing-word',level:1,target:'pc-two'},409],
 [two,shared.revision,'spoof','pc',{spell:'healing-word',level:1,target:'pc-two'},403],
 [gm,shared.revision,'gm-spoof','pc',{spell:'healing-word',level:1,target:'pc-two'},403],
 [one,shared.revision,'out-of-reach','pc',{spell:'cure-wounds',level:1,target:'pc-two'},409],
 [one,shared.revision,'enemy','pc',{spell:'healing-word',level:1,target:'sentinel'},403],
 [one,shared.revision,'unknown','pc',{spell:'fire-bolt',level:0,target:'pc-two'},409],
 [one,shared.revision,'fake-effect','pc',{spell:'healing-word',level:1,target:'pc-two',healed:99},400],
 [one,shared.revision,'fake-targets','pc',{spell:'healing-word',level:1,target:'pc-two',targets:['pc-two','sentinel']},400]
 ])assert.equal((await act(token,rev,id,'cast',actor,extra))[0],status,id);
 assert.equal((await act(gm,shared.revision,'same-share','set-party-healing',undefined,{shared:true}))[0],409);
 assert.equal((await act(gm,shared.revision,'bad-share','set-party-healing',undefined,{shared:false,target:'sentinel'}))[0],400);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 const blocked=structuredClone(state());blocked.map.walls.push({x:3,y:4});blocked.maps[blocked.activeMap].walls=structuredClone(blocked.map.walls);
 assert(!e.localPlayerSpells(blocked,'pc',[],['pc-two']).some(x=>x.target==='pc-two'));
 const killed=structuredClone(state());killed.actors['pc-two'].hp=0;killed.actors['pc-two'].death.dead=true;
 assert(!e.localPlayerSpells(killed,'pc',[],['pc-two']).some(x=>x.target==='pc-two'));
 const distant=structuredClone(state());distant.actors['pc-two'].mapId='warden';
 assert(!e.localPlayerSpells(distant,'pc',[],['pc-two']).some(x=>x.target==='pc-two'));
 assert.equal(rolls,count);
 const healed=ally.maxHp-1;
 if(browser){
  await btn(pages[1],label).click();
  await pages[1].getByText('Healing Word: Restored '+healed+' HP to '+ally.name+'.',{exact:true}).waitFor();
  assert.equal(await pages[2].getByText('Healing Word: Restored '+healed+' HP to '+ally.name+'.',{exact:true}).count(),0);
  await pages[2].getByText(new RegExp('HP '+ally.maxHp+'/'+ally.maxHp)).waitFor();
 }else{
  const r=await ok(one,shared.revision,'heal','cast','pc',{spell:'healing-word',level:1,target:'pc-two'});
  assert.deepEqual(r.spellResult,{spell:'healing-word',level:1,healed,targetName:ally.name});
 }
 let s=state();assert.equal(s.actors['pc-two'].hp,ally.maxHp);assert.equal(s.actors.pc.hp,pc.hp);assert.equal(s.actors.pc.slots[1],1);
 assert.equal(s.combat.economy.bonus,false);assert.equal(s.combat.economy.action,true);assert.equal(s.combat.economy.slotSpent,true);
 assert.equal(rolls,count+2);assert(!('spellResult' in (await call(two))[1]));
 assert.equal((await act(one,s.revision,'slot-spent','cast','pc',{spell:'healing-word',level:1,target:'pc-two'}))[0],409);
 if(browser){
  await btn(pages[0],'Stop sharing party healing targets').click();await btn(pages[0],'Share party healing targets').waitFor();
 }else await ok(gm,s.revision,'revoke','set-party-healing',undefined,{shared:false});
 s=state();assert.equal((await act(one,s.revision,'revoked','cast','pc',{spell:'healing-word',level:1,target:'pc-two'}))[0],403);
 assert(!JSON.stringify((await call(one))[1]).includes(ally.name));
 await ok(one,s.revision,'end-cleric','end-turn','pc');s=state();
 await ok(two,s.revision,'end-wizard','end-turn','pc-two');s=state();
 await ok(gm,s.revision,'injure','attack','sentinel',{target:'pc-two'});s=state();assert.equal(s.actors['pc-two'].hp,ally.maxHp-2);
 await ok(gm,s.revision,'end-enemy','end-turn','sentinel');s=state();
 await ok(gm,s.revision,'enemy-reveal','reveal-sentinel',undefined);s=state();
 await ok(gm,s.revision,'reshare','set-party-healing',undefined,{shared:true});s=state();
 await ok(one,s.revision,'move1','step','pc',{direction:'east'});s=state();
 await ok(one,s.revision,'move2','step','pc',{direction:'east'});s=state();
 assert.deepEqual(s.actors.pc.pos,{x:4,y:4});
 const [,near]=await call(one);assert(near.combat.spells.some(x=>x.spell==='cure-wounds'&&x.target==='pc-two'));
 await close();await open();assert.deepEqual((await call(one))[1],near);
 const cure='Cure Wounds (L1, 1 slot) → '+ally.name;
 if(browser){
  for(const p of pages)await p.context().close();pages=await joinSeats();
  await btn(pages[1],cure).click();await pages[1].getByText('Cure Wounds: Restored 2 HP to '+ally.name+'.',{exact:true}).waitFor();
  assert.equal(await pages[1].locator('#controls [data-control^="cast:"]').count(),0);
 }else{
  const r=await ok(one,near.revision,'cure','cast','pc',{spell:'cure-wounds',level:1,target:'pc-two'});
  assert.deepEqual(r.spellResult,{spell:'cure-wounds',level:1,healed:2,targetName:ally.name});
 }
 s=state();assert.equal(s.actors['pc-two'].hp,ally.maxHp);assert.equal(s.actors.pc.slots[1],0);
 assert.equal(s.combat.economy.action,false);assert.equal(s.combat.economy.bonus,true);assert.equal(rolls,count+5);
 const [,done]=await call(one);assert.deepEqual(done.combat.spells,[]);assert(!JSON.stringify(done).includes(ally.name));
 await close();await open();assert.deepEqual((await call(one))[1],done);
 console.log('PASS party healing: explicit revocable GM sharing, legal ranged and touch healing, minimal scoped targets and private exact receipts, spent resources, forged/stale/hidden refusal, cold reconnect'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
