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
import {writeSave} from '../save-store.mjs';
const dir=mkdtempSync(join(tmpdir(),'player-weapon-')),path=join(dir,'table.json');
const secret=()=>randomBytes(32).toString('hex'),gm=secret(),one=secret(),two=secret();
const seats=[{actor:'pc',token:one},{actor:'pc-two',token:two}];let rolls=0;
const e=engine(()=>{rolls++;return .75},{localPlayerSeats:true});
let table,browser,url,tableId,pages;
async function open(){table=createLocalHumanTable({path,tableId,gmToken:gm,seats,e});table.listen();await once(table.server,'listening');url='http://127.0.0.1:'+table.server.address().port;}
async function close(){if(table){const ended=once(table.server,'close');table.server.close();await ended;table=null;}}
async function call(token,cmd){const r=await fetch(url+(cmd?'/act':'/view'),{method:cmd?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(cmd?{body:JSON.stringify(cmd)}:{})});return[r.status,await r.json()];}
const act=(token,rev,id,type,actor,extra={})=>call(token,{expectedRevision:rev,id,type,actor,...extra});
async function ok(...args){const [status,view]=await act(...args);assert.equal(status,200,JSON.stringify(view));return view;}
const state=()=>JSON.parse(readFileSync(path,'utf8'));
async function joinSeats(){return Promise.all([gm,one,two].map(async token=>{const c=await browser.newContext({viewport:{width:390,height:740},isMobile:true,hasTouch:true});const p=await c.newPage();await p.goto(url);await p.locator('#credential').fill(token);await p.getByRole('button',{name:'Join table'}).click();await p.locator('#table').waitFor();return p;}));}
const btn=(p,name)=>p.getByRole('button',{name,exact:true});
try{
 const a=join(dir,'a.json'),b=join(dir,'b.json');create(a,'Rook','fighter');create(b,'Wren','rogue');
 const initial=prepareParty(path,a,b);tableId=initial.localTableId;
 const pc=initial.actors.pc,enemy=initial.actors.sentinel;
 pc.initiativeModifier=10;
 enemy.hp=enemy.maxHp=30;enemy.ac=10;
 pc.attack={...pc.attack,id:'dagger'};
 pc.attackOptions=[pc.attack,{id:'shortbow',name:'Shortbow',bonus:5,dice:1,sides:6,mod:3,range:80,type:'piercing',melee:false}];
 pc.pos={x:2,y:4};enemy.pos={x:5,y:4};
 initial.actors['pc-two'].pos={x:5,y:5};
 writeSave(path,initial);await open();
 const started=await ok(gm,initial.revision,'start','start',null,{participants:['pc','pc-two','sentinel']});
 assert.equal(started.state.combat.order[0],'pc');
 const [,hidden]=await call(one);assert.deepEqual(hidden.combat.attacks,[]);assert(!JSON.stringify(hidden).includes('Scrap Sentinel'));
 const before=readFileSync(path),count=rolls;
 assert.equal((await act(one,started.revision,'hidden','attack','pc',{target:'sentinel',attackId:'shortbow'}))[0],403);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,count);
 const revealed=await ok(gm,started.revision,'reveal','reveal-sentinel',null);
 const [,preview]=await call(one);
 assert.deepEqual(preview.combat.attacks,[{target:'sentinel',targetName:enemy.name,attackName:'Shortbow',attackId:'shortbow'}]);
 assert(!('attacks' in (await call(two))[1].combat));
 const pre=readFileSync(path);
 const near=structuredClone(revealed.state);near.actors.pc.pos={x:4,y:4};
 assert.deepEqual(e.localPlayerAttacks(near,'pc').map(x=>x.attackName),[pc.attack.name,'Shortbow']);
 const blocked=structuredClone(revealed.state);blocked.map.walls.push({x:3,y:4});blocked.maps[blocked.activeMap].walls=structuredClone(blocked.map.walls);
 assert.deepEqual(e.localPlayerAttacks(blocked,'pc'),[]);
 assert.equal(rolls,count);
 for(const [token,rev,id,actor,extra,status] of [
 [one,revealed.revision-1,'stale','pc',{target:'sentinel',attackId:'shortbow'},409],
 [two,revealed.revision,'spoof','pc',{target:'sentinel',attackId:'shortbow'},403],
 [gm,revealed.revision,'gm-spoof','pc',{target:'sentinel',attackId:'shortbow'},403],
 [one,revealed.revision,'bad-target','pc',{target:'pc-two',attackId:'shortbow'},403],
 [one,revealed.revision,'range','pc',{target:'sentinel'},409],
 [one,revealed.revision,'bad-option','pc',{target:'sentinel',attackId:'unknown'},409],
 [one,revealed.revision,'fake-roll','pc',{target:'sentinel',attackId:'shortbow',mode:1},400],
 ])assert.equal((await act(token,rev,id,'attack',actor,extra))[0],status,id);
 assert.equal(rolls,count);assert.deepEqual(readFileSync(path),pre);
 if(process.env.DMGPT_PLAYER_WEAPON_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  const label='Shortbow → '+enemy.name;
  assert.equal(await btn(pages[0],label).count(),0);assert.equal(await btn(pages[2],label).count(),0);
  assert.equal(await btn(pages[1],'Attack '+enemy.name).count(),0);
  await btn(pages[1],label).click();
  await pages[1].getByText('Shortbow: Hit, 8 damage. Roll total 21.',{exact:true}).waitFor();
  await pages[2].getByText('Campaign revision '+(revealed.revision+1)).waitFor();
  assert.equal(await btn(pages[1],label).count(),0);
 }else{
  const result=await ok(one,revealed.revision,'bow','attack','pc',{target:'sentinel',attackId:'shortbow'});
  assert.deepEqual(result.attackResult,{attackName:'Shortbow',hit:true,critical:false,damage:8,total:21});
 }
 const final=state(),detail=final.events.at(-1).details;
 assert.equal(final.actors.sentinel.hp,22);assert.equal(detail.attackId,'shortbow');assert.equal(detail.damage,8);assert.equal(final.combat.economy.action,false);
 assert.equal(rolls,count+2);
 const [,done]=await call(one);assert.deepEqual(done.combat.attacks,[]);
 assert(!('attackResult' in (await call(two))[1]));assert(!('attackResult' in done));
 assert.equal((await act(one,final.revision,'spent','attack','pc',{target:'sentinel',attackId:'shortbow'}))[0],409);
 await close();await open();assert.deepEqual((await call(one))[1],done);
 console.log('PASS player weapon selection: revealed legal ranged weapon only, private hit receipt, exact damage and action expenditure, spoof/stale/range checks, cold reconnect'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
