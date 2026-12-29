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
const dir=mkdtempSync(join(tmpdir(),'player-death-')),path=join(dir,'table.json');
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
 const a=join(dir,'a.json'),b=join(dir,'b.json');create(a,'Rook','fighter');caster(b,'Wren','cleric');
 const initial=prepareParty(path,a,b);tableId=initial.localTableId;const pc=initial.actors.pc,ally=initial.actors['pc-two'],enemy=initial.actors.sentinel;
 pc.hp=1;pc.initiativeModifier=10;ally.initiativeModifier=5;enemy.initiativeModifier=0;
 pc.pos={x:2,y:4};ally.pos={x:2,y:5};enemy.pos={x:3,y:4};enemy.attack={...enemy.attack,bonus:20,fixedDamage:8,mod:0};
 writeSave(path,initial);await open();await ok(gm,initial.revision,'start','start',undefined,{participants:['pc','pc-two','sentinel']});let s=state();
 assert.deepEqual(s.combat.order,['pc','pc-two','sentinel']);assert(ally.spells.includes('healing-word'));
 if(process.env.DMGPT_DEATH_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
 }
 let seq=0;
 async function end(token,id,die){s=state();const before=rolls;if(die!==undefined)nextRolls.push((die-1)/20);
  if(browser){const p=pages[token===gm?0:token===one?1:2];await sync(p,s.revision);await btn(p,'End turn').click();await sync(p,s.revision+1);await p.getByText('Action saved.',{exact:true}).waitFor();}
  else await ok(token,s.revision,'end-'+(++seq),'end-turn',id);
  s=state();assert.equal(rolls,before+(die===undefined?0:1));if(die!==undefined)assert.equal(s.events.at(-1).details.deathSave,die);
 }
 async function strike(){
  s=state();const before=rolls,dice=s.actors.pc.conditions.includes('prone')?2:1;nextRolls.push(...Array(dice).fill(.75));
  if(browser){await sync(pages[0],s.revision);await btn(pages[0],enemy.attack.name+' → '+pc.name).click();await sync(pages[0],s.revision+1);await pages[0].getByText(/Hit, 8 damage/).waitFor();}
  else await ok(gm,s.revision,'strike-'+(++seq),'attack','sentinel',{target:'pc'});
  s=state();assert.equal(s.actors.pc.hp,0);assert(!s.actors.pc.death.dead);assert.equal(rolls,before+dice);
 }
 async function checkPrivate(expect,die){
  const own=(await call(one))[1],other=(await call(two))[1];assert.deepEqual(own.self.downed,expect);assert.equal(own.self.lastDeathSave,die);assert(!JSON.stringify(other).includes(pc.name)&&!JSON.stringify(other).includes('lastDeathSave')&&!('downed' in other.self));
  if(expect){assert.equal(own.combat.action,false);assert.equal(own.combat.bonus,false);assert.equal(own.combat.movement,0);assert.deepEqual(own.combat.attacks,[]);assert.deepEqual(own.combat.spells,[]);}
  if(browser){await sync(pages[1],s.revision);if(expect){assert.equal(await pages[1].locator('#controls button').count(),1);assert.equal(await btn(pages[1],'End turn').count(),1);assert(await pages[1].evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}}
  return own;
 }
 await end(one,'pc');await end(two,'pc-two');await strike();
 // First roll on actual entry to the downed player's turn; no separate roll command.
 await end(gm,'sentinel',10);let own=await checkPrivate({success:1,failure:0,stable:false,dead:false},10);
 let before=readFileSync(path),count=rolls;
 for(const [token,rev,id,type,actor,extra,status] of [
 [one,s.revision-1,'stale','end-turn','pc',{},409],[two,s.revision,'spoof','end-turn','pc',{},403],
 [gm,s.revision,'gm-spoof','end-turn','pc',{},403],[one,s.revision,'forged-save','end-turn','pc',{deathSave:20},400],
 [one,s.revision,'forge-dash','dash','pc',{},409],[one,s.revision,'forge-potion','healing-potion','pc',{},409],
 [one,s.revision,'forge-cast','cast','pc',{spell:'healing-word',target:'pc',level:1},409]
 ])assert.equal((await act(token,rev,id,type,actor,extra))[0],status,id);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 await close();await open();assert.deepEqual((await call(one))[1],own);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[1].locator('#scene').filter({hasText:'Last death save: 10'}).waitFor();}
 await end(one,'pc');await end(two,'pc-two');await end(gm,'sentinel',13);await checkPrivate({success:2,failure:0,stable:false,dead:false},13);
 await end(one,'pc');await end(two,'pc-two');await end(gm,'sentinel',18);await checkPrivate({success:0,failure:0,stable:true,dead:false},18);
 await end(one,'pc');await end(two,'pc-two');await end(gm,'sentinel');await checkPrivate({success:0,failure:0,stable:true,dead:false},undefined);
 // Stable is not restored HP; GM must explicitly share known legal allied healing.
 await ok(gm,s.revision,'share','set-party-healing',undefined,{shared:true});s=state();
 await end(one,'pc');const v=(await call(two))[1];const choice=v.combat.spells.find(x=>x.spell==='healing-word'&&x.target==='pc');assert(choice);assert(!JSON.stringify(v).includes('downed'));
 count=rolls;nextRolls.push(0,0);
 if(browser){await sync(pages[2],s.revision);await btn(pages[2],'Healing Word (L1, '+choice.remaining+' slots) → '+pc.name).click();await sync(pages[2],s.revision+1);await pages[2].getByText(/Restored \d+ HP/).waitFor();}
 else await ok(two,s.revision,'rescue','cast','pc-two',{spell:'healing-word',level:1,target:'pc'});
 s=state();const restored=2+ally.ability.wis;assert.equal(s.actors.pc.hp,restored);assert.deepEqual(s.actors.pc.death,{success:0,failure:0,stable:false,dead:false});assert.equal(s.actors['pc-two'].slots[1],ally.slots[1]-1);assert.equal(rolls,count+2);
 assert(!((await call(one))[1].self.downed));assert(s.actors.pc.conditions.includes('prone'));
 // A second knockdown, a natural 1, then natural 20. The latter restores
 // real movement as well as 1 HP during this turn, so standing is possible.
 await end(two,'pc-two');await strike();await end(gm,'sentinel',1);await checkPrivate({success:0,failure:2,stable:false,dead:false},1);
 await end(one,'pc');await end(two,'pc-two');await end(gm,'sentinel',20);
 own=(await call(one))[1];assert.equal(own.self.hp,1);assert(!own.self.downed);assert.equal(own.self.lastDeathSave,20);assert.equal(own.combat.movement,pc.speed);assert(own.combat.action);assert.equal(own.combat.recovery.standCost,Math.floor(pc.speed/2));
 if(browser){await sync(pages[1],s.revision);await btn(pages[1],'Stand ('+Math.floor(pc.speed/2)+' ft)').click();await sync(pages[1],s.revision+1);await pages[1].getByText(/Stood up/).waitFor();}
 else await ok(one,s.revision,'stand','stand','pc');
 s=state();assert(!s.actors.pc.conditions.includes('prone'));assert.equal(s.combat.economy.move,pc.speed-Math.floor(pc.speed/2));
 // A third knockdown followed by two failures establishes persistent death.
 await end(one,'pc');await end(two,'pc-two');await strike();await end(gm,'sentinel',1);await end(one,'pc');await end(two,'pc-two');await end(gm,'sentinel',5);
 own=await checkPrivate({success:0,failure:3,stable:false,dead:true},5);
 const final=(await call(two))[1];await close();await open();assert.deepEqual((await call(one))[1],own);assert.deepEqual((await call(two))[1],final);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[1].locator('#scene').filter({hasText:'Dead'}).waitFor();}
 await end(one,'pc');s=state();assert(!(await call(two))[1].combat.spells.some(x=>x.target==='pc'));await end(two,'pc-two');await end(gm,'sentinel');await checkPrivate({success:0,failure:3,stable:false,dead:true},undefined);
 console.log('PASS downed combat: automatic private death saves, stable and healed recovery, natural 1/20, actual stand/movement, persistent death and no further dice, private roles and cold recovery'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
