import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,copyFileSync,existsSync,statSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const dir=mkdtempSync(join(tmpdir(),'dmgpt-private-bundle-'));
const backups=join(dir,'private'), moved=join(dir,'moved');mkdirSync(backups);mkdirSync(moved);
let path=join(dir,'old.json'),v;
const cli=(op,input,opts={})=>spawnSync(process.execPath,['chat-cli.mjs',op,path,...(input===undefined?[]:[JSON.stringify(input)])],{encoding:'utf8',env:{...process.env,DMGPT_PRIVATE_CHECKPOINT_DIR:opts.backups??backups}});
const run=(op,input,opts)=>{const p=cli(op,input,opts);assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout)};
const reject=(op,input,pattern)=>{const p=cli(op,input);assert.equal(p.status,1);assert.match(p.stderr,pattern)};
const copy=b=>{const p=join(moved,b.file.split('/').at(-1));copyFileSync(b.file,p);return p};
const play=intent=>{const p=run('preview',{revision:v.revision,intent});assert(p.privateCheckpoint.saved);const r=run('commit',{requestId:p.requestId,authorization:p.needsApproval?'approved':'player-intent'});assert(r.privateCheckpoint.saved);v=r.view;return r};
try {
 const start=run('new-campaign');v=start;assert(start.privateCheckpoint.saved);assert.equal(start.privateCheckpoint.receipt.revision,1);assert.equal(statSync(start.privateCheckpoint.file).mode&0o777,0o600);
 play({kind:'character-choice',step:'identity',value:{name:'Fictional Tester',class:'warlock',species:'human',background:'sage'}});
 play({kind:'character-choice',step:'scores',value:{method:'standard',scores:{str:8,dex:14,con:13,int:12,wis:10,cha:15},boosts:{con:2,wis:1}}});
 play({kind:'character-choice',step:'training',value:{size:'medium',skills:['investigation','deception'],languages:['elvish','dwarvish'],features:{class:{invocation:'armor-of-shadows'},species:{skill:'perception',feat:'alert'},feats:{'magic-initiate':{castingAbility:'cha',cantrips:['light','mage-hand'],spell:'shield'}}}}});
 play({kind:'character-choice',step:'gear',value:{classPackage:'cash',backgroundPackage:'b',purchases:[]}});
 play({kind:'character-choice',step:'spells',value:{cantrips:['eldritch-blast','minor-illusion'],prepared:['hex','detect-magic']}});
 const finalize=run('preview',{revision:v.revision,intent:{kind:'finalize-character'}});
 // Explicit review cannot be bypassed by exporting/restoring its preview.
 reject('commit',{requestId:finalize.requestId,authorization:'player-intent'},/explicitly approve/);
 const f=run('commit',{requestId:finalize.requestId,authorization:'approved'});v=f.view;
 const stage=run('preview',{revision:v.revision,intent:{kind:'skill-check',skill:'investigation',dc:12,reason:'PRIVATE_FICTIONAL_CLUE',rollByPlayer:true}});
 assert(stage.privateCheckpoint.saved);assert(!JSON.stringify(stage).includes('PRIVATE_FICTIONAL_CLUE'));
 const receipt=stage.privateCheckpoint.receipt,file=copy(stage.privateCheckpoint),old=path,prior=v;
 assert.equal(receipt.requestId,stage.requestId);
 path=join(dir,'new.json');
 reject('restore-bundle',{file,expect:f.privateCheckpoint.receipt},/mismatch/);
 assert(!existsSync(path));
 const corrupt=join(moved,'corrupt.json'),bad=JSON.parse(readFileSync(file,'utf8'));bad.body.stage.cmd.reason='changed';writeFileSync(corrupt,JSON.stringify(bad));
 reject('restore-bundle',{file:corrupt,expect:receipt},/mismatch/);assert(!existsSync(path+'.chat-pending'));
 // The new path remains the only active successor after old session disappears.
 rmSync(old);rmSync(old+'.chat-pending');
 const resumed=run('restore-bundle',{file,expect:receipt});
 assert.deepEqual(resumed.view,prior);assert.deepEqual(resumed.pending.rollRequest,stage.rollRequest);
 assert(!JSON.stringify(resumed).includes('PRIVATE_FICTIONAL_CLUE'));
 reject('restore-bundle',{file,expect:receipt},/overwrite/);
 const r=run('commit',{requestId:stage.requestId,authorization:'player-intent',playerDice:{d20:[13]}});
 assert(r.privateCheckpoint.saved);assert.equal(r.privateCheckpoint.receipt.requestId,null);assert.equal(r.outcome.total,16);
 reject('commit',{requestId:stage.requestId,authorization:'player-intent',playerDice:{d20:[20]}},/already been applied/);
 const stable=copy(r.privateCheckpoint);path=join(dir,'cold.json');assert.deepEqual(run('restore-bundle',{file:stable,expect:r.privateCheckpoint.receipt}).view,r.view);
 assert(!existsSync(path+'.chat-pending'));
 // Auto backup error after a successful preview cannot imply command failure.
 const failed=run('preview',{revision:r.revision,intent:{kind:'skill-check',skill:'persuasion',dc:10,reason:'Another fictional clue',rollByPlayer:true}},{backups:join(dir,'missing')});
 assert.equal(failed.privateCheckpoint.saved,false);assert.deepEqual(run('pending-roll').rollRequest,failed.rollRequest);
 const manual=run('export-bundle',{directory:backups});assert.equal(manual.receipt.requestId,failed.requestId);
 assert.deepEqual(run('export-bundle',{directory:backups}),manual);
 console.log('PASS actual CLI immutable private checkpoint on creation, every preview/commit; exact pending-roll move+restore, no overwrites, tamper/stale/replay/privacy, failure recovery.');
}finally{rmSync(dir,{recursive:true,force:true})}
