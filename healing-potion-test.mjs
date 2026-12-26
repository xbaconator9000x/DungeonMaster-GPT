import assert from 'node:assert/strict';
import {engine} from './engine.mjs';
import {waypostDemo} from './web/waypost-demo.mjs';
import {chatGateway} from './chat-gateway.mjs';
import {writeSave,readSave} from './save-store.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const e=engine(()=>.5),s=waypostDemo(e);
s.actors.pc.hp=2;s.actors.pc.inventory=[{id:'potion-of-healing',qty:1}];
const dir=mkdtempSync(join(tmpdir(),'dmgpt-potion-'));
try {
 const path=join(dir,'save.json');
 writeSave(path,s,{create:true});const g=chatGateway(path,e);
 const p=g.preview(s.revision,{kind:'drink-potion'});
 const r=g.commit(p.requestId,'player-intent');assert.equal(r.saved,true);
 const saved=readSave(path,e.validate);
 assert.equal(saved.actors.pc.hp,10);assert.equal(saved.actors.pc.inventory[0].qty,0);
 assert.throws(()=>g.preview(saved.revision,{kind:'drink-potion'}),/No Potion/);
}finally{rmSync(dir,{recursive:true,force:true});}
console.log('Purchased potion ID consumes one, heals 2d4+2, persists and rejects repeats.');
