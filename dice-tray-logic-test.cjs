const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('web/dice-tray.html','utf8').match(/<script>([\s\S]+)<\/script>/)[1];
const saved=new Map();let seed=0;
function boot(locks){
 const nodes={};
 function element(){return {value:'',checked:false,hidden:false,disabled:false,attrs:{},children:[],textContent:'',append(...v){this.children.push(...v)},replaceChildren(){this.children=[]},setAttribute(k,v){this.attrs[k]=v},addEventListener(){},select(){}};}
 const get=id=>nodes[id]??(nodes[id]=element());
 Object.assign(get('mode'),{value:'normal'});get('modifier').value='6';get('guidance').checked=true;get('sides').value='4';get('count').value='1';get('customModifier').value='0';
 const context=vm.createContext({document:{getElementById:get,createElement:element,createElementNS:element},matchMedia:()=>({matches:true}),crypto:{getRandomValues(a){a[0]=++seed}},localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},navigator:{clipboard:{},...(locks?{locks}:{})},console});
 vm.runInContext(source,context);return get;
}
let $=boot();$('roll').onclick();const one=JSON.parse($('output').value);assert.deepEqual(one,{d20:[2],guidance:3,modifier:6,total:11});assert($('roll').disabled);$('roll').onclick();assert.equal(JSON.parse($('output').value).total,11);
$=boot();assert.equal(JSON.parse($('output').value).total,11);assert($('roll').disabled);
$('new').onclick();$('mode').value='advantage';$('guidance').checked=false;$('roll').onclick();const adv=JSON.parse($('output').value);assert.equal(adv.d20.length,2);assert.equal(adv.total,Math.max(...adv.d20)+6);
$('new').onclick();$('custom').onclick();$('sides').value='100';$('count').value='4';$('customModifier').value='3';$('roll').onclick();const custom=JSON.parse($('output').value);assert.equal(custom.dice.length,4);assert.equal(custom.total,custom.dice.reduce((a,b)=>a+b,3));assert.equal(custom.sides,100);
console.log('Dice tray logic: roll lock, reload, guidance, advantage and custom dice passed in DOM test harness.');

