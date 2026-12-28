import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {writeSave} from './save-store.mjs';
import {chatGateway} from './chat-gateway.mjs';
import {engine} from './engine.mjs';
import {waypostDemo} from './web/waypost-demo.mjs';
import {srdStep} from './srd-character.mjs';
const e=engine(()=>0.8);
let s=waypostDemo(e);s.srdCreation={step:'identity'};
const step=(k,v)=>s.srdCreation=srdStep(s,k,v);
step('identity',{name:'Fixture',class:'warlock',species:'dwarf',background:'custom-origin',eligibleAbilities:['cha','con','wis'],originFeat:'alert'});
step('scores',{method:'standard',scores:{str:8,dex:14,con:13,int:10,wis:12,cha:15},boosts:{cha:2,con:1}});
step('training',{size:'medium',skills:['arcana','history'],backgroundSkills:['medicine','survival'],languages:['dwarvish','draconic'],features:{class:{invocation:'armor-of-shadows'},background:{tool:'herbalism-kit'},feats:{alert:{}}}});
step('gear',{classPackage:'cash',backgroundPackage:'b',purchases:[]});
step('spells',{cantrips:['eldritch-blast','minor-illusion'],prepared:['charm-person','expeditious-retreat']});
const run=(type,v)=>{const r=e.resolve(s,{type,...v,id:'fixture-'+s.revision,expectedRevision:s.revision});s=r.state;return r.details;};
run('finalizeSRDCharacter',{playerApproved:true});
assert.deepEqual(s.actors.pc.spells,['eldritch-blast']);
assert.equal(s.actors.pc.characterPlan.pactSlots,1);
s.actors.sentinel.hp=20;s.actors.sentinel.maxHp=20;s.actors.sentinel.resistances=['force'];
const baseAC=s.actors.pc.ac;
const precombat=JSON.parse(JSON.stringify(s));
run('start',{participants:['pc','sentinel']});
assert.equal(s.combat.order[s.combat.index],'pc');
const r=run('cast',{actor:'pc',spell:'eldritch-blast',target:'sentinel'});
assert.equal(r.level,0);assert.equal(r.hit,true);assert.equal(r.rawDamage,9);assert.equal(r.damage,4);assert.equal(s.actors.sentinel.hp,16);
assert.equal(s.actors.pc.characterPlan.pactSlots,1);assert.equal(s.combat.economy.action,false);
assert.throws(()=>run('cast',{actor:'pc',spell:'eldritch-blast',target:'sentinel'}));
console.log('Level-one Eldritch Blast force damage and action budget verified.');

const dir=mkdtempSync(join(tmpdir(),'warlock-cantrip-'));
try {
 const path=join(dir,'save.json');writeSave(path,precombat,{create:true});
 const g=chatGateway(path,e);
 const armor=g.preview(precombat.revision,{kind:'armor-of-shadows'});
 const armored=g.commit(armor.requestId,'player-intent');
 assert.equal(armored.view.sheet.ac,15);
 assert.equal(g.resume().sheet.ac,15);
 const begin=g.preview(armored.revision,{kind:'begin',target:'sentinel'});
 const begun=g.commit(begin.requestId,'player-intent');
 assert.equal(begun.saved,true);
 assert.throws(()=>g.preview(begun.revision,{kind:'cast',spell:'eldritch-blast',target:'pc'}),/visible spell targets/);
 const cast=g.preview(begun.revision,{kind:'cast',spell:'eldritch-blast',target:'sentinel'});
 const result=g.commit(cast.requestId,'player-intent');
 assert.deepEqual(result.outcome,{spell:'eldritch-blast',hit:true,damage:4,level:0});
 assert.equal(g.resume().revision,result.revision);
 // The same reviewed SRD character can choose the new player roll pathway.
 const playerPath=join(dir,'player-roll.json');writeSave(playerPath,precombat,{create:true});
 const playerG=chatGateway(playerPath,e);
 const pBegin=playerG.preview(precombat.revision,{kind:'begin',target:'sentinel'});
 const pBegun=playerG.commit(pBegin.requestId,'player-intent');
 const pCast=playerG.preview(pBegun.revision,{kind:'cast',spell:'eldritch-blast',target:'sentinel',rollByPlayer:true});
 assert.equal(pCast.rollRequest.kind,'spell-attack');
 assert.equal(pCast.rollRequest.mode,'disadvantage'); // a conscious hostile is adjacent
 const pResult=playerG.commit(pCast.requestId,'player-intent',{d20:[18,17],damage:[9]});
 assert.equal(pResult.outcome.kept,17);assert.equal(pResult.outcome.damage,4);
 assert.equal(JSON.parse(readFileSync(playerPath,'utf8')).actors.pc.characterPlan.pactSlots,1);
 assert.deepEqual(playerG.resume(),pResult.view);

}finally{rmSync(dir,{recursive:true,force:true});}
console.log('Private chat gateway cast and verified reload passed.');

s=JSON.parse(JSON.stringify(precombat));
run('armorOfShadows',{actor:'pc',playerApproved:true});
assert.equal(s.actors.pc.ac,15);
assert.equal(s.actors.pc.characterPlan.pactSlots,1);
run('armorOfShadows',{actor:'pc',playerApproved:true});
assert.equal(s.actors.pc.mageArmor.baseAc,baseAC);
run('enterMap',{mapId:'warden',positions:{pc:{x:3,y:6}},minutes:480,playerApproved:true});
assert.equal(s.actors.pc.ac,baseAC);assert(!s.actors.pc.mageArmor);
console.log('At-will Mage Armor retains resources, supports recast, and expires correctly.');
