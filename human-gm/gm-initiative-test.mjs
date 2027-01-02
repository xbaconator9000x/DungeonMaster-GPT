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

const dir=mkdtempSync(join(tmpdir(),'gm-initiative-')),path=join(dir,'table.json');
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
const reason='Private pre-initiative incapacitation witness';
async function ruling(actor,change){
 const s=state(),n=rolls;
 if(browser){const p=pages[0];await sync(p,s.revision);await p.locator('#gm-condition-choice').selectOption(JSON.stringify([actor,'incapacitated',change]));await p.locator('#gm-condition-reason').fill(reason);await p.getByRole('button',{name:'Record condition ruling'}).click();await sync(p,s.revision+1);}
 else await ok(gm,s.revision,'gm-condition',actor,{condition:'incapacitated',change,reason});
 assert.equal(rolls,n);assert.equal(state().actors[actor].conditions.includes('incapacitated'),change==='apply');
}
try{
 const a=join(dir,'a.json'),b=join(dir,'b.json');create(a,'Rook','fighter');create(b,'Wren','rogue');
 const initial=prepareParty(path,a,b);tableId=initial.localTableId;
 initial.actors.pc.initiativeModifier=4;initial.actors['pc-two'].initiativeModifier=0;initial.actors.sentinel.initiativeModifier=0;
 writeSave(path,initial);await open();
 if(process.env.DMGPT_INITIATIVE_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  assert(await pages[0].locator('#gm-condition-form').isVisible());
  assert(!(await pages[1].locator('#gm-condition-form').isVisible()));assert(!(await pages[2].locator('#gm-condition-form').isVisible()));
 }
 const view=(await call(gm))[1];assert(view.gmConditions.some(x=>x.actor==='pc'));assert(new Set(view.gmConditions.map(x=>x.condition)).size===2&&view.gmConditions.every(x=>['incapacitated','deafened'].includes(x.condition)));
 let s=state(),before=readFileSync(path);
 const cfg={condition:'incapacitated',change:'apply',reason};
 for(const [token,rev,actor,extra,want] of [[one,s.revision,'pc',cfg,403],[gm,s.revision-1,'pc',cfg,409],[gm,s.revision,'pc',{...cfg,roll:20},400],[gm,s.revision,'pc',{...cfg,condition:'poisoned'},409],[gm,s.revision,'ghost',cfg,409]]){
  assert.equal((await act(token,rev,'gm-condition',actor,extra))[0],want);
 }
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,0);
 // An opted-out ally rolls ordinarily; no GM reasons or other player's condition leaks.
 await ruling('pc-two','apply');await ruling('pc-two','remove');await ruling('pc','apply');
 assert((await call(one))[1].self.conditions.includes('incapacitated'));assert(!(await call(two))[1].self.conditions.includes('incapacitated'));
 assert(!JSON.stringify((await call(two))[1]).includes(reason));assert(!JSON.stringify((await call(two))[1]).includes(initial.actors.sentinel.name));
 const prior1=(await call(one))[1],prior2=(await call(two))[1];
 await close();await open();assert.deepEqual((await call(one))[1],prior1);assert.deepEqual((await call(two))[1],prior2);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();}
 // d20 19,2 -> 2+4=6; allies 10,10 tie, standard id tiebreak.
 nextRolls.push(.91,.06,.46,.46);s=state();
 if(browser){const p=pages[0];await sync(p,s.revision);for(const id of ['pc','pc-two','sentinel']) await p.locator('#participants input[value="'+id+'"]').check();await p.getByRole('button',{name:'Start encounter'}).click();await sync(p,s.revision+1);}
 else await ok(gm,s.revision,'start',null,{participants:['pc','pc-two','sentinel']});
 s=state();assert.equal(rolls,4);assert.deepEqual(s.combat.order,['pc-two','sentinel','pc']);
 assert.deepEqual(s.combat.initiative,[{id:'pc-two',die:10,total:10},{id:'sentinel',die:10,total:10},{id:'pc',die:2,total:6,dice:[19,2],mode:-1}]);
 const original=structuredClone(s.combat.initiative);
 assert.equal((await call(two))[1].combat.ownTurn,true);assert.equal((await call(one))[1].combat.ownTurn,false);
 for(const t of [one,two]){const v=(await call(t))[1];assert(!('state'in v));assert(!('gmConditions'in v));assert(!('initiative'in v.combat));assert(!JSON.stringify(v).includes(reason));}
 await ruling('pc','remove');assert.deepEqual(state().combat.initiative,original);assert.equal(rolls,4);
 // Any already-recorded implied Incapacitated also rolls two dice, but does not stack.
 for(const condition of ['stunned','paralyzed','unconscious']){
  const candidate=structuredClone(initial);candidate.actors.pc.conditions=condition==='unconscious'?[condition,'prone']:[condition];
  let n=0;const r=[.91,.06,.46,.46];const ee=engine(()=>{n++;return r.shift()},{localPlayerSeats:true});
  const result=ee.resolve(candidate,{id:'implied-'+condition,type:'start',expectedRevision:candidate.revision,participants:['pc','pc-two','sentinel']});
  const out=result.state??result;
  assert.equal(n,4);
  assert.deepEqual(out.combat.initiative.find(x=>x.id==='pc').dice,[19,2]);
 }
 const final1=(await call(one))[1],final2=(await call(two))[1];await close();await open();assert.deepEqual((await call(one))[1],final1);assert.deepEqual((await call(two))[1],final2);assert.deepEqual(state().combat.initiative,original);
 console.log('PASS private pre-encounter incapacitation and disadvantaged initiative, ordinary ties, no mid-combat reroll, cold recovery and guards'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
