import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { engine } from '../engine.mjs';
import { createLocalHumanTable } from './local-table.mjs';

const dir=mkdtempSync(join(tmpdir(),'dmgpt-browser-seats-'));
const path=join(dir,'private.json');
const key=()=>randomBytes(32).toString('hex');
const gmToken=key(),one=key(),two=key();
const fixture=JSON.parse(readFileSync(new URL('../campaign/companion-demo.json',import.meta.url),'utf8'));
fixture.world.rumours.push({name:'SECRET_GM_RUMOUR'});
fixture.maps[fixture.activeMap].features.push({id:'hidden-browser-cache',kind:'chest',x:0,y:0,label:'SECRET_FEATURE',hidden:true});
writeFileSync(path,JSON.stringify(fixture));
const {server,listen}=createLocalHumanTable({path,gmToken,seats:[{actor:'pc',token:one},{actor:'clockwork-demo',token:two}],e:engine(()=>0.99)});
listen();await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.DMGPT_CHROMIUM||undefined});
 const [gm,p1,p2]=await Promise.all([browser.newPage(),browser.newPage(),browser.newPage()]);
 const received=[],errors=[];
 for(const p of [gm,p1,p2]){
  p.on('pageerror',e=>errors.push(e.message));
  if(p!==gm)p.on('response',async r=>{if(/\/(view|act)$/.test(r.url()))await r.json().then(value=>received.push(value),()=>{});});
  await p.goto(url);
 }
 async function join(p,token){await p.locator('#credential').fill(token);await p.getByRole('button',{name:'Join table'}).click();await p.locator('#table').waitFor();}
 await Promise.all([join(gm,gmToken),join(p1,one),join(p2,two)]);
 assert.equal(await gm.locator('#seat').innerText(),'Game Master');
 assert.notEqual(await p1.locator('#seat').innerText(),await p2.locator('#seat').innerText());
 assert(await p1.getByRole('button',{name:'Start encounter'}).isHidden());
 assert(await p2.locator('#board').isVisible());
 const untrusted=await p2.evaluate(async token=>(await fetch('/view',{headers:{Authorization:'Bearer '+token}})).status,key());
 assert.equal(untrusted,401);
 for(const id of ['pc','guard'])await gm.locator('#participants input[value="'+id+'"]').check();
 await gm.getByRole('button',{name:'Start encounter'}).click();
 await p1.getByText('Round 1 · Your turn',{exact:true}).waitFor();
 await p2.getByText('Round 1 · Waiting for your turn',{exact:true}).waitFor();
 const revision=JSON.parse(readFileSync(path,'utf8')).revision;
 const tryAction=(p,token,cmd)=>p.evaluate(async ({token,cmd})=>(await fetch('/act',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(cmd)})).status,{token,cmd});
 assert.equal(await tryAction(p2,two,{type:'dodge',actor:'pc',expectedRevision:revision,id:'impersonate'}),403);
 await p1.getByRole('button',{name:'End turn'}).click();
 await p2.getByText('Round 1 · Your turn',{exact:true}).waitFor();
 assert.equal(await tryAction(p2,two,{type:'dodge',actor:'clockwork-demo',expectedRevision:revision,id:'stale'}),409);
 await p2.getByRole('button',{name:'Dodge'}).click();
 await p2.getByText('Action saved.',{exact:true}).waitFor();
 await p2.getByRole('button',{name:'End turn'}).click();
 await gm.getByRole('button',{name:'Dodge'}).click();
 await gm.getByText('Action saved.',{exact:true}).waitFor();
 assert(JSON.parse(readFileSync(path,'utf8')).actors.guard.dodging);
 assert(received.length>6);
 for(const value of received)assert.doesNotMatch(JSON.stringify(value),/SECRET_|"guard"|world|events|maps|known|inventory|ruleReference/i);
 for(const p of [gm,p1,p2])assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
 await p1.reload();await p1.locator('#join').waitFor();assert(await p1.locator('#table').isHidden());
 await p2.getByRole('button',{name:'Leave table'}).click();assert(await p2.locator('#table').isHidden());
 assert.equal(await p2.locator('#seat').textContent(),'');
 assert.deepEqual(errors,[]);
 console.log('Three isolated Chromium sessions passed authenticated live turns, cross-seat denial, stale revision, leakage and leave/reload.');
}finally{await browser?.close();server.close();await once(server,'close');rmSync(dir,{recursive:true,force:true});}
