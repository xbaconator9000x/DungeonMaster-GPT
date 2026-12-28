import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {engine} from './engine.mjs';
const dir=mkdtempSync(join(tmpdir(),'dmgpt-death-save-test-'));
const rng=join(dir,'fixture-rng.mjs');writeFileSync(rng,'Math.random=()=>0.99;\n');
let path,calls=0;const e=engine(()=>{calls++;return .99});
const cli=(verb,payload)=>JSON.parse(execFileSync(process.execPath,['--import',rng,'chat-cli.mjs',verb,path,...(payload===undefined?[]:[JSON.stringify(payload)])],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const raw=()=>readFileSync(path,'utf8');
const reject=(verb,payload,patt)=>{const b=raw(),p=existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null;assert.throws(()=>cli(verb,payload),patt);assert.equal(raw(),b);assert.equal(existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null,p);};
function setup(name,{success=0,failure=0,bless=false,legacy=false,stable=false}={}){
 path=join(dir,name+'.json');let v=cli('new-demo');
 const start=cli('preview',{revision:v.revision,intent:{kind:'begin',target:'sentinel'}});
 v=cli('commit',{requestId:start.requestId,authorization:'player-intent'}).view;
 let s=JSON.parse(raw());assert.equal(s.combat.playerDeathSaves,true);
 // Fictional fixture only: simulate a player just reduced to 0 HP on
 // sentinel's turn, then run the actual engine turn transition.
 s.combat.index=s.combat.order.indexOf('sentinel');s.combat.economy={action:true,bonus:true,move:30,slotSpent:false};
 s.actors.pc.hp=0;s.actors.pc.conditions=['prone'];s.actors.pc.death={success,failure,stable,dead:false};s.actors.pc.concentration=null;
 if(bless)s.actors.sentinel.concentration={spell:'bless',targets:['pc'],expiresRound:100};
 if(legacy)delete s.combat.playerDeathSaves;
 const pre=calls;const applied=e.resolve(s,{type:'endTurn',actor:'sentinel',id:'fixture-end-sentinel',expectedRevision:s.revision});
 assert.equal(calls-pre,legacy&&!stable?1:0);
 writeFileSync(path,JSON.stringify(applied.state));
 return cli('resume');
}
try{
 for(const row of [
  ['failure',{}, {d20:[9]},'failure',0,1,0,false,false],
  ['success',{}, {d20:[10]},'success',1,0,0,false,false],
  ['one',{bless:true},{d20:[1],bless:4},'failure',0,2,0,false,false],
  ['twenty',{success:2,failure:2},{d20:[20]},'revived',0,0,1,false,false],
  ['stable',{success:2},{d20:[10]},'stable',0,0,0,true,false],
  ['dead',{failure:1},{d20:[1]},'dead',0,3,0,false,true],
  ['bless',{bless:true},{d20:[8],bless:2},'success',1,0,0,false,false],
 ]){
  const [name,options,dice,status,successes,failures,hp,stable,dead]=row,v=setup(name,options);
  assert.equal(v.combat.deathSave.needsRoll,true);assert.equal(v.combat.deathSave.successes,options.success??0);assert.equal(v.combat.deathSave.failures,options.failure??0);
  assert(!Object.hasOwn(v.combat,'movement'));
  const intent={kind:'death-save',rollByPlayer:true};const pre=cli('preview',{revision:v.revision,intent});
  assert.deepEqual(pre.rollRequest,{requestId:pre.requestId,kind:'death-saving-throw',d20Count:1,mode:'normal',modifier:0,bless:!!options.bless,successes:options.success??0,failures:options.failure??0});
  const envelope={requestId:pre.requestId,authorization:'player-intent'};
  reject('preview',{revision:v.revision,intent:{kind:'end-turn'}},/pending death saving throw/);
  reject('commit',envelope,/Waiting for the player/);
  for(const bad of [{...dice,total:20},{...dice,d20:[0]},{...dice,d20:[1,20]},{...dice,bless:5}]){
   reject('commit',{...envelope,playerDice:bad},/exactly the requested saving throw dice/);
  }
  const newer=cli('preview',{revision:v.revision,intent});reject('commit',{...envelope,playerDice:dice},/preview was replaced/);
  const before=JSON.parse(raw());const receipt=cli('commit',{requestId:newer.requestId,authorization:'player-intent',playerDice:dice});
  assert.equal(receipt.outcome.status,status);assert.equal(receipt.outcome.successes,successes);assert.equal(receipt.outcome.failures,failures);
  assert.equal(receipt.outcome.hp,hp);assert.equal(receipt.outcome.stable,stable);assert.equal(receipt.outcome.dead,dead);
  const after=JSON.parse(raw());assert.equal(after.revision,before.revision+1);assert.equal(after.combat.index,before.combat.index);assert.equal(after.combat.round,before.combat.round);assert(!after.combat.deathSavePending);
  assert.deepEqual(before.actors.sentinel,after.actors.sentinel);assert.equal(after.actors.pc.hp,hp);
  if(hp){assert.equal(after.combat.economy.move,after.actors.pc.speed);assert(after.combat.economy.action&&after.combat.economy.bonus&&after.combat.reactions.pc);assert(after.actors.pc.conditions.includes('prone'))}else assert(!after.combat.economy.action&&!after.combat.economy.bonus&&!after.combat.reactions.pc);
  assert.deepEqual(cli('resume'),receipt.view);reject('commit',{requestId:newer.requestId,authorization:'player-intent',playerDice:dice},/already been applied/);
  reject('preview',{revision:receipt.revision,intent},/pending player death save/);
 }
 // Direct engine guard: the only allowed decision is the raw roll; no RNG.
 const v=setup('direct'),s=JSON.parse(raw()),pre=calls;
 assert.throws(()=>e.resolve(s,{type:'endTurn',id:'bypass',actor:'pc',expectedRevision:s.revision}),/resolve pending player death save/);
 const cmd={type:'playerDeathSave',id:'direct-roll',actor:'pc',expectedRevision:s.revision,playerApproved:true,rollMode:'player',playerDice:{d20:[10]}};
 assert.equal(e.resolve(s,cmd).details.status,'success');assert.equal(calls,pre);
 const corrupted=structuredClone(s);corrupted.combat.deathSavePending.round++;assert.throws(()=>e.validate(corrupted),/invalid pending player death save/);
 // Genuine engine attack damages a fictional 1-HP player and the next
 // turn defers the death save rather than rolling it on their behalf.
 path=join(dir,'actual-damage.json');let actual=cli('new-demo');
 const begin=cli('preview',{revision:actual.revision,intent:{kind:'begin',target:'sentinel'}});
 actual=cli('commit',{requestId:begin.requestId,authorization:'player-intent'}).view;
 let battle=JSON.parse(raw());battle.actors.pc.hp=1;battle.actors.pc.maxHp=20;battle.actors.pc.tempHp=0;
 assert.equal(battle.combat.order[battle.combat.index],'pc');
 battle=e.resolve(battle,{type:'endTurn',actor:'pc',id:'actual-end-pc',expectedRevision:battle.revision}).state;
 assert.equal(battle.combat.order[battle.combat.index],'sentinel');
 battle=e.resolve(battle,{type:'attack',actor:'sentinel',target:'pc',id:'actual-enemy-hit',expectedRevision:battle.revision}).state;
 assert.equal(battle.actors.pc.hp,0);assert(!battle.actors.pc.death.dead);
 const beforeTurn=calls;
 battle=e.resolve(battle,{type:'endTurn',actor:'sentinel',id:'actual-end-enemy',expectedRevision:battle.revision}).state;
 assert.equal(calls,beforeTurn);assert.equal(battle.combat.deathSavePending.actor,'pc');
 writeFileSync(path,JSON.stringify(battle));const actualView=cli('resume');
 const death=cli('preview',{revision:actualView.revision,intent:{kind:'death-save',rollByPlayer:true}});
 assert.equal(cli('commit',{requestId:death.requestId,authorization:'player-intent',playerDice:{d20:[20]}}).outcome.hp,1);
 // Legacy ordinary/GM engine rolls automatically; stable players do not roll.
 const legacy=setup('legacy',{legacy:true});assert(!legacy.combat.deathSave);assert.equal(JSON.parse(raw()).actors.pc.hp,1);
 const stable=setup('already-stable',{stable:true});assert(!stable.combat.deathSave);
} finally {rmSync(dir,{recursive:true,force:true});}
console.log('PASS fictional death-save CLI and engine: unmodified raw d20, Bless, 1/20, 3 successes/failures, pending gate, no RNG, receipts and cold resume, legacy auto path and stable no-roll.');
