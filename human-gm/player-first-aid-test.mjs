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
const dir=mkdtempSync(join(tmpdir(),'player-first-aid-')),path=join(dir,'table.json');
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
 if(process.env.DMGPT_FIRST_AID_BROWSER==='1'){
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

 await end(one,'pc');await end(two,'pc-two');await strike();await end(gm,'sentinel',5);
 await checkPrivate({success:0,failure:1,stable:false,dead:false},5);await end(one,'pc');
 let own=(await call(two))[1];assert.deepEqual(own.combat.firstAid,[]);
 let before=readFileSync(path),count=rolls;
 assert.equal((await act(two,s.revision,'unshared','first-aid','pc-two',{target:'pc'}))[0],403);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 // The GM's existing explicit party-healing share is also the First Aid boundary.
 if(browser){await sync(pages[0],s.revision);await btn(pages[0],'Share party healing targets').click();await sync(pages[0],s.revision+1);}
 else await ok(gm,s.revision,'share','set-party-healing',undefined,{shared:true});
 s=state();own=(await call(two))[1];assert.deepEqual(own.combat.firstAid,[{target:'pc',targetName:pc.name}]);
 assert(!('downed' in own.self)&&!JSON.stringify(own).includes('lastDeathSave'));
 assert.equal(rolls,count);assert(ally.skills.includes('medicine'));
 // Pure boundary tests on cloned state; they cannot mutate the saved table.
 for(const change of [x=>x.actors['pc-two'].pos={x:7,y:7},x=>x.actors['pc-two'].conditions=['blinded'],x=>x.actors.pc.death.stable=true,x=>x.actors.pc.death.dead=true,x=>x.combat.economy.action=false]){
  const x=structuredClone(s);change(x);assert.deepEqual(e.localFirstAidTargets(x,'pc-two'),[]);
 }
 // The engine reads actor stats, not client values. Review the ordinary
 // nonproficient check and poison disadvantage with independent cloned inputs.
 const isolated=structuredClone(s),ie=engine((()=>{const r=[.8,.2];return ()=>r.shift();})(),{localPlayerSeats:true});
 isolated.actors['pc-two'].skills=isolated.actors['pc-two'].skills.filter(x=>x!=='medicine');
 isolated.actors['pc-two'].conditions=['poisoned'];
 const trial=ie.resolve(isolated,{id:'isolated-poison',expectedRevision:isolated.revision,actor:'pc-two',target:'pc',type:'localFirstAid',playerApproved:true});
 const trialDetails=trial.state.events.at(-1).details;
 assert.equal(trialDetails.proficiency,0);assert.equal(trialDetails.value,5);assert.equal(trialDetails.total,5+ally.ability.wis);
 assert.deepEqual(isolated.actors.pc.death,s.actors.pc.death);
 before=readFileSync(path);count=rolls;
 for(const [token,rev,id,actor,extra,status] of [
 [two,s.revision-1,'stale','pc-two',{target:'pc'},409],[one,s.revision,'spoof','pc-two',{target:'pc'},403],
 [gm,s.revision,'gm-spoof','pc-two',{target:'pc'},403],[two,s.revision,'hidden','pc-two',{target:'sentinel'},403],
 [two,s.revision,'forged','pc-two',{target:'pc',roll:20},400]
 ])assert.equal((await act(token,rev,id,'first-aid',actor,extra))[0],status,id);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 const inventory=structuredClone(s.actors['pc-two'].inventory),slots=structuredClone(s.actors['pc-two'].slots);
 async function firstAid(die,success){
  s=state();const before=rolls;nextRolls.push((die-1)/20);
  if(browser){await sync(pages[2],s.revision);await btn(pages[2],'First Aid → '+pc.name).click();await sync(pages[2],s.revision+1);await pages[2].getByText(success?/is stable at 0 HP/:/Check failed/).waitFor();}
  else {const v=await ok(two,s.revision,'aid-'+(++seq),'first-aid','pc-two',{target:'pc'});assert.equal(v.firstAidResult.success,success);assert.equal(v.firstAidResult.total,die+ally.ability.wis+ally.proficiency);}
  s=state();const d=s.events.at(-1).details;assert.equal(d.success,success);assert.equal(d.total,die+ally.ability.wis+ally.proficiency);assert.equal(d.dc,10);assert.equal(d.proficiency,ally.proficiency);assert.equal(rolls,before+1);assert(!s.combat.economy.action);assert.equal(s.actors.pc.hp,0);assert(s.actors.pc.conditions.includes('prone'));assert.deepEqual(s.actors['pc-two'].inventory,inventory);assert.deepEqual(s.actors['pc-two'].slots,slots);assert.deepEqual((await call(two))[1].combat.firstAid,[]);
 }
 await firstAid(1,false);assert.deepEqual(s.actors.pc.death,{success:0,failure:1,stable:false,dead:false});
 before=readFileSync(path);count=rolls;assert.equal((await act(two,s.revision,'twice','first-aid','pc-two',{target:'pc'}))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 await end(two,'pc-two');await end(gm,'sentinel',10);await checkPrivate({success:1,failure:1,stable:false,dead:false},10);await end(one,'pc');
 await firstAid(15,true);assert.deepEqual(s.actors.pc.death,{success:0,failure:0,stable:true,dead:false});
 const v1=(await call(one))[1],v2=(await call(two))[1];assert.equal(v1.self.downed.stable,true);assert(!('firstAidResult' in v1)&&!('firstAidResult' in v2));
 await close();await open();assert.deepEqual((await call(one))[1],v1);assert.deepEqual((await call(two))[1],v2);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[1].locator('#scene').filter({hasText:'Stable at 0 HP'}).waitFor();}
 await end(two,'pc-two');await end(gm,'sentinel');await checkPrivate({success:0,failure:0,stable:true,dead:false},undefined);await end(one,'pc');assert.deepEqual((await call(two))[1].combat.firstAid,[]);
 console.log('PASS First Aid: GM share, authorized adjacent unstable ally, private DC10 Medicine proficiency, failed and successful action consumption, no healing/slot/item/RNG on preview or denial, stable cold recovery'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
