import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {engine} from './engine.mjs';
import {readSave,writeSave} from './save-store.mjs';
import {waypostDemo} from './web/waypost-demo.mjs';
const dir=mkdtempSync(join(tmpdir(),'chat-wait-fixture-')),path=join(dir,'save.json');
const run=(action,payload)=>spawnSync(process.execPath,['chat-cli.mjs',action,path,...(payload===undefined?[]:[JSON.stringify(payload)])],{encoding:'utf8'});
const cli=(...args)=>{const p=run(...args);assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout)};
const pending=()=>existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null;
const reject=(action,payload,pattern)=>{const before=readFileSync(path,'utf8'),stage=pending();const p=run(action,payload);assert.equal(p.status,1);assert.match(p.stderr,pattern);assert.equal(readFileSync(path,'utf8'),before);assert.equal(pending(),stage)};
const e=engine(()=>.5),s=waypostDemo(e);
try{
 s.actors.pc.characterFinalized=true;
 s.actors.pc.characterPlan={casting:{cantrips:['minor-illusion']},pactSlots:1};
 s.actors.pc.hp--;
 s.actors.pc.hitDice=0;
 s.clock={day:7,minute:1439};
 writeSave(path,s,{create:true});
 let v=cli('resume');
 const play=(intent,authorization='player-intent')=>{const q=cli('preview',{revision:v.revision,intent});return cli('commit',{requestId:q.requestId,authorization})};
 v=play({kind:'minor-illusion',mode:'sound',position:{x:5,y:5},description:'A fixture knock'}).view;
 assert.equal(v.minorIllusion.mode,'sound');
 const baseline=readSave(path,e.validate),wait={kind:'wait',minutes:1,dmReviewed:true};
 for(const [intent,pattern] of [
  [{...wait,dmReviewed:false},/DM-reviewed/],[{...wait,actor:'sentinel'},/not controlled/],
  [{...wait,healing:30},/duration only/],[{...wait,minutes:0},/1 and 59/],
  [{...wait,minutes:60},/1 and 59/],[{...wait,minutes:1.5},/1 and 59/]
 ])reject('preview',{revision:v.revision,intent},pattern);
 const q=cli('preview',{revision:v.revision,intent:wait});
 const expected={minutes:1,from:{day:7,minute:1439},until:{day:8,minute:0}};
 assert.deepEqual(q.wait,expected);assert.equal(q.needsApproval,true);assert.equal(q.rollRequest,undefined);
 assert.deepEqual(cli('resume'),v);
 reject('commit',{requestId:q.requestId,authorization:'player-intent'},/explicitly approve/);
 reject('commit',{requestId:q.requestId,authorization:'approved',playerDice:{d20:[20]}},/Unexpected dice/);
 const result=cli('commit',{requestId:q.requestId,authorization:'approved'});
 assert.deepEqual(result.outcome,{action:'wait',...expected});assert.deepEqual(result.view.clock,expected.until);
 assert.equal(result.view.minorIllusion,undefined);assert.deepEqual(cli('resume'),result.view);
 const after=readSave(path,e.validate),pc=structuredClone(baseline.actors.pc);
 delete pc.minorIllusion;
 assert.deepEqual(after.actors,{...baseline.actors,pc});assert.deepEqual(after.world,baseline.world);assert.deepEqual(after.quests,baseline.quests);
 assert.equal(after.activeMap,baseline.activeMap);
 reject('commit',{requestId:q.requestId,authorization:'approved'},/already been applied/);
 reject('preview',{revision:v.revision,intent:wait},/changed|stale/i);
 v=result.view;
 const staged=cli('preview',{revision:v.revision,intent:wait});
 const manual={type:'explorationWait',id:'test-tamper',actor:'pc',expectedRevision:after.revision,minutes:1,dmApproved:true,playerApproved:true};
 assert.throws(()=>e.resolve(after,{...manual,minutes:0}),/1 and 59/);
 assert.throws(()=>e.resolve(after,{...manual,dmApproved:false}),/DM-reviewed/);
 const combat=e.resolve(after,{type:'start',id:'fixture-start',expectedRevision:after.revision,participants:['pc','sentinel']}).state;
 writeFileSync(path,JSON.stringify(combat));
 reject('commit',{requestId:staged.requestId,authorization:'approved'},/changed|stale/i);
 reject('preview',{revision:combat.revision,intent:wait},/exploration/);
 assert.throws(()=>e.resolve(combat,{...manual,expectedRevision:combat.revision}),/exploration/);
}finally{rmSync(dir,{recursive:true,force:true})}
console.log('Fictional chat CLI Wait: explicit review and approval, midnight rollover, genuine Minor Illusion expiry, no rest benefits, cold resume, stale/replay and combat guards passed.');
