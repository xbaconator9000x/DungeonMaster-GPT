import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { engine } from '../engine.mjs';
import { waypostDemo } from '../web/waypost-demo.mjs';
import { writeSave } from '../save-store.mjs';
import { prepareParty } from './prepare-party.mjs';
import { createLocalHumanTable } from './local-table.mjs';

const dir=mkdtempSync(join(tmpdir(),'dmgpt-two-pcs-'));
const path=join(dir,'private-party.json'),first=join(dir,'first.json'),second=join(dir,'second.json');
const e=engine(()=>0.99),tableEngine=engine(()=>0.99,{localPlayerSeats:true});
function create(file,name,cls){
 let s=waypostDemo(e);s.srdCreation={step:'identity'};
 const execute=cmd=>{s=e.resolve(s,{id:'creation-'+s.revision,expectedRevision:s.revision,playerApproved:true,...cmd}).state;};
 const pick=(step,value)=>execute({type:'srdCreationStep',step,value});
 pick('identity',{name,class:cls,species:'dwarf',background:'criminal'});
 pick('scores',{method:'standard',scores:cls==='fighter'?{str:15,dex:12,con:13,int:8,wis:14,cha:10}:{str:12,dex:15,con:13,int:8,wis:14,cha:10},boosts:{dex:1,con:2}});
 pick('training',{size:'medium',skills:cls==='fighter'?['athletics','insight']:['acrobatics','insight','perception','persuasion'],
  languages:['elvish','gnomish'],features:{class:cls==='fighter'?{fightingStyle:'defense',masteries:['longsword','greatsword','mace']}:{expertise:['stealth','perception'],extraLanguage:'orc',masteries:['dagger','shortbow']}}});
 pick('gear',{classPackage:'cash',backgroundPackage:'cash',purchases:[{id:'dagger',qty:1}],weapon:'dagger'});
 execute({type:'finalizeSRDCharacter'});
 s.actors.pc.known.push({fact:'SECRET_OTHER_CAMPAIGN'});
 writeSave(file,s,{create:true});
}
const secret=()=>randomBytes(32).toString('hex');
const gmToken=secret(),one=secret(),two=secret();
const seats=[{actor:'pc',token:one},{actor:'pc-two',token:two}];
let table,url;
async function open(){
 table=createLocalHumanTable({path,gmToken,seats,e:tableEngine});table.listen();await once(table.server,'listening');url='http://127.0.0.1:'+table.server.address().port;
}
async function close(){if(table){table.server.close();await once(table.server,'close');table=null;}}
async function request(token,cmd){
 const res=await fetch(url+(cmd?'/act':'/view'),{method:cmd?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(cmd?{body:JSON.stringify(cmd)}:{})});
 return [res.status,await res.json()];
}
try{
 create(first,'Rowan','fighter');create(second,'Briar','rogue');
 assert.throws(()=>prepareParty(path,first,first),/separately reviewed/);
 const fresh=prepareParty(path,first,second);
 assert.throws(()=>prepareParty(path,first,second),/save exists/);
 assert.throws(()=>e.validate(fresh),/invalid private human-GM player seats/);
 assert.deepEqual([fresh.actors.pc.class,fresh.actors['pc-two'].class],['fighter','rogue']);
 assert(fresh.actors['pc-two'].skills.includes('perception'));
 assert.doesNotMatch(JSON.stringify(fresh),/SECRET_OTHER_CAMPAIGN/);
 await open();
 let [,primary]=await request(one),[,secondary]=await request(two);
 assert.equal(primary.self.name,'Rowan');assert.equal(secondary.self.name,'Briar');
 assert(!JSON.stringify(secondary).includes('Rowan'));
 const [start,opened]=await request(gmToken,{id:'start',type:'start',expectedRevision:fresh.revision,participants:['pc','pc-two','sentinel']});
 assert.equal(start,200);assert.deepEqual([...opened.state.combat.order].sort(),['pc','pc-two','sentinel']);
 assert.equal(opened.state.combat.order[0],'pc-two');
 const [mismatch]=await request(one,{id:'cross-seat',type:'dodge',actor:'pc-two',expectedRevision:opened.revision});
 assert.equal(mismatch,403);
 const [advance,after]=await request(two,{id:'briar-end',type:'end-turn',actor:'pc-two',expectedRevision:opened.revision});
 assert.equal(advance,200);
 const disk=readFileSync(path,'utf8');
 assert(![gmToken,one,two].some(token=>disk.includes(token)));
 await close();await open();
 [,primary]=await request(one);[,secondary]=await request(two);
 assert.equal(primary.revision,after.revision);assert.equal(secondary.revision,after.revision);
 assert.equal(primary.self.name,'Rowan');assert(primary.combat.ownTurn);assert(!secondary.combat.ownTurn);
 const [stale]=await request(one,{id:'stale',type:'dodge',actor:'pc',expectedRevision:opened.revision});assert.equal(stale,409);
 const [continued]=await request(one,{id:'rowan-dodge',type:'dodge',actor:'pc',expectedRevision:primary.revision});assert.equal(continued,200);
 console.log('Two independently guided and approved PCs shared initiative, kept isolated seats and resumed from a closed local server.');
}finally{await close();rmSync(dir,{recursive:true,force:true});}
