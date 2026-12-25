import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {engine} from './engine.mjs';

const dir=mkdtempSync(join(tmpdir(),'dmgpt-spell-dice-fixture-'));
const rng=join(dir,'fictional-rng.mjs');
writeFileSync(rng,'Math.random=()=>0.99;\n');
let path;
const cli=(verb,payload)=>JSON.parse(execFileSync(process.execPath,['--import',rng,'chat-cli.mjs',verb,path,...(payload===undefined?[]:[JSON.stringify(payload)])],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const raw=()=>readFileSync(path,'utf8');
const edit=fn=>{const s=JSON.parse(raw());fn(s);writeFileSync(path,JSON.stringify(s));};
const reject=(verb,payload,pattern)=>{const before=raw();assert.throws(()=>cli(verb,payload),pattern);assert.equal(raw(),before);};
const preview=(v,intent)=>cli('preview',{revision:v.revision,intent});
const commit=(p,dice)=>cli('commit',{requestId:p.requestId,authorization:'player-intent',...(dice===undefined?{}:{playerDice:dice})});
const intent=(spell='fire-bolt',other={})=>({kind:'cast',spell,target:'sentinel',rollByPlayer:true,...other});
function start(name,spell,level,adjust=()=>{}){
 path=join(dir,name+'.json');let v=cli('new-demo');
 edit(s=>{
  const a=s.actors.pc,t=s.actors.sentinel;
  a.level=level;a.spells=[spell,'healing-word'];a.spellAbility='cha';a.ability.cha=3;
  a.slots={1:1};a.maxSlots={1:1};t.pos={x:3,y:2};t.hp=80;t.maxHp=80;t.ac=10;
  adjust(s);
 });
 return commit(preview(v,{kind:'begin',target:'sentinel'})).view;
}
try {
 for(const [name,spell,level,chosen,condition,wantHit,wantCrit,resistance] of [
  ['miss','fire-bolt',1,1,null,false,false,null],
  ['hit','eldritch-blast',1,18,null,true,false,'force'],
  ['critical','eldritch-blast',1,20,null,true,true,null],
  ['advantage','fire-bolt',5,20,'restrained',true,true,'fire'],
  ['disadvantage','fire-bolt',11,1,'poisoned',false,false,null],
  ['scaled','fire-bolt',17,18,null,true,false,null]
 ]){
  const v=start(name,spell,level,s=>{
   if(condition)s.actors[condition==='restrained'?'sentinel':'pc'].conditions.push(condition);
   if(resistance)s.actors.sentinel.resistances=[resistance];
  });
  const p=preview(v,intent(spell)),r=p.rollRequest;
  assert.equal(r.kind,'spell-attack');assert.equal(r.spell,spell);
  assert(!Object.hasOwn(r,'ac')&&!Object.hasOwn(r,'dc'));
  assert.equal(r.mode,condition==='restrained'?'advantage':condition==='poisoned'?'disadvantage':'normal');
  assert.equal(r.damageCount,1+[5,11,17].filter(x=>level>=x).length);
  assert.equal(r.damageSides,10);assert.equal(r.damageModifier,0);assert.equal(r.modifier,JSON.parse(raw()).actors.pc.proficiency+3);
  const d20=r.d20Count===1?[chosen]:[chosen,12],damage=Array(r.damageCount*(chosen===20?2:1)).fill(7);
  const envelope={requestId:p.requestId,authorization:'player-intent'};
  reject('commit',envelope,/Waiting for the player/);
  reject('commit',{...envelope,playerDice:{d20,damage,total:999}},/exactly the requested attack dice/);
  reject('commit',{...envelope,playerDice:{d20,damage,critical:true}},/exactly the requested attack dice/);
  reject('commit',{...envelope,playerDice:{d20,damage:[...damage,1]}},/exactly the requested damage dice/);
  reject('commit',{...envelope,playerDice:{d20:[21],damage}},/exactly the requested attack dice/);
  reject('commit',{...envelope,playerDice:{d20,damage:damage.map(()=>11)}},/exactly the requested damage dice/);
  reject('commit',{...envelope,authorization:'approved',playerDice:{d20,damage}},/Clear player intent/);
  const old=preview(v,intent(spell));
  reject('commit',{...envelope,playerDice:{d20,damage}},/preview was replaced/);
  reject('preview',{revision:v.revision-1,intent:intent(spell)},/save changed/);
  const original=raw();edit(s=>s.actors.pc.hp--);
  reject('commit',{requestId:old.requestId,authorization:'player-intent',playerDice:{d20,damage}},/exact private save changed/);writeFileSync(path,original);
  const applied=commit(old,{d20,damage});assert(applied.saved);
  assert.equal(applied.outcome.hit,wantHit);assert.equal(applied.outcome.critical,wantCrit);
  assert.equal(applied.outcome.kept,chosen);assert.equal(applied.outcome.total,chosen+r.modifier);
  assert.deepEqual(applied.outcome.d20,d20);assert.deepEqual(applied.outcome.damageDice,damage);
  assert.equal(applied.outcome.roller,'player');assert.equal(applied.outcome.level,0);
  assert.equal(applied.outcome.damage,wantHit?Math.floor(damage.reduce((a,b)=>a+b,0)/(resistance?2:1)):0);
  assert(!Object.hasOwn(applied.outcome,'ac')&&!Object.hasOwn(applied.outcome,'dc')&&!Object.hasOwn(applied.outcome,'targetHp'));
  const saved=JSON.parse(raw());assert.equal(saved.events.filter(e=>e.id==='chat-'+old.requestId).length,1);
  assert.equal(saved.combat.economy.action,false);assert.equal(saved.actors.pc.slots[1],1);
  assert.equal(saved.actors.sentinel.hp,80-applied.outcome.damage);
  reject('commit',{requestId:old.requestId,authorization:'player-intent',playerDice:{d20,damage}},/already been applied/);
  reject('preview',{revision:applied.revision,intent:intent(spell)},/resource unavailable: action/);
  assert.deepEqual(cli('resume'),applied.view);
 }

 // Kept d20, not the presence of an unkept 20, determines critical damage.
 let v=start('unkept-20','fire-bolt',1,s=>s.actors.pc.conditions.push('poisoned'));
 let p=preview(v,intent());
 let result=commit(p,{d20:[20,12],damage:[5]});
 assert.equal(result.outcome.kept,12);assert.equal(result.outcome.critical,false);assert.equal(result.outcome.damage,5);

 // Unsupported requests do not stage or consume a turn.
 v=start('unsupported','fire-bolt',1);
 reject('preview',{revision:v.revision,intent:intent('eldritch-blast')},/not prepared/);
 reject('preview',{revision:v.revision,intent:intent('healing-word',{target:'pc'})},/explicit Healing Word casting source required/);
 reject('preview',{revision:v.revision,intent:intent('fire-bolt',{targets:['sentinel','sentinel']})},/one hostile combat target/);
 reject('preview',{revision:v.revision,intent:intent('fire-bolt',{target:'pc'})},/Choose supported visible spell targets/);
 edit(s=>s.actors.pc.concentration={spell:'bless',targets:['pc'],expiresRound:11});
 reject('preview',{revision:v.revision,intent:intent()},/requires automatic roll or manual ruling/);
 edit(s=>{s.actors.pc.concentration=null;s.actors.sentinel.pos={x:3,y:4};s.actors.sentinel.conditions.push('paralyzed');});
 reject('preview',{revision:v.revision,intent:intent()},/requires automatic roll or manual ruling/);
 edit(s=>{s.actors.sentinel.conditions=[];s.actors.sentinel.pos={x:3,y:2};s.actors.pc.sapUntil={actor:'sentinel',round:1};});
 reject('preview',{revision:v.revision,intent:intent()},/requires automatic roll or manual ruling/);
 edit(s=>{delete s.actors.pc.sapUntil;s.maps.waypost.walls.push({x:3,y:3});s.map.walls.push({x:3,y:3});});
 reject('preview',{revision:v.revision,intent:intent()},/total cover/);

 // Existing multi-beam limit remains deliberate.
 v=start('eldritch-multibeam','eldritch-blast',5);
 reject('preview',{revision:v.revision,intent:intent('eldritch-blast')},/multi-beam scaling/);

 // The automatic route still uses the engine and rejects attached unsolicited dice.
 v=start('automatic','fire-bolt',1);
 p=preview(v,intent('fire-bolt',{rollByPlayer:false}));
 assert.equal(p.rollRequest,undefined);
 reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:{d20:[1],damage:[1]}},/Unexpected dice/);
 result=commit(p);assert.equal(result.outcome.hit,true);assert.equal(result.outcome.damage,20);assert.equal(result.outcome.roller,undefined);

 // Recompute the request from authoritative state at engine entry as well.
 v=start('engine-guard','fire-bolt',1);
 let calls=0;
 const s=JSON.parse(raw()),e=engine(()=>{calls++;return 0.99;}),cmd={type:'cast',id:'guard-test',expectedRevision:s.revision,actor:'pc',target:'sentinel',spell:'fire-bolt',playerApproved:true,rollMode:'player'};
 assert.throws(()=>e.resolve(s,{...cmd,mode:1,playerDice:{d20:[20,20],damage:[10,10]}}),/only for reviewed/);
 assert.throws(()=>e.resolve(s,{...cmd,rollMode:undefined,playerDice:{d20:[20],damage:[10,10]}}),/unexpected player dice/);
 assert.equal(s.combat.economy.action,true);
 const accepted=e.resolve(s,{...cmd,playerDice:{d20:[13],damage:[6]}});
 assert.equal(accepted.details.damage,6);assert.equal(accepted.state.combat.economy.action,false);assert.equal(calls,0);
 // Existing type mitigation must operate on the submitted rather than rerolled damage.
 for(const [prop,result] of [['immunities',0],['vulnerabilities',12]]){
  const altered=structuredClone(s);altered.actors.sentinel[prop]=['fire'];
  assert.equal(e.resolve(altered,{...cmd,playerDice:{d20:[13],damage:[6]}}).details.damage,result);
 }
 assert.equal(calls,0);
 console.log('Fictional CLI player spell dice: Fire Bolt scaling, single-beam Eldritch Blast, raw d20/d10, miss/crit/advantage/disadvantage, resistance, no slot or extra action, replay/stale/spoof guards, cold resume passed.');
} finally {rmSync(dir,{recursive:true,force:true});}
