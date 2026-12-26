import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {engine} from './engine.mjs';

const dir=mkdtempSync(join(tmpdir(),'dmgpt-save-dice-fixture-'));
const rng=join(dir,'fictional-rng.mjs');writeFileSync(rng,'Math.random=()=>0.99;\n');
let path;
const cli=(verb,payload)=>JSON.parse(execFileSync(process.execPath,['--import',rng,'chat-cli.mjs',verb,path,...(payload===undefined?[]:[verb==='commit-roll'?payload:JSON.stringify(payload)])],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const raw=()=>readFileSync(path,'utf8');
const edit=fn=>{const s=JSON.parse(raw());fn(s);writeFileSync(path,JSON.stringify(s));};
const reject=(verb,payload,pattern)=>{
 const before=raw(),pending=existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null;
 assert.throws(()=>cli(verb,payload),pattern);assert.equal(raw(),before);
 assert.equal(existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null,pending);
};
const preview=(v,intent)=>cli('preview',{revision:v.revision,intent});
const commit=(p,dice)=>cli('commit',{requestId:p.requestId,authorization:'player-intent',...(dice===undefined?{}:{playerDice:dice})});
const intent=(ability='dex',other={})=>({kind:'saving-throw',ability,dc:14,reason:'Private fictional hazard',saveId:'fixture-hazard-1',dmReviewed:true,rollByPlayer:true,...other});
function open(name,adjust=()=>{},combat=false){
 path=join(dir,name+'.json');let v=cli('new-demo');
 edit(s=>{const a=s.actors.pc;a.ability={str:1,dex:2,con:3,int:0,wis:-1,cha:0};a.proficiency=2;a.saveProficiencies=['dex','con'];adjust(s);});
 if(combat)v=commit(preview(v,{kind:'begin',target:'sentinel'})).view;
 return v;
}
try {
 // Natural 20 and 1 are ordinary totals on non-death saves.
 for(const [name,ability,dc,chosen,mode,modifier,adjust,bless,success] of [
  ['success','dex',14,10,'normal',4,()=>{},null,true],
  ['failure','wis',14,14,'normal',-1,()=>{},null,false],
  ['natural-20-fails','cha',25,20,'normal',0,()=>{},null,false],
  ['natural-1-succeeds','con',6,1,'normal',5,()=>{},null,true],
  ['imported-override','dex',14,7,'normal',7,s=>s.actors.pc.saveModifiers={str:-1,dex:7,con:1,int:0,wis:2,cha:4},null,true],
  ['restrained','dex',14,8,'disadvantage',4,s=>s.actors.pc.conditions.push('restrained'),null,false],
  ['poisoned-is-not-save-disadvantage','con',14,9,'normal',5,s=>s.actors.pc.conditions.push('poisoned'),null,true],
  ['bless','con',14,6,'normal',5,s=>s.actors.pc.concentration={spell:'bless',targets:['pc'],expiresRound:10},3,true],
  ['dodge','dex',14,12,'advantage',4,()=>{},null,true],
 ]){
  let v=open(name,adjust,name==='dodge');
  if(name==='dodge')v=commit(preview(v,{kind:'dodge'})).view;
  const p=preview(v,intent(ability,{dc})),r=p.rollRequest;
  assert.equal(r.kind,'saving-throw');assert.equal(r.ability,ability);assert.equal(r.mode,mode);
  assert.equal(r.modifier,modifier);assert.equal(r.bless,bless!==null);assert.equal(r.automaticFailure,false);
  assert.deepEqual(cli('pending-roll'),{rollRequest:r});
  assert(!Object.hasOwn(r,'dc')&&!Object.hasOwn(r,'reason')&&!Object.hasOwn(r,'saveId')&&!Object.hasOwn(r,'origin'));
  const d20=mode==='normal'?[chosen]:mode==='advantage'?[5,chosen]:[16,chosen];
  assert.equal(r.d20Count,d20.length);
  const playerDice={d20,...(bless!==null?{bless}:{})},envelope={requestId:p.requestId,authorization:'player-intent'};
  reject('commit',envelope,/Waiting for the player/);
  reject('commit',{...envelope,playerDice:{...playerDice,total:999}},/exactly the requested saving throw dice/);
  reject('commit',{...envelope,playerDice:{...playerDice,modifier:99}},/exactly the requested saving throw dice/);
  reject('commit',{...envelope,playerDice:{...playerDice,dc:1}},/exactly the requested saving throw dice/);
  reject('commit',{...envelope,playerDice:{...playerDice,d20:[21]}},/exactly the requested saving throw dice/);
  reject('commit',{...envelope,playerDice:{...playerDice,d20:[...d20,1]}},/exactly the requested saving throw dice/);
  if(bless!==null){
   reject('commit',{...envelope,playerDice:{d20}},/exactly the requested saving throw dice/);
   reject('commit',{...envelope,playerDice:{d20,bless:5}},/exactly the requested saving throw dice/);
  }else reject('commit',{...envelope,playerDice:{d20,bless:4}},/exactly the requested saving throw dice/);
  reject('commit',{...envelope,authorization:'approved',playerDice},/Clear player intent/);
  const old=preview(v,intent(ability,{dc}));
  reject('commit',{...envelope,playerDice},/preview was replaced/);
  reject('preview',{revision:v.revision-1,intent:intent(ability,{dc})},/save changed/);
  const original=raw();edit(s=>s.actors.pc.hp--);
  reject('commit',{requestId:old.requestId,authorization:'player-intent',playerDice},/exact private save changed/);writeFileSync(path,original);
  const before=JSON.parse(raw()),applied=commit(old,playerDice);assert(applied.saved);
  const out=applied.outcome;
  assert.deepEqual(out,{ability,success,automaticFailure:false,roller:'player',d20,kept:chosen,modifier,bless:bless??0,total:chosen+modifier+(bless??0)});
  const after=JSON.parse(raw());
  assert.equal(after.revision,before.revision+1);assert.equal(after.events.filter(e=>e.id==='chat-'+old.requestId).length,1);
  assert.deepEqual(after.actors,before.actors);assert.deepEqual(after.combat,before.combat);
  reject('commit',{requestId:old.requestId,authorization:'player-intent',playerDice},/already been applied/);
  reject('preview',{revision:applied.revision,intent:intent(ability,{dc})},/trigger was already resolved/);
  assert.deepEqual(cli('resume'),applied.view);
 }

 // Reviewed manual advantage cancels derived disadvantage.
 let v=open('cancel-mode',s=>s.actors.pc.conditions.push('restrained'));
 let p=preview(v,intent('dex',{mode:1}));
 assert.equal(p.rollRequest.mode,'normal');assert.equal(p.rollRequest.d20Count,1);
 assert.equal(commit(p,{d20:[11]}).outcome.total,15);

 // Automatic saving throw failure never requests, accepts, or generates dice.
 v=open('automatic-fail',s=>s.actors.pc.conditions.push('paralyzed'));
 p=preview(v,intent());
 assert.deepEqual(p.rollRequest,{requestId:p.requestId,kind:'saving-throw',ability:'dex',automaticFailure:true,d20Count:0,bless:false});
 reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:{d20:[20]}},/Unexpected dice/);
 reject('commit-roll','Roll '+p.requestId+' | d20: 20',/Unexpected dice/);
 assert.deepEqual(cli('pending-roll'),{rollRequest:p.rollRequest});
 const handoff=cli('pending-handoff');assert.deepEqual(cli('resume-pending',{expect:handoff}),{view:v,rollRequest:p.rollRequest});
 const before=JSON.parse(raw()),failed=cli('commit-roll','Roll '+p.requestId+' | no dice');
 assert.deepEqual(failed.outcome,{ability:'dex',success:false,automaticFailure:true});
 reject('commit-roll','Roll '+p.requestId+' | no dice',/already been applied/);
 assert.deepEqual(JSON.parse(raw()).actors,before.actors);assert.deepEqual(cli('resume'),failed.view);
 reject('preview',{revision:failed.revision,intent:intent()},/trigger was already resolved/);

 v=open('invalid-requests');
 for(const [changes,why] of [
  [{actor:'sentinel'},/not controlled/],
  [{dmReviewed:false},/Review the actual/],
  [{rollByPlayer:false},/Review the actual/],
  [{dc:0},/invalid reviewed/],
  [{ability:'luck'},/invalid reviewed/],
  [{reason:''},/invalid reviewed/],
  [{saveId:'not valid!'},/invalid reviewed/],
  [{mode:2},/invalid reviewed/],
  [{origin:{x:999,y:1}},/invalid reviewed save origin/],
  [{ability:'wis',origin:{x:3,y:1}},/invalid reviewed save origin/],
 ])reject('preview',{revision:v.revision,intent:intent('dex',changes)},why);
 edit(s=>{s.actors.sentinel.pos={x:4,y:3};s.maps.waypost.walls.push({x:3,y:4});s.map.walls.push({x:3,y:4});});
 reject('preview',{revision:v.revision,intent:intent('dex',{origin:{x:3,y:2}})},/total cover/);

 v=open('enemy-turn',()=>{},true);
 edit(s=>{s.combat.index=s.combat.order.indexOf('sentinel');});
 reject('preview',{revision:v.revision,intent:intent()},/Wait for the current turn/);

 // Explicit physical low-wall cover contributes to a Dexterity save but never exposes the DC.
 v=open('partial-cover',s=>{
  s.actors.pc.pos={x:5,y:5};
  s.maps.waypost.obstacles=[{id:'low-wall',x:3,y:5,height:4,blocksMove:true,blocksSight:false,blocksEffect:true,hidden:false}];
 });
 const cover=engine(()=>0).coverBetween(JSON.parse(raw()),{x:1,y:5},{x:5,y:5});
 assert(cover.cover>=2&&!cover.total);
 p=preview(v,intent('dex',{origin:{x:1,y:5}}));
 assert.equal(p.rollRequest.modifier,4+cover.cover);
 const coverResult=commit(p,{d20:[10]});assert.equal(coverResult.outcome.total,14+cover.cover);assert(coverResult.outcome.success);
 assert.deepEqual(cli('resume'),coverResult.view);

 // Reviewed physical cover and imported proficiency modifier are recomputed in the engine.
 v=open('engine-context');const s=JSON.parse(raw());let rngCalls=0;
 const e=engine(()=>{rngCalls++;return 0.99;});
 const cmd={type:'savingThrow',id:'engine-guard',expectedRevision:s.revision,actor:'pc',ability:'dex',dc:14,reason:'Fixture',saveId:'fixture-test',dmApproved:true,playerApproved:true,rollMode:'player',playerDice:{d20:[10]}};
 assert.throws(()=>e.resolve(s,{...cmd,dmApproved:false}),/reviewed trigger/);
 assert.throws(()=>e.resolve(s,{...cmd,playerApproved:false}),/reviewed trigger/);
 assert.throws(()=>e.resolve(s,{...cmd,rollMode:undefined}),/unexpected player dice/);
 const direct=e.resolve(s,cmd);assert.equal(direct.details.success,true);assert.equal(direct.details.total,14);
 assert.equal(rngCalls,0);
 assert.throws(()=>e.resolve(direct.state,{...cmd,id:'new-id',expectedRevision:direct.state.revision}),/trigger was already resolved/);
 assert.throws(()=>e.resolve(s,{...cmd,rollMode:undefined,playerDice:undefined}),/unexpected player dice/);
 const {playerDice,rollMode,saveId,...legacy}=cmd;
 const auto=e.resolve(s,legacy);
 assert.equal(auto.details.total,24);assert.equal(auto.details.success,true);assert(rngCalls>0);
} finally {rmSync(dir,{recursive:true,force:true});}
console.log('Fictional CLI player save dice: abilities, proficiency/imported modifier, Dodge/restrained, Bless, automatic failure, no natural 1/20 override, exact raw dice, no action/state effect, stale/replay/trigger protections, cold resume passed.');
