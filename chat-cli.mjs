import { formatChatHud, formatCharacterSheet } from './chat-hud.mjs';
import { parseRollReceipt } from './chat-roll-receipt.mjs';
import { chatGateway } from './chat-gateway.mjs';
const [operation,path,payload,approvedFlag]=process.argv.slice(2);
try {
 if(!path||!['new-srd-campaign','new-campaign','new-starter-campaign','new-demo','new-companion-demo','resume','handoff','recap','sheet','preview','pending-roll','pending-handoff','resume-pending','commit','commit-roll'].includes(operation))throw Error('Usage: node chat-cli.mjs new-srd-campaign|new-campaign|new-starter-campaign|new-demo|new-companion-demo|resume|handoff|recap|sheet|preview|pending-roll|pending-handoff|resume-pending|commit|commit-roll PRIVATE_SAVE [operator JSON or roll receipt] [--approved for reviewed Hit Dice only]');
 const gateway=chatGateway(path);
 if(operation==='commit-roll'){const r=parseRollReceipt(payload);
 if(approvedFlag!==undefined&&(approvedFlag!=='--approved'||Object.keys(r.playerDice??{}).join()!=='hitDice'))throw Error('Separate approval applies only to a short-rest Hit Dice receipt.');
 console.log(JSON.stringify(gateway.commit(r.requestId,approvedFlag?'approved':r.authorization,r.playerDice,true)));}else if(operation==='recap'){console.log(formatChatHud(gateway.resume()));}else if(operation==='sheet'){const v=gateway.resume();console.log((v.creation?.sheet?'Review draft, not finalized.\n':'')+formatCharacterSheet(v.sheet??v.creation?.sheet));}else{
 const input=payload===undefined?{}:JSON.parse(payload);
 const result=(operation==='new-campaign'||operation==='new-srd-campaign')?gateway.newSRDCampaign():operation==='new-starter-campaign'?gateway.newCampaign():operation==='new-demo'?gateway.newDemo():operation==='new-companion-demo'?gateway.newCompanionDemo():operation==='resume'?gateway.resume(input.expect):operation==='handoff'?gateway.handoff():
  operation==='pending-roll'?gateway.pendingRoll():operation==='pending-handoff'?gateway.pendingHandoff():operation==='resume-pending'?gateway.resumePending(input.expect):operation==='preview'?gateway.preview(input.revision,input.intent):gateway.commit(input.requestId,input.authorization,input.playerDice);
 console.log(JSON.stringify(result));
 }
} catch (error) {
 // Error details are private operator diagnostics, not material for player narration.
 console.error('Chat operator: '+error.message);
 process.exitCode=1;
}