// Real chat-cli request -> the same reusable tray -> unchanged commit JSON.
const {execFileSync}=require('node:child_process'),{tmpdir}=require('node:os'),{join}=require('node:path');
const dir=fs.mkdtempSync(join(tmpdir(),'dmgpt-tray-request-'));
const path=join(dir,'fictional.json'),cli=(op,input)=>JSON.parse(execFileSync(process.execPath,['chat-cli.mjs',op,path,...(input===undefined?[]:[JSON.stringify(input)])],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const cliText=(receipt,...flags)=>JSON.parse(execFileSync(process.execPath,['chat-cli.mjs','commit-roll',path,receipt,...flags],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const load=r=>{$('requestInput').value=JSON.stringify(r);$('loadRequest').onclick()};
try {
 let v=cli('new-demo');
 const input=JSON.parse(fs.readFileSync(path,'utf8'));input.actors.pc.hp=1;
 fs.writeFileSync(path,JSON.stringify(input));
 const r=cli('preview',{revision:v.revision,intent:{kind:'short-rest',dmReviewed:true,hitDice:1,rollByPlayer:true}});
 assert.equal(r.needsApproval,true);assert.deepEqual(r.rollRequest,{requestId:r.requestId,kind:'short-rest-healing',diceCount:1,diceSides:input.actors.pc.hitDie,modifier:input.actors.pc.ability.con});
 assert.deepEqual(cli('pending-roll').rollRequest,r.rollRequest);
 $('new').onclick();seed=0;load(r.rollRequest);$('roll').onclick();
 const restText=$('chatOutput').value;
 assert.equal(restText,'Roll '+r.requestId+' | hitDice: 2');
 const old=fs.readFileSync(path,'utf8');
 assert.throws(()=>cliText(restText),/explicitly approve/);
 assert.throws(()=>cliText('Roll '+r.requestId+' | hitDice: 11','--approved'),/requested Hit Dice/);
 assert.throws(()=>cliText('Roll '+r.requestId+' | hitDice: 1, 2','--approved'),/requested Hit Dice/);
 assert.throws(()=>cliText('Roll '+r.requestId+' | hitDice: 2 | guidance: 1','--approved'),/Separate approval/);
 assert.equal(fs.readFileSync(path,'utf8'),old);
 const rest=cliText(restText,'--approved');assert.deepEqual(rest.outcome,{minutes:60,hitDice:[2],healing:2+input.actors.pc.ability.con,hp:3+input.actors.pc.ability.con,hitDiceRemaining:0,roller:'player'});
 assert.throws(()=>cliText(restText,'--approved'));
 assert.deepEqual(cli('resume'),rest.view);
 v=rest.view;const begin=cli('preview',{revision:v.revision,intent:{kind:'begin',target:'sentinel'}});
 assert.throws(()=>cliText('Roll '+begin.requestId+' | no dice'));
 const combat=cli('commit',{requestId:begin.requestId,authorization:'player-intent'}).view;
 const pending=cli('preview',{revision:combat.revision,intent:{kind:'attack',target:'sentinel',rollByPlayer:true}});
 $('new').onclick();seed=18;load(pending.rollRequest);$('roll').onclick();
 const bound=JSON.parse($('output').value);assert.equal(bound.requestId,pending.requestId);assert.equal(bound.authorization,'player-intent');assert.equal(bound.playerDice.d20[0],20);
 assert.equal(bound.playerDice.damage.length,pending.rollRequest.damageCount*2);assert.deepEqual(Object.keys(bound.playerDice),['d20','damage']);
 const chat=$('chatOutput').value;assert.equal(chat,'Roll '+pending.requestId+' | d20: 20 | damage: '+bound.playerDice.damage.join(', '));
 for(const bad of [' | total: 99',' | d20: 1',' | guidance: 9','\nanything'])assert.throws(()=>cliText(chat+bad));
 assert.throws(()=>cliText(chat.replace(pending.requestId,'00000000-0000-0000-0000-000000000099')));
 assert.throws(()=>cliText('Roll '+pending.requestId+' | no dice'));
 const applied=cliText(chat);assert(applied.saved);assert.equal(applied.outcome.kept,20);assert.deepEqual(applied.outcome.damageDice,bound.playerDice.damage);
 assert.throws(()=>cli('commit',bound));assert.throws(()=>cliText(chat));$=boot();assert.deepEqual(JSON.parse($('output').value),bound);assert.equal($('chatOutput').value,chat);
 $('new').onclick();let originalSeed=seed;load(pending.rollRequest);assert.deepEqual(JSON.parse($('output').value),bound);assert.equal(seed,originalSeed);assert($('roll').disabled);
 $=boot();assert.deepEqual(JSON.parse($('output').value),bound);assert.equal($('chatOutput').value,chat);
 $('new').onclick();load({...pending.rollRequest,modifier:0});assert.match($('status').textContent,/different roll/);
 const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
 for(const [n,request,expected] of [
  [1,{skill:'persuasion',mode:'normal',d20Count:1,modifier:3,guidance:true},['d20','guidance']],
  [2,{kind:'saving-throw',mode:'disadvantage',d20Count:2,modifier:1,bless:true},['d20','bless']],
  [3,{kind:'death-saving-throw',mode:'normal',d20Count:1,modifier:0,bless:false},['d20']],
  [4,{kind:'concentration-saving-throw',mode:'normal',d20Count:1,modifier:2,bless:false},['d20']],
  [5,{kind:'healing',spell:'healing-word',diceCount:2,diceSides:4,modifier:3},['healing']],
  [6,{kind:'spell-damage',spell:'magic-missile',convention:'grouped-shared-d4',diceCount:1,diceSides:4},['damage']],
  [7,{kind:'saving-throw',d20Count:0,automaticFailure:true,bless:false},[]],
  [12,{kind:'weapon-attack',mode:'normal',d20Count:1,modifier:2,damageCount:1,damageSides:6,damageModifier:0,criticalMinimum:19},['d20','damage']],
  [11,{kind:'tactical-mind',diceCount:1,diceSides:10},['tacticalMind']],
  [10,{skill:'investigation',mode:'advantage',d20Count:2,modifier:4,guidance:true},['d20','guidance']]
 ]){
  load({requestId:id(n),...request});$('roll').onclick();const out=JSON.parse($('output').value);assert.equal(out.requestId,id(n));assert.deepEqual(Object.keys(out.playerDice??{}),expected);assert.equal($('chatOutput').value,'Roll '+id(n)+' | '+(expected.length?Object.entries(out.playerDice).map(([k,v])=>k+': '+(Array.isArray(v)?v.join(', ')||'none':v)).join(' | '):'no dice'));$('new').onclick();
 }
 load({requestId:id(8),kind:'weapon-attack',mode:'normal',d20Count:2,modifier:2});assert.match($('status').textContent,/Invalid d20/);
 // Two independently opened tray contexts load the same fresh request before
 // either rolls. Rechecking persistent storage on the second click restores
 // the first receipt without consuming RNG. Altered requests fail closed.
 const cross={requestId:id(9),kind:'saving-throw',mode:'normal',d20Count:1,modifier:2,bless:false};
 const a=boot(),b=boot(),changed=boot();
 for(const [tab,req] of [[a,cross],[b,cross],[changed,{...cross,modifier:4}]]){tab('requestInput').value=JSON.stringify(req);tab('loadRequest').onclick();}
 a('roll').onclick();const first=a('output').value,afterSeed=seed;
 b('roll').onclick();assert.equal(b('output').value,first);assert.equal(seed,afterSeed);assert(b('roll').disabled);
 changed('roll').onclick();assert.match(changed('status').textContent,/different roll/);assert.equal(seed,afterSeed);

 console.log('Request-bound tray: actual CLI approved short rest and critical attack receipts, cold restore, no reroll, rejected changed request, all supported roll shapes passed.');
}finally{fs.rmSync(dir,{recursive:true,force:true})}

// The browser's per-key lock serialises simultaneous callbacks. A mock lock
// queue tests our asynchronous branch; the real browser test exercises its API.
(async()=>{
 saved.delete("dmgpt-dice-last");
 const pending=new Map();
 const locks={request(key,fn){const ready=pending.get(key)??Promise.resolve();const next=ready.then(fn);pending.set(key,next.catch(()=>{}));return next;}};
 const a=boot(locks),b=boot(locks);
 const req={requestId:"00000000-0000-0000-0000-000000000099",kind:"saving-throw",mode:"normal",d20Count:1,modifier:2,bless:false};
 for(const tab of [a,b]){tab("requestInput").value=JSON.stringify(req);tab("loadRequest").onclick();}
 const start=seed;
 await Promise.all([a("roll").onclick(),b("roll").onclick()]);
 assert.equal(seed,start+1);assert.equal(a("output").value,b("output").value);
 assert(a("roll").disabled&&b("roll").disabled);
 console.log("Request-bound tray: concurrent Web Lock callbacks share one draw.");
})().catch(e=>{console.error(e);process.exitCode=1});
