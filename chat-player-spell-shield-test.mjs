import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {engine} from './engine.mjs';
import {formatChatHud} from './chat-hud.mjs';
const dir=mkdtempSync(join(tmpdir(),'dmgpt-spell-shield-'));
const rng=join(dir,'rng.mjs');writeFileSync(rng,'Math.random=()=>0.65;\n');
let path;
const cli=(verb,payload)=>JSON.parse(execFileSync(process.execPath,['--import',rng,'chat-cli.mjs',verb,path,...(payload===undefined?[]:[JSON.stringify(payload)])],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const raw=()=>readFileSync(path,'utf8'),load=()=>JSON.parse(raw());
const preview=(v,intent)=>cli('preview',{revision:v.revision,intent});
const commit=(p,dice)=>cli('commit',{requestId:p.requestId,authorization:'player-intent',...(dice?{playerDice:dice}:{})});
const reject=(verb,payload,pattern)=>{const before=raw(),p=existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null;assert.throws(()=>cli(verb,payload),pattern);assert.equal(raw(),before);assert.equal(existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null,p)};
const shield={kind:'shield',choice:'shield'},decline={kind:'shield',choice:'decline'};
const e=engine(()=>{throw Error('unexpected RNG')});
function fixture(name,spell,adjust=()=>{}){
 path=join(dir,name+'.json');let v=cli('new-demo');
 v=commit(preview(v,{kind:'begin',target:'sentinel'})).view;
 const s=load(),pc=s.actors.pc,enemy=s.actors.sentinel;
 Object.assign(pc,{hp:40,maxHp:40,tempHp:3,ac:14,spells:['shield'],slots:{1:2},maxSlots:{1:2},concentration:{spell:'bless',targets:['pc'],expiresRound:100}});
 Object.assign(enemy,{spells:[spell],spellAbility:'int',slots:{1:1},maxSlots:{1:1},proficiency:2});enemy.ability.int=0;
 adjust(s);writeFileSync(path,JSON.stringify(s));
 return commit(preview(cli('resume'),{kind:'end-turn'})).view;
}
try{
 for(const [name,spell,choice,adjust,wantHit,wantPause,wantDamage] of [
  ['fire-blocked','fire-bolt',shield,()=>{},false,false,0],
  ['force-blocked','eldritch-blast',shield,()=>{},false,false,0],
  ['decline','fire-bolt',decline,()=>{},true,true,7],
  ['still-hit','eldritch-blast',shield,s=>s.actors.sentinel.ability.int=4,true,true,7],
  ['resist','fire-bolt',decline,s=>s.actors.pc.resistances=['fire'],true,true,3],
  ['immune','eldritch-blast',decline,s=>s.actors.pc.immunities=['force'],true,false,0],
  ['scaled','fire-bolt',decline,s=>{s.actors.sentinel.level=5},true,true,14],
 ]){
  const v=fixture(name,spell,adjust),s=load(),q=s.spellShieldPending,r=q.result;
  assert.equal(s.actors.pc.hp,40);assert.equal(s.actors.pc.tempHp,3);
  assert.equal(s.actors.sentinel.slots[1],1);assert.equal(s.combat.economy.slotSpent,false);
  assert.equal(s.combat.economy.action,false);assert.equal(s.combat.order[s.combat.index],'sentinel');
  assert.deepEqual(v.shieldReaction,{actor:'pc',trigger:'spell-attack',needsChoice:true});
  assert.equal(v.combat.reaction,'shield');assert(v.combat.waitingForPlayer);
  assert(formatChatHud(v).includes('Shield against the incoming spell hit'));assert(!JSON.stringify(v).includes('committedAttack'));
  assert.deepEqual(cli('resume'),v);
  const event=s.events.at(-1);assert.equal(event.command.type,'cast');assert.equal(event.command.spell,spell);assert.equal(r.value,14);assert.equal(event.details.hit,undefined);
  for(const change of [x=>delete x.spellShieldPending,x=>x.spellShieldPending.result.value--,x=>x.spellShieldPending.result.damageDice[0]--,x=>{x.events.at(-1).command.target='sentinel';x.events.at(-1).command.targets=['sentinel']},x=>x.events.at(-1).command.spell='magic-missile',x=>x.actors.pc.hp--,x=>x.actors.pc.slots[1]--,x=>x.actors.sentinel.slots[1]--,x=>x.combat.economy.action=true]){
   const altered=structuredClone(s);change(altered);assert.throws(()=>e.validate(altered),/pending spell Shield reaction/);
  }
  reject('preview',{revision:v.revision,intent:{kind:'end-turn'}},/pending Shield reaction/);
  reject('preview',{revision:v.revision,intent:{kind:'shield',choice:'invented'}},/whether to cast Shield/);
  const obsolete=preview(v,shield),p=preview(v,choice);
  reject('commit',{requestId:obsolete.requestId,authorization:'player-intent'},/preview was replaced/);
  reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:{damage:[1]}},/Unexpected dice/);
  const old=raw(),modified=load();modified.actors.pc.gold++;writeFileSync(path,JSON.stringify(modified));reject('commit',{requestId:p.requestId,authorization:'player-intent'},/exact private save changed/);writeFileSync(path,old);
  assert.throws(()=>e.resolve(s,{type:'shieldSpellAttack',id:'spoof',actor:'sentinel',expectedRevision:s.revision,playerApproved:true,choice:'shield'}),/invalid Shield reaction/);
  const d=e.resolve(s,{type:'shieldSpellAttack',id:'direct',actor:'pc',expectedRevision:s.revision,playerApproved:true,choice:choice.choice});
  assert.equal(d.details.hit,wantHit);assert.equal(d.details.damage,wantDamage);assert.equal(d.details.value,r.value);assert.equal(d.details.total,r.total);assert.deepEqual(d.details.attackDice,r.dice);
  assert.deepEqual(d.state.combat.economy,s.combat.economy);assert.equal(d.state.actors.sentinel.slots[1],1);
  assert.equal(d.state.actors.pc.slots[1],choice===shield?1:2);assert.equal(d.state.combat.reactions.pc,choice!==shield);assert.equal(!!d.state.combat.shield,choice===shield);
  assert.deepEqual(d.details.dice,wantHit?r.damageDice:[]);
  assert.equal(d.state.actors.pc.hp,40-Math.max(0,wantDamage-3));assert.equal(d.state.actors.pc.tempHp,Math.max(0,3-wantDamage));
  assert.equal(!!d.state.concentrationSavePending,wantPause);
  const applied=commit(p),after=load();assert.deepEqual(applied.outcome,{spell:'shield',used:choice===shield});
  assert(!after.spellShieldPending);assert.equal(after.events.filter(x=>x.command.type==='cast'&&x.command.actor==='sentinel').length,1);
  assert.deepEqual(cli('resume'),applied.view);
  reject('commit',{requestId:p.requestId,authorization:'player-intent'},/already been applied/);
  if(wantPause){
   const p2=preview(applied.view,{kind:'concentration-save',rollByPlayer:true});
   const done=commit(p2,{d20:[20],bless:1});assert(done.outcome.maintained);assert.equal(load().actors.pc.hp,after.actors.pc.hp);assert.deepEqual(cli('resume'),done.view);
  }
  assert(!load().combat.shield,'effect expires when actual CLI resumes next player turn');
 }
 for(const [name,adjust] of [
  ['miss',s=>s.actors.sentinel.ability.int=-5],
  ['no-slot',s=>s.actors.pc.slots[1]=0],
  ['no-reaction',s=>s.combat.reactions.pc=false],
  ['legacy',s=>delete s.combat.playerConcentrationSaves]
 ]){
  fixture(name,'fire-bolt',adjust);assert(!load().spellShieldPending);
 }
 // Direct engine natural 20 cannot be displaced by Shield; committed 2d10
 // are applied once, with no extra action, spell slot, or RNG.
 path=join(dir,'critical.json');cli('new-demo');let s=load();
 Object.assign(s.actors.pc,{hp:40,maxHp:40,ac:14,spells:['shield'],slots:{1:2},maxSlots:{1:2},initiativeModifier:10});
 Object.assign(s.actors.sentinel,{spells:['fire-bolt'],spellAbility:'int',initiativeModifier:0});
 s.actors.sentinel.pos={x:s.actors.pc.pos.x+1,y:s.actors.pc.pos.y};
 let count=0;const crit=engine(()=>{count++;return .99});
 const go=(type,extra)=>{const out=crit.resolve(s,{type,id:'crit-'+s.revision,expectedRevision:s.revision,...extra});s=out.state;return out.details};
 go('start',{participants:['pc','sentinel'],playerConcentrationSaves:true});while(s.combat.order[s.combat.index]!=='sentinel')go('endTurn',{actor:s.combat.order[s.combat.index]});
 go('cast',{actor:'sentinel',spell:'fire-bolt',target:'pc'});const committed=s.spellShieldPending.result;assert.equal(committed.value,20);assert.deepEqual(committed.damageDice,[10,10]);
 const final=e.resolve(s,{type:'shieldSpellAttack',actor:'pc',choice:'shield',playerApproved:true,id:'crit-choice',expectedRevision:s.revision});
 assert(final.details.hit&&final.details.critical);assert.equal(final.details.damage,20);assert.equal(final.state.actors.pc.hp,20);assert.equal(final.state.actors.pc.slots[1],1);
}finally{rmSync(dir,{recursive:true,force:true})}
console.log('Incoming Fire Bolt/single-beam Eldritch Blast Shield: actual CLI, committed rolls, miss/decline/still-hit/crit, scaled damage, concentration, stale/tamper/replay and legacy passed.');
