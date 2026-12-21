import { readFileSync } from 'node:fs';
import { checkLocalHumanTable, createLocalHumanTable } from './local-table.mjs';

const usage='Usage: node human-gm/local-cli.mjs [--check] PRIVATE_SAVE PRIVATE_CREDENTIALS_FILE [PORT (start only)]';
const args=process.argv.slice(2);
const check=args[0]==='--check';
if(check)args.shift();
const [path,credentialsPath,portValue='8788']=args;
const port=Number(portValue);
const fail=message=>{console.error('Local table could not '+(check?'pass its check':'start')+': '+message);process.exitCode=1;};
if(!path||!credentialsPath||args.length>(check?2:3)||args.some(x=>x.startsWith('--'))||
 !Number.isInteger(port)||port<0||port>65535){
 fail(usage);
}else{
 let credentials;
 try{credentials=JSON.parse(readFileSync(credentialsPath,'utf8'));}
 catch{fail('The private credentials file is missing, unreadable or not valid JSON.');}
 if(!process.exitCode){
  try{
   const options={path,gmToken:credentials?.gmToken,seats:credentials?.seats};
   if(check){
    checkLocalHumanTable(options);
    console.log('Private save and both seat assignments passed the resume check. No table started.');
   }else{
    const {server,listen}=createLocalHumanTable(options);
    server.on('error',err=>fail(err.code==='EADDRINUSE'?'The local port is already in use.':'Could not listen on the local port.'));
    listen(port,()=>console.log('Private human-GM interface listening on 127.0.0.1:'+server.address().port));
   }
  }catch(error){
   // The shared validator emits fixed, safe messages; unexpected errors may contain private input.
   fail([400,409,422].includes(error.status)?error.message:'Unexpected local table error.');
  }
 }
}
