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
const dir=mkdtempSync(join(tmpdir(),'dodge-review-')),path=join(dir,'table.json');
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
const label='Dodging until your next turn';
const clone=(s,type,extra={})=>e.resolve(s,{id:'dodge-isolated-'+s.revision,expectedRevision:s.revision,type,...extra});
const advance=(s,n)=>{for(let i=0;i<n;i++)s=clone(s,'endTurn',{actor:s.combat.order[s.combat.index]}).state;return s;};
try{
 const a=join(dir,'a.json'),b=join(dir,'b.json');create(a,'Rook','fighter');create(b,'Wren','rogue');
 const initial=prepareParty(path,a,b);tableId=initial.localTableId;const pc=initial.actors.pc,ally=initial.actors['pc-two'],enemy=initial.actors.sentinel;
 pc.initiativeModifier=10;ally.initiativeModifier=5;enemy.initiativeModifier=0;
 pc.pos={x:2,y:4};enemy.pos={x:3,y:4};ally.pos={x:3,y:5};
 enemy.hp=enemy.maxHp=50;enemy.ac=10;enemy.speed=25;enemy.attack={...enemy.attack,bonus:6,fixedDamage:2,mod:0};
 writeSave(path,initial);await open();
 await ok(gm,initial.revision,'start','start',null,{participants:['pc','pc-two','sentinel']});
 let s=state();assert.deepEqual(s.combat.order,['pc','pc-two','sentinel']);
 const [,ready]=await call(one),[,other]=await call(two);assert(ready.combat.dodge);assert(!ready.self.dodging);assert(!('dodge' in other.combat));assert(!JSON.stringify(ready).includes(enemy.name));
 let before=readFileSync(path),count=rolls;
 const stunned=structuredClone(s);stunned.actors.pc.conditions.push('incapacitated');
 const stopped=structuredClone(s);stopped.actors.pc.conditions.push('restrained');
 for(const no of [stunned,stopped])assert.deepEqual(e.localDodgeState(no,'pc'),{available:false,active:false});
 assert.deepEqual(e.localDodgeState(s,'pc-two'),{available:false,active:false});
 for(const [token,rev,id,actor,extra,status] of [
 [one,s.revision-1,'stale','pc',{},409],[two,s.revision,'spoof','pc',{},403],[gm,s.revision,'gm-spoof','pc',{},403],
 [two,s.revision,'wrong-turn','pc-two',{},409],[one,s.revision,'forged-mode','pc',{mode:1},400],
 [one,s.revision,'forged-duration','pc',{expiresRound:99},400],[one,s.revision,'forged-target','pc',{target:'pc-two'},400]
 ])assert.equal((await act(token,rev,id,'dodge',actor,extra))[0],status,id);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 if(process.env.DMGPT_DODGE_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  assert.equal(await btn(pages[0],'Dodge').count(),0);assert.equal(await btn(pages[2],'Dodge').count(),0);
  assert(await pages[1].evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await btn(pages[1],'Dodge').click();await pages[1].locator('#scene').filter({hasText:label}).waitFor();
 }else await ok(one,s.revision,'dodge','dodge','pc');
 s=state();assert.equal(s.actors.pc.dodging,true);assert.equal(s.combat.economy.action,false);assert.equal(s.combat.economy.bonus,true);
 assert.equal(s.combat.economy.move,ready.combat.movement);assert.equal(s.events.at(-1).details.dodging,true);assert.equal(rolls,count);
 const [,dodged]=await call(one);assert(dodged.self.dodging);assert.equal(dodged.combat.dodge,false);assert(!((await call(two))[1].self.dodging));
 before=readFileSync(path);assert.equal((await act(one,s.revision,'spent','dodge','pc'))[0],409);assert.deepEqual(readFileSync(path),before);
 // Isolated engine rule witnesses, never committed to the live table.
 const savedDodge=structuredClone(s);
 const dex=clone(savedDodge,'savingThrow',{actor:'pc',ability:'dex',dc:10,reason:'Synthetic hazard'});
 assert.equal(dex.state.events.at(-1).details.mode,1);assert.equal(dex.state.events.at(-1).details.dice.length,2);
 const wis=clone(savedDodge,'savingThrow',{actor:'pc',ability:'wis',dc:10,reason:'Synthetic hazard'});
 assert.equal(wis.state.events.at(-1).details.mode,0);assert.equal(wis.state.events.at(-1).details.dice.length,1);
 for(const condition of ['restrained','incapacitated']){
  let changed=clone(savedDodge,'condition',{actor:'pc',condition,change:'apply',reason:'Synthetic hazard',dmApproved:true}).state;
  assert(!e.localDodgeState(changed,'pc').active);assert.equal(changed.actors.pc.dodging,false);
  changed=clone(changed,'condition',{actor:'pc',condition,change:'remove',reason:'Synthetic hazard ends',dmApproved:true}).state;
  assert(!e.localDodgeState(changed,'pc').active);
 }
 const blind=clone(savedDodge,'condition',{actor:'pc',condition:'blinded',change:'apply',reason:'Synthetic hazard',dmApproved:true}).state;
 assert(e.localDodgeState(blind,'pc').active);
 const blindAttack=clone(advance(blind,2),'attack',{actor:'sentinel',target:'pc'}).state.events.at(-1).details;
 assert.equal(blindAttack.mode,1);assert.equal(blindAttack.dice.length,2); // blind target cannot see attacker; no Dodge disadvantage
 const low=advance(savedDodge,2);low.actors.pc.hp=1;
 const fallen=clone(low,'attack',{actor:'sentinel',target:'pc'}).state;assert.equal(fallen.actors.pc.hp,0);assert.equal(fallen.actors.pc.dodging,false);
 const closed=clone(savedDodge,'endCombat',{dmReason:'Synthetic encounter closure'}).state;assert.equal(closed.actors.pc.dodging,false);
 assert.deepEqual(readFileSync(path),before);
 const exactOwn=(await call(one))[1],exactOther=(await call(two))[1];await close();await open();
 assert.deepEqual((await call(one))[1],exactOwn);assert.deepEqual((await call(two))[1],exactOther);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[1].locator('#scene').filter({hasText:label}).waitFor();}
 // A real GM attack against the dodging actor uses both dice. The opposing
 // actor is hidden from the player's UI, not automatically invisible in game.
 await ok(one,s.revision,'end-pc','end-turn','pc');s=state();await ok(two,s.revision,'end-ally','end-turn','pc-two');s=state();
 assert((await call(one))[1].self.dodging);assert(!((await call(two))[1].self.dodging));
 nextRolls.push(.99,0);count=rolls;
 const attackLabel=enemy.attack.name+' → '+pc.name;
 if(browser){await btn(pages[0],attackLabel).click();await pages[0].getByText(new RegExp(enemy.attack.name+': Miss.')).waitFor();}
 else await ok(gm,s.revision,'attack-dodge','attack','sentinel',{target:'pc'});
 s=state();let hit=s.events.at(-1).details;assert.equal(hit.mode,-1);assert.deepEqual(hit.dice,[20,1]);assert.equal(hit.value,1);assert.equal(hit.hit,false);assert.equal(rolls,count+2);assert.equal(s.actors.pc.hp,pc.hp);
 const [,privateView]=await call(one);assert(privateView.self.dodging);assert(!JSON.stringify(privateView).includes(enemy.name));assert(!('attackResult' in privateView));assert(!('gmAttacks' in privateView));assert(!JSON.stringify((await call(two))[1]).includes(pc.name));
 await ok(gm,s.revision,'end-enemy','end-turn','sentinel');s=state();
 assert.equal(s.actors.pc.dodging,false);assert(!((await call(one))[1].self.dodging));assert((await call(one))[1].combat.dodge);
 if(browser){await btn(pages[1],'Dodge').waitFor();assert.equal(await pages[1].locator('#scene').filter({hasText:label}).count(),0);}
 // Next enemy turn has no Dodge disadvantage, and HP changes authoritatively.
 await ok(one,s.revision,'no-dodge','end-turn','pc');s=state();await ok(two,s.revision,'end-second','end-turn','pc-two');s=state();
 nextRolls.push(.75);count=rolls;await ok(gm,s.revision,'normal-attack','attack','sentinel',{target:'pc'});s=state();
 hit=s.events.at(-1).details;assert.equal(hit.mode,0);assert.deepEqual(hit.dice,[16]);assert.equal(rolls,count+1);assert.equal(hit.damage,2);assert.equal(s.actors.pc.hp,pc.hp-2);
 await ok(gm,s.revision,'round-three','end-turn','sentinel');s=state();
 await ok(gm,s.revision,'reveal','reveal-sentinel',undefined);s=state();
 await ok(one,s.revision,'end-third','end-turn','pc');s=state();await ok(two,s.revision,'end-third-ally','end-turn','pc-two');s=state();
 // GM may choose Dodge only for its own active actor; players receive no
 // opponent Dodge flag, even when the enemy is shared on the map.
 if(browser){await btn(pages[0],'Dodge').click();await pages[0].getByText('Action saved.',{exact:true}).waitFor();}
 else await ok(gm,s.revision,'gm-dodge','dodge','sentinel');
 s=state();assert.equal(s.actors.sentinel.dodging,true);assert.equal(s.combat.economy.action,false);
 const [,revealed]=await call(one);assert(!revealed.self.dodging);assert(!JSON.stringify(revealed).includes('"dodging"'));
 await ok(gm,s.revision,'end-gm-dodge','end-turn','sentinel');s=state();
 const [,playerAttack]=await call(one),choice=playerAttack.combat.attacks[0];assert(choice);
 const name=choice.attackId||playerAttack.combat.attacks.length>1?choice.attackName+' → '+choice.targetName:'Attack '+choice.targetName;
 nextRolls.push(.99,0);count=rolls;
 if(browser){await btn(pages[1],name).click();await pages[1].getByText(/Miss\. Roll total /).waitFor();}
 else await ok(one,s.revision,'strike-dodge','attack','pc',{target:choice.target,...(choice.attackId?{attackId:choice.attackId}:{})});
 s=state();hit=s.events.at(-1).details;assert.equal(hit.mode,-1);assert.deepEqual(hit.dice,[20,1]);assert.equal(hit.hit,false);assert.equal(rolls,count+2);
 const finalOne=(await call(one))[1],finalTwo=(await call(two))[1];await close();await open();assert.deepEqual((await call(one))[1],finalOne);assert.deepEqual((await call(two))[1],finalTwo);
 console.log('PASS reviewed Dodge: legal own/GM choices, one action, scoped live status, actual two-die disadvantage and next-turn expiry, GM Dodge, no preview RNG, Dex saves and loss of benefit on incapacity, blind-target sight and cold recovery'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
