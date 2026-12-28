import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,copyFileSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const dir=mkdtempSync(join(tmpdir(),'dmgpt-fictional-player-'));
let path=join(dir,'fixture.json');
const cli=(verb,payload)=>JSON.parse(execFileSync(process.execPath,['chat-cli.mjs',verb,path,...(payload===undefined?[]:[verb==='commit-roll'?payload:JSON.stringify(payload)])],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const reject=(verb,payload)=>assert.throws(()=>cli(verb,payload));
function action(view,intent,authorization='player-intent',playerDice){
 const pending=cli('preview',{revision:view.revision,intent});
 const result=cli('commit',{requestId:pending.requestId,authorization,...(playerDice===undefined?{}:{playerDice})});
 assert(result.saved);return result;
}
const choose=(v,step,value)=>action(v,{kind:'character-choice',step,value}).view;
try{
 let v=cli('new-campaign');
 // Fictional creation choices and deterministic supplied dice only.
 v=choose(v,'identity',{name:'Rowan Fixture',class:'barbarian',species:'dwarf',background:'custom-origin',eligibleAbilities:['str','con','cha'],originFeat:'magic-initiate'});
 const rolls=[
  {original:[6,5,4,2],final:[6,5,4,2]},{original:[4,4,5,1],final:[4,4,5,2]},
  {original:[4,4,4,1],final:[4,4,4,3]},{original:[5,3,3,2],final:[5,3,3,2]},
  {original:[4,3,3,2],final:[4,3,3,2]},{original:[3,3,2,1],final:[3,3,2,2]}
 ];
 v=choose(v,'scores',{method:'rolled-custom',rolls,assigned:{str:15,con:13,dex:12,wis:11,int:8,cha:10},
  scores:{str:14,con:13,dex:11,wis:11,int:8,cha:12},boosts:{str:1,con:2}});
 v=choose(v,'training',{size:'medium',skills:['athletics','nature'],backgroundSkills:['persuasion','medicine'],languages:['giant','halfling'],
  features:{class:{masteries:['greataxe','handaxe']},background:{tool:'herbalism-kit'},feats:{'magic-initiate':{
   spellList:'druid',castingAbility:'wis',cantrips:['guidance','druidcraft'],spell:'goodberry'}}}});
 v=choose(v,'gear',{classPackage:'a',backgroundPackage:'b',weapon:'greataxe'});
 assert.equal(v.creation.step,'review');
 v=action(v,{kind:'finalize-character'},'approved').view;
 assert.equal(v.sheet.name,'Rowan Fixture');assert.equal(v.sheet.class,'barbarian');
 const rollIntent={kind:'skill-check',skill:'persuasion',dc:15,reason:'Private fictional waypost agreement',guidance:true,rollByPlayer:true};
 let pendingPath=path+'.chat-pending';const pendingText=()=>readFileSync(pendingPath,'utf8');
 const nonRoll=cli('preview',{revision:v.revision,intent:{kind:'checkpoint',summary:'Private checkpoint draft',nextStep:'Private next step'}});
 assert(nonRoll.requestId);
 assert.throws(()=>cli('pending-roll'),/not a player roll/);
 assert.throws(()=>cli('pending-handoff'),/not a player roll/);
 const superseded=cli('preview',{revision:v.revision,intent:rollIntent});
 const pending=cli('preview',{revision:v.revision,intent:rollIntent});
 assert.notEqual(pending.requestId,superseded.requestId);
 const staged=pendingText(),saveBefore=readFileSync(path,'utf8');
 // A new CLI process gets precisely the same public tray request, not a new ID.
 assert.deepEqual(cli('pending-roll'),{rollRequest:pending.rollRequest});
 assert.deepEqual(cli('pending-roll'),{rollRequest:pending.rollRequest});
 assert.equal(pendingText(),staged);
 assert.equal(readFileSync(path,'utf8'),saveBefore);
 for(const [modify,diagnostic] of [
  [o=>{o.cmd.reason='Tampered';},/staged action changed/],
  [o=>{o.requestId=superseded.requestId;},/staged action changed/],
  [o=>{o.revision--;},/save changed/],
 ]){
  const edited=JSON.parse(staged);modify(edited);writeFileSync(pendingPath,JSON.stringify(edited));
  const bytes=pendingText();
  assert.throws(()=>cli('pending-roll'),diagnostic);
  assert.equal(pendingText(),bytes);assert.equal(readFileSync(path,'utf8'),saveBefore);
 }
 writeFileSync(pendingPath,staged);
 const wrong=JSON.parse(saveBefore);wrong.actors.pc.hp--;
 writeFileSync(path,JSON.stringify(wrong));
 assert.throws(()=>cli('pending-roll'),/exact private save changed/);
 assert.equal(pendingText(),staged);
 writeFileSync(path,saveBefore);
 assert.equal(pending.rollRequest.d20Count,1);assert.equal(pending.rollRequest.modifier,3);assert(!Object.hasOwn(pending.rollRequest,'dc'));
 const unchanged=readFileSync(path,'utf8');
 reject('commit',{requestId:pending.requestId,authorization:'player-intent'});
 reject('commit',{requestId:pending.requestId,authorization:'player-intent',playerDice:{d20:[12],guidance:2,total:999}});
 assert.equal(readFileSync(path,'utf8'),unchanged);
 // Transfer the exact already-staged roll into a different private path.
 // The real player can reuse the same tray receipt after the DM changes sessions.
 const rollHandoff=cli('pending-handoff');
 assert.deepEqual(Object.keys(rollHandoff).sort(),['campaignId','fingerprint','requestId','revision','stageFingerprint','type'].sort());
 assert.equal(rollHandoff.requestId,pending.requestId);
 assert.equal(rollHandoff.type,'dmgpt-chat-pending-handoff-1');
 assert(!JSON.stringify(rollHandoff).includes('Private fictional'));
 assert.equal(pendingText(),staged);assert.equal(readFileSync(path,'utf8'),saveBefore);
 const oldPath=path,oldPending=pendingPath;
 path=join(dir,'cold-pending.json');pendingPath=path+'.chat-pending';copyFileSync(oldPath,path);
 reject('resume-pending',{expect:rollHandoff}); // missing stage must not be silently recreated
 copyFileSync(oldPending,pendingPath);
 reject('resume-pending');reject('resume-pending',{expect:{...rollHandoff,requestId:superseded.requestId}});
 // Even a self-consistent edited staged action is not the handoff's exact action.
 const changedStage=JSON.parse(staged);
 changedStage.cmd.reason='Different fictional check';
 changedStage.commandFingerprint=createHash('sha256').update(JSON.stringify(changedStage.cmd)).digest('hex');
 writeFileSync(pendingPath,JSON.stringify(changedStage));
 assert.throws(()=>cli('resume-pending',{expect:rollHandoff}),/do not match the exact private handoff/);
 writeFileSync(pendingPath,staged);
 writeFileSync(path,JSON.stringify(wrong));
 reject('resume-pending',{expect:rollHandoff});writeFileSync(path,saveBefore);
 const resumed=cli('resume-pending',{expect:rollHandoff});
 assert.deepEqual(resumed,{view:v,rollRequest:pending.rollRequest});
 assert(!Object.hasOwn(resumed.rollRequest,'dc'));
 assert.equal(pendingText(),staged);assert.equal(readFileSync(path,'utf8'),saveBefore);
 const recovered=resumed.rollRequest;
 const check=cli('commit-roll','Roll '+recovered.requestId+' | d20: 12 | guidance: 2');
 // The old copy is intentionally retired, not advanced or synchronised.
 assert.equal(readFileSync(oldPath,'utf8'),saveBefore);assert.equal(readFileSync(oldPending,'utf8'),staged);
 reject('resume-pending',{expect:rollHandoff});
 assert(!existsSync(pendingPath));
 assert.throws(()=>cli('pending-roll'),/No turn is staged/);
 writeFileSync(pendingPath,staged); // Simulate a committed stage whose cleanup failed.
 assert.throws(()=>cli('pending-roll'),/already been applied/);
 assert.equal(pendingText(),staged);
 assert.deepEqual(check.outcome,{skill:'persuasion',d20:12,modifier:3,guidance:2,total:17,success:true,dice:[12],roller:'player'});
 reject('commit',{requestId:pending.requestId,authorization:'player-intent',playerDice:{d20:[12],guidance:2}});
 const handover=action(check.view,{kind:'peaceful-waypost-handover',checkRevision:check.revision,terms:'Fictional guardian authorises the return of the lamp.'});
 assert.equal(handover.view.encounters.length,0);
 const moved=action(handover.view,{kind:'travel',destination:'warden'});
 assert(moved.view.canReport);
 const checkpoint=action(moved.view,{kind:'checkpoint',summary:'A fictional traveller recovered the lamp without combat.',nextStep:'Report to the road warden.'});
 const receipt=cli('handoff');
 const original=path;path=join(dir,'cold-copy.json');copyFileSync(original,path);
 assert.deepEqual(cli('resume',{expect:receipt}),checkpoint.view);
 const same=readFileSync(path,'utf8');const altered=JSON.parse(same);altered.actors.pc.hp--;
 writeFileSync(path,JSON.stringify(altered));reject('resume',{expect:receipt});writeFileSync(path,same);
 const cold=cli('resume',{expect:receipt});
 const reported=action(cold,{kind:'report'});assert(reported.view.waypostCompleted);assert.equal(reported.outcome.xp,100);assert.equal(reported.outcome.gold,35);assert.equal(reported.view.sheet.xp,100);assert.equal(cli('resume').sheet.xp,100);
 const durable=JSON.parse(readFileSync(path,'utf8'));assert(durable.actors.sentinel.hp>0);assert.equal(durable.actors.pc.inventory.find(x=>x.id==='waypost-lantern').qty,0);
 assert(cli('resume').waypostCompleted);
 console.log('Fictional CLI: custom rolled creation, selected SRD feat, exact recovered and transferred pending player dice, no replay, peaceful living guardian, checkpoint fingerprint and cold report passed.');
}finally{rmSync(dir,{recursive:true,force:true});}
