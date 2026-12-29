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
const dir=mkdtempSync(join(tmpdir(),'concentration-')),path=join(dir,'table.json');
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
 pc.pos={x:2,y:4};enemy.pos={x:3,y:4};ally.pos={x:3,y:5};assert(pc.spells.includes('bless'));
 writeSave(path,initial);await open();
 const started=await ok(gm,initial.revision,'start','start',null,{participants:['pc','pc-two','sentinel']});
 assert.deepEqual(started.state.combat.order,['pc','pc-two','sentinel']);
 const [,preview]=await call(one);assert.deepEqual(preview.combat.spells.filter(x=>x.spell==='bless').map(x=>x.target),['pc']);assert(!JSON.stringify(preview).includes(enemy.name));
 const before=readFileSync(path),count=rolls;
 for(const [token,rev,id,actor,extra,status] of [
 [one,started.revision-1,'stale','pc',{spell:'bless',level:1,target:'pc'},409],
 [two,started.revision,'spoof','pc',{spell:'bless',level:1,target:'pc'},403],
 [gm,started.revision,'gm-spoof','pc',{spell:'bless',level:1,target:'pc'},403],
 [one,started.revision,'hidden','pc',{spell:'bless',level:1,target:'pc-two'},403],
 [one,started.revision,'enemy','pc',{spell:'bless',level:1,target:'sentinel'},403],
 [one,started.revision,'forged','pc',{spell:'bless',level:1,target:'pc',expiresRound:999},400],
 [one,started.revision,'fake-targets','pc',{spell:'bless',level:1,target:'pc',targets:['pc','pc-two']},400]
 ])assert.equal((await act(token,rev,id,'cast',actor,extra))[0],status,id);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 const first='Bless (L1, 2 slots) → Self';
 if(process.env.DMGPT_CONCENTRATION_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  await btn(pages[1],first).click();await pages[1].getByText('Bless: Concentrating. Until round 11.',{exact:true}).waitFor();
  await btn(pages[1],'End concentration').waitFor();
  assert.equal(await btn(pages[2],'End concentration').count(),0);
 }else{
  const r=await ok(one,started.revision,'bless','cast','pc',{spell:'bless',level:1,target:'pc'});
  assert.deepEqual(r.spellResult,{spell:'bless',level:1,concentrating:true,replaced:false,expiresRound:11});
 }
 let s=state();assert.deepEqual(s.actors.pc.concentration,{spell:'bless',targets:['pc'],expiresRound:11});
 assert.equal(s.actors.pc.slots[1],1);assert.equal(s.combat.economy.action,false);assert.equal(s.combat.economy.slotSpent,true);assert.equal(rolls,count);
 const [,own]=await call(one),[,other]=await call(two);
 assert(own.self.blessed);assert.deepEqual(own.self.concentration,{spell:'bless',expiresRound:11});
 assert(!other.self.blessed);assert(!other.self.concentration);assert(!('spellResult' in other));
 assert.equal((await act(one,s.revision,'spent','cast','pc',{spell:'bless',level:1,target:'pc'}))[0],409);
 assert.equal((await act(two,s.revision,'spoof-end','end-concentration','pc'))[0],403);
 assert.equal((await act(one,s.revision-1,'stale-end','end-concentration','pc'))[0],409);
 // Same engine, isolated state only: voluntary cancellation, incapacitation,
 // expiry across ten rounds, and local encounter closure all end the effect.
 const clone=(input,cmd)=>e.resolve(input,{id:'concentration-preview-'+input.revision,expectedRevision:input.revision,...cmd}).state;
 const voluntary=clone(s,{type:'endLocalConcentration',actor:'pc',playerApproved:true});
 assert.equal(voluntary.actors.pc.concentration,null);assert.deepEqual(voluntary.combat.economy,s.combat.economy);
 const incapacitated=clone(s,{type:'condition',actor:'pc',change:'apply',condition:'incapacitated',reason:'Synthetic witness',dmApproved:true});
 assert.equal(incapacitated.actors.pc.concentration,null);
 const ended=clone(s,{type:'endCombat',dmReason:'Synthetic encounter closure'});
 assert.equal(ended.actors.pc.concentration,null);
 let expired=structuredClone(s);for(let i=0;i<30;i++)expired=clone(expired,{type:'endTurn',actor:expired.combat.order[expired.combat.index]});
 assert.equal(expired.combat.round,11);assert.equal(expired.actors.pc.concentration,null);assert.equal(rolls,count);
 await ok(one,s.revision,'end-cleric','end-turn','pc');s=state();await ok(two,s.revision,'end-wizard','end-turn','pc-two');s=state();
 // Hidden enemy makes a real attack. Caster can see only their own save, not the attacker.
 await ok(gm,s.revision,'hit','attack','sentinel',{target:'pc'});s=state();
 const result=s.events.at(-1).details.concentration;
 assert(result.maintained);assert.equal(result.dc,10);assert.equal(result.die,16);assert.equal(result.extra,4);assert.equal(s.actors.pc.hp,pc.hp-2);
 const [,maintained]=await call(one);assert.deepEqual(maintained.self.concentrationCheck,result);assert(maintained.self.blessed);
 assert(!JSON.stringify(maintained).includes(enemy.name));assert(!('concentrationCheck' in (await call(two))[1].self));
 if(browser)await pages[1].locator('#scene').filter({hasText:'Last concentration check: '+result.total+' / DC 10 (maintained)'}).waitFor();
 await close();await open();assert.deepEqual((await call(one))[1],maintained);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();}
 await ok(gm,s.revision,'end-enemy','end-turn','sentinel');s=state();
 if(browser){await pages[0].getByText('Campaign revision '+s.revision,{exact:true}).waitFor();await btn(pages[0],'Share party healing targets').click();await btn(pages[0],'Stop sharing party healing targets').waitFor();}
 else await ok(gm,s.revision,'share','set-party-healing',undefined,{shared:true});s=state();
 await ok(gm,s.revision,'reveal','reveal-sentinel',undefined);s=state();
 const second='Bless (L1, 1 slot) → '+ally.name;
 if(browser){
  await btn(pages[1],second).click();await pages[1].getByText('Bless: Replaced concentration. Until round 12.',{exact:true}).waitFor();
  await pages[2].locator('#scene').filter({hasText:'Blessed'}).waitFor();
 }else{
  const r=await ok(one,s.revision,'replace','cast','pc',{spell:'bless',level:1,target:'pc-two'});
  assert.deepEqual(r.spellResult,{spell:'bless',level:1,concentrating:true,replaced:true,expiresRound:12});
 }
 s=state();assert.deepEqual(s.actors.pc.concentration,{spell:'bless',targets:['pc-two'],expiresRound:12});assert.equal(s.actors.pc.slots[1],0);
 assert(!((await call(one))[1].self.blessed));assert((await call(two))[1].self.blessed);
 assert(!('concentration' in (await call(two))[1].self));
 await ok(one,s.revision,'end-recaster','end-turn','pc');s=state();
 // The blessed ally makes an actual cast; the engine includes its 1d4 bonus.
 const bolt='Fire Bolt (cantrip) → '+enemy.name;
 if(browser){await btn(pages[2],bolt).click();await pages[2].getByText(/Fire Bolt: Hit, 8 damage. Roll total 24\./).waitFor();}
 else await ok(two,s.revision,'bolt','cast','pc-two',{spell:'fire-bolt',level:0,target:'sentinel'});
 s=state();assert.equal(s.events.at(-1).details.extra,4);assert.equal(s.events.at(-1).details.total,24);
 await ok(two,s.revision,'end-ally','end-turn','pc-two');s=state();
 nextRolls.push(.75,0);await ok(gm,s.revision,'break','attack','sentinel',{target:'pc'});s=state();
 assert.equal(nextRolls.length,0);const failed=s.events.at(-1).details.concentration;
 assert.equal(failed.die,1);assert.equal(failed.extra,0);assert.equal(failed.maintained,false);
 assert.equal(s.actors.pc.concentration,null);assert(!((await call(two))[1].self.blessed));
 const [,lost]=await call(one);assert.deepEqual(lost.self.concentrationCheck,failed);assert(!lost.self.concentration);
 if(browser){await pages[1].locator('#scene').filter({hasText:'Last concentration check: '+failed.total+' / DC 10 (lost)'}).waitFor();assert.equal(await btn(pages[1],'End concentration').count(),0);}
 await close();await open();assert.deepEqual((await call(one))[1],lost);
 console.log('PASS Bless concentration: authoritative cast/replacement, allied bonus, private maintained/failed damage checks, cancellation/incapacitation/round expiry/encounter closure, role/stale/forged refusal, cold reconnect'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
