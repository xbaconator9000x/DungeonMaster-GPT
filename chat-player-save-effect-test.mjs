import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {engine} from './engine.mjs';

const dir=mkdtempSync(join(tmpdir(),'dmgpt-save-effect-test-'));
const rng=join(dir,'fixture-rng.mjs');writeFileSync(rng,'Math.random=()=>0.99;\n');
let path;
const cli=(verb,payload)=>JSON.parse(execFileSync(process.execPath,['--import',rng,'chat-cli.mjs',verb,path,...(payload===undefined?[]:[JSON.stringify(payload)])],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const raw=()=>readFileSync(path,'utf8');
const edit=fn=>{const s=JSON.parse(raw());fn(s);writeFileSync(path,JSON.stringify(s));};
const reject=(verb,payload,pattern)=>{
 const before=raw(),pending=existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null;
 assert.throws(()=>cli(verb,payload),pattern);assert.equal(raw(),before);
 assert.equal(existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null,pending);
};
const preview=(v,intent)=>cli('preview',{revision:v.revision,intent});
const commit=(p,dice)=>cli('commit',{requestId:p.requestId,authorization:'player-intent',...(dice===undefined?{}:{playerDice:dice})});
const intent=(other={})=>({kind:'saving-throw',ability:'dex',dc:14,reason:'Reviewed cone aimed at this character',saveId:'fictional-burn-1',dmReviewed:true,rollByPlayer:true,origin:{x:2,y:5},effect:{spell:'burning-hands',damageDice:[3,3,5]},...other});
function open(name,adjust=()=>{},combat=false){
 path=join(dir,name+'.json');let v=cli('new-demo');
 edit(s=>{const a=s.actors.pc;a.ability.dex=2;a.saveProficiencies=['dex'];a.proficiency=2;a.hp=a.maxHp=30;adjust(s);});
 if(combat)v=commit(preview(v,{kind:'begin',target:'sentinel'})).view;
 return v;
}
try {
 for(const [name,adjust,dice,success,damage,hp,temp,combat] of [
  ['failed',()=>{},{d20:[9]},false,11,19,0,true],
  ['success',()=>{},{d20:[10]},true,5,25,0,true],
  ['resistant',s=>{s.actors.pc.resistances=['fire']},{d20:[10]},true,2,28,0,false],
  ['vulnerable',s=>{s.actors.pc.vulnerabilities=['fire']},{d20:[9]},false,22,8,0,false],
  ['immune',s=>{s.actors.pc.immunities=['fire']},{d20:[9]},false,0,30,0,false],
  ['temporary',s=>{s.actors.pc.tempHp=7},{d20:[10]},true,5,30,2,false],
  ['automatic',s=>{s.actors.pc.conditions.push('paralyzed')},undefined,false,11,19,0,false],
  ['zero-hp',s=>{s.actors.pc.hp=5},{d20:[9]},false,11,0,0,false],
 ]){
  const v=open(name,adjust,combat),before=JSON.parse(raw());
  const p=preview(v,intent()),r=p.rollRequest;
  assert.equal(r.effect,'burning-hands');assert.equal(r.ability,'dex');assert(!Object.hasOwn(r,'dc')&&!Object.hasOwn(r,'damageDice')&&!Object.hasOwn(r,'origin'));
  const envelope={requestId:p.requestId,authorization:'player-intent'};
  if(dice){
   reject('commit',envelope,/Waiting for the player/);
   reject('commit',{...envelope,playerDice:{...dice,damageDice:[1,1,1]}},/exactly the requested saving throw dice/);
   reject('commit',{...envelope,playerDice:{...dice,damage:0}},/exactly the requested saving throw dice/);
   reject('commit',{...envelope,playerDice:{...dice,total:99}},/exactly the requested saving throw dice/);
  }else reject('commit',{...envelope,playerDice:{d20:[20]}},/Unexpected dice/);
  const repeated=preview(v,intent());reject('commit',{...envelope,...(dice?{playerDice:dice}:{})},/preview was replaced/);
  reject('preview',{revision:v.revision-1,intent:intent()},/save changed/);
  const unchanged=raw();edit(s=>s.actors.pc.hp--);
  reject('commit',{requestId:repeated.requestId,authorization:'player-intent',...(dice?{playerDice:dice}:{})},/exact private save changed/);writeFileSync(path,unchanged);
  const result=commit(repeated,dice),after=JSON.parse(raw()),d=result.outcome;
  assert.equal(d.success,success);assert.equal(d.damage,damage);assert.equal(d.hp,hp);assert.equal(d.tempHp,temp);
  assert.equal(after.actors.pc.hp,hp);assert.equal(after.actors.pc.tempHp,temp);
  assert.equal(after.revision,before.revision+1);assert.deepEqual(after.combat,before.combat);
  assert.deepEqual(after.actors.pc.slots,before.actors.pc.slots);
  assert.deepEqual(after.actors.sentinel,before.actors.sentinel);
  assert.equal(after.events.at(-1).details.rawDamage,11);
  assert.equal(after.events.at(-1).details.afterSave,success?5:11);
  if(name==='zero-hp')assert(after.actors.pc.conditions.includes('prone'));
  reject('commit',{requestId:repeated.requestId,authorization:'player-intent',...(dice?{playerDice:dice}:{})},/already been applied/);
  if(hp>0)reject('preview',{revision:result.revision,intent:intent()},/trigger was already resolved/);
  assert.deepEqual(cli('resume'),result.view);
 }
 let v=open('invalid');
 for(const changes of [
  {effect:null},{effect:{spell:'fireball',damageDice:[3,3,5]}},
  {effect:{spell:'burning-hands',damageDice:[1,1]}},
  {effect:{spell:'burning-hands',damageDice:[1,1,7]}},
  {effect:{spell:'burning-hands',damageDice:[1,1,1],damage:0}},
  {ability:'wis'},{origin:undefined},{origin:{x:3,y:5}},{origin:{x:7,y:5}}
 ])reject('preview',{revision:v.revision,intent:intent(changes)},/reviewed first-level Burning Hands|invalid reviewed save origin/);
 // Follow-up concentration is a distinct mandatory persisted receipt.
 for(const [name,adjust,dex,con,damage,maintained,pending] of [
  ['con-pass',()=>{},{d20:[10],bless:1},{d20:[7],bless:1},5,true,true],
  ['con-fail',()=>{},{d20:[10],bless:1},{d20:[6],bless:1},5,false,true],
  ['con-temp',s=>{s.actors.pc.tempHp=20},{d20:[9],bless:1},{d20:[7],bless:1},5,true,true],
  ['con-immune',s=>{s.actors.pc.immunities=['fire']},{d20:[10],bless:1},null,0,true,false],
  ['con-drop',s=>{s.actors.pc.hp=1},{d20:[9],bless:1},null,5,false,false],
  ['con-vulnerable',s=>{s.actors.pc.maxHp=s.actors.pc.hp=80;s.actors.pc.vulnerabilities=['fire']},{d20:[1],bless:1},{d20:[7],bless:1},22,false,true],
  ['con-outside',()=>{},{d20:[1],bless:1},{d20:[20],bless:1},11,true,true]
 ]){
  const v=open(name,s=>{s.actors.pc.concentration={spell:'bless',targets:['pc'],expiresRound:100};s.actors.pc.ability.con=2;adjust(s)},name!=='con-outside');
  // The fixture is intentionally fictional; Bless's early casting is not implemented here.
  const b=JSON.parse(raw()),r=commit(preview(v,intent()),dex),after=JSON.parse(raw());
  assert.equal(r.outcome.damage,damage);assert.equal(r.outcome.concentrationPending,pending);
  assert.deepEqual(after.combat,b.combat);
  if(!pending){assert.equal(!!after.actors.pc.concentration,maintained);assert(!r.view.concentrationSave);continue;}
  assert(r.view.concentrationSave.needsRoll);assert.deepEqual(cli('resume'),r.view);
  const count={n:0},engineCheck=engine(()=>{count.n++;return .99});
  const tamper=structuredClone(after);tamper.concentrationSavePending.damage++;
  assert.throws(()=>engineCheck.validate(tamper),/invalid pending concentration save/);
  delete tamper.concentrationSavePending;assert.throws(()=>engineCheck.validate(tamper),/missing pending concentration save/);
  const direct=engineCheck.resolve(after,{type:'playerConcentrationSave',actor:'pc',id:'direct-con-test',expectedRevision:after.revision,playerApproved:true,rollMode:'player',playerDice:con});
  assert.equal(direct.details.maintained,maintained);assert.equal(count.n,0);
  reject('preview',{revision:r.revision,intent:{kind:'end-turn'}},/pending concentration save/);
  const ci={kind:'concentration-save',rollByPlayer:true},p=preview(r.view,ci),env={requestId:p.requestId,authorization:'player-intent'};
  assert.equal(p.rollRequest.dc,Math.max(10,Math.floor(damage/2)));assert.equal(p.rollRequest.modifier,2);assert.equal(p.rollRequest.bless,true);
  reject('commit',env,/Waiting for the player/);
  reject('commit',{...env,playerDice:{...con,total:99}},/exactly the requested saving throw dice/);
  const newer=preview(r.view,ci);reject('commit',{...env,playerDice:con},/preview was replaced/);
  const result=commit(newer,con),final=JSON.parse(raw());
  assert.equal(result.outcome.maintained,maintained);assert.equal(!!final.actors.pc.concentration,maintained);assert.equal(final.actors.pc.hp,after.actors.pc.hp);assert.equal(final.actors.pc.tempHp,after.actors.pc.tempHp);assert.deepEqual(final.combat,after.combat);assert(!final.concentrationSavePending);
  assert.deepEqual(cli('resume'),result.view);
  reject('commit',{requestId:newer.requestId,authorization:'player-intent',playerDice:con},/already been applied/);
  reject('preview',{revision:result.revision,intent:ci},/pending player concentration save/);
 }

 v=open('direct');
 const s=JSON.parse(raw());let calls=0;const e=engine(()=>{calls++;return .99;});
 const {kind,dmReviewed,rollByPlayer,...fields}=intent();
 const cmd={...fields,type:'savingThrow',id:'fixture-effect-direct',expectedRevision:s.revision,actor:'pc',dmApproved:true,playerApproved:true,rollMode:'player',playerDice:{d20:[10]}};
 assert.throws(()=>e.resolve(s,{...cmd,rollMode:undefined}),/unexpected player dice/);
 assert.throws(()=>e.resolve(s,{...cmd,dmApproved:false}),/reviewed trigger/);
 assert.equal(e.resolve(s,cmd).details.damage,5);assert.equal(calls,0);
} finally {rmSync(dir,{recursive:true,force:true})}
console.log('Reviewed Burning Hands target effect through fictional CLI: raw dice, half damage, fire mitigation, temporary HP/0 HP, one receipt with unchanged turn ledger, stale/replay/duplicate/spoof guards and cold resume passed.');
