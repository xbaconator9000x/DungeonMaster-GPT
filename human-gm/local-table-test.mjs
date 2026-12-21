import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { engine } from '../engine.mjs';
import { createLocalHumanTable } from './local-table.mjs';

const dir=mkdtempSync(join(tmpdir(),'dmgpt-human-table-'));
const path=join(dir,'fictional-private-campaign.json');
const secret=()=>randomBytes(32).toString('hex');
const gm=secret(),first=secret(),second=secret();
const fixture=JSON.parse(readFileSync(new URL('../campaign/companion-demo.json',import.meta.url),'utf8'));
fixture.world.rumours.push({name:'SECRET_WARDEN_CONSPIRACY'});
fixture.actors.pc.known.push({fact:'SECRET_PC_NOTE'});
fixture.actors['clockwork-demo'].known.push({fact:'SECRET_COMPANION_NOTE'});
fixture.maps[fixture.activeMap].features.push({id:'hidden-cache-test',kind:'chest',x:0,y:0,label:'SECRET_HIDDEN_CHEST',hidden:true});
writeFileSync(path,JSON.stringify(fixture));
const cli=fileURLToPath(new URL('./local-cli.mjs',import.meta.url));
const seatFile=join(dir,'private-seats.json');
const seats=[{actor:'pc',token:first},{actor:'clockwork-demo',token:second}];
const good=JSON.stringify({gmToken:gm,seats});
const original=readFileSync(path);
for(const [file,configuration,expected] of [
 [path,good,/passed the resume check/],
 [join(dir,'missing-save'),good,/private save is missing/],
 [path,'SECRET_INVALID_JSON',/not valid JSON/],
 [path,null,/file is missing/],
 [path,'null',/exactly two entries/],
 [path,JSON.stringify({gmToken:gm,seats:[null,seats[1]]}),/Seat 1 needs a valid actor ID/],
 [path,JSON.stringify({gmToken:'SECRET_BAD_GM',seats}),/gmToken must be 64/],
 [path,JSON.stringify({gmToken:gm,seats:[seats[0],{...seats[1],token:'SECRET_BAD_TOKEN'}]}),/Seat 2 needs a token/],
 [path,JSON.stringify({gmToken:gm,seats:[seats[0],{...seats[1],actor:'pc'}]}),/same actor ID/],
 [path,JSON.stringify({gmToken:gm,seats:[seats[0],{...seats[1],actor:'guard'}]}),/Seat 2 does not match/],
 [path,JSON.stringify({gmToken:gm,seats:[{...seats[0],actor:'guard'},{...seats[1],actor:'private-unknown-character'}]}),/Seats 1 and 2 do not match/],
 [path,JSON.stringify({gmToken:first,seats}),/must have different tokens/],
]){
 if(configuration===null)rmSync(seatFile,{force:true});
 else writeFileSync(seatFile,configuration,{mode:0o600});
 const files=readdirSync(dir).sort();
 const result=spawnSync(process.execPath,[cli,'--check',file,seatFile],{encoding:'utf8',timeout:5000});
 assert.ifError(result.error);
 assert.equal(result.status,expected.source.includes('passed')?0:1);
 assert.match(result.stdout+result.stderr,expected);
 assert.doesNotMatch(result.stdout+result.stderr,/SECRET_|[0-9a-f]{64}|private-unknown-character|private-seats\.json|fictional-private-campaign\.json/);
 assert.deepEqual(readdirSync(dir).sort(),files);
 assert.deepEqual(readFileSync(path),original);
 if(configuration!==null)assert.equal(readFileSync(seatFile,'utf8'),configuration);
}
writeFileSync(path,'SECRET_INVALID_SAVE');
writeFileSync(seatFile,good);
const corrupt=spawnSync(process.execPath,[cli,'--check',path,seatFile],{encoding:'utf8',timeout:5000});
assert.equal(corrupt.status,1);
assert.match(corrupt.stderr,/unreadable or invalid/);
assert.doesNotMatch(corrupt.stderr,/SECRET_/);
assert.equal(readFileSync(path,'utf8'),'SECRET_INVALID_SAVE');
writeFileSync(path,original);
const e=engine(()=>0.99);
assert.throws(()=>createLocalHumanTable({path,gmToken:gm,seats:[{actor:'pc',token:first},{actor:'pc',token:second}]}),/same actor ID/);
const {server,listen}=createLocalHumanTable({path,gmToken:gm,seats:[{actor:'pc',token:first},{actor:'clockwork-demo',token:second}],e});
listen();await once(server,'listening');
assert.equal(server.address().address,'127.0.0.1');
const base='http://127.0.0.1:'+server.address().port;
const call=async(token,op,value,extra={})=>{
 const r=await fetch(base+op,{method:value===undefined?'GET':'POST',headers:{authorization:token?'Bearer '+token:'','content-type':'application/json',...extra},...(value===undefined?{}:{body:JSON.stringify(value)})});
 return [r.status,await r.json()];
};
const action=(role,rev,id,type,actor,fields={})=>call(role,'/act',{expectedRevision:rev,id,type,actor,...fields});
try{
 assert.equal((await call(null,'/view'))[0],401);
 assert.equal((await call(secret(),'/view'))[0],401);
 assert.equal((await call(first,'/view',undefined,{origin:'https://example.test'}))[0],403);
 const [code,behind]=await call(gm,'/view');assert.equal(code,200);
 assert.match(JSON.stringify(behind.state),/SECRET_WARDEN_CONSPIRACY/);
 assert.match(JSON.stringify(behind.state),/SECRET_HIDDEN_CHEST/);
 let [_,one]=await call(first,'/view'),[__,two]=await call(second,'/view');
 assert.equal(one.self.id,'pc');assert.equal(two.self.id,'clockwork-demo');assert.equal(one.revision,two.revision);
 for(const value of [one,two])assert.doesNotMatch(JSON.stringify(value),/SECRET_|"guard"|world|events|maps|known|inventory|ruleReference/i);
 assert.equal((await action(first,one.revision,'start-probe','start','pc',{participants:['pc','guard']}))[0],403);
 const [startCode,started]=await action(gm,one.revision,'open','start',null,{participants:['pc','guard']});
 assert.equal(startCode,200);assert(started.state.combat);
 const revision=started.revision;
 assert.equal((await action(gm,revision,'gm-spoof','dodge','pc'))[0],403);
 assert.equal((await action(second,revision,'player-two-spoof','dodge','pc'))[0],403);
 assert.equal((await action(first,revision,'player-one-spoof','dodge','clockwork-demo'))[0],403);
 assert.equal((await action(second,revision,'wait-your-turn','dodge','clockwork-demo'))[0],409);
 assert.equal((await action(first,revision,'map-probe','move','pc',{x:0,y:0}))[0],400);
 const [endCode,afterPlayer]=await action(first,revision,'end','end-turn','pc');
 assert.equal(endCode,200);assert.equal(afterPlayer.combat.ownTurn,false);
 assert.equal((await action(second,revision,'stale','dodge','clockwork-demo'))[0],409);
 assert.equal((await action(first,afterPlayer.revision,'end','end-turn','pc'))[0],409);
 [__,two]=await call(second,'/view');assert.equal(two.combat.ownTurn,true);
 const [dodgeCode,afterDodge]=await action(second,two.revision,'dodge','dodge','clockwork-demo');
 assert.equal(dodgeCode,200);assert.equal(afterDodge.combat.action,false);
 const [secondEnd,afterSecondEnd]=await action(second,afterDodge.revision,'end','end-turn','clockwork-demo');
 assert.equal(secondEnd,200);assert.equal(afterSecondEnd.combat.ownTurn,false);
 const [gmDodgeCode,afterGm]=await action(gm,afterSecondEnd.revision,'sentinel-dodge','dodge','guard');
 assert.equal(gmDodgeCode,200);assert(afterGm.state.actors.guard.dodging);
 const disk=JSON.parse(readFileSync(path,'utf8'));
 assert.equal(disk.revision,afterGm.revision);
 assert.equal(disk.events.at(-1).id,'table-gm-sentinel-dodge');
 assert.deepEqual(disk,afterGm.state);
 for(const t of [first,second]){
  const [,visible]=await call(t,'/view');
  assert.equal(visible.revision,disk.revision);
  assert.doesNotMatch(JSON.stringify(visible),/SECRET_|"guard"|world|events|maps|known|inventory|ruleReference/i);
 }
 console.log('Loopback human GM and two isolated actor seats passed turn, revision, replay and leakage checks.');
}finally{server.close();await once(server,'close');rmSync(dir,{recursive:true,force:true});}
