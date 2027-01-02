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

const dir=mkdtempSync(join(tmpdir(),'gm-saving-throw-')),path=join(dir,'table.json');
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
const reason='Private GM hazard in the fictional scene';
const rng=(...n)=>nextRolls.push(...n);
async function saving(actor,ability,dc,mode=0){
 const s=state(),n=rolls,prior=structuredClone(s.actors),economy=structuredClone(s.combat.economy),reactions=structuredClone(s.combat.reactions);
 if(browser){const p=pages[0];await sync(p,s.revision);await p.locator('#gm-save-target').selectOption(actor);await p.locator('#gm-save-ability').selectOption(ability);await p.locator('#gm-save-dc').fill(String(dc));await p.locator('#gm-save-mode').selectOption(String(mode));await p.locator('#gm-save-reason').fill(reason);await p.getByRole('button',{name:'Roll saving throw'}).click();await sync(p,s.revision+1);}
 else await ok(gm,s.revision,'gm-saving-throw',actor,{ability,dc,mode,reason});
 const next=state(),d=next.events.at(-1).details;assert.equal(d.actor,actor);assert.equal(d.ability,ability);assert.equal(d.dc,dc);
 assert.deepEqual(next.actors,prior);assert.deepEqual(next.combat.economy,economy);assert.deepEqual(next.combat.reactions,reactions);
 for(const t of [one,two]){const v=(await call(t))[1];assert(!('state'in v));assert(!('gmSavingThrowTargets'in v));assert(!JSON.stringify(v).includes(reason));}
 return {...d,rolls:rolls-n};
}
async function request(actor,ability,dc,mode=0){
 const prior=state(),n=rolls,extra={ability,dc,mode,reason};
 if(browser){const p=pages[0];await sync(p,prior.revision);await p.locator('#gm-save-target').selectOption(actor);await p.locator('#gm-save-ability').selectOption(ability);await p.locator('#gm-save-dc').fill(String(dc));await p.locator('#gm-save-mode').selectOption(String(mode));await p.locator('#gm-save-reason').fill(reason);await p.getByRole('button',{name:'Ask player to roll'}).click();await sync(p,prior.revision+1);}
 else await ok(gm,prior.revision,'gm-request-saving-throw',actor,extra);
 const after=state(),target=actor==='pc'?one:two,other=actor==='pc'?two:one;
 assert.equal(after.revision,prior.revision+1);assert.deepEqual(after.actors,prior.actors);assert.deepEqual(after.combat,prior.combat);assert.equal(rolls,n);
 const own=(await call(target))[1],foreign=(await call(other))[1];
 assert.deepEqual(own.reviewedSaveRequest,{ability,requestRevision:after.revision});assert.equal(own.reviewedSavePending,true);assert.equal(foreign.reviewedSavePending,true);assert(!('reviewedSaveRequest'in foreign));
 for(const v of [own,foreign]){assert(!('state'in v));assert(!('gmReviewedSave'in v));assert(!JSON.stringify(v).includes(reason));}
 if(browser){const ownPage=pages[actor==='pc'?1:2],otherPage=pages[actor==='pc'?2:1];await sync(ownPage,after.revision);await sync(otherPage,after.revision);await ownPage.getByRole('button',{name:'Roll '+ability.toUpperCase()+' saving throw',exact:true}).waitFor();assert.equal(await otherPage.locator('#controls button').count(),0);assert.equal(await pages[0].locator('#controls button').count(),1);assert(!await ownPage.getByRole('button',{name:'End turn',exact:true}).isVisible());}
 return {after,target,other,n};
}
async function condition(actor,condition,change){const s=state();await ok(gm,s.revision,'gm-condition',actor,{condition,change,reason:'Separate synthetic condition'});}
try{
 const a=join(dir,'a.json'),b=join(dir,'b.json');create(a,'Rook','fighter');create(b,'Wren','rogue');
 const initial=prepareParty(path,a,b);tableId=initial.localTableId;
 initial.actors.pc.initiativeModifier=10;initial.actors['pc-two'].initiativeModifier=5;initial.actors.sentinel.initiativeModifier=0;
 initial.actors.pc.pos={x:2,y:4};initial.actors['pc-two'].pos={x:3,y:5};initial.actors.sentinel.pos={x:3,y:4};
 initial.actors.sentinel.saveModifiers={str:5,dex:-2,con:0,int:0,wis:0,cha:0};
 writeSave(path,initial);await open();
 assert.deepEqual((await call(gm))[1].gmSavingThrowTargets,[]);
 const cfg={ability:'str',dc:15,mode:0,reason};
 assert.equal((await act(gm,initial.revision,'gm-saving-throw','pc',cfg))[0],409);assert.equal((await act(gm,initial.revision,'gm-request-saving-throw','pc',cfg))[0],409);
 assert.equal(rolls,0);
 await ok(gm,initial.revision,'start',null,{participants:['pc','pc-two','sentinel']});let s=state();
 if(process.env.DMGPT_SAVING_THROW_BROWSER==='1'){
  const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined,args:['--no-sandbox']});pages=await joinSeats();
  assert(await pages[0].locator('#gm-save-form').isVisible());assert(!(await pages[1].locator('#gm-save-form').isVisible()));assert(!(await pages[2].locator('#gm-save-form').isVisible()));
 }
 let before=readFileSync(path),n=rolls;
 for(const [token,rev,actor,extra,want] of [[one,s.revision,'pc',cfg,403],[two,s.revision,'pc',cfg,403],[gm,s.revision-1,'pc',cfg,409],[gm,s.revision,'ghost',cfg,409],[gm,s.revision,'pc',{...cfg,roll:20},400],[gm,s.revision,'pc',{...cfg,dc:41},400],[gm,s.revision,'pc',{...cfg,mode:2},400],[gm,s.revision,'pc',{...cfg,ability:'luck'},400]])assert.equal((await act(token,rev,'gm-saving-throw',actor,extra))[0],want);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,n);
 await condition('sentinel','stunned','apply');let result=await saving('sentinel','str',15);assert.equal(result.automaticFailure,true);assert.equal(result.success,false);assert.equal(result.rolls,0);
 await condition('sentinel','stunned','remove');await condition('sentinel','restrained','apply');
 rng(.95,.20);result=await saving('sentinel','dex',10);assert.deepEqual(result.dice,[20,5]);assert.equal(result.total,3);assert.equal(result.mode,-1);assert.equal(result.rolls,2);
 rng(.75);result=await saving('sentinel','dex',10,1);assert.deepEqual(result.dice,[16]);assert.equal(result.total,14);assert.equal(result.mode,0);assert.equal(result.success,true);
 await condition('sentinel','restrained','remove');await condition('sentinel','incapacitated','apply');
 rng(.60);result=await saving('sentinel','str',15);assert.deepEqual(result.dice,[13]);assert.equal(result.total,18);assert.equal(result.mode,0);
 await condition('sentinel','incapacitated','remove');
 rng(.5);result=await saving('pc','str',15);const pc=state().actors.pc;assert.equal(result.total,11+pc.ability.str+(pc.saveProficiencies.includes('str')?pc.proficiency:0));
 // Actual player Dodge supplies Dex advantage; existing spent action remains spent.
 s=state();await ok(one,s.revision,'dodge','pc');rng(.05,.9);result=await saving('pc','dex',12);
 assert.deepEqual(result.dice,[2,19]);assert.equal(result.mode,1);assert.equal(state().combat.economy.action,false);
 // An actual opportunity-reaction pause blocks even GM-requested saves.
 s=state();await ok(gm,s.revision,'reveal-sentinel',null);s=state();await ok(one,s.revision,'step','pc',{direction:'west'});s=state();assert(s.combat.pending);
 before=readFileSync(path);n=rolls;assert.equal((await act(gm,s.revision,'gm-request-saving-throw','pc',cfg))[0],409);assert.equal((await act(gm,s.revision,'gm-saving-throw','pc',cfg))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(rolls,n);
 await ok(gm,s.revision,'decline-reaction','sentinel');
 rng(.5);result=await saving('pc','str',15);
 // Duplicate IDs refuse without RNG or mutation.
 s=state();before=readFileSync(path);n=rolls;const receipt=s.events.at(-1).id.replace(/^table-gm-/,'');
 assert.equal((await call(gm,{type:'gm-saving-throw',actor:'pc',expectedRevision:s.revision,id:receipt,...cfg}))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(n,rolls);
 const g=(await call(gm))[1],p1=(await call(one))[1],p2=(await call(two))[1];await close();await open();assert.deepEqual((await call(gm))[1],g);assert.deepEqual((await call(one))[1],p1);assert.deepEqual((await call(two))[1],p2);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[0].locator('#gm-save-result').filter({hasText:'Rolls 11'}).waitFor();assert.equal(await pages[1].locator('#gm-save-result').innerText(),'');assert.equal(await pages[2].locator('#gm-save-result').innerText(),'');}
 s=state();before=readFileSync(path);n=rolls;
 assert.equal((await act(gm,s.revision,'gm-request-saving-throw','sentinel',cfg))[0],409);
 assert.equal((await act(one,s.revision,'gm-request-saving-throw','pc',cfg))[0],403);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,n);
 let pending=await request('pc','dex',15,0);
 const rr=pending.after.revision;
 before=readFileSync(path);n=rolls;
 const attempts=[
  [two,rr,'roll-requested-save','pc-two',{requestRevision:rr},403],
  [one,rr,'roll-requested-save','pc-two',{requestRevision:rr},403],
  [gm,rr,'roll-requested-save','pc',{requestRevision:rr},403],
  [one,rr,'cancel-requested-save',undefined,{requestRevision:rr},403],
  [one,rr-1,'roll-requested-save','pc',{requestRevision:rr},409],
  [one,rr,'roll-requested-save','pc',{requestRevision:rr-1},409],
  [one,rr,'roll-requested-save','pc',{requestRevision:rr,roll:20},400],
  [one,rr,'roll-requested-save','pc',{requestRevision:rr,ability:'str'},400],
  [one,rr,'end-turn','pc',{},409],[gm,rr,'gm-saving-throw','pc',cfg,409],
  [gm,rr,'cancel-requested-save',undefined,{requestRevision:rr-1},409],
 ];
 for(const [token,rev,type,actor,extra,status] of attempts)assert.equal((await act(token,rev,type,actor,extra))[0],status);
 assert.deepEqual(readFileSync(path),before);assert.equal(rolls,n);
 if(browser){await pages[0].getByRole('button',{name:'Cancel requested saving throw'}).click();await sync(pages[0],rr+1);}else await ok(gm,rr,'cancel-requested-save',undefined,{requestRevision:rr});
 assert.equal(rolls,n);assert.deepEqual(state().actors,pending.after.actors);assert.deepEqual(state().combat,pending.after.combat);assert(!('reviewedSavePending'in(await call(one))[1]));
 pending=await request('pc-two','con',40,0);const prior=pending.after,requestRev=prior.revision;
 const pendingViews=await Promise.all([gm,one,two].map(t=>call(t)));await close();await open();assert.deepEqual(await Promise.all([gm,one,two].map(t=>call(t))),pendingViews);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[2].getByRole('button',{name:'Roll CON saving throw'}).waitFor();assert.equal(await pages[1].locator('#controls button').count(),0);}
 rng(.25);
 if(browser){await pages[2].getByRole('button',{name:'Roll CON saving throw'}).click();await sync(pages[2],requestRev+1);}else await ok(two,requestRev,'roll-requested-save','pc-two',{requestRevision:requestRev});
 const after=state(),d=after.events.at(-1).details;
 assert.deepEqual(after.actors,prior.actors);assert.deepEqual(after.combat,prior.combat);
 assert.equal(d.actor,'pc-two');assert.equal(d.ability,'con');assert.equal(d.dc,40);assert.equal(d.success,false);assert.deepEqual(d.dice,[6]);assert.equal(rolls,pending.n+1);
 const actor=after.actors['pc-two'];assert.equal(d.total,6+(actor.saveModifiers?.con??actor.ability.con+(actor.saveProficiencies.includes('con')?actor.proficiency:0)));
 const player=(await call(two))[1],other=(await call(one))[1];
 assert.deepEqual(player.self.requestedSaveResult,{ability:'con',dice:[6],total:d.total});assert(!('requestedSaveResult'in other.self));assert(!('reviewedSavePending'in player));
 before=readFileSync(path);n=rolls;assert.equal((await act(two,after.revision,'roll-requested-save','pc-two',{requestRevision:requestRev}))[0],409);assert.deepEqual(readFileSync(path),before);assert.equal(rolls,n);
 await close();await open();assert.deepEqual((await call(two))[1],player);assert.deepEqual((await call(one))[1],other);
 if(browser){for(const p of pages)await p.context().close();pages=await joinSeats();await pages[2].locator('#requested-save-result').filter({hasText:'Your CON saving throw: Rolls 6; total '+d.total+'.'}).waitFor();assert.equal(await pages[1].locator('#requested-save-result').textContent(),'');await pages[0].locator('#gm-save-result').filter({hasText:/Failure.*Rolls 6/}).waitFor();assert.equal(await pages[2].locator('#gm-save-result').textContent(),'');}
 console.log('PASS private reviewed player saving throws + direct GM saving throw: authoritative saves, condition/advantage/proficiency, no consequences or economy changes, guards and cold receipt'+(browser?' (three actual Chromium seats).':'.'));
}finally{if(browser)await browser.close();await close();rmSync(dir,{recursive:true,force:true});}
