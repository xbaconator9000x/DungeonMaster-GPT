import assert from 'node:assert/strict';
import {engine} from './engine.mjs';import {waypostDemo} from './web/waypost-demo.mjs';
import {chatGateway} from './chat-gateway.mjs';import {writeSave,readSave} from './save-store.mjs';
import {mkdtempSync,rmSync} from 'node:fs';import {join} from 'node:path';import {tmpdir} from 'node:os';
const e=engine(()=>.5),s=waypostDemo(e),a=s.actors.pc;
a.characterFinalized=true;a.characterPlan={casting:{cantrips:['minor-illusion']},pactSlots:1};
const dir=mkdtempSync(join(tmpdir(),'minor-illusion-'));
try {
 const path=join(dir,'save.json');writeSave(path,s,{create:true});const g=chatGateway(path,e);
 const input={kind:'minor-illusion',target:'sentinel',description:'A small illusory figurine',sizeFeet:1};
 const bad=g.preview(s.revision,{...input,sizeFeet:6});
 assert.throws(()=>g.commit(bad.requestId,'player-intent'),/small static image/);
 assert.equal(readSave(path,e.validate).revision,s.revision);
 const p=g.preview(s.revision,input);const r=g.commit(p.requestId,'player-intent');assert.equal(r.saved,true);
 const state=readSave(path,e.validate);assert.equal(state.actors.pc.minorIllusion.sizeFeet,1);assert.equal(state.actors.pc.characterPlan.pactSlots,1);
 assert.deepEqual(state.actors.sentinel.pos,s.actors.sentinel.pos);assert.equal(state.actors.sentinel.hp,s.actors.sentinel.hp);
 const expire=e.resolve(state,{id:'fixture-time',type:'enterMap',mapId:'warden',positions:{pc:{x:3,y:6}},minutes:10,playerApproved:true,expectedRevision:state.revision}).state;
 assert(!expire.actors.pc.minorIllusion);
}finally{rmSync(dir,{recursive:true,force:true});}
console.log('Known static illusion persists, expires, leaves target mechanically unchanged.');
