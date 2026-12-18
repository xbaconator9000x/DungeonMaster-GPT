import {engine} from './engine.mjs';
import {readSave, restoreBackup, withSaveLock, writeSave} from './save-store.mjs';
const e=engine(),[op,path,json]=process.argv.slice(2);
if(!path)throw Error('usage: new|hud|apply|validate|map|restore path [command JSON]');
const read=()=>readSave(path,s=>e.validate(s));
if(op==='map')console.log(e.renderMap(e.hud(read()).map));
else if(op==='hud')console.log(JSON.stringify(e.hud(read()),null,2));
else if(op==='validate')console.log('valid revision '+read().revision);
else if(op==='restore')withSaveLock(path,()=>{const s=restoreBackup(path,v=>e.validate(v));console.log('restored revision '+s.revision)});
else if(op==='new'||op==='apply')withSaveLock(path,()=>{
 if(op==='new'){writeSave(path,e.demo(),{create:true});console.log('created revision 0')}
 else {if(!json)throw Error('apply requires command JSON');const r=e.resolve(read(),JSON.parse(json));writeSave(path,r.state);console.log(JSON.stringify({revision:r.state.revision,details:r.details},null,2))}
});
else throw Error('unknown operation');
