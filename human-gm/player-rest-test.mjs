import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {engine} from '../engine.mjs';
import {create} from './reviewed-pc-test-fixture.mjs';
import {waypostDemo} from '../web/waypost-demo.mjs';
import {srdCreationProjection} from '../srd-character.mjs';
import {prepareParty} from './prepare-party.mjs';
import {createLocalHumanTable} from './local-table.mjs';
import {writeSave} from '../save-store.mjs';
const dir=mkdtempSync(join(tmpdir(),'player-rest-')),path=join(dir,'table.json');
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
const sync=(p,revision)=>p.locator('#revision').filter({hasText:'Campaign revision '+revision}).waitFor();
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
 const a=join(dir,'a.json'),b=join(dir,'b.json');create(a,'Rook','fighter');caster(b,'Wren','wizard');
 const initial=prepareParty(path,a,b);tableId=initial.localTableId;const pc=initial.actors.pc,ally=initial.actors['pc-two'],enemy=initial.actors.sentinel;
 pc.hp=1;pc.resources.secondWind.current=0;ally.hp=1;ally.hitDice=0;ally.slots[1]=0;pc.initiativeModifier=10;ally.initiativeModifier=5;enemy.initiativeModifier=0;
 writeSave(path,initial);await open();
 let s=state(),before=readFileSync(path),count=rolls;
 assert((await call(gm))[1].canOpenRest);assert(!((await call(one))[1].rest));assert(!((await call(two))[1].rest));
 assert.equal((await act(one,s.revision,'unauthorized-open','open-rest',undefined,{kind:'short'}))[0],403);
 assert.equal((await act(one,s.revision,'no-window','take-rest','pc',{dice:1}))[0],409);
 assert.equal((await act(gm,s.revision,'invalid-kind','open-rest',undefined,{kind:'instant'}))[0],400);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 if(process.env.DMGPT_REST_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  assert.equal(await btn(pages[1],'Open safe short rest').count(),0);assert.equal(await btn(pages[2],'Open safe long rest').count(),0);
  await btn(pages[0],'Open safe short rest').click();await btn(pages[1],'Short rest · spend 1 d'+pc.hitDie).waitFor();
  assert(await pages[1].evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }else await ok(gm,s.revision,'open-short','open-rest',undefined,{kind:'short'});
 s=state();assert.equal(rolls,count);assert.deepEqual(s.actors,initial.actors);
 const own=(await call(one))[1],other=(await call(two))[1];assert.deepEqual(own.rest,{kind:'short',done:false,hitDice:1,hitDie:pc.hitDie});
 assert.deepEqual(other.rest,{kind:'short',done:false,hitDice:0,hitDie:ally.hitDie});assert(!JSON.stringify(own).includes(ally.name));assert(!JSON.stringify(other).includes(pc.name));
 before=readFileSync(path);
 for(const [token,rev,id,type,actor,extra,status] of [
 [one,s.revision-1,'stale','take-rest','pc',{dice:1},409],[two,s.revision,'spoof','take-rest','pc',{dice:1},403],
 [gm,s.revision,'gm-spoof','take-rest','pc',{dice:1},403],[one,s.revision,'over-dice','take-rest','pc',{dice:2},400],
 [two,s.revision,'no-dice','take-rest','pc-two',{dice:1},400],[one,s.revision,'forged-healing','take-rest','pc',{dice:1,healing:99},400],
 [one,s.revision,'forged-roll','take-rest','pc',{dice:1,roll:10},400],[one,s.revision,'forged-kind','take-rest','pc',{dice:1,kind:'long'},400],
 [two,s.revision,'close','close-rest',undefined,{},403],[gm,s.revision,'open-again','open-rest',undefined,{kind:'long'},409],
 [gm,s.revision,'start-while-resting','start',undefined,{participants:['pc','pc-two','sentinel']},409]
 ])assert.equal((await act(token,rev,id,type,actor,extra))[0],status,id);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 await close();await open();assert.deepEqual((await call(one))[1],own);assert.deepEqual((await call(two))[1],other);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await btn(pages[1],'Short rest · spend 1 d'+pc.hitDie).click();await pages[1].getByText(/Recovered \d+ HP/).waitFor();}
 else await ok(one,s.revision,'short-pc','take-rest','pc',{dice:1});
 s=state();const rolled=Math.floor(.75*pc.hitDie)+1;
 assert.equal(s.actors.pc.hp,Math.min(pc.maxHp,pc.hp+Math.max(0,rolled+pc.ability.con)));assert.equal(s.actors.pc.hitDice,0);assert.equal(s.actors.pc.resources.secondWind.current,1);
 assert.deepEqual(s.events.at(-1).details.dice,[rolled]);assert.equal(rolls,count+1);assert.deepEqual(s.actors['pc-two'],ally);
 assert((await call(one))[1].rest.done);assert(!(await call(two))[1].rest.done);assert(!JSON.stringify((await call(two))[1]).includes(pc.name));
 before=readFileSync(path);assert.equal((await act(one,s.revision,'double-short','take-rest','pc',{dice:0}))[0],409);assert.deepEqual(readFileSync(path),before);
 if(browser){await sync(pages[2],s.revision);await btn(pages[2],'Short rest · spend no Hit Dice').click();await pages[2].getByText(/Recovered 0 HP/).waitFor();}
 else await ok(two,s.revision,'short-ally','take-rest','pc-two',{dice:0});
 s=state();assert.equal(rolls,count+1);assert.equal(s.actors['pc-two'].hp,1);assert.equal(s.actors['pc-two'].slots[1],0);
 if(browser){await sync(pages[0],s.revision);await btn(pages[0],'Close rest').click();await btn(pages[0],'Open safe long rest').waitFor();await btn(pages[0],'Open safe long rest').click();await btn(pages[1],'Take long rest').waitFor();}
 else {await ok(gm,s.revision,'close-short','close-rest',undefined);s=state();await ok(gm,s.revision,'open-long','open-rest',undefined,{kind:'long'});}
 s=state();assert.equal(rolls,count+1);assert.deepEqual((await call(one))[1].rest,{kind:'long',done:false});
 before=readFileSync(path);assert.equal((await act(two,s.revision,'forged-dice-long','take-rest','pc-two',{dice:99}))[0],400);assert.deepEqual(readFileSync(path),before);
 if(browser){await sync(pages[2],s.revision);await btn(pages[2],'Take long rest').click();await pages[2].getByText(/Recovered \d+ HP/).waitFor();}
 else await ok(two,s.revision,'long-ally','take-rest','pc-two');
 s=state();assert.equal(s.actors['pc-two'].hp,ally.maxHp);assert.equal(s.actors['pc-two'].hitDice,ally.level);assert.deepEqual(s.actors['pc-two'].slots,ally.maxSlots);assert.equal(rolls,count+1);assert.equal(s.actors.pc.hitDice,0);
 const saved=(await call(two))[1];await close();await open();assert.deepEqual((await call(two))[1],saved);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();assert.equal(await btn(pages[2],'Take long rest').count(),0);await btn(pages[1],'Take long rest').click();await pages[1].getByText(/Recovered \d+ HP/).waitFor();}
 else await ok(one,s.revision,'long-pc','take-rest','pc');
 s=state();assert.equal(s.actors.pc.hp,pc.maxHp);assert.equal(s.actors.pc.hitDice,pc.level);assert.equal(s.actors.pc.resources.secondWind.current,pc.resources.secondWind.max);assert.equal(rolls,count+1);assert.deepEqual(s.actors.sentinel,enemy);
 await ok(gm,s.revision,'close-long','close-rest',undefined);s=state();assert(!((await call(one))[1].rest));
 await ok(gm,s.revision,'start-after-rest','start',undefined,{participants:['pc','pc-two','sentinel']});s=state();
 before=readFileSync(path);count=rolls;assert.equal((await act(gm,s.revision,'rest-in-combat','open-rest',undefined,{kind:'short'}))[0],409);assert.equal((await act(one,s.revision,'take-in-combat','take-rest','pc',{dice:1}))[0],409);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 console.log('PASS GM-reviewed short and long rest: two independent player acceptances, exact HP/Hit Dice/Second Wind/slots, pure previews, role/stale/forgery/duplicate/combat refusal, cold recovery'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
