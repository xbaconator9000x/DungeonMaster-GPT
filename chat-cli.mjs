import { formatChatHud } from './chat-hud.mjs';
import { chatGateway } from './chat-gateway.mjs';
const [operation,path,payload]=process.argv.slice(2);
try {
 if(!path||!['new-demo','new-companion-demo','resume','recap','preview','commit'].includes(operation))throw Error('Usage: node chat-cli.mjs new-demo|new-companion-demo|resume|recap|preview|commit PRIVATE_SAVE [operator JSON]');
 const gateway=chatGateway(path);
 if(operation==='recap'){console.log(formatChatHud(gateway.resume()));}else{
 const input=payload===undefined?{}:JSON.parse(payload);
 const result=operation==='new-demo'?gateway.newDemo():operation==='new-companion-demo'?gateway.newCompanionDemo():operation==='resume'?gateway.resume():
  operation==='preview'?gateway.preview(input.revision,input.intent):gateway.commit(input.requestId,input.authorization);
 console.log(JSON.stringify(result));
 }
} catch (error) {
 // Error details are private operator diagnostics, not material for player narration.
 console.error('Chat operator: '+error.message);
 process.exitCode=1;
}
