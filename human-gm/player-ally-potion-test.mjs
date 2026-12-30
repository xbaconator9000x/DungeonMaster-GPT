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
const dir=mkdtempSync(join(tmpdir(),'player-ally-potion-')),path=join(dir,'table.json');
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
 pick('gear',{classPackage:'cash',backgroundPackage:'cash',purchases:[{id:'dagger',qty:1},{id:'potion-of-healing',qty:3}],weapon:'dagger'});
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
 pc.hp=1;ally.hp=1;pc.initiativeModifier=10;ally.initiativeModifier=5;enemy.initiativeModifier=0;
 pc.pos={x:2,y:4};ally.pos={x:2,y:5};enemy.pos={x:3,y:4};enemy.attack={...enemy.attack,bonus:20,fixedDamage:8,mod:0};
 writeSave(path,initial);await open();await ok(gm,initial.revision,'start','start',undefined,{participants:['pc','pc-two','sentinel']});let s=state();
 assert.deepEqual(s.combat.order,['pc','pc-two','sentinel']);assert(ally.spells.includes('healing-word'));
 if(process.env.DMGPT_ALLY_POTION_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
 }
 let seq=0;
 async function end(token,id,die){s=state();const before=rolls;if(die!==undefined)nextRolls.push((die-1)/20);
  if(browser){const p=pages[token===gm?0:token===one?1:2];await sync(p,s.revision);await btn(p,'End turn').click();await sync(p,s.revision+1);await p.getByText('Action saved.',{exact:true}).waitFor();}
  else await ok(token,s.revision,'end-'+(++seq),'end-turn',id);
  s=state();assert.equal(rolls,before+(die===undefined?0:1));if(die!==undefined)assert.equal(s.events.at(-1).details.deathSave,die);
 }
 async function strike(){
  s=state();const before=rolls,wasDown=s.actors.pc.hp===0,dice=s.actors.pc.conditions.includes('prone')?2:1;nextRolls.push(...Array(dice).fill(.75));
  if(browser){await sync(pages[0],s.revision);await btn(pages[0],enemy.attack.name+' → '+pc.name).click();await sync(pages[0],s.revision+1);await pages[0].getByText(/(?:Critical hit|Hit), 8 damage/).waitFor();}
  else await ok(gm,s.revision,'strike-'+(++seq),'attack','sentinel',{target:'pc'});
  s=state();assert.equal(s.actors.pc.hp,0);assert(!s.actors.pc.death.dead);assert.equal(rolls,before+dice);assert.equal(s.events.at(-1).details.damage,8);assert.equal(s.events.at(-1).details.critical,wasDown);
 }
 async function checkPrivate(expect,die){
  const own=(await call(one))[1],other=(await call(two))[1];assert.deepEqual(own.self.downed,expect);assert.equal(own.self.lastDeathSave,die);assert(!JSON.stringify(other).includes(pc.name)&&!JSON.stringify(other).includes('lastDeathSave')&&!('downed' in other.self));
  if(expect){assert.equal(own.combat.action,false);assert.equal(own.combat.bonus,false);assert.equal(own.combat.movement,0);assert.deepEqual(own.combat.attacks,[]);assert.deepEqual(own.combat.spells,[]);}
  if(browser){await sync(pages[1],s.revision);if(expect){assert.equal(await pages[1].locator('#controls button').count(),1);assert.equal(await btn(pages[1],'End turn').count(),1);assert(await pages[1].evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}}
  return own;
 }



 const item=()=>state().actors['pc-two'].inventory.find(i=>i.id==='potion-of-healing');
 assert.equal(item().qty,3);
 await end(one,'pc');await end(two,'pc-two');await strike();await end(gm,'sentinel',10);
 await checkPrivate({success:1,failure:0,stable:false,dead:false},10);await end(one,'pc');
 let own=(await call(two))[1];assert.deepEqual(own.combat.allyPotions,[]);assert.equal(own.combat.recovery.healingPotions,3);
 let before=readFileSync(path),count=rolls;
 assert.equal((await act(two,s.revision,'unshared-potion','administer-potion','pc-two',{target:'pc'}))[0],403);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 if(browser){await sync(pages[0],s.revision);await btn(pages[0],'Share party healing targets').click();await sync(pages[0],s.revision+1);}
 else await ok(gm,s.revision,'share','set-party-healing',undefined,{shared:true});
 s=state();own=(await call(two))[1];assert.deepEqual(own.combat.allyPotions,[{target:'pc',targetName:pc.name,remaining:3}]);assert.equal(rolls,count);
 for(const change of [x=>x.actors['pc-two'].pos={x:7,y:7},x=>x.actors['pc-two'].conditions=['blinded'],x=>x.actors.pc.death.dead=true,x=>x.combat.economy.bonus=false,x=>x.actors['pc-two'].inventory.find(i=>i.id==='potion-of-healing').qty=0]){
  const x=structuredClone(s);change(x);assert.deepEqual(e.localPotionTargets(x,'pc-two'),[]);
 }
 before=readFileSync(path);count=rolls;
 for(const [token,rev,id,type,actor,extra,status] of [
 [two,s.revision-1,'stale','administer-potion','pc-two',{target:'pc'},409],[one,s.revision,'spoof','administer-potion','pc-two',{target:'pc'},403],
 [gm,s.revision,'gm-spoof','administer-potion','pc-two',{target:'pc'},403],[two,s.revision,'hidden','administer-potion','pc-two',{target:'sentinel'},403],
 [two,s.revision,'forged','administer-potion','pc-two',{target:'pc',dice:[4,4]},400],
 [two,s.revision,'forge-self','healing-potion','pc-two',{target:'pc'},400]
 ])assert.equal((await act(token,rev,id,type,actor,extra))[0],status,id);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 const inv=s.actors['pc-two'].inventory.filter(i=>i.id!=='potion-of-healing'),slots=s.actors['pc-two'].slots;
 async function administer(n,die1,die2){
  s=state();const prior=rolls,hp=s.actors.pc.hp,healed=Math.min(s.actors.pc.maxHp-hp,die1+die2+2);nextRolls.push((die1-1)/4,(die2-1)/4);
  if(browser){await sync(pages[2],s.revision);await btn(pages[2],'Give healing potion ('+n+' left) → '+pc.name).click();await sync(pages[2],s.revision+1);await pages[2].getByText(new RegExp('Restored '+healed+' HP to '+pc.name+'. Potions left: '+(n-1)+'.')).waitFor();}
  else {const v=await ok(two,s.revision,'potion-'+(++seq),'administer-potion','pc-two',{target:'pc'});assert.deepEqual(v.potionResult,{dice:[die1,die2],healed,remaining:n-1,targetName:pc.name});}
  s=state();assert.equal(rolls,prior+2);assert(!s.combat.economy.bonus);assert(s.combat.economy.action);
  assert.equal(s.actors.pc.hp,hp+healed);assert.deepEqual(s.actors.pc.death,{success:0,failure:0,stable:false,dead:false});
  assert.deepEqual(s.actors['pc-two'].inventory.filter(i=>i.id!=='potion-of-healing'),inv);assert.deepEqual(s.actors['pc-two'].slots,slots);
  assert.equal(item().qty,n-1);assert.deepEqual((await call(two))[1].combat.allyPotions,[]);assert(!('healingPotions' in (await call(two))[1].combat.recovery));
  const v1=(await call(one))[1];assert.equal(v1.self.hp,hp+healed);assert(!('potionResult' in v1)&&!('downed' in v1.self));
 }
 await administer(3,1,4);assert(s.actors.pc.conditions.includes('prone'));
 before=readFileSync(path);count=rolls;for(const type of ['administer-potion','healing-potion'])assert.equal((await act(two,s.revision,'spent-'+type,type,'pc-two',type==='administer-potion'?{target:'pc'}:{}))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 // The original downed recipient can stand and walk on their next turn.
 const v1=(await call(one))[1],v2=(await call(two))[1];await close();await open();assert.deepEqual((await call(one))[1],v1);assert.deepEqual((await call(two))[1],v2);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[1].locator('#scene').filter({hasText:'HP 7/'}).waitFor();}
 await end(two,'pc-two');await strike();await end(gm,'sentinel',10);await end(one,'pc');
 await administer(2,4,4);assert.equal(s.actors.pc.hp,Math.min(s.actors.pc.maxHp,10));
 // One remaining purchased potion is recognized by the old self-use control.
 await end(two,'pc-two');await end(gm,'sentinel');await end(one,'pc');s=state();assert.equal((await call(two))[1].combat.recovery.healingPotions,1);
 count=rolls;nextRolls.push(0,0);const expected=Math.min(ally.maxHp,ally.hp+4);
 if(browser){await sync(pages[2],s.revision);await btn(pages[2],'Drink healing potion (1 left)').click();await sync(pages[2],s.revision+1);await pages[2].getByText(/Recovered 4 HP/).waitFor();}
 else await ok(two,s.revision,'self-potion','healing-potion','pc-two');
 s=state();assert.equal(rolls,count+2);assert.equal(s.actors['pc-two'].hp,expected);assert.equal(item().qty,0);
 await close();await open();assert.deepEqual((await call(two))[1].combat.allyPotions,[]);assert.equal(item().qty,0);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();assert.equal(await pages[2].getByRole('button',{name:/healing potion/}).count(),0);}
 // Legacy item identifiers remain valid and combined counts cannot duplicate a consumed item.
 const x=structuredClone(s);x.combat.economy.bonus=true;x.actors.pc.hp=x.actors.pc.maxHp-1;x.actors['pc-two'].inventory.push({id:'healing-potion',qty:1});assert.equal(e.healingPotionCount(x.actors['pc-two']),1);assert.equal(e.localPotionTargets(x,'pc-two').length,1);const beforeLegacy=rolls;nextRolls.push(0,0);const legacy=e.resolve(x,{id:'legacy-potion',expectedRevision:x.revision,type:'localAdministerPotion',actor:'pc-two',target:'pc',playerApproved:true}).state;assert.equal(e.healingPotionCount(legacy.actors['pc-two']),0);assert.equal(legacy.actors.pc.hp,x.actors.pc.maxHp);assert.equal(legacy.events.at(-1).details.healed,1);assert.equal(rolls,beforeLegacy+2);assert.equal(e.healingPotionCount(x.actors['pc-two']),1);
 console.log('PASS allied healing potion: real purchased stock, downed ally rescue, exact private dice and healing, bonus action, no slot, cold recovery, self-use ID compatibility and legacy stock'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
