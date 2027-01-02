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

const dir=mkdtempSync(join(tmpdir(),'gm-ability-check-')),path=join(dir,'table.json');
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

const reason='Private GM ability check ruling';
const rng=(...n)=>nextRolls.push(...n);
const checkConfig={ability:'wis',dc:15,mode:0,proficiency:0,sense:'hearing',reason};
async function condition(actor,condition,change){const s=state();await ok(gm,s.revision,'gm-condition',actor,{condition,change,reason:'Separate synthetic condition'});}
async function ability(actor,extra={},useBrowser=false){
 const s=state(),n=rolls,cfg={...checkConfig,...extra},prior=structuredClone(s.actors),combat=structuredClone(s.combat);
 if(browser&&useBrowser){const p=pages[0];await sync(p,s.revision);await p.locator('#gm-check-target').selectOption(actor);await p.locator('#gm-check-ability').selectOption(cfg.ability);await p.locator('#gm-check-dc').fill(String(cfg.dc));await p.locator('#gm-check-mode').selectOption(String(cfg.mode));await p.locator('#gm-check-proficiency').selectOption(String(cfg.proficiency));await p.locator('#gm-check-sense').selectOption(cfg.sense);await p.locator('#gm-check-reason').fill(reason);await p.getByRole('button',{name:'Roll ability check'}).click();await sync(p,s.revision+1);}
 else await ok(gm,s.revision,'gm-ability-check',actor,cfg);
 const next=state(),d=next.events.at(-1).details;assert.equal(d.actor,actor);assert.equal(d.ability,cfg.ability);assert.equal(d.sense,cfg.sense);assert.equal(d.proficiency,cfg.proficiency);assert.deepEqual(next.actors,prior);assert.deepEqual(next.combat,combat);
 for(const t of [one,two]){const v=(await call(t))[1];assert(!('state'in v));assert(!('gmAbilityCheckTargets'in v));assert(!JSON.stringify(v).includes(reason));}
 return {...d,rolls:rolls-n};
}
try{
 const a=join(dir,'a.json'),b=join(dir,'b.json');create(a,'Rook','fighter');create(b,'Wren','rogue');
 const initial=prepareParty(path,a,b);tableId=initial.localTableId;
 initial.actors.pc.initiativeModifier=10;initial.actors['pc-two'].initiativeModifier=5;initial.actors.sentinel.initiativeModifier=0;initial.actors.sentinel.conditionImmunities=['deafened'];
 initial.actors.pc.pos={x:2,y:4};initial.actors['pc-two'].pos={x:3,y:5};initial.actors.sentinel.pos={x:3,y:4};
 writeSave(path,initial);await open();
 if(process.env.DMGPT_ABILITY_CHECK_BROWSER==='1'){const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();assert(await pages[0].locator('#gm-check-form').isVisible());assert(!(await pages[1].locator('#gm-check-form').isVisible()));assert(!(await pages[2].locator('#gm-check-form').isVisible()));}
 let s=state(),before=readFileSync(path),n=rolls;
 for(const [token,rev,actor,extra,want] of [[one,s.revision,'pc',checkConfig,403],[two,s.revision,'pc',checkConfig,403],[gm,s.revision-1,'pc',checkConfig,409],[gm,s.revision,'ghost',checkConfig,409],[gm,s.revision,'pc',{...checkConfig,roll:20},400],[gm,s.revision,'pc',{...checkConfig,dc:41},400],[gm,s.revision,'pc',{...checkConfig,proficiency:3},400],[gm,s.revision,'pc',{...checkConfig,sense:'smell'},400]])assert.equal((await act(token,rev,'gm-ability-check',actor,extra))[0],want);
 assert.deepEqual(readFileSync(path),before);assert.equal(n,rolls);
 assert.equal((await act(gm,s.revision,'gm-condition','sentinel',{condition:'deafened',change:'apply',reason}))[0],409);
 await ok(gm,state().revision,'open-rest',undefined,{kind:'short'});s=state();assert.deepEqual((await call(gm))[1].gmAbilityCheckTargets,[]);before=readFileSync(path);n=rolls;assert.equal((await act(gm,s.revision,'gm-ability-check','pc',checkConfig))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(n,rolls);await ok(gm,state().revision,'close-rest',undefined);
 await condition('pc','deafened','apply');let result=await ability('pc',{},true);assert.equal(result.automaticFailure,true);assert.equal(result.success,false);assert.equal(result.rolls,0);
 rng(.5);result=await ability('pc',{sense:'sight',proficiency:2});assert.equal(result.total,11+state().actors.pc.ability.wis+2*state().actors.pc.proficiency);assert.equal(result.rolls,1);
 await ok(gm,state().revision,'start',null,{participants:['pc','pc-two','sentinel']});
 await condition('sentinel','blinded','apply');result=await ability('sentinel',{sense:'sight'},true);assert.equal(result.automaticFailure,true);assert.equal(result.rolls,0);
 await condition('sentinel','blinded','remove');await condition('pc','poisoned','apply');rng(.95,.20);result=await ability('pc',{sense:'none'});assert.deepEqual(result.dice,[20,5]);assert.equal(result.mode,-1);assert.equal(result.rolls,2);
 rng(.5);result=await ability('pc',{sense:'none',mode:1});assert.deepEqual(result.dice,[11]);assert.equal(result.mode,0);
 await condition('pc','poisoned','remove');await condition('pc','deafened','remove');rng(.5);result=await ability('pc',{sense:'hearing'});assert.deepEqual(result.dice,[11]);assert.equal(result.mode,0);
 // Pending actual opportunity reaction blocks GM actions even when otherwise valid.
 s=state();await ok(gm,s.revision,'reveal-sentinel',null);s=state();await ok(one,s.revision,'step','pc',{direction:'west'});s=state();assert(s.combat.pending);before=readFileSync(path);n=rolls;assert.equal((await act(gm,s.revision,'gm-ability-check','pc',checkConfig))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(n,rolls);
 await ok(gm,s.revision,'decline-reaction','sentinel');
 rng(.5);result=await ability('pc',{sense:'none'},true);
 s=state();before=readFileSync(path);n=rolls;const receipt=s.events.at(-1).id.replace(/^table-gm-/,'');assert.equal((await call(gm,{type:'gm-ability-check',actor:'pc',expectedRevision:s.revision,id:receipt,...checkConfig}))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(n,rolls);
 const g=(await call(gm))[1],p1=(await call(one))[1],p2=(await call(two))[1];await close();await open();assert.deepEqual((await call(gm))[1],g);assert.deepEqual((await call(one))[1],p1);assert.deepEqual((await call(two))[1],p2);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[0].locator('#gm-check-result').filter({hasText:'Rolls 11'}).waitFor();assert.equal(await pages[1].locator('#gm-check-result').innerText(),'');assert.equal(await pages[2].locator('#gm-check-result').innerText(),'');}
 console.log('PASS private GM ability check: before/during combat, hearing/sight, proficiency, Poisoned, guards, no consequences and cold receipt'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
