import { readFileSync } from 'node:fs';
import { createLocalHumanTable } from './local-table.mjs';

try {
 const [path,credentialsPath,portValue='8788']=process.argv.slice(2);
 const port=Number(portValue);
 if(!path||!credentialsPath||!Number.isInteger(port)||port<0||port>65535)
  throw Error('Usage: node human-gm/local-cli.mjs PRIVATE_SAVE PRIVATE_CREDENTIALS_FILE [PORT]');
 const credentials=JSON.parse(readFileSync(credentialsPath,'utf8'));
 const {gmToken,seats}=credentials;
 const {server,listen}=createLocalHumanTable({path,gmToken,seats});
 server.on('error',err=>{console.error('Local table could not start: '+err.code);process.exitCode=1});
 listen(port,()=>console.log('Private human-GM interface listening on 127.0.0.1:'+server.address().port));
} catch(error) {
 console.error('Local table could not start: '+error.message);
 process.exitCode=1;
}
