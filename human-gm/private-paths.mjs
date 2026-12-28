// Local operator safeguards, not a remote security boundary.
// All messages deliberately omit private paths, values and filenames.
import { constants, realpathSync, statSync, lstatSync, accessSync, openSync, closeSync, fstatSync, readSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';
const repo=realpathSync(new URL('..',import.meta.url));
const refuse=message=>{throw Object.assign(Error(message),{status:400});};
const posix=typeof process.getuid==='function';
const uid=posix?process.getuid():null;
export function privateTarget(input){
 let dir;
 try{dir=realpathSync(dirname(input));}catch{refuse('Choose an existing folder for the new private table or credentials.');}
 const rel=relative(repo,dir);
 if(!rel||(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep)))refuse('Choose a private folder outside this checkout.');
 const info=statSync(dir);
 if(!info.isDirectory()||(posix&&(info.uid!==uid||(info.mode&0o022))))refuse('Choose a folder owned by you that is not writable by other users.');
 try{accessSync(dir,constants.W_OK|constants.X_OK);}catch{refuse('Choose a writable private folder.');}
 return join(dir,basename(input));
}
export function privateFileInfo(path,optional=false){
 const info=lstatSync(path,{throwIfNoEntry:false});
 if(!info&&optional)return null;
 if(!info||!info.isFile()||info.nlink!==1||(posix&&(info.uid!==uid||(info.mode&0o077))))
  refuse('The private file is missing or unsafe. Use a regular owner-only file, not a link.');
 return info;
}
export function assertUnused(path,message){
 if(lstatSync(path,{throwIfNoEntry:false}))refuse(message);
}
export function checkNewTable(path,{locked=false}={}){
 const target=privateTarget(path);
 assertUnused(target,'Choose a fresh filename; the table save exists.');
 if(!locked)assertUnused(target+'.lock','This table filename is locked. Choose another filename or finish the other operation.');
 for(const suffix of ['.bak','.pre-restore'])assertUnused(target+suffix,'Choose a fresh filename without an existing backup or recovery file.');
 return target;
}
export function checkBoundTable(path,{backup=false}={}){
 const target=privateTarget(path);privateFileInfo(target);
 if(backup)privateFileInfo(target+'.bak',true);
 return target;
}
export function readPrivateCredentials(path){
 const target=privateTarget(path);
 const before=privateFileInfo(target);
 if(before.size>16384)refuse('The private credentials file is invalid or too large.');
 const fd=openSync(target,constants.O_RDONLY|constants.O_NONBLOCK|(constants.O_NOFOLLOW??0));
 try{
  const opened=fstatSync(fd);
  if(!opened.isFile()||opened.nlink!==1||opened.dev!==before.dev||opened.ino!==before.ino||
     opened.size!==before.size||(posix&&(opened.uid!==uid||(opened.mode&0o077))))
   refuse('The private credentials file changed during read.');
  const bytes=Buffer.alloc(opened.size+1);
  const n=readSync(fd,bytes);
  if(n!==opened.size)refuse('The private credentials file changed during read.');
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));
 }finally{closeSync(fd);}
}
