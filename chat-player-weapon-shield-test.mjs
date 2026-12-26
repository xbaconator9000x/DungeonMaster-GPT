import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {engine} from './engine.mjs';
import {formatChatHud} from './chat-hud.mjs';
const dir=mkdtempSync(join(tmpdir(),'dmgpt-weapon-shield-'));
const rng=join(dir,'rng.mjs');writeFileSync(rng,'Math.random=()=>0.65;\n');
let path;
const cli=(verb,payload)=>JSON.parse(execFileSync(process.execPath,['--import',rng,'chat-cli.mjs',verb,path,...(payload===undefined?[]:[JSON.stringify(payload)])],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const raw=()=>readFileSync(path,'utf8'), load=()=>JSON.parse(raw());
const preview=(v,intent)=>cli('preview',{revision:v.revision,intent});
const commit=(p,dice)=>cli('commit',{requestId:p.requestId,authorization:'player-intent',...(dice?{playerDice:dice}:{})});
const reject=(verb,payload,pattern)=>{const before=raw(),p=existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null;assert.throws(()=>cli(verb,payload),pattern);assert.equal(raw(),before);assert.equal(existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null,p)};
const shield={kind:'shield',choice:'shield'},decline={kind:'shield',choice:'decline'};
const e=engine(()=>{throw Error('unexpected RNG')});
function fixture(name,adjust=()=>{}){
 path=join(dir,name+'.json');let v=cli('new-demo');
 v=commit(preview(v,{kind:'begin',target:'sentinel'})).view;
 const s=load(),pc=s.actors.pc,enemy=s.actors.sentinel;
 Object.assign(pc,{hp:40,maxHp:40,tempHp:3,ac:14,spells:['shield'],slots:{1:2},maxSlots:{1:2},concentration:{spell:'bless',targets:['pc'],expiresRound:100}});
 enemy.attack={name:'Test club',bonus:2,dice:1,sides:8,mod:1,range:5,type:'bludgeoning'};delete enemy.attackOptions;
 adjust(s);writeFileSync(path,JSON.stringify(s));
 return commit(preview(cli('resume'),{kind:'end-turn'})).view;
}
try{
 for(const [name,choice,adjust,wantHit,wantPause,wantDamage] of [
  ['blocked',shield,()=>{},false,false,0],
  ['decline',decline,()=>{},true,true,7],
  ['still-hit',shield,s=>s.actors.sentinel.attack.bonus=7,true,true,7],
  ['resist',decline,s=>s.actors.pc.resistances=['bludgeoning'],true,true,3],
  ['immune',decline,s=>s.actors.pc.immunities=['bludgeoning'],true,false,0],
 ]){
  const v=fixture(name,adjust),s=load(),q=s.attackShieldPending,r=q.result;
  assert.equal(s.actors.pc.hp,40);assert.equal(s.actors.pc.tempHp,3);
  assert.equal(s.combat.economy.action,false);assert.equal(s.combat.order[s.combat.index],'sentinel');
  assert.deepEqual(v.shieldReaction,{actor:'pc',trigger:'weapon-attack',needsChoice:true});
  assert.equal(v.combat.reaction,'shield');assert(v.combat.waitingForPlayer);
  assert(formatChatHud(v).includes('Shield against the incoming hit'));assert(!JSON.stringify(v).includes('committedAttack'));
  assert.deepEqual(cli('resume'),v);
  const event=s.events.at(-1);assert.equal(event.command.type,'attack');assert.equal(r.value,14);assert.equal(event.details.hit,undefined);
  for(const change of [x=>delete x.attackShieldPending,x=>x.attackShieldPending.result.value--,x=>x.attackShieldPending.result.damageDice[0]--,x=>x.events.at(-1).command.target='sentinel',x=>x.actors.pc.hp--,x=>x.actors.pc.slots[1]--,x=>x.combat.economy.action=true]){
   const altered=structuredClone(s);change(altered);assert.throws(()=>e.validate(altered),/pending attack Shield reaction/);
  }
  reject('preview',{revision:v.revision,intent:{kind:'end-turn'}},/pending Shield reaction/);
  reject('preview',{revision:v.revision,intent:{kind:'shield',choice:'invented'}},/whether to cast Shield/);
  const obsolete=preview(v,shield),p=preview(v,choice);
  reject('commit',{requestId:obsolete.requestId,authorization:'player-intent'},/preview was replaced/);
  reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:{damage:[1]}},/Unexpected dice/);
  assert.throws(()=>e.resolve(s,{type:'shieldWeaponAttack',id:'spoof',actor:'sentinel',expectedRevision:s.revision,playerApproved:true,choice:'shield'}),/invalid Shield reaction/);
  const d=e.resolve(s,{type:'shieldWeaponAttack',id:'direct',actor:'pc',expectedRevision:s.revision,playerApproved:true,choice:choice.choice});
  assert.equal(d.details.hit,wantHit);assert.equal(d.details.damage,wantDamage);assert.equal(d.details.value,r.value);assert.equal(d.details.total,r.total);
  assert.deepEqual(d.state.combat.economy,s.combat.economy);
  assert.equal(d.state.actors.pc.slots[1],choice===shield?1:2);assert.equal(d.state.combat.reactions.pc,choice!==shield);assert.equal(!!d.state.combat.shield,choice===shield);
  if(wantHit)assert.deepEqual(d.details.damageDice,r.damageDice);else assert.deepEqual(d.details.damageDice,[]);
  assert.equal(d.state.actors.pc.hp,40-Math.max(0,wantDamage-3));assert.equal(d.state.actors.pc.tempHp,Math.max(0,3-wantDamage));
  assert.equal(!!d.state.concentrationSavePending,wantPause);
  const applied=commit(p),after=load();assert.deepEqual(applied.outcome,{spell:'shield',used:choice===shield});
  assert(!after.attackShieldPending);assert.equal(after.events.filter(x=>x.command.type==='attack'&&x.command.actor==='sentinel').length,1);
  assert.deepEqual(cli('resume'),applied.view);
  reject('commit',{requestId:p.requestId,authorization:'player-intent'},/already been applied/);
  if(wantPause){
   const p2=preview(applied.view,{kind:'concentration-save',rollByPlayer:true});
   const done=commit(p2,{d20:[20],bless:1});assert(done.outcome.maintained);assert.equal(load().actors.pc.hp,after.actors.pc.hp);assert.deepEqual(cli('resume'),done.view);
  }
  assert(!load().combat.shield,'effect expires when actual CLI resumes next player turn');
 }
 // Miss, native natural one, no slot/reaction and legacy remain without pause.
 for(const [name,adjust] of [
  ['miss',s=>s.actors.sentinel.attack.bonus=-3],
  ['no-slot',s=>s.actors.pc.slots[1]=0],
  ['no-reaction',s=>s.combat.reactions.pc=false],
  ['legacy',s=>delete s.combat.playerConcentrationSaves]
 ]){
  fixture(name,adjust);assert(!load().attackShieldPending);
 }
 // Critical natural 20 is still a hit even with additional AC, and all
 // committed critical dice resolve once. No extra RNG on the choice.
 let s;
 // Direct engine ordinary attack with deterministic critical, fresh prior.
 path=join(dir,'critical.json');cli('new-demo');s=load();
 Object.assign(s.actors.pc,{hp:40,maxHp:40,ac:14,spells:['shield'],slots:{1:2},maxSlots:{1:2},initiativeModifier:10});
 s.actors.sentinel.attack={name:'Club',bonus:2,dice:1,sides:8,mod:1,range:5,type:'bludgeoning'};delete s.actors.sentinel.attackOptions;s.actors.sentinel.pos={x:s.actors.pc.pos.x+1,y:s.actors.pc.pos.y};
 let count=0;const crit=engine(()=>{count++;return .99});
 const go=(type,extra)=>{const out=crit.resolve(s,{type,id:'crit-'+s.revision,expectedRevision:s.revision,...extra});s=out.state;return out.details};
 go('start',{participants:['pc','sentinel'],playerConcentrationSaves:true});while(s.combat.order[s.combat.index]!=='sentinel')go('endTurn',{actor:s.combat.order[s.combat.index]});
 go('attack',{actor:'sentinel',target:'pc'});const committed=s.attackShieldPending.result;assert.equal(committed.value,20);assert.deepEqual(committed.damageDice,[8,8]);
 const final=e.resolve(s,{type:'shieldWeaponAttack',actor:'pc',choice:'shield',playerApproved:true,id:'crit-choice',expectedRevision:s.revision});
 assert(final.details.hit&&final.details.critical);assert.equal(final.details.damage,17);assert.equal(final.state.actors.pc.hp,23);assert.equal(final.state.actors.pc.slots[1],1);
}finally{rmSync(dir,{recursive:true,force:true})}
console.log('Incoming ordinary enemy weapon Shield: actual CLI pending/commit, exact attack/damage, decline, still-hit/crit, concentration, cold, stale/spoof, no-slot/legacy passed.');
