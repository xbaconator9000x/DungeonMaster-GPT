import { chatGateway } from './chat-gateway.mjs';
const [operation,path,payload]=process.argv.slice(2);
try {
 if(!path||!['new-demo','resume','preview','commit'].includes(operation))throw Error('Usage: node chat-cli.mjs new-demo|resume|preview|commit PRIVATE_SAVE [operator JSON]');
 const gateway=chatGateway(path);
 const input=payload===undefined?{}:JSON.parse(payload);
 const result=operation==='new-demo'?gateway.newDemo():operation==='resume'?gateway.resume():
  operation==='preview'?gateway.preview(input.revision,input.intent):gateway.commit(input.requestId,input.authorization);
 console.log(JSON.stringify(result));
} catch (error) {
 // Error details are private operator diagnostics, not material for player narration.
 console.error('Chat operator: '+error.message);
 process.exitCode=1;
}
