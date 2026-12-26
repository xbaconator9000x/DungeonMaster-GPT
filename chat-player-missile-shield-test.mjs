import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {engine} from './engine.mjs';
import {formatChatHud} from './chat-hud.mjs';

const dir=mkdtempSync(join(tmpdir(),'dmgpt-shield-'));
const rng=join(dir,'fixture-rng.mjs');writeFileSync(rng,'Math.random=()=>0.65;\n');
let path;
const cli=(verb,payload)=>JSON.parse(execFileSync(process.execPath,['--import',rng,'chat-cli.mjs',verb,path,...(payload===undefined?[]:[JSON.stringify(payload)])],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const raw=()=>readFileSync(path,'utf8'), load=()=>JSON.parse(raw());
const preview=(v,intent)=>cli('preview',{revision:v.revision,intent});
const commit=(p,dice)=>cli('commit',{requestId:p.requestId,authorization:'player-intent',...(dice?{playerDice:dice}:{})});
const reject=(verb,payload,pattern)=>{const before=raw(),p=existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null;assert.throws(()=>cli(verb,payload),pattern);assert.equal(raw(),before);assert.equal(existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null,p)};
const shield={kind:'shield',choice:'shield'},decline={kind:'shield',choice:'decline'};
let s,calls=0;
const e=engine(()=>{calls++;return .65});
const go=(type,extra)=>{const r=e.resolve(s,{type,id:'fixture-'+s.revision,expectedRevision:s.revision,...extra});s=r.state;return r.details};
const start=()=>{go('start',{participants:Object.keys(s.actors),playerConcentrationSaves:true});while(s.combat.order[s.combat.index]!=='sentinel')go('endTurn',{actor:s.combat.order[s.combat.index],playerApproved:true})};
function fixture(name){
 path=join(dir,name+'.json');cli('new-demo');s=load();
 Object.assign(s.actors.pc,{hp:40,maxHp:40,tempHp:3,ac:14,spells:['shield'],slots:{1:2},maxSlots:{1:2},spellAbility:'int',initiativeModifier:10});
 Object.assign(s.actors.sentinel,{spells:['magic-missile'],slots:{1:1},maxSlots:{1:1},spellAbility:'int',initiativeModifier:0});
 return s;
}
try{
 // Real guided character creation: the class spell is prepared even though
 // its unreviewed triggers remain out of the ordinary cast list.
 path=join(dir,'guided-wizard.json');let mage=cli('new-campaign');
 const choose=(step,value)=>commit(preview(mage,{kind:'character-choice',step,value})).view;
 mage=choose('identity',{name:'Shield Test Mage',class:'wizard',species:'elf',background:'sage'});
 mage=choose('scores',{method:'standard',scores:{str:8,dex:14,con:13,int:15,wis:12,cha:10},boosts:{int:2,con:1}});
 mage=choose('training',{size:'medium',skills:['investigation','medicine'],languages:['dwarvish','orc'],features:{species:{lineage:'wood-elf',castingAbility:'wis',skill:'perception'},feats:{'magic-initiate':{castingAbility:'int',cantrips:['mage-hand','light'],spell:'shield'}}}});
 mage=choose('gear',{classPackage:'a',backgroundPackage:'a',weapon:'arcane-focus-quarterstaff'});
 mage=choose('spells',{cantrips:['fire-bolt','prestidigitation','minor-illusion'],spellbook:['magic-missile','mage-armor','shield','sleep','grease','detect-magic'],prepared:['magic-missile','mage-armor','shield','sleep']});
 const finalized=preview(mage,{kind:'finalize-character'});mage=cli('commit',{requestId:finalized.requestId,authorization:'approved'}).view;
 s=load();assert(s.actors.pc.characterFinalized);assert(s.actors.pc.characterPlan.casting.prepared.includes('shield'));assert(!s.actors.pc.spells.includes('shield'));assert.equal(s.actors.pc.slots[1],2);
 const initialHP=s.actors.pc.hp;
 Object.assign(s.actors.sentinel,{spells:['magic-missile'],slots:{1:1},maxSlots:{1:1},spellAbility:'int'});writeFileSync(path,JSON.stringify(s));
 mage=commit(preview(cli('resume'),{kind:'begin',target:'sentinel'})).view;
 mage=commit(preview(mage,{kind:'end-turn'})).view;
 assert.equal(mage.combat.reaction,'shield');assert.equal(load().actors.pc.hp,initialHP);
 const wizardShield=commit(preview(mage,shield));assert(wizardShield.outcome.used);assert.equal(load().actors.pc.hp,initialHP);assert.equal(load().actors.pc.slots[1],1);
 // Actual CLI initiation, automatic hostile cast, and persistent player decision.
 fixture('decline');s.actors.pc.concentration={spell:'bless',targets:['pc'],expiresRound:100};writeFileSync(path,JSON.stringify(s));
 let v=commit(preview(cli('resume'),{kind:'begin',target:'sentinel'})).view;
 v=commit(preview(v,{kind:'end-turn'})).view;s=load();
 assert.equal(s.actors.pc.hp,40);assert.equal(s.actors.pc.tempHp,3);
 assert.equal(s.actors.sentinel.slots[1],0);assert.equal(s.combat.economy.action,false);
 assert.deepEqual(v.shieldReaction,{actor:'pc',spell:'magic-missile',needsChoice:true});
 assert.equal(v.combat.reaction,'shield');assert(v.combat.waitingForPlayer);assert(formatChatHud(v).includes('Shield against Magic Missile'));
 assert(!JSON.stringify(v).includes('beforeShield'));assert(!JSON.stringify(v).includes('"die"'));
 assert.deepEqual(cli('resume'),v);
 for(const change of [x=>delete x.missileShieldPending,x=>x.missileShieldPending.die++,x=>x.missileShieldPending.targets[0]='sentinel',x=>x.actors.pc.hp--,x=>x.actors.pc.tempHp--,x=>x.combat.economy.slotSpent=false]){
  const altered=structuredClone(s);change(altered);assert.throws(()=>e.validate(altered),/pending Shield reaction/);
 }
 reject('preview',{revision:v.revision,intent:{kind:'end-turn'}},/pending Shield reaction/);
 reject('preview',{revision:v.revision,intent:{kind:'shield',choice:'invented'}},/whether to cast Shield/);
 const obsolete=preview(v,shield),p=preview(v,decline);
 reject('commit',{requestId:obsolete.requestId,authorization:'player-intent'},/preview was replaced/);
 reject('commit',{requestId:p.requestId,authorization:'player-intent',playerDice:{damage:[1]}},/Unexpected dice/);
 const original=raw(),altered=load();altered.actors.pc.gold++;writeFileSync(path,JSON.stringify(altered));reject('commit',{requestId:p.requestId,authorization:'player-intent'},/exact private save changed/);writeFileSync(path,original);
 const declineDirect=engine(()=>{throw Error('unexpected RNG')}).resolve(s,{type:'shieldMagicMissile',id:'direct-decline',actor:'pc',expectedRevision:s.revision,playerApproved:true,choice:'decline'});
 assert.equal(declineDirect.state.actors.pc.hp,31);
 const declined=commit(p),pending=load();
 assert.deepEqual(declined.outcome,{spell:'shield',used:false});
 assert.equal(pending.actors.pc.slots[1],2);assert.equal(pending.combat.reactions.pc,true);
 assert.equal(pending.actors.pc.hp,31);assert.equal(pending.actors.pc.tempHp,0);
 assert.equal(pending.actors.sentinel.slots[1],0);assert(!pending.missileShieldPending);assert.equal(pending.concentrationSavePending.damage,12);
 assert.equal(pending.events.filter(e=>e.command.type==='cast').length,1);
 assert.deepEqual(cli('resume'),declined.view);
 reject('commit',{requestId:p.requestId,authorization:'player-intent'},/already been applied/);
 const save=preview(declined.view,{kind:'concentration-save',rollByPlayer:true});
 const result=commit(save,{d20:[20],bless:1}),after=load();
 assert(result.outcome.maintained);assert.equal(after.actors.pc.hp,31);assert.equal(after.actors.pc.slots[1],2);assert(!after.concentrationSavePending);assert.equal(after.events.filter(e=>e.command.type==='cast').length,1);
 assert.deepEqual(cli('resume'),result.view);

 // Mixed simultaneous targets, no reroll, only protected player immune.
 fixture('use');
 const ally=structuredClone(s.actors.pc);Object.assign(ally,{id:'ally',name:'Ally',control:'companion',pos:{x:4,y:5},initiativeModifier:8,concentration:null});s.actors.ally=ally;
 const second=structuredClone(s.actors.sentinel);Object.assign(second,{id:'second',name:'Second caster',pos:{x:4,y:4},initiativeModifier:-1});s.actors.second=second;
 const guard=structuredClone(s.actors.sentinel);Object.assign(guard,{id:'guard',name:'Guard',pos:{x:2,y:4},initiativeModifier:-2,spells:[],slots:{},maxSlots:{}});s.actors.guard=guard;
 s.actors.pc.concentration={spell:'bless',targets:['pc'],expiresRound:100};
 start();const before=calls,cast=go('cast',{actor:'sentinel',spell:'magic-missile',targets:['pc','ally','pc']});assert.equal(calls-before,1);assert(cast.missileShieldPending);
 writeFileSync(path,JSON.stringify(s));
 v=cli('resume');const choice=preview(v,shield);
 const untouched=structuredClone(s);
 const direct=engine(()=>{throw Error('unexpected RNG')}).resolve(s,{type:'shieldMagicMissile',id:'direct-use',actor:'pc',expectedRevision:s.revision,playerApproved:true,choice:'shield'});
 assert.equal(direct.state.actors.pc.hp,40);assert.equal(direct.state.actors.pc.tempHp,3);assert(direct.state.actors.pc.concentration);
 assert.equal(direct.state.actors.ally.tempHp,0);assert.equal(direct.state.actors.ally.hp,39);
 assert.equal(direct.state.actors.pc.slots[1],1);assert.equal(direct.state.actors.sentinel.slots[1],0);
 assert.deepEqual(direct.state.combat.economy,untouched.combat.economy);assert.equal(direct.state.combat.reactions.pc,false);
 assert.equal(direct.details.hits[0].shielded,true);assert(!direct.state.concentrationSavePending);
 for(const change of [x=>delete x.combat.shield,x=>x.combat.shield.actor='ally',x=>x.combat.shield.revision--,x=>x.combat.reactions.pc=true]){
  const altered=structuredClone(direct.state);change(altered);assert.throws(()=>e.validate(altered),/active Shield/);
 }
 assert.throws(()=>e.resolve(s,{type:'shieldMagicMissile',id:'spoof',expectedRevision:s.revision,actor:'ally',choice:'shield',playerApproved:true}),/invalid Shield reaction/);
 const applied=commit(choice);assert.deepEqual(applied.outcome,{spell:'shield',used:true});const saved=load();
 assert.equal(saved.actors.pc.hp,40);assert.equal(saved.actors.pc.tempHp,3);assert.equal(saved.actors.pc.slots[1],1);
 assert.equal(saved.events.filter(x=>x.command.type==='shieldMagicMissile').length,1);assert(!saved.missileShieldPending);assert.deepEqual(cli('resume'),applied.view);
 reject('commit',{requestId:choice.requestId,authorization:'player-intent'},/already been applied/);
 // Drive exact same resolved state through turn boundaries: one other missile
 // and one ordinary attack must fail against active Shield; next turn expires.
 s=direct.state;
 go('endTurn',{actor:'sentinel'});assert.equal(s.combat.order[s.combat.index],'second');
 const again=go('cast',{actor:'second',spell:'magic-missile',targets:['pc','pc','pc']});
 assert.equal(again.hits[0].damage,0);assert(again.hits[0].shielded);assert(!s.missileShieldPending);assert.equal(s.actors.pc.slots[1],1);
 go('endTurn',{actor:'second'});assert.equal(s.combat.order[s.combat.index],'guard');
 const strike=go('attack',{actor:'guard',target:'pc'});assert.equal(strike.total,14);assert.equal(strike.hit,false);assert.equal(s.actors.pc.hp,40);
 go('endTurn',{actor:'guard'});assert.equal(s.combat.order[s.combat.index],'pc');assert(!s.combat.shield);assert.equal(s.combat.reactions.pc,true);

 // No slot/reaction or legacy mode: no new pause or free Shield.
 for(const name of ['no-slot','no-reaction','legacy']){
  fixture(name);start();
  if(name==='no-slot')s.actors.pc.slots[1]=0;
  if(name==='no-reaction')s.combat.reactions.pc=false;
  if(name==='legacy')delete s.combat.playerConcentrationSaves;
  const hit=go('cast',{actor:'sentinel',spell:'magic-missile',targets:['pc','pc','pc']});
  assert.equal(hit.hits[0].damage,12);assert.equal(s.actors.pc.hp,31);assert(!s.missileShieldPending);assert(!s.combat.shield);
 }
}finally{rmSync(dir,{recursive:true,force:true})}
console.log('Incoming Magic Missile Shield: exact stored hostile cast, choice, one reaction/slot, mixed targets, active AC/immunity, expiry, concentration decline, cold CLI integrity and legacy guards passed.');
