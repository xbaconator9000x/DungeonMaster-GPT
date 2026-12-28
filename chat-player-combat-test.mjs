import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const dir=mkdtempSync(join(tmpdir(),'dmgpt-combat-fixture-'));
const rng=join(dir,'fictional-rng.mjs');writeFileSync(rng,'Math.random=()=>0.99;\n');
let path;
const cli=(verb,payload)=>JSON.parse(execFileSync(process.execPath,['--import',rng,'chat-cli.mjs',verb,path,...(payload===undefined?[]:[JSON.stringify(payload)])],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const raw=()=>readFileSync(path,'utf8');
const reject=(verb,payload)=>{const before=raw();assert.throws(()=>cli(verb,payload));assert.equal(raw(),before);};
const preview=(v,intent)=>cli('preview',{revision:v.revision,intent});
const commit=(p,dice)=>cli('commit',{requestId:p.requestId,authorization:'player-intent',...(dice===undefined?{}:{playerDice:dice})});
try{
 for(const [name,chosen,condition,wantHit,wantCrit] of [
  ['miss',1,null,false,false],['hit',18,null,true,false],['critical',20,null,true,true],
  ['advantage',20,'restrained',true,true],['disadvantage',1,'poisoned',false,false]
 ]){
  path=join(dir,name+'.json');let v=cli('new-demo');
  if(condition){const s=JSON.parse(raw());s.actors[condition==='restrained'?'sentinel':'pc'].conditions.push(condition);writeFileSync(path,JSON.stringify(s));}
  v=commit(preview(v,{kind:'begin',target:'sentinel'})).view;
  const p=preview(v,{kind:'attack',target:'sentinel',rollByPlayer:true}),r=p.rollRequest;
  assert.equal(r.kind,'weapon-attack');assert(!Object.hasOwn(r,'ac'));
  assert.equal(r.mode,condition==='restrained'?'advantage':condition==='poisoned'?'disadvantage':'normal');
  const d20=r.d20Count===1?[chosen]:[chosen,12],damage=Array(r.damageCount*(chosen===20?2:1)).fill(r.damageSides);
  const envelope={requestId:p.requestId,authorization:'player-intent'};
  reject('commit',envelope);
  reject('commit',{...envelope,playerDice:{d20,damage,total:999}});
  reject('commit',{...envelope,playerDice:{d20,damage:[...damage,1]}});
  reject('commit',{...envelope,playerDice:{d20:[21],damage}});
  const old=preview(v,{kind:'attack',target:'sentinel',rollByPlayer:true});
  reject('commit',{...envelope,playerDice:{d20,damage}});
  reject('preview',{revision:v.revision-1,intent:{kind:'attack',target:'sentinel',rollByPlayer:true}});
  const original=raw(),tampered=JSON.parse(original);tampered.actors.pc.hp--;writeFileSync(path,JSON.stringify(tampered));
  reject('commit',{requestId:old.requestId,authorization:'player-intent',playerDice:{d20,damage}});writeFileSync(path,original);
  const applied=commit(old,{d20,damage});assert(applied.saved);
  assert.equal(applied.outcome.hit,wantHit);assert.equal(applied.outcome.critical??false,wantCrit);
  assert.equal(applied.outcome.kept,chosen);assert.equal(applied.outcome.total,chosen+r.modifier);
  assert.deepEqual(applied.outcome.damageDice,damage);
  if(wantHit)assert.equal(applied.outcome.damage,damage.reduce((a,b)=>a+b,0)+r.damageModifier);
  const saved=JSON.parse(raw());assert.equal(saved.events.filter(e=>e.id==='chat-'+old.requestId).length,1);
  if(saved.combat)assert.equal(saved.combat.economy.action,false);
  reject('commit',{requestId:old.requestId,authorization:'player-intent',playerDice:{d20,damage}});
  assert.deepEqual(cli('resume'),applied.view);
 }
 console.log('Fictional CLI player weapon dice: hit, miss, critical, advantage, disadvantage; exact raw dice, rejected spoof/replay/replaced request, one action, cold resume passed.');
}finally{rmSync(dir,{recursive:true,force:true});}
