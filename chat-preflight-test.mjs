import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const base=mkdtempSync(join(tmpdir(),'dmgpt-preflight-')), save=join(base,'play.json'), checkpoint=join(base,'checkpoint'), shared=join(base,'shared'), readonly=join(base,'readonly');
const cli=(op,path,payload,dir=checkpoint)=>spawnSync(process.execPath,['chat-cli.mjs',op,path,JSON.stringify(payload??{})],{encoding:'utf8',env:{...process.env,DMGPT_PRIVATE_CHECKPOINT_DIR:dir}});
const ok=(r)=>{assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);};
const no=(r,match)=>{assert.notEqual(r.status,0);assert.match(r.stderr,match);};
try{
 mkdirSync(checkpoint,{mode:0o700});mkdirSync(shared,{mode:0o755});mkdirSync(readonly,{mode:0o500});
 const before=readdirSync(base);
 const p=ok(cli('preflight',save));assert.equal(p.ready,true);assert.equal(p.writesPerformed,false);assert.equal(p.saveExists,false);assert.equal(p.restoreVerified,false);assert.deepEqual(readdirSync(base),before);assert.deepEqual(readdirSync(checkpoint),[]);
 no(cli('preflight',join(base,'missing','play.json')),/ENOENT/);
 no(cli('preflight',join(shared,'play.json')),/private/);no(cli('preflight',join(readonly,'play.json')),/private/);
 no(cli('preflight',resolve('unused-preflight.json')),/outside the repository/);
 no(cli('preflight',save,{},shared),/private/);
 no(cli('preflight',save,{mode:'resume'}),/No existing save/);
 writeFileSync(save+'.chat-pending','fictional',{mode:0o600});no(cli('preflight',save),/Destination is not unused/);rmSync(save+'.chat-pending');
 writeFileSync(save+'.lock','fictional',{mode:0o600});no(cli('preflight',save),/lock exists/);rmSync(save+'.lock');
 symlinkSync(resolve('chat-cli.mjs'),save);no(cli('preflight',save,{mode:'resume'}),/regular private/);rmSync(save);
 const made=ok(cli('new-campaign',save));assert.ok(made.creation);const bytes=readFileSync(save);
 no(cli('preflight',save),/Destination is not unused/);
 const resumed=ok(cli('preflight',save,{mode:'resume'}));assert.equal(resumed.saveExists,true);assert.equal(resumed.restoreVerified,false);
 assert.deepEqual(readFileSync(save),bytes);
 const restore=ok(cli('preflight',join(base,'unused.json'),{mode:'restore'}));assert.equal(restore.next,'restore-bundle with separately trusted matching receipt');assert.equal(restore.restoreVerified,false);
 console.log('Chat preflight: new/resume/restore, existing, orphan, lock, symlink, missing, private, readonly, checkout and no writes verified');
}finally{chmodSync(readonly,0o700);rmSync(base,{recursive:true,force:true});}
