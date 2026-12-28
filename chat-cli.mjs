import { formatChatHud, formatCharacterSheet } from './chat-hud.mjs';
import { parseRollReceipt } from './chat-roll-receipt.mjs';
import { chatGateway } from './chat-gateway.mjs';
import { chatPreflight } from './chat-preflight.mjs';
const [operation,path,payload,approvedFlag]=process.argv.slice(2);
try {
 if(!path||!['preflight','new-srd-campaign','new-campaign','new-starter-campaign','new-demo','new-companion-demo','resume','handoff','recap','sheet','preview','pending-roll','pending-handoff','resume-pending','commit','commit-roll','export-bundle','restore-bundle'].includes(operation))throw Error('Usage: node chat-cli.mjs preflight|new-srd-campaign|new-campaign|new-starter-campaign|new-demo|new-companion-demo|resume|handoff|recap|sheet|preview|pending-roll|pending-handoff|resume-pending|commit|commit-roll|export-bundle|restore-bundle PRIVATE_SAVE [operator JSON or roll receipt] [--approved for reviewed Hit Dice only]');
 if(operation==='preflight'){
  const input=payload===undefined?{}:JSON.parse(payload);
  console.log(JSON.stringify(chatPreflight(path,{mode:input.mode,checkpointDirectory:process.env.DMGPT_PRIVATE_CHECKPOINT_DIR})));
 }else{
 const gateway=chatGateway(path);
 const checkpointDir=process.env.DMGPT_PRIVATE_CHECKPOINT_DIR;
 // A failed optional backup does not mean the authoritative action failed.
 // The caller must stop and recover/export before playing another turn.
 const emit=(result,revision,requestId)=>{
  if(!checkpointDir||revision===undefined)return console.log(JSON.stringify(result));
  let privateCheckpoint;
  try{privateCheckpoint={saved:true,...gateway.exportBundle(checkpointDir,revision,requestId)};}
  catch(error){privateCheckpoint={saved:false,error:'Private backup failed; the authoritative operation succeeded. Stop and export it before advancing.'};console.error('Private checkpoint: '+error.message);}
  console.log(JSON.stringify({...result,privateCheckpoint}));
 };
 if(operation==='commit-roll'){const r=parseRollReceipt(payload);
 if(approvedFlag!==undefined&&(approvedFlag!=='--approved'||Object.keys(r.playerDice??{}).join()!=='hitDice'))throw Error('Separate approval applies only to a short-rest Hit Dice receipt.');
 const result=gateway.commit(r.requestId,approvedFlag?'approved':r.authorization,r.playerDice,true);emit(result,result.revision,null);}else if(operation==='recap'){console.log(formatChatHud(gateway.resume()));}else if(operation==='sheet'){const v=gateway.resume();console.log((v.creation?.sheet?'Review draft, not finalized.\n':'')+formatCharacterSheet(v.sheet??v.creation?.sheet));}else{
 const input=payload===undefined?{}:JSON.parse(payload);
 const result=operation==='export-bundle'?gateway.exportBundle(input.directory):operation==='restore-bundle'?gateway.restoreBundle(input.file,input.expect):(operation==='new-campaign'||operation==='new-srd-campaign')?gateway.newSRDCampaign():operation==='new-starter-campaign'?gateway.newCampaign():operation==='new-demo'?gateway.newDemo():operation==='new-companion-demo'?gateway.newCompanionDemo():operation==='resume'?gateway.resume(input.expect):operation==='handoff'?gateway.handoff():
  operation==='pending-roll'?gateway.pendingRoll():operation==='pending-handoff'?gateway.pendingHandoff():operation==='resume-pending'?gateway.resumePending(input.expect):operation==='preview'?gateway.preview(input.revision,input.intent):gateway.commit(input.requestId,input.authorization,input.playerDice);
 const auto=operation.startsWith('new-')||operation==='preview'||operation==='commit';
 emit(result,auto?result.revision:undefined,operation==='preview'?result.requestId:null);
 }
 }
} catch (error) {
 // Error details are private operator diagnostics, not material for player narration.
 console.error('Chat operator: '+error.message);
 process.exitCode=1;
}
