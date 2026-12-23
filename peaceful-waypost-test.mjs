import assert from 'node:assert/strict';import {engine} from './engine.mjs';import {waypostDemo} from './web/waypost-demo.mjs';import {chatGateway} from './chat-gateway.mjs';import {writeSave,readSave} from './save-store.mjs';import {mkdtempSync,rmSync} from 'node:fs';import {join} from 'node:path';import {tmpdir} from 'node:os';
const e=engine(()=>.75),s=waypostDemo(e);s.chatCharacterFinished=true;s.actors.pc.characterFinalized=true;s.actors.pc.skills=['persuasion'];s.actors.pc.ability.cha=3;
const dir=mkdtempSync(join(tmpdir(),'peaceful-waypost-'));
try{
 const path=join(dir,'save.json');writeSave(path,s,{create:true});const g=chatGateway(path,e);
 const play=(revision,intent)=>{const p=g.preview(revision,intent);return g.commit(p.requestId,'player-intent');};
 const bad=g.preview(s.revision,{kind:'peaceful-waypost-handover',checkRevision:s.revision,terms:'Fixture'});
 assert.throws(()=>g.commit(bad.requestId,'player-intent'),/successful persuasion/);
 const r=play(s.revision,{kind:'skill-check',skill:'persuasion',dc:13,reason:'Fixture agreement',guidance:false});
 assert(r.outcome.success);
 const handover=play(r.revision,{kind:'peaceful-waypost-handover',checkRevision:r.revision,terms:'Fixture return to warden'});
 assert.equal(handover.view.encounters.length,0);assert.deepEqual(handover.view.destinations,[{id:'warden',label:'Return to the road warden'}]);
 const saved=readSave(path,e.validate);assert.equal(saved.actors.sentinel.hp,6);assert.equal(saved.actors.pc.inventory.find(i=>i.id==='waypost-lantern').qty,1);
 const w=play(handover.revision,{kind:'travel',destination:'warden'});assert(w.view.canReport);
 const beforeReport=readSave(path,e.validate);const report=play(w.revision,{kind:'report',xp:99999,gold:99999});assert(report.view.waypostCompleted);assert.deepEqual(report.outcome,{returnedLantern:true,peaceful:true,xp:100,gold:35,totalXP:beforeReport.actors.pc.xp+100,totalGold:beforeReport.actors.pc.gold+35});
 const final=readSave(path,e.validate);assert.equal(final.progress.awards.filter(a=>a.id==='waypost-lantern-completion').length,1);assert.throws(()=>g.preview(report.revision,{kind:'report'}),/no Waypost objective/i);
 assert.equal(readSave(path,e.validate).actors.pc.inventory.find(i=>i.id==='waypost-lantern').qty,0);
 assert(g.resume().waypostCompleted);
 const milestone=structuredClone(beforeReport);milestone.config.progression='milestone';const mpath=join(dir,'milestone.json');writeSave(mpath,milestone,{create:true});const mg=chatGateway(mpath,e);const mp=mg.preview(milestone.revision,{kind:'report'});const mr=mg.commit(mp.requestId,'player-intent');assert.equal(mr.outcome.xp,0);assert.equal(mr.outcome.gold,35);const ms=readSave(mpath,e.validate);assert.equal(ms.actors.pc.xp,milestone.actors.pc.xp);assert.deepEqual(ms.progress.pendingLevels,milestone.progress.pendingLevels);assert.equal(ms.world.waypostReward.gold,35);assert.throws(()=>mg.commit(mp.requestId,'player-intent'),/already been applied/);
}finally{rmSync(dir,{recursive:true,force:true});}
console.log('Peaceful original quest path: successful persuasion proof, living sentinel, travel, handoff, cold reload.');
