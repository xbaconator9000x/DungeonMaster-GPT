import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, readdirSync, statSync, symlinkSync, readlinkSync, chmodSync, linkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { engine } from '../engine.mjs';
import { create } from './reviewed-pc-test-fixture.mjs';
import { checkParty, prepareParty } from './prepare-party.mjs';
import { createLocalHumanTable } from './local-table.mjs';

const dir=mkdtempSync(join(tmpdir(),'dmgpt-two-pcs-'));
const path=join(dir,'private-party.json'),first=join(dir,'first.json'),second=join(dir,'second.json');
const e=engine(()=>0.99),tableEngine=engine(()=>0.99,{localPlayerSeats:true});
const credentialsPath=join(dir,'fictional-private-seats.json');
const cli=fileURLToPath(new URL('./local-cli.mjs',import.meta.url));
function runCli(...args){
 const result=spawnSync(process.execPath,[cli,...args],{encoding:'utf8',timeout:5000});
 assert.ifError(result.error);
 assert.doesNotMatch(result.stdout+result.stderr,/[0-9a-f]{64}|fictional-private-seats\.json|private-party\.json|Rowan|Briar/);
 return result;
}
let gmToken,seats,tableId;
let table,url;
async function open(){
 table=createLocalHumanTable({path,gmToken,seats,tableId,e:tableEngine});table.listen();await once(table.server,'listening');url='http://127.0.0.1:'+table.server.address().port;
}
async function close(){if(table){table.server.close();await once(table.server,'close');table=null;}}
async function request(token,cmd){
 const res=await fetch(url+(cmd?'/act':'/view'),{method:cmd?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(cmd?{body:JSON.stringify(cmd)}:{})});
 return [res.status,await res.json()];
}
try{
 create(first,'Rowan','fighter');create(second,'Briar','rogue');
 assert.throws(()=>prepareParty(path,first,first),/separately reviewed/);
 const invalid=join(dir,"bad-encounter.json");
 const sample=JSON.parse(readFileSync(new URL("./examples/glasshouse.json",import.meta.url),"utf8"));
 const previewEncounter=join(dir,'preview-encounter.json');
 writeFileSync(previewEncounter,JSON.stringify(sample));
 const inputBefore=[first,second,previewEncounter].map(p=>readFileSync(p));
 const filesBefore=readdirSync(dir);
 assert.deepEqual(checkParty(path,first,second,'--encounter',previewEncounter),{title:sample.title});
 assert.throws(()=>checkParty(path,first,first),/separately reviewed/);
 assert.throws(()=>checkParty(join(dir,'missing','table.json'),first,second),/existing folder/);
 assert.deepEqual(readdirSync(dir),filesBefore,'no table, backup, lock or temporary file');
 assert.deepEqual([first,second,previewEncounter].map(p=>readFileSync(p)),inputBefore);
 writeFileSync(path+'.lock','another operation');
 assert.throws(()=>checkParty(path,first,second),/filename is locked/);
 assert.equal(readFileSync(path+'.lock','utf8'),'another operation');
 assert.equal(existsSync(path),false);
 rmSync(path+'.lock');
 writeFileSync(path,'existing save');
 assert.throws(()=>checkParty(path,first,second),/save exists/);
 assert.throws(()=>prepareParty(path,first,second),/save exists/,'creating still rechecks the destination');
 assert.equal(readFileSync(path,'utf8'),'existing save');
 rmSync(path);

 for(const bad of [JSON.stringify({...sample,script:"extra"}),JSON.stringify({...sample,opponent:"<tag>"}),JSON.stringify({...sample,hp:0}),JSON.stringify({...sample,ac:999}),"{", " ".repeat(8193)]){
  writeFileSync(invalid,bad);
  assert.throws(()=>checkParty(path,first,second,"--encounter",invalid));
  assert.throws(()=>prepareParty(path,first,second,"--encounter",invalid));
  assert.equal(existsSync(path),false);
 }
 for(const roughSquare of [{column:0,row:1},{column:11,row:1},{column:5,row:9},{column:5},
   {column:'5',row:5},{column:5.1,row:5},{column:5,row:5,hidden:true},
   {column:4,row:5},{column:5,row:6},{column:4,row:6},null]){
  writeFileSync(invalid,JSON.stringify({...sample,roughSquare}));
  assert.throws(()=>prepareParty(path,first,second,'--encounter',invalid),/difficult square/i);
  assert.equal(existsSync(path),false);
 }
 const authored=join(dir,'rough-encounter.json'),authoredSave=join(dir,'rough-table.json');
 writeFileSync(authored,JSON.stringify({...sample,roughSquare:{column:10,row:8}}));
 const authoredState=prepareParty(authoredSave,first,second,'--encounter',authored);
 assert.deepEqual(authoredState.localEncounter.roughSquare,{column:10,row:8});
 assert.deepEqual(authoredState.map.difficult,[{x:9,y:7}]);
 assert.deepEqual(authoredState.maps.waypost.difficult,authoredState.map.difficult);
 assert.deepEqual(authoredState.maps.warden.difficult,[]);
 for(const wallSquare of [{column:4,row:6},{column:5,row:6},{column:4,row:5},{column:2,row:9},{column:2,row:3,hidden:true},null]){
  writeFileSync(invalid,JSON.stringify({...sample,wallSquare}));
  assert.throws(()=>prepareParty(path,first,second,'--encounter',invalid),/blocked square/i);
  assert.equal(existsSync(path),false);
 }
 writeFileSync(invalid,JSON.stringify({...sample,roughSquare:{column:2,row:1},wallSquare:{column:2,row:2}}));
 assert.throws(()=>prepareParty(path,first,second,'--encounter',invalid),/not both/i);
 assert.equal(existsSync(path),false);
 const cell=(column,row,kind='wall')=>({column,row,kind});
 for(const [terrainSquares,message] of [
  [null,/terrain list/],
  [Array.from({length:17},(_,i)=>cell(i%10+1,Math.floor(i/10)+1)),/at most 16/],
  [[cell(2,1),cell(2,1,'rough')],/Duplicate/],
  [[cell(2,1,'secret')],/rough or wall/],
  [[cell(11,1)],/column from 1 to 10/],
  [[{...cell(1,1),secret:true}],/Terrain square/],
  [[cell(4,6,'rough')],/unoccupied/],
  [[cell(1,2),cell(2,1)],/open squares connected/],
  [[cell(4,4),cell(3,5),cell(5,5),cell(3,6),cell(4,7),cell(5,7),cell(6,6)],/connected/],
 ]){
  writeFileSync(invalid,JSON.stringify({...sample,terrainSquares}));
  assert.throws(()=>prepareParty(path,first,second,'--encounter',invalid),message);
  assert.equal(existsSync(path),false);
 }
 writeFileSync(invalid,JSON.stringify({...sample,terrainSquares:[],roughSquare:{column:1,row:1}}));
 assert.throws(()=>prepareParty(path,first,second,'--encounter',invalid),/not both/);
 assert.equal(existsSync(path),false);
 const mixed=join(dir,'mixed-encounter.json');
 writeFileSync(mixed,JSON.stringify({...sample,terrainSquares:[cell(6,6),cell(5,5,'rough'),cell(1,1,'rough')]}));
 const mixedState=prepareParty(join(dir,'mixed-table.json'),first,second,'--encounter',mixed);
 assert.deepEqual(mixedState.localEncounter.terrainSquares,[cell(1,1,'rough'),cell(5,5,'rough'),cell(6,6)]);
 assert.deepEqual(mixedState.map.difficult,[{x:0,y:0},{x:4,y:4}]);
 assert.deepEqual(mixedState.map.walls,[{x:5,y:5}]);
 assert.deepEqual(mixedState.maps.warden.walls,[]);
 for(const movementEdges of [null,[{x:9,y:0,axis:'east'}],[{x:2,y:7,axis:'south'}],
  [{x:0,y:0,axis:'south'},{x:0,y:0,axis:'east'}],
  [{x:4,y:5,axis:'east'},{x:4,y:5,axis:'east'}],[{x:4,y:5,axis:'north'}]]){
  writeFileSync(invalid,JSON.stringify({...sample,movementEdges}));
  assert.throws(()=>prepareParty(path,first,second,'--encounter',invalid),/boundaries|connected/);
  assert.equal(existsSync(path),false);
 }
 const orphan=join(dir,'orphan-table.json');
 writeFileSync(orphan+'.bak','PRIVATE EXISTING BACKUP');
 assert.throws(()=>checkParty(orphan,first,second),/existing backup/);
 assert.throws(()=>prepareParty(orphan,first,second),/existing backup/);
 assert.equal(readFileSync(orphan+'.bak','utf8'),'PRIVATE EXISTING BACKUP');
 assert.equal(existsSync(orphan),false);rmSync(orphan+'.bak');
 const inside=join(fileURLToPath(new URL('..',import.meta.url)),'private-new-table-do-not-create.json');
 assert.throws(()=>checkParty(inside,first,second),/outside this checkout/);
 assert.throws(()=>prepareParty(inside,first,second),/outside this checkout/);
 assert.equal(existsSync(inside),false);
 const fresh=prepareParty(path,first,second);
 assert.deepEqual(fresh.map.difficult,[]);
 assert.throws(()=>prepareParty(path,first,second),/save exists/);
 assert.throws(()=>e.validate(fresh),/invalid private human-GM player seats/);
 assert.deepEqual([fresh.actors.pc.class,fresh.actors['pc-two'].class],['fighter','rogue']);
 assert(fresh.actors['pc-two'].skills.includes('perception'));
 assert.doesNotMatch(JSON.stringify(fresh),/SECRET_OTHER_CAMPAIGN/);
 const savedBefore=readFileSync(path),filesBeforeSeats=readdirSync(dir).sort();
 assert.equal(runCli('--generate-seats',first,credentialsPath).status,1,'declines single-player save');
 assert.equal(runCli('--generate-seats',join(dir,'missing-save.json'),credentialsPath).status,1);
 assert.deepEqual(readdirSync(dir).sort(),filesBeforeSeats);
 const generated=runCli('--generate-seats',path,credentialsPath);
 assert.equal(generated.status,0);
 assert.match(generated.stdout,/No table started/);
 const credentialsBytes=readFileSync(credentialsPath);
 ({gmToken,seats,tableId}=JSON.parse(credentialsBytes));
 assert.match(tableId,/^[0-9a-f]{64}$/);assert.equal(tableId,fresh.localTableId);
 const [one,two]=seats.map(s=>s.token);
 const tokens=[gmToken,one,two];
 assert(tokens.every(t=>/^[0-9a-f]{64}$/.test(t)));
 assert.equal(new Set(tokens).size,3);
 assert.deepEqual(seats.map(s=>s.actor),['pc','pc-two']);
 if(process.platform!=='win32'){
  assert.equal(statSync(credentialsPath).mode&0o777,0o600);
  const link=join(dir,'dangling-link.json');
  symlinkSync('no-such-file.json',link);
  assert.equal(runCli('--generate-seats',path,link).status,1);
  assert.equal(readlinkSync(link),'no-such-file.json');
  assert.equal(existsSync(join(dir,'no-such-file.json')),false);
  rmSync(link);
  const alias=join(dir,'checkout-alias');
  symlinkSync(fileURLToPath(new URL('..',import.meta.url)),alias);
  const inside=join(alias,'fictional-private-seats.json');
  const denied=runCli('--generate-seats',path,inside);
  assert.match(denied.stderr,/outside this checkout/);
  assert.equal(denied.status,1);
  assert.equal(existsSync(inside),false);
  rmSync(alias);
 }
 const existing=runCli('--generate-seats',path,credentialsPath);
 assert.equal(existing.status,1);
 assert.match(existing.stderr,/destination already exists/);
 assert.equal(runCli('--generate-seats',path,path).status,1,'cannot replace the source save');
 assert.deepEqual(readFileSync(credentialsPath),credentialsBytes);
 assert.deepEqual(readFileSync(path),savedBefore);
 assert.deepEqual(readdirSync(dir).sort(),[...filesBeforeSeats,'fictional-private-seats.json'].sort());
 const checked=runCli('--check',path,credentialsPath);
 assert.equal(checked.status,0);
 assert.match(checked.stdout,/passed the resume check/);
 // The same two character IDs can occur in two different tables. A swapped
 // save or missing/mismatched binding must refuse both launch and live access.
 const otherPath=join(dir,'other-table.json'),other=prepareParty(otherPath,first,second);
 assert.notEqual(other.localTableId,fresh.localTableId);
 assert.deepEqual(Object.keys(other.actors),Object.keys(fresh.actors));
 assert.equal(runCli('--check',otherPath,credentialsPath).status,1);
 assert.match(runCli('--check',otherPath,credentialsPath).stderr,/different private table/);
 assert.throws(()=>createLocalHumanTable({path,gmToken,seats,e:tableEngine}),/different private table/);
 const otherBytes=readFileSync(otherPath);
 if(process.platform!=='win32'){
  chmodSync(credentialsPath,0o644);
  assert.match(runCli('--check',path,credentialsPath).stderr,/owner-only/);
  chmodSync(credentialsPath,0o600);
  const linked=join(dir,'linked-seats.json');symlinkSync(credentialsPath,linked);
  assert.match(runCli('--check',path,linked).stderr,/not a link/);rmSync(linked);
  linkSync(credentialsPath,linked);
  assert.match(runCli('--check',path,linked).stderr,/not a link/);rmSync(linked);
  chmodSync(path,0o644);
  assert.match(runCli('--check',path,credentialsPath).stderr,/owner-only/);
  chmodSync(path,0o600);
  chmodSync(dir,0o777);
  assert.match(runCli('--check',path,credentialsPath).stderr,/not writable by other users/);
  chmodSync(dir,0o700);
 }
 await open();
 if(process.platform!=='win32'){
  const target=join(dir,'unrelated-file.txt');writeFileSync(target,'PRIVATE UNRELATED',{mode:0o600});
  symlinkSync(target,path+'.bak');
  const [badRead,badView]=await request(one);assert.equal(badRead,400);assert.deepEqual(Object.keys(badView),['error']);
  const [badWrite]=await request(gmToken,{id:'unsafe-backup',type:'start',expectedRevision:fresh.revision,participants:['pc','pc-two','sentinel']});
  assert.equal(badWrite,400);
  assert.equal(readFileSync(target,'utf8'),'PRIVATE UNRELATED');assert.deepEqual(readFileSync(path),savedBefore);
  assert.equal(readlinkSync(path+'.bak'),target);rmSync(path+'.bak');rmSync(target);
  chmodSync(path,0o644);
  assert.equal((await request(two))[0],400);
  chmodSync(path,0o600);
 }

 writeFileSync(path,otherBytes);
 const [wrongRead,wrongView]=await request(one);assert.equal(wrongRead,409);
 assert.deepEqual(Object.keys(wrongView),['error']);
 const [wrongWrite]=await request(gmToken,{id:'wrong-table',type:'start',expectedRevision:other.revision,participants:['pc','pc-two','sentinel']});
 assert.equal(wrongWrite,409);assert.deepEqual(readFileSync(path),otherBytes);
 writeFileSync(path,savedBefore);
 rmSync(otherPath);
 await close();
 await open();
 let [,primary]=await request(one),[,secondary]=await request(two);
 assert.equal(primary.self.name,'Rowan');assert.equal(secondary.self.name,'Briar');
 assert(!JSON.stringify(secondary).includes('Rowan'));
 for(const view of [primary,secondary])assert(!JSON.stringify(view).includes(tableId));
 const [start,opened]=await request(gmToken,{id:'start',type:'start',expectedRevision:fresh.revision,participants:['pc','pc-two','sentinel']});
 assert.equal(start,200);assert.deepEqual([...opened.state.combat.order].sort(),['pc','pc-two','sentinel']);
 assert.equal(opened.state.combat.order[0],'pc-two');
 const [mismatch]=await request(one,{id:'cross-seat',type:'dodge',actor:'pc-two',expectedRevision:opened.revision});
 assert.equal(mismatch,403);
 const [,notRevealed]=await request(two);
 assert.doesNotMatch(JSON.stringify(notRevealed),/sentinel/i);
 assert.deepEqual(notRevealed.combat.steps,[]);
 for(const direction of ['north','east','south','west'])assert.equal((await request(two,{
  id:'hidden-step-'+direction,type:'step',actor:'pc-two',direction,expectedRevision:opened.revision
 }))[0],409);
 assert.equal((await request(two))[1].revision,opened.revision);

 const coords=a=>({x:a.pos.x,y:a.pos.y});
 assert.deepEqual(notRevealed.board,{
  width:fresh.map.width,height:fresh.map.height,
  tokens:[{kind:'self',name:'Briar',...coords(fresh.actors['pc-two'])}],
 });
 assert(opened.board.tokens.some(t=>t.kind==='opponent'&&t.name==='Scrap Sentinel'));
 const hidden=target=>request(two,{id:'hidden-target',type:'attack',actor:'pc-two',target,expectedRevision:opened.revision});
 assert.deepEqual(await hidden('sentinel'),await hidden('not-a-real-actor'));
 assert.equal((await hidden('sentinel'))[0],403);
 assert.equal((await request(two,{id:'skip-scene',type:'travel',expectedRevision:opened.revision}))[0],403);
 const [advance,after]=await request(two,{id:'briar-end',type:'end-turn',actor:'pc-two',expectedRevision:opened.revision});
 assert.equal(advance,200);
 const disk=readFileSync(path,'utf8');
 assert(![gmToken,one,two].some(token=>disk.includes(token)));
 assert.equal(JSON.parse(disk).localTableId,tableId);
 await close();await open();
 [,primary]=await request(one);[,secondary]=await request(two);
 assert.equal(primary.revision,after.revision);assert.equal(secondary.revision,after.revision);
 assert.equal(primary.self.name,'Rowan');assert(primary.combat.ownTurn);assert(!secondary.combat.ownTurn);
 const [stale]=await request(one,{id:'stale',type:'dodge',actor:'pc',expectedRevision:opened.revision});assert.equal(stale,409);
 const [continued]=await request(one,{id:'rowan-dodge',type:'dodge',actor:'pc',expectedRevision:primary.revision});assert.equal(continued,200);
 console.log('Two independently guided and approved PCs shared initiative, kept isolated seats and resumed from a closed local server. New table identity rejected swapped credentials, missing binding and a live swapped save without disclosure or mutation. Private path checks refuse checkout saves, unsafe permissions, links and orphan backups before writes.');
}finally{await close();rmSync(dir,{recursive:true,force:true});}
