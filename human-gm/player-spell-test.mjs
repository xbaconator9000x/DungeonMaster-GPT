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
const dir=mkdtempSync(join(tmpdir(),'player-spell-')),path=join(dir,'table.json');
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
 const a=join(dir,'a.json'),b=join(dir,'b.json');caster(a,'Rook','wizard');caster(b,'Wren','cleric');
 const initial=prepareParty(path,a,b);tableId=initial.localTableId;
 const pc=initial.actors.pc,ally=initial.actors['pc-two'],enemy=initial.actors.sentinel;
 pc.initiativeModifier=10;ally.initiativeModifier=5;enemy.initiativeModifier=0;
 enemy.hp=enemy.maxHp=50;enemy.ac=10;ally.hp=1;enemy.attack={...enemy.attack,bonus:20,fixedDamage:2,mod:0};
 pc.pos={x:2,y:4};enemy.pos={x:5,y:4};ally.pos={x:5,y:5};
 assert(pc.spells.includes('fire-bolt')&&pc.spells.includes('magic-missile'));
 assert(ally.spells.includes('cure-wounds')&&ally.spells.includes('healing-word'));
 writeSave(path,initial);await open();
 const started=await ok(gm,initial.revision,'start','start',null,{participants:['pc','pc-two','sentinel']});
 assert.deepEqual(started.state.combat.order,['pc','pc-two','sentinel']);
 const [,hidden]=await call(one);assert.deepEqual(hidden.combat.spells,[]);assert(!JSON.stringify(hidden).includes(enemy.name));
 const count=rolls,pre=readFileSync(path);
 assert.equal((await act(one,started.revision,'hidden','cast','pc',{spell:'fire-bolt',level:0,target:'sentinel'}))[0],403);
 assert.deepEqual(readFileSync(path),pre);assert.equal(rolls,count);
 const revealed=await ok(gm,started.revision,'reveal','reveal-sentinel',null);
 const [,preview]=await call(one);
 assert.deepEqual(preview.combat.spells.map(x=>x.spell),['fire-bolt','magic-missile']);assert(!('spells' in (await call(two))[1].combat));
 const before=readFileSync(path);
 for(const [token,rev,id,actor,extra,status] of [
 [one,revealed.revision-1,'stale','pc',{spell:'fire-bolt',level:0,target:'sentinel'},409],
 [two,revealed.revision,'spoof','pc',{spell:'fire-bolt',level:0,target:'sentinel'},403],
 [gm,revealed.revision,'gm-spoof','pc',{spell:'fire-bolt',level:0,target:'sentinel'},403],
 [one,revealed.revision,'bad-target','pc',{spell:'fire-bolt',level:0,target:'pc-two'},403],
 [one,revealed.revision,'bad-level','pc',{spell:'magic-missile',level:2,target:'sentinel'},409],
 [one,revealed.revision,'unknown','pc',{spell:'wish',level:1,target:'sentinel'},409],
 [one,revealed.revision,'fake-effect','pc',{spell:'fire-bolt',level:0,target:'sentinel',damage:99},400],
 [one,revealed.revision,'fake-darts','pc',{spell:'magic-missile',level:1,target:'sentinel',targets:['sentinel','pc-two','pc-two']},400],
 ])assert.equal((await act(token,rev,id,'cast',actor,extra))[0],status,id);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 const blocked=structuredClone(revealed.state);blocked.map.walls.push({x:3,y:4});blocked.maps[blocked.activeMap].walls=structuredClone(blocked.map.walls);
 assert.deepEqual(e.localPlayerSpells(blocked,'pc',['sentinel']),[]);assert.equal(rolls,count);
 const bolt='Fire Bolt (cantrip) → '+enemy.name,missile='Magic Missile (L1, 2 slots) → '+enemy.name;
 if(process.env.DMGPT_PLAYER_SPELL_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  assert.equal(await btn(pages[0],bolt).count(),0);assert.equal(await btn(pages[2],bolt).count(),0);
  for(const page of pages)assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await btn(pages[1],bolt).click();await pages[1].getByText('Fire Bolt: Hit, 8 damage. Roll total 20.',{exact:true}).waitFor();
  assert.equal(await btn(pages[1],missile).count(),0);
  assert.equal(await pages[2].getByText('Fire Bolt: Hit, 8 damage. Roll total 20.',{exact:true}).count(),0);
 }else{
  const r=await ok(one,revealed.revision,'bolt','cast','pc',{spell:'fire-bolt',level:0,target:'sentinel'});
  assert.deepEqual(r.spellResult,{spell:'fire-bolt',level:0,hit:true,critical:false,damage:8,total:20});
 }
 let s=state();assert.equal(s.actors.sentinel.hp,42);assert.equal(s.actors.pc.slots[1],2);assert.equal(s.combat.economy.action,false);
 assert.equal(rolls,count+2);assert(!('spellResult' in (await call(two))[1]));
 assert.equal((await act(one,s.revision,'spent','cast','pc',{spell:'magic-missile',level:1,target:'sentinel'}))[0],409);
 await ok(one,s.revision,'end-wizard','end-turn','pc');
 const [,cleric]=await call(two);assert.deepEqual(cleric.combat.spells.map(x=>x.spell),['cure-wounds','healing-word','bless']);
 const heal='Healing Word (L1, 2 slots) → Self';
 if(browser){
  await btn(pages[2],heal).click();await pages[2].getByText('Healing Word: Recovered 10 HP.',{exact:true}).waitFor();
  assert.equal(await btn(pages[2],'Cure Wounds (L1, 1 slot) → Self').count(),0);
 }else{
  const r=await ok(two,cleric.revision,'heal','cast','pc-two',{spell:'healing-word',level:1,target:'pc-two'});
  assert.deepEqual(r.spellResult,{spell:'healing-word',level:1,healed:10,hp:11});
 }
 s=state();assert.equal(s.actors['pc-two'].hp,11);assert.equal(s.actors['pc-two'].slots[1],1);assert.equal(s.combat.economy.bonus,false);assert.equal(s.combat.economy.action,true);assert.equal(s.combat.economy.slotSpent,true);
 assert.equal((await act(two,s.revision,'slot-spent','cast','pc-two',{spell:'cure-wounds',level:1,target:'pc-two'}))[0],409);
 assert.equal(rolls,count+4);
 await ok(two,s.revision,'end-cleric','end-turn','pc-two');s=state();
 await ok(gm,s.revision,'injure','attack','sentinel',{target:'pc-two'});s=state();
 assert.equal(s.actors['pc-two'].hp,9);assert.equal(rolls,count+5);
 await ok(gm,s.revision,'end-enemy','end-turn','sentinel');
 const [,ready]=await call(one);assert.equal(ready.combat.spells.length,2);
 await close();await open();assert.deepEqual((await call(one))[1],ready);
 if(browser){
  for(const p of pages)await p.context().close();pages=await joinSeats();
  await btn(pages[1],missile).click();await pages[1].getByText('Magic Missile: 3 darts, 15 damage.',{exact:true}).waitFor();
 }else{
  const r=await ok(one,ready.revision,'missile','cast','pc',{spell:'magic-missile',level:1,target:'sentinel'});
  assert.deepEqual(r.spellResult,{spell:'magic-missile',level:1,damage:15,darts:3});
 }
 s=state();assert.equal(s.actors.sentinel.hp,27);assert.equal(s.actors.pc.slots[1],1);assert.equal(s.combat.economy.action,false);assert.equal(s.combat.economy.slotSpent,true);
 assert.equal(rolls,count+6);assert.deepEqual(s.events.at(-1).command.targets,['sentinel','sentinel','sentinel']);
 await ok(one,s.revision,'end-next-wizard','end-turn','pc');
 const [,cureTurn]=await call(two);
 assert.deepEqual(cureTurn.combat.spells.map(x=>x.spell),['cure-wounds','healing-word','bless']);
 if(browser){
  await btn(pages[2],'Cure Wounds (L1, 1 slot) → Self').click();
  await pages[2].getByText('Cure Wounds: Recovered 2 HP.',{exact:true}).waitFor();
  assert.equal(await pages[2].locator('#controls [data-control^="cast:"]').count(),0);
 }else{
  const r=await ok(two,cureTurn.revision,'cure','cast','pc-two',{spell:'cure-wounds',level:1,target:'pc-two'});
  assert.deepEqual(r.spellResult,{spell:'cure-wounds',level:1,healed:2,hp:11});
 }
 s=state();assert.equal(s.actors['pc-two'].slots[1],0);assert.equal(s.actors['pc-two'].hp,11);
 assert.equal(s.combat.economy.action,false);assert.equal(s.combat.economy.bonus,true);
 assert.equal(rolls,count+8);assert.deepEqual((await call(two))[1].combat.spells,[]);
 assert.equal((await act(two,s.revision,'empty','cast','pc-two',{spell:'healing-word',level:1,target:'pc-two'}))[0],409);
 const [,done]=await call(two);await close();await open();assert.deepEqual((await call(two))[1],done);
 console.log('PASS known player spells: legal revealed Fire Bolt, self Healing Word/Cure Wounds and single-target Magic Missile, private exact results, action/bonus/slot constraints, forged requests and cold reconnect'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
