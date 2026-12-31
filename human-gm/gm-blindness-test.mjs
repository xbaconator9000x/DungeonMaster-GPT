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
const dir=mkdtempSync(join(tmpdir(),'gm-blindness-')),path=join(dir,'table.json');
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
 pc.pos={x:2,y:4};ally.pos={x:3,y:5};enemy.pos={x:3,y:4};enemy.hp=enemy.maxHp=50;enemy.ac=10;
 writeSave(path,initial);await open();await ok(gm,initial.revision,'start','start',null,{participants:['pc','pc-two','sentinel']});
 let s=state(),seq=0;
 const sync=(p,rev)=>p.locator('#revision').filter({hasText:'Campaign revision '+rev}).waitFor();
 if(process.env.DMGPT_BLINDNESS_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  assert.equal(await pages[1].locator('#gm-condition-form').isVisible(),false);
 }
 const reason='Synthetic sight ruling - private';
 async function ruling(actor,change){
  s=state();const prior=rolls,old=structuredClone(s.combat.economy);
  if(browser){await sync(pages[0],s.revision);await pages[0].locator('#gm-condition-choice').selectOption(JSON.stringify([actor,'blinded',change]));await pages[0].locator('#gm-condition-reason').fill(reason);await btn(pages[0],'Record condition ruling').click();await sync(pages[0],s.revision+1);}
  else await ok(gm,s.revision,'ruling-'+(++seq),'gm-condition',actor,{condition:'blinded',change,reason});
  s=state();assert.equal(rolls,prior);assert.deepEqual(s.combat.economy,old);
  for(const [token,id] of [[one,'pc'],[two,'pc-two']]){const v=(await call(token))[1];assert(!JSON.stringify(v).includes(reason));assert(!('gmConditions' in v));assert.deepEqual(v.self.conditions,s.actors[id].conditions);}
 }
 const extra={condition:'blinded',change:'apply',reason};
 let before=readFileSync(path),count=rolls;
 for(const [token,rev,actor,opts,status] of [[one,s.revision,'pc',extra,403],[gm,s.revision-1,'pc',extra,409],[gm,s.revision,'pc',{...extra,roll:20},400]])assert.equal((await act(token,rev,'bad'+(++seq),'gm-condition',actor,opts))[0],status);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 await ruling('sentinel','apply');assert(!JSON.stringify((await call(one))[1]).includes(enemy.name));
 await ruling('pc','apply');
 assert.equal((await act(gm,s.revision,'duplicate','gm-condition','pc',extra))[0],409);
 await ok(gm,s.revision,'reveal','reveal-sentinel',null);s=state();
 let v=(await call(one))[1];assert(v.combat.spells.some(x=>x.spell==='fire-bolt'));assert(!v.combat.spells.some(x=>x.spell==='magic-missile'));
 before=readFileSync(path);count=rolls;
 assert.equal((await act(one,s.revision,'forged-sight','cast','pc',{spell:'magic-missile',level:1,target:'sentinel'}))[0],409);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 const privateTwo=(await call(two))[1];assert(!JSON.stringify(privateTwo).includes('blinded'));
 const bolt='Fire Bolt (cantrip) → '+enemy.name;
 async function perform(token,actor,type,label,extra={}){
  s=state();
  if(browser){const p=pages[token===gm?0:token===one?1:2];await sync(p,s.revision);await btn(p,label).click();await sync(p,s.revision+1);}
  else await ok(token,s.revision,'action-'+(++seq),type,actor,extra);
  s=state();
 }
 // Both participants blind: advantage/disadvantage cancel. No slot spent.
 count=rolls;nextRolls.push(0);await perform(one,'pc','cast',bolt,{spell:'fire-bolt',level:0,target:'sentinel'});assert.equal(rolls,count+1);assert.equal(s.actors.pc.slots[1],2);assert(!s.events.at(-1).details.hit);
 // Moving out of enemy reach does not create an opportunity window.
 await perform(one,'pc','step','Move west',{direction:'west'});assert.deepEqual(s.actors.pc.pos,{x:1,y:4});assert(!s.combat.pending);assert.equal(s.combat.economy.move,pc.speed-5);
 await ruling('pc-two','apply');await perform(one,'pc','end-turn','End turn');
 v=(await call(two))[1];assert(v.combat.spells.some(x=>x.spell==='cure-wounds'));assert(!v.combat.spells.some(x=>x.spell==='healing-word'));
 const coldOne=(await call(one))[1],coldTwo=(await call(two))[1];await close();await open();assert.deepEqual((await call(one))[1],coldOne);assert.deepEqual((await call(two))[1],coldTwo);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[2].locator('#scene').filter({hasText:'blinded'}).waitFor();assert.equal(await pages[2].getByRole('button',{name:/Healing Word/}).count(),0);}
 await ruling('pc-two','remove');assert((await call(two))[1].combat.spells.some(x=>x.spell==='healing-word'));await perform(two,'pc-two','end-turn','End turn');
 await ruling('pc','remove');await ruling('sentinel','remove');await perform(gm,'sentinel','end-turn','End turn');
 assert((await call(one))[1].combat.spells.some(x=>x.spell==='magic-missile'));
 // Affected actor's blindness alone produces two dice; a blind foe by
 // itself grants advantage even at close range (no sight-based penalty).
 await ruling('sentinel','apply');await perform(one,'pc','step','Move east',{direction:'east'});
 count=rolls;nextRolls.push(0,.99,.25,.25);await perform(one,'pc','cast',bolt,{spell:'fire-bolt',level:0,target:'sentinel'});assert.equal(rolls,count+4);
 let d=s.events.at(-1).details;assert(d.hit&&d.critical);assert.deepEqual(d.dice,[3,3]);assert.equal(d.value,20);
 // Re-enable enemy sight: actual opportunity pause returns.
 await ruling('sentinel','remove');await perform(one,'pc','step','Move west',{direction:'west'});assert.equal(s.combat.pending.type,'opportunity');assert.deepEqual(s.actors.pc.pos,{x:2,y:4});
 await perform(gm,'sentinel','decline-reaction','Decline reaction');assert.deepEqual(s.actors.pc.pos,{x:1,y:4});
 await perform(one,'pc','end-turn','End turn');await perform(two,'pc-two','end-turn','End turn');await perform(gm,'sentinel','end-turn','End turn');
 await ruling('pc','apply');count=rolls;nextRolls.push(.99,0);await perform(one,'pc','cast',bolt,{spell:'fire-bolt',level:0,target:'sentinel'});assert.equal(rolls,count+2);d=s.events.at(-1).details;assert(!d.hit&&d.value===1);
 console.log('PASS reviewed blinded condition: GM-only ruling, spell sight gate and restoration, real attack dice and sight-dependent reaction, private projections and cold recovery'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
