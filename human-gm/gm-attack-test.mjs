import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import {engine} from '../engine.mjs';
import {create} from './reviewed-pc-test-fixture.mjs';
import {prepareParty} from './prepare-party.mjs';
import {createLocalHumanTable} from './local-table.mjs';
import {writeSave} from '../save-store.mjs';
const dir=mkdtempSync(join(tmpdir(),'gm-attack-test-'));
const path=join(dir,'table.json'),first=join(dir,'first.json'),second=join(dir,'second.json');
let rolls=0;const e=engine(()=>{rolls++;return .75;},{localPlayerSeats:true});
let table,browser,url;const secret=()=>randomBytes(32).toString('hex'),gm=secret(),one=secret(),two=secret();
const seats=[{actor:'pc',token:one},{actor:'pc-two',token:two}];
let tableId;
async function open(){table=createLocalHumanTable({path,gmToken:gm,seats,tableId,e});table.listen();await once(table.server,'listening');url='http://127.0.0.1:'+table.server.address().port;}
async function close(){if(table){table.server.close();await once(table.server,'close');table=null;}}
async function call(token,cmd){const res=await fetch(url+(cmd?'/act':'/view'),{method:cmd?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(cmd?{body:JSON.stringify(cmd)}:{})});return [res.status,await res.json()];}
const act=(token,revision,id,type,actor,extra={})=>call(token,{expectedRevision:revision,id,type,actor,...extra});
try{
 create(first,'Rook','fighter');create(second,'Wren','rogue');
 const initial=prepareParty(path,first,second);tableId=initial.localTableId;
 // Authored enemy has a default claw and an optional longer-ranged attack.
 initial.actors.sentinel.initiativeModifier=10;
 initial.actors["pc-two"].pos={x:5,y:5};
 initial.actors.sentinel.attackOptions=[
 {...initial.actors.sentinel.attack,id:'claw'},
 {id:'spark',name:'Spark bolt',bonus:4,dice:1,sides:4,mod:0,range:30,type:'lightning',melee:false}
 ];
 // The default is also the first named option.
 initial.actors.sentinel.attack=initial.actors.sentinel.attackOptions[0];
 writeSave(path,initial);
 await open();
 const [start,g]=await act(gm,initial.revision,'start','start',null,{participants:['pc','pc-two','sentinel'],revealSentinel:true});
 assert.equal(start,200);assert.equal(g.state.combat.order[0],'sentinel');
 const before=readFileSync(path),rollsBefore=rolls;
 const [,preview]=await call(gm);
 assert.deepEqual(preview.gmAttacks,[
 {target:'pc-two',targetName:'Wren',attackName:'Spark bolt',attackId:'spark'},
 {target:'pc',targetName:'Rook',attackName:'Scrap claw'},
 {target:'pc',targetName:'Rook',attackName:'Spark bolt',attackId:'spark'}
 ].sort((a,b)=>g.state.combat.order.indexOf(a.target)-g.state.combat.order.indexOf(b.target)));
 assert.equal(rolls,rollsBefore,'preview draws no dice');assert.deepEqual(readFileSync(path),before);
 const covered=structuredClone(preview.state);
 // A solid intervening wall is a geometry restriction, not just distance.
 covered.actors['pc-two'].pos={x:6,y:4};
 covered.map.walls.push({x:4,y:4});covered.maps[covered.activeMap].walls=structuredClone(covered.map.walls);
 assert.equal(e.coverBetween(covered,covered.actors.sentinel.pos,covered.actors['pc-two'].pos).total,true);
 assert(!e.localGmAttacks(covered,'sentinel').some(x=>x.target==='pc-two'));
 assert.equal(rolls,rollsBefore);

 for(const token of [one,two]){const [,view]=await call(token);assert(!('gmAttacks' in view));}
 for(const [token,rev,id,actor,extra,status] of [
 [one,g.revision,'spoof','sentinel',{target:'pc',attackId:'spark'},403],
 [gm,g.revision-1,'stale','sentinel',{target:'pc',attackId:'spark'},409],
 [gm,g.revision,'unknown','sentinel',{target:'pc',attackId:'unknown'},409],
 [gm,g.revision,'range','sentinel',{target:'pc-two'},409]
 ])assert.equal((await act(token,rev,id,'attack',actor,extra))[0],status);
 assert.equal(rolls,rollsBefore);assert.deepEqual(readFileSync(path),before);
 let after;
 if(process.env.DMGPT_GM_ATTACK_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});
  const pages=await Promise.all([gm,one,two].map(async token=>{const context=await browser.newContext();const p=await context.newPage();await p.goto(url);await p.locator('#credential').fill(token);await p.getByRole('button',{name:'Join table'}).click();await p.locator('#table').waitFor();return p;}));
  assert.equal(await pages[0].getByRole('button',{name:'Scrap claw → Wren',exact:true}).count(),0);
  for(const p of pages.slice(1))assert.equal(await p.getByRole('button',{name:'Spark bolt → Wren',exact:true}).count(),0);
  await pages[0].getByRole('button',{name:'Spark bolt → Wren',exact:true}).click();
  await pages[0].getByText(/Spark bolt: (Hit|Miss|Critical hit)/).waitFor();
  await pages[2].getByText('Campaign revision '+(g.revision+1)).waitFor();
  [,after]=await call(gm);
  assert.equal(await pages[0].getByRole('button',{name:'Spark bolt → Wren',exact:true}).count(),0);
 }else{
  const [status,result]=await act(gm,g.revision,'attack','attack','sentinel',{target:'pc-two',attackId:'spark'});
  assert.equal(status,200);after=result;
 }
 assert.equal(after.revision,g.revision+1);assert.deepEqual(after.gmAttacks,[]);
 const last=after.state.events.at(-1);assert.equal(last.command.attackId,'spark');assert.equal(last.details.hit,true);assert(last.details.damage>0);
 assert.equal(after.state.actors['pc-two'].hp,initial.actors['pc-two'].hp-last.details.damage);
 assert.equal(after.state.actors.pc.hp,initial.actors.pc.hp);
 const [,view]=await call(two);assert.equal(view.self.hp,after.state.actors['pc-two'].hp);assert(!('state' in view));assert(!('gmAttacks' in view));
 const saved=readFileSync(path),rollsAfter=rolls;
 assert.equal((await act(gm,after.revision,'spent','attack','sentinel',{target:'pc',attackId:'spark'}))[0],409);
 assert.equal(rolls,rollsAfter);assert.deepEqual(readFileSync(path),saved);
 if(browser){await browser.close();browser=null;}
 await close();await open();const [,cold]=await call(gm);
 assert.deepEqual(cold.state,after.state);assert.deepEqual(cold.gmAttacks,[]);
 console.log('PASS GM chooses a legal named enemy attack; no preview RNG, no stale/cross-seat/spent mutation, player HP projects and cold reload agrees'+(process.env.DMGPT_GM_ATTACK_BROWSER==='1'?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
