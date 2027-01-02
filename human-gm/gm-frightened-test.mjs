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

const dir=mkdtempSync(join(tmpdir(),'gm-frightened-')),path=join(dir,'table.json');
const secret=()=>randomBytes(32).toString('hex'),gm=secret(),one=secret(),two=secret();
const seats=[{actor:'pc',token:one},{actor:'pc-two',token:two}];
let table,browser,pages,url,tableId,rolls=0,seq=0;
const nextRolls=[],e=engine(()=>{rolls++;return nextRolls.length?nextRolls.shift():.75},{localPlayerSeats:true});
const state=()=>JSON.parse(readFileSync(path,'utf8'));
async function open(){table=createLocalHumanTable({path,tableId,gmToken:gm,seats,e});table.listen();await once(table.server,'listening');url='http://127.0.0.1:'+table.server.address().port;}
async function close(){if(table){const ended=once(table.server,'close');table.server.close();await ended;table=null;}}
async function call(token,cmd){const r=await fetch(url+(cmd?'/act':'/view'),{method:cmd?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(cmd?{body:JSON.stringify(cmd)}:{})});return[r.status,await r.json()];}
const act=(token,rev,type,actor,extra={})=>call(token,{expectedRevision:rev,id:'test-'+(++seq),type,actor,...extra});
async function ok(...args){const [status,v]=await act(...args);assert.equal(status,200,JSON.stringify(v));return v;}
const sync=(p,rev)=>p.locator('#revision').filter({hasText:'Campaign revision '+rev}).waitFor();
async function joinSeats(){return Promise.all([gm,one,two].map(async token=>{const c=await browser.newContext({viewport:{width:390,height:740},isMobile:true,hasTouch:true});const p=await c.newPage();await p.goto(url);await p.locator('#credential').fill(token);await p.getByRole('button',{name:'Join table'}).click();await p.locator('#table').waitFor();return p;}));}

