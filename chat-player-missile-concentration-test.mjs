import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {engine} from './engine.mjs';
const dir=mkdtempSync(join(tmpdir(),'dmgpt-missile-concentration-'));
const rng=join(dir,'fixture-rng.mjs');writeFileSync(rng,'Math.random=()=>0.99;\n');
let path;
const cli=(verb,payload)=>JSON.parse(execFileSync(process.execPath,['--import',rng,'chat-cli.mjs',verb,path,...(payload===undefined?[]:[JSON.stringify(payload)])],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const raw=()=>readFileSync(path,'utf8');
const preview=(v,intent)=>cli('preview',{revision:v.revision,intent});
const commit=(p,dice)=>cli('commit',{requestId:p.requestId,authorization:'player-intent',...(dice?{playerDice:dice}:{})});
const reject=(verb,payload,pattern)=>{const before=raw(),p=existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null;assert.throws(()=>cli(verb,payload),pattern);assert.equal(raw(),before);assert.equal(existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null,p)};
const intent={kind:'concentration-save',rollByPlayer:true};
try{
 for(const [name,adjust,expected,pending,maintained] of [
  ['all-to-pc',()=>{},15,true,true],
  ['resistant',s=>{s.actors.pc.resistances=['force'];s.actors.pc.tempHp=20},7,true,false],
  ['immune',s=>s.actors.pc.immunities=['force'],0,false,true],
  ['knockout',s=>s.actors.pc.hp=1,15,false,false],
  ['legacy',s=>delete s.combat.playerConcentrationSaves,15,false,true]
 ]){
  path=join(dir,name+'.json');let v=cli('new-demo');v=commit(preview(v,{kind:'begin',target:'sentinel'})).view;
  const s=JSON.parse(raw());Object.assign(s.actors.pc,{hp:40,maxHp:40,tempHp:0,concentration:{spell:'bless',targets:['pc'],expiresRound:100}});
  s.actors.pc.ability.con=2;Object.assign(s.actors.sentinel,{spells:['magic-missile'],slots:{1:1},maxSlots:{1:1},spellAbility:'int'});adjust(s);writeFileSync(path,JSON.stringify(s));
  const ended=commit(preview(cli('resume'),{kind:'end-turn'})),a=JSON.parse(raw()),hits=a.events.filter(e=>e.command.type==='cast');
  assert.equal(hits.length,1);assert.equal(hits[0].details.hits[0].damage,expected);
  assert.equal(a.actors.sentinel.slots[1],0);assert.equal(!!a.concentrationSavePending,pending);
  if(!pending){assert.equal(!!a.actors.pc.concentration,maintained);continue}
  assert.equal(a.events.at(-1).id,hits[0].id);assert.equal(a.combat.economy.action,false);
  assert.deepEqual(cli('resume'),ended.view);
  const p=preview(ended.view,intent),dice={d20:[maintained?8:1],bless:1};
  const result=commit(p,dice),b=JSON.parse(raw());
  assert.equal(result.outcome.maintained,maintained);assert.equal(b.actors.pc.hp,a.actors.pc.hp);assert.equal(b.actors.pc.tempHp,a.actors.pc.tempHp);assert.equal(b.actors.sentinel.slots[1],0);
  assert.equal(b.events.filter(e=>e.command.type==='cast').length,1);assert.deepEqual(cli('resume'),result.view);
 }
 // One actual multi-target cast via the engine's reviewed NPC command entry.
 // The chat CLI reopens the paused result and consumes its exact receipt.
 path=join(dir,'multi.json');cli('new-demo');let s=JSON.parse(raw());
 Object.assign(s.actors.pc,{hp:40,maxHp:40,tempHp:0,concentration:{spell:'bless',targets:['pc'],expiresRound:100}});
 s.actors.pc.ability.con=2;
 const ally=structuredClone(s.actors.pc);Object.assign(ally,{id:'ally',name:'Ally',control:'companion',pos:{x:4,y:5},concentration:null});s.actors.ally=ally;
 Object.assign(s.actors.sentinel,{spells:['magic-missile'],slots:{1:1},maxSlots:{1:1},spellAbility:'int'});
 let calls=0;const e=engine(()=>{calls++;return .99});
 const go=(type,extra)=>{const r=e.resolve(s,{type,id:'fixture-'+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details};
 go('start',{participants:['pc','ally','sentinel'],playerConcentrationSaves:true});
 while(s.combat.order[s.combat.index]!=='sentinel')go('endTurn',{actor:s.combat.order[s.combat.index],playerApproved:true});
 const prior=calls,d=go('cast',{actor:'sentinel',spell:'magic-missile',targets:['pc','ally','pc']});assert.equal(calls-prior,1);
 assert.deepEqual(d.hits.map(x=>[x.id,x.damage]),[['pc',10],['ally',5]]);
 assert.equal(s.actors.pc.hp,30);assert.equal(s.actors.ally.hp,35);assert.equal(s.actors.sentinel.slots[1],0);assert.equal(s.concentrationSavePending.damage,10);
 const a=structuredClone(s);writeFileSync(path,JSON.stringify(a));const v=cli('resume');assert(v.concentrationSave.needsRoll);
 for(const change of [x=>x.concentrationSavePending.damage++,x=>x.events.at(-1).command.targets.reverse().splice(1,1,'pc'),x=>x.events.at(-1).details.hits[1].hp++,x=>x.events.at(-1).details.die--,x=>x.combat.economy.slotSpent=false]){
  const altered=structuredClone(a);change(altered);assert.throws(()=>e.validate(altered),/invalid pending concentration save/);
 }
 const p=preview(v,intent),dice={d20:[8],bless:1};
 const direct=engine(()=>{throw Error('unexpected RNG')}).resolve(a,{type:'playerConcentrationSave',actor:'pc',id:'direct',expectedRevision:a.revision,playerApproved:true,rollMode:'player',playerDice:dice});
 assert.equal(direct.state.actors.pc.hp,30);assert.equal(direct.state.actors.ally.hp,35);assert.deepEqual(direct.state.combat,a.combat);
 reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:{...dice,total:99}},/exactly the requested saving throw dice/);
 reject('preview',{revision:v.revision-1,intent},/save changed/);
 const newer=preview(v,intent);reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:dice},/preview was replaced/);
 const original=raw(),altered=JSON.parse(original);altered.actors.pc.gold++;writeFileSync(path,JSON.stringify(altered));reject('commit',{requestId:newer.requestId,authorization:'player-intent',playerDice:dice},/exact private save changed/);writeFileSync(path,original);
 const result=commit(newer,dice),b=JSON.parse(raw());assert(result.outcome.maintained);assert.equal(b.actors.pc.hp,30);assert.equal(b.actors.ally.hp,35);assert.equal(b.actors.sentinel.slots[1],0);assert.equal(b.events.filter(x=>x.command.type==='cast').length,1);assert.deepEqual(cli('resume'),result.view);
 reject('commit',{requestId:newer.requestId,authorization:'player-intent',playerDice:dice},/already been applied/);
}finally{rmSync(dir,{recursive:true,force:true})}
console.log('Magic Missile grouped simultaneous damage: one cast, all targets resolved, player concentration interrupted once; cold CLI resume/replay/tamper/legacy checks passed.');
