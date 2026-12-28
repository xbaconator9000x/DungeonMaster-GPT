import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {engine} from '../engine.mjs';
import {create} from './reviewed-pc-test-fixture.mjs';
import {prepareParty} from './prepare-party.mjs';
import {createLocalHumanTable} from './local-table.mjs';

const dir=mkdtempSync(join(tmpdir(),'table-movement-actions-'));
const path=join(dir,'table.json'),first=join(dir,'one.json'),second=join(dir,'two.json');
const secret=()=>randomBytes(32).toString('hex'),gm=secret(),one=secret(),two=secret();
const seats=[{actor:'pc',token:one},{actor:'pc-two',token:two}];
let rolls=0;
const e=engine(()=>{rolls++;return .75;},{localPlayerSeats:true});
let browser,table,url,tableId;
async function open(){
 table=createLocalHumanTable({path,tableId,gmToken:gm,seats,e});
 table.listen();await once(table.server,'listening');url='http://127.0.0.1:'+table.server.address().port;
}
async function close(){
 if(table){const closed=once(table.server,'close');table.server.close();await closed;table=null;}
}
async function call(token,command){
 const res=await fetch(url+(command?'/act':'/view'),{method:command?'POST':'GET',
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(command?{body:JSON.stringify(command)}:{})});
 return [res.status,await res.json()];
}
const action=(token,expectedRevision,id,type,actor,extra={})=>call(token,{expectedRevision,id,type,actor,...extra});
async function ok(...args){const [status,view]=await action(...args);assert.equal(status,200,JSON.stringify(view));return view;}
const saved=()=>JSON.parse(readFileSync(path,'utf8'));
try{
 create(first,'Briar','rogue');create(second,'Rowan','fighter');
 const initial=prepareParty(path,first,second);tableId=initial.localTableId;await open();
 const started=await ok(gm,initial.revision,'start','start',null,{participants:['pc','pc-two','sentinel'],revealSentinel:true});
 assert.equal(started.state.combat.order[0],'pc');const [,initialView]=await call(one);
 const rev=started.revision, initialMove=initialView.combat.movement, rollsBefore=rolls, pre=readFileSync(path);
 assert(initialMove>0);
 for(const [token,revision,id,type,actor,status] of [
  [two,rev,'spoof','dash','pc',403],[two,rev,'early','disengage','pc-two',409],
  [gm,rev,'gm-cannot','dash','pc',403],[one,rev-1,'stale','disengage','pc',409]
 ])assert.equal((await action(token,revision,id,type,actor))[0],status);
 assert.deepEqual(readFileSync(path),pre);
 let pages;
 async function join(){
  return Promise.all([gm,one,two].map(async token=>{
   const context=await browser.newContext({viewport:{width:390,height:740},hasTouch:true,isMobile:true});
   const page=await context.newPage();
   await page.goto(url);await page.locator('#credential').fill(token);
   await page.getByRole('button',{name:'Join table'}).click();await page.locator('#table').waitFor();
   return page;
  }));
 }
 const button=(page,name)=>page.getByRole('button',{name,exact:true});
 if(process.env.DMGPT_PLAYER_MOVEMENT_BROWSER==='1'){
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});
  pages=await join();
  for(const page of [pages[0],pages[2]])for(const name of ['Dash','Disengage'])assert.equal(await button(page,name).count(),0);
  await button(pages[1],'Dash').click();
  await pages[1].getByText('Dash saved. Remaining movement: '+(2*initialMove)+' ft.',{exact:true}).waitFor();
  assert.equal(await button(pages[1],'Disengage').count(),0);
 }else await ok(one,rev,'dash','dash','pc');
 const [,dash]=await call(one);
 assert.equal(dash.revision,rev+1);assert.equal(dash.combat.movement,2*initialMove);assert.equal(dash.combat.action,false);
 assert.equal(dash.combat.bonus,initialView.combat.bonus);
 assert.deepEqual(dash.self.position,initialView.self.position);
 assert(!('state' in dash));assert(!('movement' in (await call(two))[1].combat));
 const dashed=readFileSync(path);
 assert.equal((await action(one,dash.revision,'spent','disengage','pc'))[0],409);
 assert.equal((await action(one,rev,'stale-after','dash','pc'))[0],409);
 if(!browser)assert.equal((await action(one,dash.revision,'dash','dash','pc'))[0],409);
 assert.deepEqual(readFileSync(path),dashed);assert.equal(rolls,rollsBefore);
 // Both independent player seats and the GM advance the actual shared initiative.
 for(let i=0;i<3;i++){
  const s=saved(),id=s.combat.order[s.combat.index];
  await ok(id==='pc'?one:id==='pc-two'?two:gm,s.revision,'end-'+i,'end-turn',id);
 }
 const ready=saved(),destination={x:3,y:6};
 assert.equal(ready.combat.order[ready.combat.index],'pc');
 assert.equal(ready.combat.economy.move,initialMove);assert.equal(ready.combat.economy.action,true);
 const baseline=e.resolve(ready,{id:'opportunity-baseline',expectedRevision:ready.revision,type:'move',
  actor:'pc',playerApproved:true,path:[destination]}).state;
 assert.equal(baseline.combat.pending?.type,'opportunity');
 assert.equal(baseline.combat.pending.reactors[0],'sentinel');
 if(browser){
  await pages[1].getByText('Campaign revision '+ready.revision,{exact:true}).waitFor();
  await button(pages[1],'Disengage').click();
  await pages[1].getByText('Disengage saved. Movement does not provoke opportunity attacks this turn.',{exact:true}).waitFor();
 }else await ok(one,ready.revision,'safe-exit','disengage','pc');
 const [,safe]=await call(one);
 assert.equal(safe.revision,ready.revision+1);assert.equal(safe.combat.action,false);
 assert.equal(safe.combat.disengaged,true);assert.equal(safe.combat.movement,initialMove);
 assert(!('disengaged' in (await call(two))[1].combat));
 await close();await open();
 assert.deepEqual((await call(one))[1],safe);
 if(browser){
  for(const page of pages)await page.context().close();
  pages=await join();await pages[1].locator('#economy').getByText(/Disengaged/).waitFor();
  await button(pages[1],'Move south').click();
  await pages[1].getByText('Action saved.',{exact:true}).waitFor();
 }else await ok(one,safe.revision,'move','step','pc',{direction:'south'});
 const moved=saved();
 assert.equal(moved.revision,safe.revision+1);assert.equal(moved.combat.pending??null,null);
 assert.deepEqual(moved.actors.pc.pos,destination);assert.equal(moved.combat.economy.move,initialMove-5);
 assert.equal(moved.combat.reactions.sentinel,true);assert.equal(rolls,rollsBefore);
 await ok(one,moved.revision,'turn-clears','end-turn','pc');
 assert.notEqual(saved().combat.economy.disengaged,true);
 console.log('PASS Dash adds speed; Disengage prevents a real opportunity trigger and survives cold reconnect; cross-seat, stale and spent actions denied'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
