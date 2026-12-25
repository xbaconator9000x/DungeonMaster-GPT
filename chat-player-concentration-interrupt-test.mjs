import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {engine} from './engine.mjs';
import {formatChatHud} from './chat-hud.mjs';
const dir=mkdtempSync(join(tmpdir(),'dmgpt-concentration-interrupt-'));
const rng=join(dir,'fixture-rng.mjs');writeFileSync(rng,'Math.random=()=>0.99;\n');
let path;
const cli=(verb,payload)=>JSON.parse(execFileSync(process.execPath,['--import',rng,'chat-cli.mjs',verb,path,...(payload===undefined?[]:[JSON.stringify(payload)])],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const raw=()=>readFileSync(path,'utf8');
const preview=(v,intent)=>cli('preview',{revision:v.revision,intent});
const commit=(p,dice)=>cli('commit',{requestId:p.requestId,authorization:'player-intent',...(dice?{playerDice:dice}:{})});
const reject=(verb,payload,pattern)=>{const before=raw(),p=existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null;assert.throws(()=>cli(verb,payload),pattern);assert.equal(raw(),before);assert.equal(existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null,p)};
const intent={kind:'concentration-save',rollByPlayer:true};
try{
 for(const [name,adjust,expectedDamage,dice,maintained,pending] of [
  ['spell-eldritch',s=>{s.actors.sentinel.spells=['eldritch-blast']},20,{d20:[8],bless:1},true,true],
  ['spell-pass',s=>{s.actors.sentinel.spells=['fire-bolt']},20,{d20:[8],bless:1},true,true],
  ['spell-resistance',s=>{s.actors.sentinel.spells=['fire-bolt'];s.actors.pc.resistances=['fire'];s.actors.pc.tempHp=20},10,{d20:[6],bless:1},false,true],
  ['spell-immunity',s=>{s.actors.sentinel.spells=['fire-bolt'];s.actors.pc.immunities=['fire']},0,null,true,false],
  ['spell-legacy',s=>{s.actors.sentinel.spells=['fire-bolt'];delete s.combat.playerConcentrationSaves},20,null,true,false],
  ['pass',()=>{},6,{d20:[8],bless:1},true,true],
  ['fail',()=>{},6,{d20:[6],bless:1},false,true],
  ['temp',s=>{s.actors.pc.tempHp=10},6,{d20:[8],bless:1},true,true],
  ['resist',s=>{s.actors.pc.resistances=['bludgeoning']},3,{d20:[8],bless:1},true,true],
  ['immune',s=>{s.actors.pc.immunities=['bludgeoning']},0,null,true,false],
  ['zero',s=>{s.actors.pc.hp=1},6,null,false,false],
  ['legacy',s=>{delete s.combat.playerConcentrationSaves},6,null,true,false],
  ['high-dc',s=>{s.actors.sentinel.attack.fixedDamage=20;s.actors.sentinel.attack.mod=8},28,{d20:[10],bless:1},false,true]
 ]){
  path=join(dir,name+'.json');let v=cli('new-demo');
  v=commit(preview(v,{kind:'begin',target:'sentinel'})).view;
  const s=JSON.parse(raw()),pc=s.actors.pc,enemy=s.actors.sentinel;
  assert.equal(s.combat.playerConcentrationSaves,true);assert.equal(s.combat.order[s.combat.index],'pc');
  pc.maxHp=pc.hp=40;pc.tempHp=0;pc.ability.con=2;
  pc.concentration={spell:'bless',targets:['pc'],expiresRound:100};
  enemy.attack={name:'Test club',bonus:5,fixedDamage:6,mod:0,range:5,type:'bludgeoning'};
  delete enemy.attackOptions;
  adjust(s);writeFileSync(path,JSON.stringify(s));v=cli('resume');
  const end=commit(preview(v,{kind:'end-turn'})),a=JSON.parse(raw());
  const hits=a.events.filter(e=>e.command.type===(name.startsWith('spell-')?'cast':'attack')&&e.command.actor==='sentinel');
  assert.equal(hits.length,1);const hit=hits[0];assert.equal(hit.details.damage,expectedDamage);
  assert.equal(!!a.concentrationSavePending,pending);
  if(!pending){assert.equal(!!a.actors.pc.concentration,maintained);continue;}
  assert.equal(a.events.at(-1).id,hit.id);assert.equal(hit.details.concentration,null);
  assert.equal(a.combat.order[a.combat.index],'sentinel');assert.equal(a.combat.economy.action,false);
  assert.equal(end.view.combat.waitingForPlayer,true);assert(!Object.hasOwn(end.view.combat,'movement'));
  assert.match(formatChatHud(end.view),/Constitution saving throw/);assert(!formatChatHud(end.view).includes('Movement undefined'));
  assert.deepEqual(cli('resume'),end.view);
  const e=engine(()=>{throw Error('player save unexpectedly rolled RNG')});
  const direct=e.resolve(a,{type:'playerConcentrationSave',actor:'pc',id:'direct',expectedRevision:a.revision,playerApproved:true,rollMode:'player',playerDice:dice});
  assert.equal(direct.details.maintained,maintained);assert.deepEqual(direct.state.combat,a.combat);
  const tamper=structuredClone(a);tamper.concentrationSavePending.damage++;
  assert.throws(()=>e.validate(tamper),/invalid pending concentration save/);
  if(name.startsWith('spell-')){
   for(const change of [x=>{x.events.at(-1).command.target='sentinel'},x=>{x.events.at(-1).command.spell='magic-missile'},x=>{x.combat.economy.action=true}]){
    const altered=structuredClone(a);change(altered);assert.throws(()=>e.validate(altered),/invalid pending concentration save/);
   }
  }
  delete tamper.concentrationSavePending;assert.throws(()=>e.validate(tamper),/missing pending concentration save/);
  assert.throws(()=>e.resolve(a,{type:'endTurn',actor:'sentinel',id:'bypass',expectedRevision:a.revision}),/resolve pending concentration save/);
  reject('preview',{revision:end.revision,intent:{kind:'end-turn'}},/pending concentration save/);
  const p=preview(end.view,intent);assert.equal(p.rollRequest.dc,Math.max(10,Math.floor(expectedDamage/2)));
  const env={requestId:p.requestId,authorization:'player-intent'};
  reject('commit',env,/Waiting for the player/);
  reject('commit',{...env,playerDice:{...dice,total:99}},/exactly the requested saving throw dice/);
  const next=preview(end.view,intent);reject('commit',{...env,playerDice:dice},/preview was replaced/);
  const finish=commit(next,dice),b=JSON.parse(raw());
  assert.equal(finish.outcome.maintained,maintained);assert.equal(!!b.actors.pc.concentration,maintained);
  assert.equal(b.actors.pc.hp,a.actors.pc.hp);assert.equal(b.actors.pc.tempHp,a.actors.pc.tempHp);
  assert.equal(b.events.filter(e=>e.command.type===(name.startsWith('spell-')?'cast':'attack')&&e.command.actor==='sentinel').length,1);
  assert.deepEqual(b.events.slice(a.events.length).map(e=>e.command.type),['playerConcentrationSave','endTurn']);
  assert.equal(b.combat.order[b.combat.index],'pc');assert.equal(b.combat.round,a.combat.round+1);
  assert.equal(b.combat.economy.action,true);assert(!b.concentrationSavePending);
  assert.deepEqual(cli('resume'),finish.view);reject('commit',{requestId:next.requestId,authorization:'player-intent',playerDice:dice},/already been applied/);
 }
 for(const [choice,adjust,expectedDamage,expectsPending] of [
  ['deflect',()=>{},6,true],
  ['decline',()=>{},6,true],
  ['deflect',s=>{s.actors.pc.immunities=['bludgeoning']},0,false],
  ['decline',s=>{delete s.combat.playerConcentrationSaves},6,false]
 ]){
  path=join(dir,'reaction-'+choice+'-'+expectsPending+'.json');
  cli('new-companion-demo');
  let s=JSON.parse(raw());
  Object.assign(s.actors.pc,{hp:40,maxHp:40,tempHp:0,concentration:{spell:'bless',targets:['pc'],expiresRound:100}});
  s.actors.guard.pos={x:7,y:10};
  s.actors.guard.attack={name:'Fictional club',bonus:5,fixedDamage:6,mod:0,range:5,type:'bludgeoning'};
  delete s.actors.guard.attackOptions;
  let rngCalls=0;const e=engine(()=>{rngCalls++;return .99});
  const go=(type,extra)=>{const r=e.resolve(s,{type,id:'fixture-'+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details};
  go('start',{participants:['pc','guard'],playerConcentrationSaves:true});
  while(s.combat.order[s.combat.index]!=='guard')go('endTurn',{actor:s.combat.order[s.combat.index],playerApproved:true});
  const prior=rngCalls,hitBefore=go('attack',{actor:'guard',target:'pc'});
  assert.equal(hitBefore.pending.type,'deflect');assert.equal(rngCalls,prior);
  adjust(s);writeFileSync(path,JSON.stringify(s));
  const v=cli('resume');assert.equal(v.combat.reaction,'deflect');
  const hit=commit(preview(v,{kind:'deflect',actor:'clockwork-demo',choice}));
  const a=JSON.parse(raw()),event=a.events.findLast(e=>e.command.type==='deflectAttack');
  assert.equal(event.details.damage,expectedDamage);
  assert.equal(a.actors.pc.hp,40-expectedDamage);
  assert.equal(!!a.concentrationSavePending,expectsPending);
  if(!expectsPending)continue;
  assert.equal(a.events.at(-1).id,event.id);assert.equal(a.combat.order[a.combat.index],'guard');assert.equal(a.combat.economy.action,false);assert.equal(a.combat.reactions['clockwork-demo'],choice==='decline');
  assert.deepEqual(cli('resume'),hit.view);
  for(const change of [x=>{x.events.at(-1).details.reactionAttackSource='pc'},x=>{x.events.at(-2).details.pending.target='guard'},x=>{x.events.at(-1).command.actor='pc'}]){
   const altered=structuredClone(a);change(altered);assert.throws(()=>e.validate(altered),/invalid pending concentration save/);
  }
  const dice={d20:[8],bless:1};const noRoll=engine(()=>{throw Error('unexpected RNG')});
  const direct=noRoll.resolve(a,{type:'playerConcentrationSave',id:'direct',actor:'pc',expectedRevision:a.revision,playerApproved:true,rollMode:'player',playerDice:dice});
  assert.deepEqual(direct.state.combat,a.combat);
  const p=preview(hit.view,intent);reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:{...dice,total:99}},/exactly the requested saving throw dice/);
  const finish=commit(p,dice),b=JSON.parse(raw());
  assert.equal(b.actors.pc.hp,a.actors.pc.hp);assert(b.actors.pc.concentration);
  assert.deepEqual(b.events.slice(a.events.length).map(x=>x.command.type),['playerConcentrationSave','endTurn']);
  assert.equal(b.events.filter(x=>x.command.type==='deflectAttack').length,1);
  assert.deepEqual(cli('resume'),finish.view);
  reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:dice},/already been applied/);
 }
 for(const [name,adjust,expectedDamage,firstSave,secondSave] of [
  ['opportunity-two-pass',()=>{},12,true,true],
  ['opportunity-fail-first',()=>{},12,true,false],
  ['opportunity-immune',s=>{s.actors.pc.immunities=['bludgeoning']},0,false,false],
  ['opportunity-knockout',s=>{s.actors.pc.hp=1},1,false,false],
  ['opportunity-legacy',s=>{delete s.combat.playerConcentrationSaves},12,false,false]
 ]){
  path=join(dir,name+'.json');cli('new-companion-demo');
  let s=JSON.parse(raw());Object.assign(s.actors.pc,{hp:40,maxHp:40,tempHp:0,concentration:{spell:'bless',targets:['pc'],expiresRound:100}});
  s.actors.guard.pos={x:7,y:10};s.actors['clockwork-demo'].pos={x:10,y:9};
  s.actors.guard.attack={name:'Fictional club',bonus:5,fixedDamage:6,mod:0,range:5,type:'bludgeoning'};delete s.actors.guard.attackOptions;
  s.actors['guard-two']={...structuredClone(s.actors.guard),id:'guard-two',name:'Second guard',pos:{x:7,y:9}};
  const e=engine(()=>.99);
  s=e.resolve(s,{type:'start',id:'start-fixture',expectedRevision:s.revision,participants:['pc','guard','guard-two'],playerConcentrationSaves:true}).state;
  assert.equal(s.combat.order[s.combat.index],'pc');adjust(s);writeFileSync(path,JSON.stringify(s));
  const before=JSON.parse(raw()),destination={x:4,y:9},plan=e.planPath(before,'pc',destination),v=cli('resume');
  const moved=commit(preview(v,{kind:'move',...destination}));let a=JSON.parse(raw());
  const count=x=>x.events.filter(event=>event.command.type==='opportunity').length;
  assert.equal(!!a.concentrationSavePending,firstSave);
  if(firstSave){
   assert.equal(count(a),1);assert.equal(a.actors.pc.hp,34);assert.deepEqual(a.actors.pc.pos,before.actors.pc.pos);
   assert.deepEqual(a.combat.economy,before.combat.economy);
   assert.equal(a.combat.reactions.guard,false);assert.equal(a.combat.reactions['guard-two'],true);
   assert.deepEqual(a.concentrationSavePending.opportunity.path,plan.path);
   assert.deepEqual(a.concentrationSavePending.opportunity.reactors,['guard-two']);
   assert.deepEqual(cli('resume'),moved.view);
   assert(!Object.hasOwn(moved.view.combat,'movement'));
   reject('preview',{revision:a.revision,intent:{kind:'move',...destination}},/pending concentration save/);
   for(const change of [x=>{x.concentrationSavePending.opportunity.path.reverse()},x=>{x.concentrationSavePending.opportunity.reactors=[]},x=>{x.events.at(-1).command.actor='guard-two'},x=>{x.combat.reactions.guard=true},x=>{x.combat.economy.move--},x=>{x.events.at(-2).details.pending.mover='guard'}]){
    const altered=structuredClone(a);change(altered);assert.throws(()=>e.validate(altered),/invalid pending concentration save/);
   }
   const dice={d20:[secondSave?8:1],bless:1};const noRoll=engine(()=>{throw Error('unexpected RNG')});
   const direct=noRoll.resolve(a,{type:'playerConcentrationSave',id:'direct',actor:'pc',expectedRevision:a.revision,playerApproved:true,rollMode:'player',playerDice:dice});
   assert.equal(count(direct.state),1);assert.equal(direct.state.actors.pc.hp,a.actors.pc.hp);
   assert.equal(direct.state.combat.pending.reactors[0],'guard-two');assert.deepEqual(direct.state.combat.economy,a.combat.economy);
   const p=preview(moved.view,intent);reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:{...dice,total:99}},/exactly the requested saving throw dice/);
   const finish=commit(p,dice);a=JSON.parse(raw());assert.equal(count(a),2);
   assert.equal(!!a.concentrationSavePending,secondSave);
   reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:dice},/already been applied/);
   if(secondSave){
    assert.equal(a.actors.pc.hp,28);assert.deepEqual(a.actors.pc.pos,before.actors.pc.pos);assert.deepEqual(a.combat.economy,before.combat.economy);
    assert.equal(a.combat.reactions['guard-two'],false);assert.deepEqual(a.concentrationSavePending.opportunity.reactors,[]);
    assert.deepEqual(cli('resume'),finish.view);
    const direct2=noRoll.resolve(a,{type:'playerConcentrationSave',id:'direct2',actor:'pc',expectedRevision:a.revision,playerApproved:true,rollMode:'player',playerDice:dice});
    assert.equal(count(direct2.state),2);assert.deepEqual(direct2.state.actors.pc.pos,destination);
    const p2=preview(finish.view,intent),done=commit(p2,dice);a=JSON.parse(raw());assert.deepEqual(cli('resume'),done.view);
    reject('commit',{requestId:p2.requestId,authorization:'player-intent',playerDice:dice},/already been applied/);
   }
  }
  assert.equal(before.actors.pc.hp-a.actors.pc.hp,expectedDamage);
  assert.equal(a.combat.order[a.combat.index],'pc');assert.equal(a.combat.economy.action,true);assert.equal(a.combat.round,before.combat.round);
  assert(!a.concentrationSavePending);assert(!a.combat.pending);
  if(name==='opportunity-knockout'){
   assert.equal(count(a),1);assert.deepEqual(a.actors.pc.pos,before.actors.pc.pos);assert.equal(a.combat.economy.move,before.combat.economy.move);assert(!a.actors.pc.concentration);
  }else{
   assert.equal(count(a),2);assert.deepEqual(a.actors.pc.pos,destination);assert.equal(a.combat.economy.move,before.combat.economy.move-plan.cost);
  }
 }
}finally{rmSync(dir,{recursive:true,force:true})}
console.log('PASS NPC weapon, spell attack Deflect Attack and opportunity concentration interrupt: native enemy hit, persisted pending, player dice, exact resume, no replay/double damage, damage mitigation, legacy and cold reload.');
