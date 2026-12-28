import { constants, realpathSync, readFileSync, openSync, closeSync, fstatSync, readSync, lstatSync, statSync, accessSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { engine } from '../engine.mjs';
import { readSave, withSaveLock, writeSave } from '../save-store.mjs';
import { waypostDemo, quarryScenario } from '../web/waypost-demo.mjs';

import { localEncounter, localOpening } from '../web/local-encounter.mjs';

function readEncounter(path){
 const fd=openSync(path,constants.O_RDONLY|constants.O_NONBLOCK);
 try{
  const stat=fstatSync(fd);
  if(!stat.isFile()||stat.size>8192)throw Error('Use an encounter JSON file no larger than 8 KiB.');
  const buf=Buffer.alloc(8193);
  const count=readSync(fd,buf);
  if(count!==stat.size)throw Error('Encounter file changed during read.');
  return localEncounter(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,count))));
 }finally{closeSync(fd);}
}

const fresh=engine();
// Recover only the reviewed character, not the original campaign or any private notes.
function replayReviewedCharacter(path){
 const save=readSave(path,fresh.validate);
 if(save.campaign?.id!=='waypost-mini'||save.events.at(-1)?.command?.type!=='finalizeSRDCharacter'||
    save.actors.pc?.characterPlan?.profile!=='srd-level-one'||!save.actors.pc?.characterFinalized)
  throw Error('Use a guided SRD save immediately after its player approved finalization.');
 let replay=waypostDemo(fresh);replay.srdCreation={step:'identity'};
 const log=save.events.slice(replay.revision);
 if(log.length<5||log.length>6)throw Error('Expected a fresh guided SRD creation, without intervening campaign actions.');
 for(const {command:c} of log){
  if(c?.playerApproved!==true||!['srdCreationStep','finalizeSRDCharacter'].includes(c.type))throw Error('Unexpected action in guided creation.');
  replay=fresh.resolve(replay,{id:'review-'+replay.revision,expectedRevision:replay.revision,
   type:c.type,step:c.step,value:c.value,playerApproved:true}).state;
 }
 return replay.actors.pc;
}

function buildParty(first,second,scenario,encounterPath){
 if(!['waypost','quarry','--encounter'].includes(scenario)||((scenario==='--encounter')!==!!encounterPath))throw Error('Choose waypost, quarry, or --encounter FILE.');
 const encounter=encounterPath?readEncounter(encounterPath):null;
 if(realpathSync(first)===realpathSync(second))throw Error('Provide two separately reviewed character saves.');
 const a=replayReviewedCharacter(first),b=replayReviewedCharacter(second);
 const e=engine(Math.random,{localPlayerSeats:true}),state=waypostDemo(e,encounter??(scenario==='quarry'?quarryScenario:null));
 state.localPlayerSeats='two-reviewed-pcs-v1';
 if(encounter){const {id,...labels}=encounter;state.localEncounter=labels;}
 const place=(self,id,pos)=>({...self,id,mapId:state.activeMap,pos:{...pos}});
 state.actors.pc=place(a,'pc',localOpening.first);
 state.actors['pc-two']=place(b,'pc-two',localOpening.second);
 state.scene.present.push('pc-two');
 e.validate(state);
 return {e,state};
}

function assertUnused(path,message){
 if(lstatSync(path,{throwIfNoEntry:false}))throw Error(message);
}

export function checkParty(output,first,second,scenario='waypost',encounterPath){
 const {state}=buildParty(first,second,scenario,encounterPath);
 const parent=dirname(output);
 if(!statSync(parent,{throwIfNoEntry:false})?.isDirectory())throw Error('Choose an existing folder for the new private table.');
 assertUnused(output,'Choose a fresh filename; the table save exists.');
 assertUnused(output+'.lock','This table filename is locked. Choose another filename or finish the other operation.');
 accessSync(parent,constants.W_OK|constants.X_OK);
 // Return only the local operator summary; never expose the reviewed saves or draft state.
 return {title:state.campaign.title};
}

export function prepareParty(output,first,second,scenario='waypost',encounterPath){
 const {e,state}=buildParty(first,second,scenario,encounterPath);
 return withSaveLock(output,()=>{
  assertUnused(output,'The table save exists.');
  state.localTableId=randomBytes(32).toString('hex');
  writeSave(output,state,{create:true});
  return readSave(output,e.validate);
 });
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const args=process.argv.slice(2);
  const check=args[0]==='--check';
  if(check)args.shift();
  const [output,first,second,scenario,encounterPath,...extra]=args;
  if(!output||!first||!second||extra.length)throw Error('Usage: node human-gm/prepare-party.mjs [--check] NEW_PRIVATE_TABLE FIRST_FINALIZED_SAVE SECOND_FINALIZED_SAVE [waypost|quarry|--encounter FILE]');
  if(check){
   const {title}=checkParty(output,first,second,scenario,encounterPath);
   console.log('Ready to create '+title+' with two reviewed PCs. Nothing was saved. Remove --check to create the table.');
  }else{
   const state=prepareParty(output,first,second,scenario,encounterPath);
   console.log('Created '+state.campaign.title+'. Assign credentials to pc and pc-two.');
  }
 }catch(e){console.error('Private table: '+e.message);process.exitCode=1;}
}
