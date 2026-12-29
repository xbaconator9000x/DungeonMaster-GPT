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
const dir=mkdtempSync(join(tmpdir(),'paired-bless-')),path=join(dir,'table.json');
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
 const rank=opts.rankOne.map(x=>x.id),preferred=cls==='wizard'?['magic-missile']:['bless','cure-wounds','healing-word'];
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
 enemy.hp=enemy.maxHp=50;enemy.ac=10;enemy.attack={...enemy.attack,bonus:20,fixedDamage:2,mod:0};
 pc.pos={x:2,y:4};enemy.pos={x:3,y:4};ally.pos={x:3,y:5};
 writeSave(path,initial);await open();
 await ok(gm,initial.revision,'start','start',null,{participants:['pc','pc-two','sentinel']});
 const pair={spell:'bless',level:1,targets:['pc','pc-two']};
 const hasPair=v=>v.combat.spells?.some(x=>x.spell==='bless'&&x.targets?.length===2);
 let s=state(),count=rolls,prior=readFileSync(path);
 const [,hidden]=await call(one);assert(!hasPair(hidden));assert(!JSON.stringify(hidden).includes(ally.name));assert(!JSON.stringify(hidden).includes(enemy.name));
 assert.equal((await act(one,s.revision,'hidden','cast','pc',pair))[0],403);
 assert.equal((await act(one,s.revision,'unauthorized-share','set-party-healing',undefined,{shared:true}))[0],403);
 assert.deepEqual(readFileSync(path),prior);assert.equal(rolls,count);
 const label='Bless (L1, 2 slots) → Self + '+ally.name;
 if(process.env.DMGPT_PAIRED_BLESS_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  assert.equal(await btn(pages[1],label).count(),0);assert.equal(await btn(pages[2],label).count(),0);
  for(const page of pages)assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await btn(pages[0],'Share party healing targets').click();await btn(pages[1],label).waitFor();
  assert(await pages[1].evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }else await ok(gm,s.revision,'share','set-party-healing',undefined,{shared:true});
 s=state();const [,shared]=await call(one),choice=shared.combat.spells.find(x=>x.targets);
 assert.deepEqual(choice,{...pair,name:'Bless',targetName:'Self + '+ally.name,remaining:2});
 assert(!JSON.stringify(shared).includes(enemy.name));assert.deepEqual(shared.board.tokens.map(t=>t.kind),['self']);
 assert(!('spells' in (await call(two))[1].combat));assert.equal(rolls,count);
 // Visibility and range checks run without randomness and do not disclose why
 // a hidden or invalid ally is unavailable in the player's projection.
 const blocked=structuredClone(s);blocked.actors['pc-two'].pos={x:5,y:4};blocked.map.walls.push({x:3,y:4});blocked.maps[blocked.activeMap].walls=structuredClone(blocked.map.walls);
 const killed=structuredClone(s);killed.actors['pc-two'].hp=0;killed.actors['pc-two'].death.dead=true;
 const far=structuredClone(s);far.actors['pc-two'].pos={x:10,y:4};
 const offmap=structuredClone(s);offmap.actors['pc-two'].mapId='warden';
 for(const invalid of [blocked,killed,far,offmap])assert(!e.localPlayerSpells(invalid,'pc',[],['pc-two']).some(x=>x.targets));
 assert.equal(rolls,count);
 prior=readFileSync(path);
 for(const [token,rev,id,actor,extra,status] of [
 [one,s.revision-1,'stale','pc',pair,409],
 [two,s.revision,'spoof','pc',pair,403],
 [gm,s.revision,'gm-spoof','pc',pair,403],
 [one,s.revision,'duplicate','pc',{...pair,targets:['pc','pc']},400],
 [one,s.revision,'empty','pc',{...pair,targets:[]},400],
 [one,s.revision,'oversize','pc',{...pair,targets:['pc','pc-two','sentinel']},400],
 [one,s.revision,'bad-target','pc',{...pair,targets:['pc',{}]},400],
 [one,s.revision,'enemy','pc',{...pair,targets:['pc','sentinel']},403],
 [one,s.revision,'unknown','pc',{...pair,targets:['pc','hidden-id']},403],
 [one,s.revision,'forged-level','pc',{...pair,level:9},409],
 [one,s.revision,'forged-round','pc',{...pair,expiresRound:999},400],
 [one,s.revision,'forged-target','pc',{...pair,target:'pc'},400],
 [one,s.revision,'forged-missile','pc',{...pair,spell:'magic-missile'},400]
 ])assert.equal((await act(token,rev,id,'cast',actor,extra))[0],status,id);
 assert.deepEqual(readFileSync(path),prior);assert.equal(rolls,count);
 if(browser){await btn(pages[0],'Stop sharing party healing targets').click();await btn(pages[1],label).waitFor({state:'detached'});}
 else await ok(gm,s.revision,'unshare','set-party-healing',undefined,{shared:false});
 s=state();assert(!hasPair((await call(one))[1]));
 prior=readFileSync(path);assert.equal((await act(one,s.revision,'revoked','cast','pc',pair))[0],403);assert.deepEqual(readFileSync(path),prior);
 if(browser){await btn(pages[0],'Share party healing targets').click();await btn(pages[1],label).waitFor();await btn(pages[1],label).click();await pages[1].getByText('Bless: Concentrating. Blessed 2 characters. Until round 11.',{exact:true}).waitFor();await pages[2].locator('#scene').filter({hasText:'Blessed'}).waitFor();}
 else{await ok(gm,s.revision,'reshare','set-party-healing',undefined,{shared:true});s=state();const r=await ok(one,s.revision,'cast-pair','cast','pc',pair);assert.deepEqual(r.spellResult,{spell:'bless',level:1,concentrating:true,replaced:false,expiresRound:11,targetCount:2});}
 s=state();assert.deepEqual(s.actors.pc.concentration,{spell:'bless',targets:['pc','pc-two'],expiresRound:11});
 assert.equal(s.actors.pc.slots[1],1);assert.equal(s.combat.economy.action,false);assert.equal(s.combat.economy.slotSpent,true);assert.equal(rolls,count);
 const [,own]=await call(one),[,other]=await call(two);assert(own.self.blessed&&other.self.blessed);
 assert.deepEqual(own.self.concentration,{spell:'bless',expiresRound:11});assert(!other.self.concentration);assert(!('spellResult' in other));assert(!JSON.stringify(other).includes(pc.name));assert(!JSON.stringify(other).includes(enemy.name));assert(!JSON.stringify(other).includes('"targets"'));
 assert.equal((await act(one,s.revision,'spent','cast','pc',pair))[0],409);
 // Revocation blocks future target selection without erasing an already-cast effect.
 await ok(gm,s.revision,'revoke-cast','set-party-healing',undefined,{shared:false});s=state();assert((await call(two))[1].self.blessed);
 const pairedOne=(await call(one))[1],pairedTwo=(await call(two))[1];
 await close();await open();assert.deepEqual((await call(one))[1],pairedOne);assert.deepEqual((await call(two))[1],pairedTwo);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[1].locator('#scene').filter({hasText:'Blessed'}).waitFor();await pages[2].locator('#scene').filter({hasText:'Blessed'}).waitFor();}
 await ok(gm,s.revision,'reveal','reveal-sentinel',undefined);s=state();
 await ok(one,s.revision,'end-cleric','end-turn','pc');s=state();
 const bolt='Fire Bolt (cantrip) → '+enemy.name;
 if(browser){await btn(pages[2],bolt).click();await pages[2].getByText(/Fire Bolt: Hit, 8 damage. Roll total 24\./).waitFor();}
 else await ok(two,s.revision,'bolt','cast','pc-two',{spell:'fire-bolt',level:0,target:'sentinel'});
 s=state();assert.equal(s.events.at(-1).details.extra,4);assert.equal(s.events.at(-1).details.total,24);
 await ok(two,s.revision,'end-wizard','end-turn','pc-two');s=state();
 await ok(gm,s.revision,'hit','attack','sentinel',{target:'pc'});s=state();
 const result=s.events.at(-1).details.concentration;assert(result.maintained);assert.equal(result.extra,4);
 assert.deepEqual((await call(one))[1].self.concentrationCheck,result);assert(!('concentrationCheck' in (await call(two))[1].self));
 await ok(gm,s.revision,'end-enemy','end-turn','sentinel');s=state();
 assert(!hasPair((await call(one))[1]));
 // Replacing paired concentration with a legal solo cast removes the ally
 // effect, consumes one additional slot, and permits voluntary cancellation.
 const solo='Bless (L1, 1 slot) → Self';
 if(browser){await btn(pages[1],solo).click();await pages[1].getByText('Bless: Replaced concentration. Until round 12.',{exact:true}).waitFor();await pages[2].locator('#scene').filter({hasNotText:'Blessed'}).waitFor();}
 else await ok(one,s.revision,'replace','cast','pc',{spell:'bless',level:1,target:'pc'});
 s=state();assert.deepEqual(s.actors.pc.concentration,{spell:'bless',targets:['pc'],expiresRound:12});assert.equal(s.actors.pc.slots[1],0);assert(!((await call(two))[1].self.blessed));
 const economy=structuredClone(s.combat.economy);
 if(browser){await btn(pages[1],'End concentration').click();await pages[1].getByText('Concentration ended.',{exact:true}).waitFor();}
 else await ok(one,s.revision,'end-concentration','end-concentration','pc');
 s=state();assert.equal(s.actors.pc.concentration,null);assert.deepEqual(s.combat.economy,economy);assert(!((await call(one))[1].self.blessed));
 const finalOne=(await call(one))[1],finalTwo=(await call(two))[1];await close();await open();assert.deepEqual((await call(one))[1],finalOne);assert.deepEqual((await call(two))[1],finalTwo);
 console.log('PASS paired Bless: both explicitly shared reviewed PCs, authoritative one-slot/action cast, private bonus/check and receipt, revocation, replacement, cancellation, stale/forged guards, cold recovery'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
