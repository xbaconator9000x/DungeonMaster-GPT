import assert from 'node:assert/strict';
import {engine} from './engine.mjs';
import {formatChatHud} from './chat-hud.mjs';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const dir=mkdtempSync(join(tmpdir(),'dmgpt-movement-options-'));
const path=join(dir,'fixture.json'),pending=path+'.chat-pending',rng=join(dir,'rng.mjs');
writeFileSync(rng,'Math.random=()=>0.99;\n');
const cli=(op,input)=>spawnSync(process.execPath,['--import',rng,'chat-cli.mjs',op,path,...(input===undefined?[]:[JSON.stringify(input)])],{encoding:'utf8'});
const run=(op,input)=>{const r=cli(op,input);assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);};
const raw=()=>readFileSync(path,'utf8');
const edit=fn=>{const s=JSON.parse(raw());fn(s);writeFileSync(path,JSON.stringify(s));};
const readPending=()=>existsSync(pending)?readFileSync(pending,'utf8'):null;
const reject=(op,input,message)=>{
 const before=raw(),stage=readPending(),r=cli(op,input);
 assert.equal(r.status,1);assert.equal(r.stdout,'');assert.match(r.stderr,message);
 assert.equal(raw(),before);assert.equal(readPending(),stage);
};
const preview=(v,intent)=>run('preview',{revision:v.revision,intent});
const commit=(p,authorization='player-intent')=>run('commit',{requestId:p.requestId,authorization});
const play=(v,intent)=>commit(preview(v,intent)).view;
const choose=(v,step,value)=>play(v,{kind:'character-choice',step,value});
const dodge={kind:'dodge'};
const hazard={kind:'saving-throw',ability:'dex',dc:14,reason:'Private fictional hazard',saveId:'dodge-hazard',dmReviewed:true,rollByPlayer:true};
try{
 let v=run('new-campaign');
 v=choose(v,'identity',{name:'Lantern Runner',class:'fighter',species:'dwarf',background:'criminal'});
 v=choose(v,'scores',{method:'standard',scores:{str:12,dex:14,con:13,int:15,wis:10,cha:8},boosts:{dex:1,con:2}});
 v=choose(v,'training',{skills:['athletics','perception'],size:'medium',languages:['elvish','gnomish'],features:{class:{fightingStyle:'defense',masteries:['longsword','greatsword','mace']}}});
 v=choose(v,'gear',{classPackage:'cash',backgroundPackage:'cash',purchases:[{id:'dagger',qty:1}],weapon:'dagger'});
 v=commit(preview(v,{kind:'finalize-character'}),'approved').view;
 reject('preview',{revision:v.revision,intent:dodge},/unavailable/);
 // Legacy stale flags must not grant benefit outside combat or leak into a new one.
 edit(s=>{s.actors.pc.dodging=true;s.actors.sentinel.dodging=true;});
 let p=preview(v,hazard);
 assert.equal(p.rollRequest.mode,'normal');
 v=play(v,{kind:'begin',target:'sentinel'});
 assert.equal(JSON.parse(raw()).actors.sentinel.dodging,false);
 edit(s=>{s.actors.pc.pos={x:3,y:3};s.actors.sentinel.pos={x:4,y:3};Object.assign(s.actors.pc,{hp:40,maxHp:40});s.actors.sentinel.attack={name:'Test club',bonus:2,dice:1,sides:4,mod:0,range:5,type:'bludgeoning'};delete s.actors.sentinel.attackOptions;});
 v=run('resume');const before=raw(),baseline=JSON.parse(before);
 reject('preview',{revision:v.revision,intent:{...dodge,modifier:99}},/no target/);
 reject('preview',{revision:v.revision,intent:{...dodge,actor:'sentinel'}},/not controlled/);
 reject('preview',{revision:v.revision-1,intent:dodge},/save changed/);
 edit(s=>{s.combat.index=s.combat.order.indexOf('sentinel');});
 reject('preview',{revision:v.revision,intent:dodge},/current turn/);writeFileSync(path,before);
 edit(s=>{s.actors.pc.conditions.push('incapacitated');});
 reject('preview',{revision:v.revision,intent:dodge},/unavailable/);writeFileSync(path,before);
 p=preview(v,dodge);assert.equal(raw(),before);
 reject('commit',{requestId:p.requestId,authorization:'approved'},/Clear player intent/);
 reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:{d20:[20]}},/Unexpected dice/);
 edit(s=>{s.actors.pc.hp--;});
 reject('commit',{requestId:p.requestId,authorization:'player-intent'},/exact private save changed/);writeFileSync(path,before);
 const result=commit(p);assert.deepEqual(result.outcome,{action:'dodge',actor:'pc',dodging:true});
 assert.deepEqual(JSON.parse(raw()).combat.economy,{...baseline.combat.economy,action:false});
 assert.equal(result.view.party.find(x=>x.id==='pc').dodging,true);
 assert(formatChatHud(result.view).includes('Dodging'));
 assert.deepEqual(run('resume'),result.view);
 reject('preview',{revision:result.revision,intent:dodge},/no action/);
 reject('commit',{requestId:p.requestId,authorization:'player-intent'},/already been applied/);
 const dodging=raw();
 p=preview(result.view,hazard);assert.equal(p.rollRequest.mode,'advantage');assert.equal(p.rollRequest.d20Count,2);
 assert(!JSON.stringify(p).includes('Private fictional hazard'));assert(!Object.hasOwn(p.rollRequest,'dc'));
 for(const [condition,mode] of [['restrained','disadvantage'],['incapacitated','normal']]){
  writeFileSync(path,dodging);edit(s=>s.actors.pc.conditions.push(condition));
  const view=run('resume');assert(!view.party.find(x=>x.id==='pc').dodging);
  assert.equal(preview(view,hazard).rollRequest.mode,mode);
 }
 // Actual enemy turn auto-settles. Verify visible attacker disadvantage, blinded
 // defender advantage rather than cancellation, and no benefit at speed zero.
 for(const [condition,mode] of [[null,-1],['blinded',1],['restrained',1]]){
  writeFileSync(path,dodging);if(condition)edit(s=>s.actors.pc.conditions.push(condition));
  const after=play(run('resume'),{kind:'end-turn'});const s=JSON.parse(raw());
  const attack=s.events.findLast(e=>e.command.type==='attack'&&e.command.actor==='sentinel');
  assert.equal(attack.details.mode,mode);assert.equal(attack.details.dice.length,2);
  assert.equal(s.actors.pc.dodging,false);assert(!after.party.find(x=>x.id==='pc').dodging);
  assert.deepEqual(run('resume'),after);assert(!JSON.stringify(after).includes('Test club'));
 }
 // Ending early must clear the native flag (including manual GM ending).
 const ending=JSON.parse(dodging), e=engine();
 const stopped=e.resolve(ending,{type:'endCombat',id:'fixture-end',expectedRevision:ending.revision,dmReason:'Test encounter ended'}).state;
 assert.equal(stopped.actors.pc.dodging,false);assert.equal(stopped.combat,null);
 assert.equal(e.dodgeActive(stopped,stopped.actors.pc),false);
 console.log('Fictional finalized Fighter CLI: Dodge action, visible attack disadvantage, blind/restrained exceptions, Dex advantage, expiry, HUD, stale/spoof/replay and cold resume passed.');
}finally{rmSync(dir,{recursive:true,force:true});}