const reason='Private synthetic fear ruling', cfg={condition:'frightened',change:'apply',reason};
async function rule(actor,change,useBrowser=false){
 const s=state(),n=rolls,prior=structuredClone(s.combat);
 if(browser&&useBrowser){const p=pages[0];await sync(p,s.revision);await p.locator('#gm-condition-choice').selectOption(JSON.stringify([actor,'frightened',change]));await p.locator('#gm-condition-reason').fill(reason);await p.getByRole('button',{name:'Record condition ruling'}).click();await sync(p,s.revision+1);}
 else await ok(gm,s.revision,'gm-condition',actor,{...cfg,change});
 assert.deepEqual(state().combat,prior);assert.equal(rolls,n);
}
async function checkFear({mode=0,sense='none'}={}){
 const s=state();await ok(gm,s.revision,'gm-ability-check','pc',{ability:'wis',dc:15,mode,proficiency:0,sense,reason:'Private ability adjudication'});
 return state().events.at(-1).details;
}
try{
 const a=join(dir,'a.json'),b=join(dir,'b.json');create(a,'Rook','fighter');create(b,'Wren','rogue');
 const initial=prepareParty(path,a,b);tableId=initial.localTableId;
 initial.actors.pc.initiativeModifier=10;initial.actors['pc-two'].initiativeModifier=5;initial.actors.sentinel.initiativeModifier=0;
 initial.actors.pc.pos={x:2,y:4};initial.actors['pc-two'].pos={x:3,y:5};initial.actors.sentinel.pos={x:3,y:4};initial.actors['pc-two'].conditionImmunities=['frightened'];
 writeSave(path,initial);await open();
 if(process.env.DMGPT_FRIGHTENED_BROWSER==='1'){const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();}
 let s=state();assert.equal((await act(gm,s.revision,'gm-condition','pc',cfg))[0],409);
 await ok(gm,s.revision,'start',null,{participants:['pc','pc-two','sentinel']});
 s=state();let before=readFileSync(path),n=rolls;assert.equal((await act(gm,s.revision,'gm-condition','pc',cfg))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(rolls,n);
 const hidden=(await call(one))[1];assert(!JSON.stringify(hidden).includes('frightened'));assert.equal((await call(gm))[1].gmConditions.some(x=>x.condition==='frightened'),false);
 await ok(gm,s.revision,'reveal-sentinel',null);s=state();before=readFileSync(path);n=rolls;
 for(const [token,rev,actor,extra,want] of [[one,s.revision,'pc',cfg,403],[two,s.revision,'pc',cfg,403],[gm,s.revision-1,'pc',cfg,409],[gm,s.revision,'sentinel',cfg,409],[gm,s.revision,'pc-two',cfg,409],[gm,s.revision,'pc',{...cfg,source:'ghost'},400]])assert.equal((await act(token,rev,'gm-condition',actor,extra))[0],want);
 assert.deepEqual(readFileSync(path),before);assert.equal(n,rolls);
 await rule('pc','apply',true);s=state();assert.equal(s.actors.pc.fearSource,'sentinel');assert(s.actors.pc.conditions.includes('frightened'));
 before=readFileSync(path);n=rolls;assert.equal((await act(gm,s.revision,'gm-condition','pc',cfg))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(rolls,n);
 for(const token of [one,two]){const v=(await call(token))[1];assert(!('state'in v));assert(!JSON.stringify(v).includes('fearSource'));assert(!JSON.stringify(v).includes(reason));}
 assert(!(await call(two))[1].self.conditions.includes('frightened'));
 if(browser){await sync(pages[1],s.revision);await pages[1].locator('#scene').filter({hasText:'frightened'}).waitFor();assert.equal(await pages[2].locator('#gm-condition-form').isVisible(),false);}
 nextRolls.push(.95,.2);let result=await checkFear();assert.deepEqual(result.dice,[20,5]);assert.equal(result.mode,-1);
 nextRolls.push(.5);result=await checkFear({mode:1});assert.deepEqual(result.dice,[11]);assert.equal(result.mode,0);
 await ok(gm,state().revision,'gm-condition','pc',{condition:'blinded',change:'apply',reason});
 nextRolls.push(.5);result=await checkFear();assert.deepEqual(result.dice,[11]);assert.equal(result.mode,0);
 await ok(gm,state().revision,'gm-condition','pc',{condition:'blinded',change:'remove',reason});
 nextRolls.push(.5);await ok(gm,state().revision,'gm-saving-throw','pc',{ability:'wis',dc:15,mode:0,reason});assert.deepEqual(state().events.at(-1).details.dice,[11]);
 // Actual adjacent unarmed attack uses disadvantage, with a deliberate miss.
 nextRolls.push(.95,.01);await ok(one,state().revision,'unarmed-strike','pc',{target:'sentinel'});
 assert.equal(state().events.at(-1).details.mode,-1);assert.deepEqual(state().events.at(-1).details.dice,[20,1]);
 // Retreat provokes an ordinary opportunity reaction. Reopening the table preserves the pending step.
 await ok(one,state().revision,'step','pc',{direction:'west'});s=state();assert(s.combat.pending);before=readFileSync(path);n=rolls;
 assert.equal((await act(gm,s.revision,'gm-condition','pc',{...cfg,change:'remove'}))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(rolls,n);
 const views=await Promise.all([gm,one,two].map(async token=>(await call(token))[1]));await close();await open();
 for(let i=0;i<3;i++)assert.deepEqual((await call([gm,one,two][i]))[1],views[i]);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[1].locator('#scene').filter({hasText:'frightened'}).waitFor();}
 await ok(gm,state().revision,'decline-reaction','sentinel');s=state();assert.deepEqual(s.actors.pc.pos,{x:1,y:4});
 assert(!(await call(one))[1].combat.steps.includes('east'));assert.equal((await act(one,s.revision,'step','pc',{direction:'east'}))[0],409);
 assert.throws(()=>e.resolve(s,{id:'forged-closer',expectedRevision:s.revision,type:'move',actor:'pc',path:[{x:2,y:4}],playerApproved:true}));
 assert.equal(e.planPath(s,'pc',{x:2,y:4}).reachable,false);
 if(browser){await sync(pages[1],s.revision);assert.equal(await pages[1].getByRole('button',{name:'Move east',exact:true}).count(),0);}
 // Forced drop into a closer square is separate from voluntary path cost.
 const drop=structuredClone(s),m=drop.maps[drop.activeMap];delete m.assets;m.elevation=(m.elevation??[]).filter(p=>p.x!==1||p.y!==4);m.elevation.push({x:1,y:4,z:5});
 const forced=e.resolve(drop,{id:'forced-fall',expectedRevision:s.revision,type:'forcedDrop',actor:'pc',destination:{x:2,y:4},dmApproved:true,reason:'Synthetic forced movement'}).state;assert.deepEqual(forced.actors.pc.pos,{x:2,y:4});
 // Removing the ruling immediately restores the previously blocked move without resetting economy.
 await rule('pc','remove',true);s=state();assert(!s.actors.pc.conditions.includes('frightened'));assert(!Object.hasOwn(s.actors.pc,'fearSource'));assert((await call(one))[1].combat.steps.includes('east'));
 await ok(one,s.revision,'step','pc',{direction:'east'});assert.deepEqual(state().actors.pc.pos,{x:2,y:4});
 console.log('PASS reviewed source-aware Frightened: reveal, private application, disadvantage, voluntary route restriction, opportunity pause, forced movement, cold restore and removal'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
