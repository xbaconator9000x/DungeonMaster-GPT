import { accessSync, constants, lstatSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const checkout=realpathSync(dirname(fileURLToPath(import.meta.url)));
const within=(base,path)=>{const rel=relative(base,path);return rel===''||(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep));};
function present(path) {
 try{return lstatSync(path);}catch(e){if(e.code==='ENOENT')return null;throw e;}
}
function privateDirectory(path,label) {
 const actual=realpathSync(path),s=statSync(actual);
 if(!s.isDirectory())throw Error(label+' must be an existing directory.');
 if(within(checkout,actual))throw Error(label+' must be outside the repository checkout.');
 if(process.platform!=='win32'&&((s.mode&0o077)!==0||(s.mode&0o200)===0||(typeof process.getuid==='function'&&s.uid!==process.getuid())))throw Error(label+' must be owned by this operator, private (0700), and writable.');
 accessSync(actual,constants.R_OK|constants.W_OK|constants.X_OK);
 return actual;
}
export function chatPreflight(save,{mode='new',checkpointDirectory}={}) {
 if(!['new','resume','restore'].includes(mode))throw Error('Preflight mode must be new, resume or restore.');
 if(+process.versions.node.split('.')[0]<20)throw Error('Node.js 20 or later required.');
 for(const name of ['chat-cli.mjs','docs/DM_PROTOCOL.md','docs/CHAT_PLAY.md'])accessSync(join(checkout,name),constants.R_OK);
 const absolute=resolve(save),dir=privateDirectory(dirname(absolute),'Save directory');
 const target=join(dir,absolute.slice(absolute.lastIndexOf(sep)+1));
 const file=present(target),pending=present(target+'.chat-pending'),backup=present(target+'.bak'),lock=present(target+'.lock');
 for(const f of [file,pending,backup])if(f&&(!f.isFile()||f.isSymbolicLink()||(process.platform!=='win32'&&((f.mode&0o077)!==0||(f.mode&0o200)===0||(typeof process.getuid==='function'&&f.uid!==process.getuid())))))throw Error('Existing campaign artifacts must be regular private writable files owned by this operator.');
 if(lock)throw Error('Campaign lock exists. Do not remove it automatically or advance play.');
 if(mode==='resume'&&!file)throw Error('No existing save to resume; restore the approved checkpoint or choose a new campaign explicitly.');
 if(mode!=='resume'&&(file||pending||backup))throw Error('Destination is not unused. Do not overwrite a save, stage or backup.');
 if(mode==='resume')accessSync(target,constants.R_OK|constants.W_OK);
 if(checkpointDirectory)privateDirectory(checkpointDirectory,'Checkpoint directory');
 let revision=null;try{revision=execFileSync('git',['-C',checkout,'rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();}catch{}
 return {ready:true,node:process.versions.node,repositoryRevision:revision,mode,saveExists:!!file,pendingExists:!!pending,
  checkpointDirectoryChecked:!!checkpointDirectory,privacy:'Local POSIX ownership/mode and access checked where supported; operator must verify storage audience and durability.',
  writesPerformed:false,restoreVerified:false,next:mode==='new'?'new-campaign':mode==='restore'?'restore-bundle with separately trusted matching receipt':'resume with separately trusted matching receipt'};
}
