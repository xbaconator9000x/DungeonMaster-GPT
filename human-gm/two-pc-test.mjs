import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { engine } from '../engine.mjs';
import { create } from './reviewed-pc-test-fixture.mjs';
import { checkParty, prepareParty } from './prepare-party.mjs';
import { createLocalHumanTable } from './local-table.mjs';

const dir=mkdtempSync(join(tmpdir(),'dmgpt-two-pcs-'));
const path=join(dir,'private-party.json'),first=join(dir,'first.json'),second=join(dir,'second.json');
const e=engine(()=>0.99),tableEngine=engine(()=>0.99,{localPlayerSeats:true});
const secret=()=>randomBytes(32).toString('hex');
const gmToken=secret(),one=secret(),two=secret();
const seats=[{actor:'pc',token:one},{actor:'pc-two',token:two}];
let table,url;
async function open(){
 table=createLocalHumanTable({path,gmToken,seats,e:tableEngine});table.listen();await once(table.server,'listening');url='http://127.0.0.1:'+table.server.address().port;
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
 const fresh=prepareParty(path,first,second);
 assert.deepEqual(fresh.map.difficult,[]);
 assert.throws(()=>prepareParty(path,first,second),/save exists/);
 assert.throws(()=>e.validate(fresh),/invalid private human-GM player seats/);
 assert.deepEqual([fresh.actors.pc.class,fresh.actors['pc-two'].class],['fighter','rogue']);
 assert(fresh.actors['pc-two'].skills.includes('perception'));
 assert.doesNotMatch(JSON.stringify(fresh),/SECRET_OTHER_CAMPAIGN/);
 await open();
 let [,primary]=await request(one),[,secondary]=await request(two);
 assert.equal(primary.self.name,'Rowan');assert.equal(secondary.self.name,'Briar');
 assert(!JSON.stringify(secondary).includes('Rowan'));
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
 await close();await open();
 [,primary]=await request(one);[,secondary]=await request(two);
 assert.equal(primary.revision,after.revision);assert.equal(secondary.revision,after.revision);
 assert.equal(primary.self.name,'Rowan');assert(primary.combat.ownTurn);assert(!secondary.combat.ownTurn);
 const [stale]=await request(one,{id:'stale',type:'dodge',actor:'pc',expectedRevision:opened.revision});assert.equal(stale,409);
 const [continued]=await request(one,{id:'rowan-dodge',type:'dodge',actor:'pc',expectedRevision:primary.revision});assert.equal(continued,200);
 console.log('Two independently guided and approved PCs shared initiative, kept isolated seats and resumed from a closed local server.');
}finally{await close();rmSync(dir,{recursive:true,force:true});}
