import assert from 'node:assert/strict';
import {engine} from './engine.mjs';
import {waypostDemo} from './web/waypost-demo.mjs';
import {writeSave,readSave} from './save-store.mjs';
import {chatGateway} from './chat-gateway.mjs';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const e=engine(()=>.39),s=waypostDemo(e),a=s.actors.pc;
a.characterFinalized=true;a.characterPlan={choices:{feats:[{id:'magic-initiate',selected:{cantrips:['guidance']}}]}};a.skills=['investigation'];a.ability.int=2;
s.actors.mira={...e.demo().actors.mira,mapId:s.activeMap,pos:{x:a.pos.x-1,y:a.pos.y},skills:['investigation']};
const dir=mkdtempSync(join(tmpdir(),'dmgpt-skill-help-')),path=join(dir,'fixture.json'),stage=path+'.chat-pending';
const cli=(op,input)=>spawnSync(process.execPath,['chat-cli.mjs',op,path,...(input===undefined?[]:[typeof input==='string'?input:JSON.stringify(input)])],{encoding:'utf8'});
const run=(op,input)=>{let r=cli(op,input);assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout)};
const raw=()=>readFileSync(path,'utf8'),pending=()=>existsSync(stage)?readFileSync(stage,'utf8'):null;
const reject=(op,input,message)=>{const before=raw(),p=pending(),r=cli(op,input);assert.equal(r.status,1);assert.match(r.stderr,message);assert.equal(raw(),before);assert.equal(pending(),p)};
const intent={kind:'skill-check',skill:'investigation',dc:17,reason:'Private fictional trap investigation',guidance:true,rollByPlayer:true,help:{helper:'mira',task:'Private fictional joint search',dmReviewed:true}};
try{
 writeSave(path,s,{create:true});
 let v=run('resume'),before=raw();
 const preview=i=>run('preview',{revision:v.revision,intent:i});
 const rejects=(i,msg)=>reject('preview',{revision:v.revision,intent:i},msg);
 rejects({...intent,help:{...intent.help,dmReviewed:false}},/DM-reviewed/);
 rejects({...intent,help:{...intent.help,helper:'pc'}},/nearby capable ally/);
 rejects({...intent,help:{...intent.help,helper:'sentinel'}},/nearby capable ally/);
 rejects({...intent,help:{...intent.help,helper:'__proto__'}},/DM-reviewed/);
 rejects({...intent,skill:'arcana'},/proficient/);
 rejects({...intent,modifier:99},/custom roll modifiers/);
 rejects({...intent,help:{...intent.help,mode:1}},/DM-reviewed/);
 for(const change of [
  x=>x.actors.mira.pos={x:1,y:1},
  x=>x.actors.mira.conditions.push('incapacitated'),
  x=>x.actors.mira.skills=[],
  x=>x.actors.pc.conditions.push('stunned')
 ]){
  const x=JSON.parse(before);change(x);writeFileSync(path,JSON.stringify(x));rejects(intent,/nearby capable ally|invalid assisted exploration/);writeFileSync(path,before);
 }
 reject('preview',{revision:v.revision-1,intent},/save changed/);
 let p=preview(intent);
 assert.equal(p.helper,'Mira');assert.equal(p.rollRequest.mode,'advantage');assert.equal(p.rollRequest.d20Count,2);assert.equal(p.rollRequest.modifier,4);assert.equal(raw(),before);
 assert(!JSON.stringify(p).includes('Private fictional'));assert(!Object.hasOwn(p.rollRequest,'dc'));
 assert.deepEqual(run('pending-roll'),{rollRequest:p.rollRequest});
 const handoff=run('pending-handoff');assert.deepEqual(run('resume-pending',{expect:handoff}).rollRequest,p.rollRequest);
 const wrong=JSON.parse(before);wrong.actors.mira.skills=[];writeFileSync(path,JSON.stringify(wrong));
 reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:{d20:[2,18],guidance:3}},/exact private save changed/);
 writeFileSync(path,before);
 reject('commit',{requestId:p.requestId,authorization:'approved',playerDice:{d20:[2,18],guidance:3}},/Clear player intent/);
 reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:{d20:[18],guidance:3}},/requested dice/);
 reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:{d20:[2,18],guidance:3,total:999}},/requested dice/);
 const result=run('commit-roll','Roll '+p.requestId+' | d20: 2, 18 | guidance: 3');
 assert.deepEqual(result.outcome,{skill:'investigation',d20:18,modifier:4,guidance:3,total:25,success:true,helpedBy:'mira',dice:[2,18],roller:'player'});
 assert.deepEqual(run('resume'),result.view);
 reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:{d20:[20,20],guidance:4}},/already been applied/);
 v=result.view;const plain={...intent};delete plain.help;
 p=preview(plain);assert.equal(p.rollRequest.mode,'normal');assert.equal(p.rollRequest.d20Count,1);
 const poisoned=JSON.parse(raw());poisoned.actors.pc.conditions.push('poisoned');writeFileSync(path,JSON.stringify(poisoned));v=run('resume');
 p=preview(intent);assert.equal(p.rollRequest.mode,'normal');assert.equal(p.rollRequest.d20Count,1);
 const canceled=run('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:{d20:[7],guidance:1}});
 assert.equal(canceled.outcome.total,12);assert.equal(canceled.outcome.success,false);
 // Automatic rolls exercise the same request mode via actual gateway.
 const autoPath=join(dir,'auto.json');writeSave(autoPath,s,{create:true});
 const g=chatGateway(autoPath,e),q=g.preview(s.revision,{...intent,rollByPlayer:false});
 const rr=g.commit(q.requestId,'player-intent');assert.equal(rr.outcome.d20,8);
 const saved=readSave(autoPath,e.validate);assert.equal(saved.events.at(-1).details.mode,1);
 assert.equal(saved.events.at(-1).details.helpedBy,'mira');
 console.log('Exploration Help: proficient nearby helper and DM review, actual CLI tray, stale/replay, private projection, advantage, Guidance, cancellation, no carryover and cold resume passed.');
}finally{rmSync(dir,{recursive:true,force:true})}
