import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const dir=mkdtempSync(join(tmpdir(),'dmgpt-second-wind-'));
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
const wind={kind:'second-wind'};
try{
 let v=run('new-campaign');
 v=choose(v,'identity',{name:'Lantern Runner',class:'fighter',species:'dwarf',background:'criminal'});
 v=choose(v,'scores',{method:'standard',scores:{str:12,dex:14,con:13,int:15,wis:10,cha:8},boosts:{dex:1,con:2}});
 v=choose(v,'training',{skills:['athletics','perception'],size:'medium',languages:['elvish','gnomish'],features:{class:{fightingStyle:'defense',masteries:['longsword','greatsword','mace']}}});
 v=choose(v,'gear',{classPackage:'cash',backgroundPackage:'cash',purchases:[{id:'dagger',qty:1}],weapon:'dagger'});

 v=commit(preview(v,{kind:'finalize-character'}),'approved').view;
 assert.deepEqual(v.sheet.secondWind,{current:2,max:2});
 reject('preview',{revision:v.revision,intent:wind},/unavailable/);
 edit(s=>{s.actors.pc.hp=10;});
 v=play(v,{kind:'begin',target:'sentinel'});
 const before=raw(),baseline=JSON.parse(before);
 assert.equal(v.combat.bonus,true);
 for(const [alter,pattern] of [
  [s=>{s.actors.pc.resources.secondWind.current=0;},/unavailable/],
  [s=>{delete s.actors.pc.resources.secondWind;},/unavailable/],
  [s=>{s.actors.pc.class='ranger';},/unavailable/],
  [s=>{s.actors.pc.conditions.push('incapacitated');},/unavailable/],
  [s=>{s.combat.economy.bonus=false;},/unavailable/],
  [s=>{s.combat.index=s.combat.order.indexOf('sentinel');},/current turn/],
 ]){
  edit(alter);reject('preview',{revision:v.revision,intent:wind},pattern);writeFileSync(path,before);
 }
 reject('preview',{revision:v.revision,intent:{...wind,actor:'sentinel'}},/not controlled/);
 reject('preview',{revision:v.revision,intent:{...wind,target:'sentinel'}},/no target/);
 reject('preview',{revision:v.revision,intent:{...wind,rollByPlayer:true}},/no target/);
 reject('preview',{revision:v.revision-1,intent:wind},/save changed/);
 const p=preview(v,wind);assert.equal(raw(),before);assert.equal(p.rollRequest,undefined);assert.equal(p.needsApproval,false);
 reject('commit',{requestId:p.requestId,authorization:'approved'},/Clear player intent/);
 reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:{healing:[10]}},/Unexpected dice/);
 edit(s=>{s.actors.pc.hp--;});
 reject('commit',{requestId:p.requestId,authorization:'player-intent'},/exact private save changed/);
 writeFileSync(path,before);
 const result=commit(p),after=JSON.parse(raw());
 assert.deepEqual(result.outcome,{dice:[10],modifier:1,healing:3,hp:13,remaining:1});
 assert.deepEqual(result.view.sheet.secondWind,{current:1,max:2});
 assert.equal(after.revision,baseline.revision+1);
 assert.deepEqual(after.combat.economy,{...baseline.combat.economy,bonus:false});
 assert.deepEqual(after.actors.sentinel,baseline.actors.sentinel);
 assert.deepEqual(after.actors.pc.inventory,baseline.actors.pc.inventory);
 assert.deepEqual(run('resume'),result.view);
 reject('commit',{requestId:p.requestId,authorization:'player-intent'},/already been applied/);
 reject('preview',{revision:result.revision,intent:wind},/unavailable/);
 console.log('Fictional finalized Fighter CLI: Second Wind capped healing, distinct bonus action/use, unavailable/replay/spoof rejection and cold resume passed.');
}finally{rmSync(dir,{recursive:true,force:true});}
