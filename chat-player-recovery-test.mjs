import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,copyFileSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const dir=mkdtempSync(join(tmpdir(),'dmgpt-fictional-player-'));
let path=join(dir,'fixture.json');
const cli=(verb,payload)=>JSON.parse(execFileSync(process.execPath,['chat-cli.mjs',verb,path,...(payload===undefined?[]:[JSON.stringify(payload)])],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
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
 const pending=cli('preview',{revision:v.revision,intent:{kind:'skill-check',skill:'persuasion',dc:15,reason:'Fictional waypost agreement',guidance:true,rollByPlayer:true}});
 assert.equal(pending.rollRequest.d20Count,1);assert.equal(pending.rollRequest.modifier,3);assert(!Object.hasOwn(pending.rollRequest,'dc'));
 const unchanged=readFileSync(path,'utf8');
 reject('commit',{requestId:pending.requestId,authorization:'player-intent'});
 reject('commit',{requestId:pending.requestId,authorization:'player-intent',playerDice:{d20:[12],guidance:2,total:999}});
 assert.equal(readFileSync(path,'utf8'),unchanged);
 const check=cli('commit',{requestId:pending.requestId,authorization:'player-intent',playerDice:{d20:[12],guidance:2}});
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
 console.log('Fictional CLI: custom rolled creation, selected SRD feat, exact player dice, no replay, peaceful living guardian, checkpoint fingerprint and cold report passed.');
}finally{rmSync(dir,{recursive:true,force:true});}
