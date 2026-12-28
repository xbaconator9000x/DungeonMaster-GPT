import { linkSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';
import { checkLocalHumanTable, createLocalHumanTable } from './local-table.mjs';

function generateSeats(path,output){
 const dir=realpathSync(dirname(output));
 const fromRepo=relative(realpathSync(new URL('..',import.meta.url)),dir);
 if(!fromRepo||(!isAbsolute(fromRepo)&&fromRepo!=='..'&&!fromRepo.startsWith('..'+sep)))
  throw Object.assign(Error('Choose a credentials folder outside this checkout.'),{status:400});
 const token=()=>randomBytes(32).toString('hex');
 const credentials={gmToken:token(),seats:['pc','pc-two'].map(actor=>({actor,token:token()}))};
 const {tableId}=checkLocalHumanTable({path,...credentials},{reviewedOnly:true});
 if(tableId!==undefined)credentials.tableId=tableId;
 const stage=mkdtempSync(join(dir,'.local-seat-setup-'));
 try{
  const ready=join(stage,'credentials.json');
  writeFileSync(ready,JSON.stringify(credentials,null,2)+'\n',{mode:0o600,flag:'wx'});
  // Publish a complete private file atomically, without replacing even a symlink.
  linkSync(ready,join(dir,basename(output)));
 }finally{rmSync(stage,{recursive:true,force:true});}
}

const usage='Usage: node human-gm/local-cli.mjs [--check] PRIVATE_SAVE PRIVATE_CREDENTIALS_FILE [PORT (start only)]';
const args=process.argv.slice(2);
const check=args[0]==='--check';
const generate=args[0]==='--generate-seats';
if(check||generate)args.shift();
const [path,credentialsPath,portValue='8788']=args;
const port=Number(portValue);
const fail=message=>{console.error('Local table could not '+(check?'pass its check':'start')+': '+message);process.exitCode=1;};
if(generate){
 const failGeneration=message=>{console.error('Private seat setup: '+message);process.exitCode=1;};
 if(args.length!==2||args.some(x=>!x||x.startsWith('--'))){
  failGeneration('Usage: node human-gm/local-cli.mjs --generate-seats PRIVATE_SAVE NEW_PRIVATE_CREDENTIALS_FILE');
 }else{
  try{
   generateSeats(path,credentialsPath);
   console.log('Created the private credentials file for the GM and both reviewed PCs. No table started.');
  }catch(error){
   failGeneration([400,409,422].includes(error.status)?error.message:error.code==='EEXIST'?
    'Choose a fresh filename. The destination already exists.':
    'Could not create the credentials file. Choose an existing private folder on a local filesystem that supports hard links.');
  }
 }
}else if(!path||!credentialsPath||args.length>(check?2:3)||args.some(x=>x.startsWith('--'))||
 !Number.isInteger(port)||port<0||port>65535){
 fail(usage);
}else{
 let credentials;
 try{credentials=JSON.parse(readFileSync(credentialsPath,'utf8'));}
 catch{fail('The private credentials file is missing, unreadable or not valid JSON.');}
 if(!process.exitCode){
  try{
   const options={path,gmToken:credentials?.gmToken,seats:credentials?.seats,tableId:credentials?.tableId};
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
