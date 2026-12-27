import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {engine} from './engine.mjs';
import {formatCharacterSheet} from './chat-hud.mjs';
const dir=mkdtempSync(join(tmpdir(),'dmgpt-player-healing-fixture-'));
const rng=join(dir,'fixture-rng.mjs');writeFileSync(rng,'Math.random=()=>0.99;\n');
let path=join(dir,'fictional.json');
const cli=(verb,payload)=>JSON.parse(execFileSync(process.execPath,['--import',rng,'chat-cli.mjs',verb,path,...(payload===undefined?[]:[JSON.stringify(payload)])],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const raw=()=>readFileSync(path,'utf8');
const edit=fn=>{const s=JSON.parse(raw());fn(s);writeFileSync(path,JSON.stringify(s))};
const reject=(verb,payload,pattern)=>{
 const before=raw(),pending=existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null;
 assert.throws(()=>cli(verb,payload),pattern);assert.equal(raw(),before);
 assert.equal(existsSync(path+'.chat-pending')?readFileSync(path+'.chat-pending','utf8'):null,pending);
};
const preview=(v,intent)=>cli('preview',{revision:v.revision,intent});
const commit=(p,dice,authorization='player-intent')=>cli('commit',{requestId:p.requestId,authorization,...(dice===undefined?{}:{playerDice:dice})});
const act=(v,i,auth)=>commit(preview(v,i),undefined,auth).view;
const choose=(v,step,value)=>act(v,{kind:'character-choice',step,value});
const intent=(source='feat-free',extra={})=>({kind:'cast',spell:'healing-word',target:'pc',rollByPlayer:true,healingSource:source,...extra});
try{
 let v=cli('new-campaign');
 v=choose(v,'identity',{name:'Fictional Fixture',class:'warlock',species:'dwarf',background:'custom-origin',eligibleAbilities:['cha','con','wis'],originFeat:'magic-initiate'});
 v=choose(v,'scores',{method:'standard',scores:{str:8,dex:14,con:13,int:10,wis:12,cha:15},boosts:{cha:2,con:1}});
 v=choose(v,'training',{size:'medium',skills:['arcana','history'],backgroundSkills:['medicine','survival'],languages:['dwarvish','draconic'],features:{class:{invocation:'armor-of-shadows'},background:{tool:'herbalism-kit'},feats:{'magic-initiate':{spellList:'cleric',castingAbility:'cha',cantrips:['guidance','thaumaturgy'],spell:'healing-word'}}}});
 v=choose(v,'gear',{classPackage:'cash',backgroundPackage:'b',purchases:[]});
 v=choose(v,'spells',{cantrips:['eldritch-blast','minor-illusion'],prepared:['charm-person','expeditious-retreat']});
 v=act(v,{kind:'finalize-character'},'approved');assert.deepEqual(v.sheet.magicInitiateHealingWord,{current:1,max:1});assert.deepEqual(v.sheet.pactMagic,{current:1,max:1,slotLevel:1});
 // Outside initiative, reuse the exact player receipt and explicit resources
 // without opening combat or manufacturing a bonus-action/slot ledger.
 const exploration=raw();
 edit(s=>{s.actors.pc.hp=1});
 const beforeExplore=JSON.parse(raw());
 const explore=preview(v,intent('feat-free'));
 reject('commit',{requestId:explore.requestId,authorization:'player-intent',playerDice:{healing:[4,5]}},/requested healing dice/);
 const healed=commit(explore,{healing:[1,4]});v=healed.view;
 assert.equal(v.combat,null);assert.equal(v.sheet.hp,9);assert.equal(v.sheet.magicInitiateHealingWord.current,0);assert.equal(v.sheet.pactMagic.current,1);
 assert.deepEqual(JSON.parse(raw()).clock,beforeExplore.clock);assert.deepEqual(cli('resume'),v);
 reject('commit',{requestId:explore.requestId,authorization:'player-intent',playerDice:{healing:[1,4]}},/already been applied/);
 reject('preview',{revision:v.revision,intent:intent()},/feat free use unavailable/);
 const ep=commit(preview(v,intent('feat-pact')),{healing:[2,3]});v=ep.view;
 assert.equal(v.combat,null);assert.equal(v.sheet.pactMagic.current,0);assert.equal(v.sheet.hp,11);
 reject('preview',{revision:v.revision,intent:intent('feat-pact')},/Pact Magic slot unavailable/);
 writeFileSync(path,exploration);v=cli('resume');
 edit(s=>{s.actors.pc.hp=1;s.actors.pc.conditions.push('blinded')});
 reject('preview',{revision:v.revision,intent:intent()},/able to see/);
 writeFileSync(path,exploration);v=cli('resume');
 edit(s=>{s.actors.pc.hp=1});
 v=act(v,{kind:'begin',target:'sentinel'});
 const fixture=raw(),initial=JSON.parse(fixture);
 assert.equal(initial.actors.pc.characterPlan.pactSlots,1);
 reject('preview',{revision:v.revision,intent:intent(undefined,{healingSource:undefined})},/explicit Healing Word/);
 reject('preview',{revision:v.revision,intent:intent('feat-slot')},/slot unavailable/);
 reject('preview',{revision:v.revision,intent:intent('class-slot')},/not known/);
 reject('preview',{revision:v.revision,intent:intent('feat-free',{targets:['pc','pc']})},/one visible party target/);
 reject('preview',{revision:v.revision,intent:intent('feat-free',{target:'sentinel'})},/one visible party target/);
 reject('preview',{revision:v.revision,intent:intent('feat-free',{level:2})},/only level-one/);
 const p=preview(v,intent());assert.deepEqual(p.rollRequest,{requestId:p.requestId,kind:'healing',spell:'healing-word',source:'feat-free',level:1,diceCount:2,diceSides:4,modifier:3});
 const base={requestId:p.requestId,authorization:'player-intent'};
 for(const dice of [undefined,{healing:[1,4],total:99},{healing:[1,4],modifier:99},{healing:[1,5]},{healing:[1]},{healing:[1,4,3]},{d20:[20]}])reject('commit',{...base,...(dice?{playerDice:dice}:{})},/Waiting for the player|exactly the requested healing dice/);
 const newer=preview(v,intent());reject('commit',{...base,playerDice:{healing:[1,4]}},/preview was replaced/);
 reject('preview',{revision:v.revision-1,intent:intent()},/save changed/);
 edit(s=>s.actors.pc.hp++);reject('commit',{requestId:newer.requestId,authorization:'player-intent',playerDice:{healing:[1,4]}},/exact private save changed/);writeFileSync(path,fixture);
 const result=commit(newer,{healing:[1,4]});assert.deepEqual(result.outcome,{spell:'healing-word',source:'feat-free',roller:'player',level:1,healingDice:[1,4],modifier:3,healing:8,hp:9,target:'pc'});
 assert.deepEqual(result.view.sheet.magicInitiateHealingWord,{current:0,max:1});
 let after=JSON.parse(raw());assert.equal(after.actors.pc.characterPlan.pactSlots,1);assert.deepEqual(after.actors.pc.slots,initial.actors.pc.slots);
 assert.equal(after.revision,initial.revision+1);assert.equal(after.combat.economy.action,true);assert.equal(after.combat.economy.bonus,false);assert.equal(after.combat.economy.slotSpent,initial.combat.economy.slotSpent);
 assert.deepEqual(after.actors.sentinel,initial.actors.sentinel);assert.deepEqual(cli('resume'),result.view);
 reject('commit',{requestId:newer.requestId,authorization:'player-intent',playerDice:{healing:[1,4]}},/already been applied/);
 reject('preview',{revision:result.revision,intent:intent()},/resource unavailable: bonus/);
 edit(s=>s.combat.economy.bonus=true);reject('preview',{revision:result.revision,intent:intent()},/feat free use unavailable/);
 // Explicit ability/source selection with distinct class ability, and real existing ordinary slots.
 for(const [source,modifier] of [['feat-slot',3],['class-slot',1]]){
  writeFileSync(path,fixture);
  edit(s=>{const a=s.actors.pc;a.spellAbility='wis';a.spells.push('healing-word');a.slots={1:2};a.maxSlots={1:2};a.characterPlan.pactSlots=0;delete a.resources.pactMagic});
  const q=preview(v,intent(source));assert.equal(q.rollRequest.modifier,modifier);
  const r=commit(q,{healing:[4,4]});
  after=JSON.parse(raw());assert.equal(r.outcome.hp,Math.min(initial.actors.pc.maxHp,1+8+modifier));assert.equal(r.outcome.healing,r.outcome.hp-1);
  assert.equal(after.actors.pc.slots[1],1);assert.equal(after.actors.pc.resources.magicInitiateHealingWord.current,1);assert(after.combat.economy.slotSpent);assert.deepEqual(cli('resume'),r.view);
 }
 // Pact Magic uses a distinct, explicit source and the chosen feat ability.
 writeFileSync(path,fixture);
 const pact=preview(v,intent('feat-pact'));assert.deepEqual(pact.rollRequest,{requestId:pact.requestId,kind:'healing',spell:'healing-word',source:'feat-pact',level:1,diceCount:2,diceSides:4,modifier:3});
 reject('commit',{requestId:pact.requestId,authorization:'player-intent',playerDice:{healing:[2,3],total:100}},/requested healing dice/);
 const pr=commit(pact,{healing:[2,3]});
 assert.deepEqual(pr.outcome,{spell:'healing-word',source:'feat-pact',roller:'player',level:1,healingDice:[2,3],modifier:3,healing:8,hp:9,target:'pc'});
 assert.deepEqual(pr.view.sheet.pactMagic,{current:0,max:1,slotLevel:1});assert.match(formatCharacterSheet(pr.view.sheet),/Pact Magic:\*\* L1 0\/1/);
 assert.deepEqual(pr.view.sheet.magicInitiateHealingWord,{current:1,max:1});
 after=JSON.parse(raw());assert.equal(after.combat.economy.bonus,false);assert.equal(after.combat.economy.action,true);assert(after.combat.economy.slotSpent);assert.deepEqual(after.actors.pc.slots,{});
 assert.deepEqual(cli('resume'),pr.view);reject('commit',{requestId:pact.requestId,authorization:'player-intent',playerDice:{healing:[2,3]}},/already been applied/);
 edit(s=>{s.combat.economy.bonus=true;s.combat.economy.slotSpent=false});
 reject('preview',{revision:pr.revision,intent:intent('feat-pact')},/Pact Magic slot unavailable/);
 writeFileSync(path,fixture);edit(s=>s.combat.economy.slotSpent=true);reject('preview',{revision:v.revision,intent:intent('feat-pact')},/Pact Magic slot unavailable/);
 writeFileSync(path,fixture);edit(s=>{delete s.actors.pc.resources.pactMagic});assert.equal(cli('resume').sheet.pactMagic,undefined);reject('preview',{revision:v.revision,intent:intent('feat-pact')},/Pact Magic slot unavailable/);
 writeFileSync(path,fixture);edit(s=>{s.actors.pc.resources.pactMagic.current=2});reject('preview',{revision:v.revision,intent:intent('feat-pact')},/invalid reviewed Pact Magic tracker/);
 writeFileSync(path,fixture);edit(s=>{s.combat.economy.slotSpent=true});assert.equal(commit(preview(v,intent()),{healing:[1,1]}).outcome.healing,5);
 writeFileSync(path,fixture);edit(s=>{delete s.actors.pc.resources.magicInitiateHealingWord});reject('preview',{revision:v.revision,intent:intent()},/feat free use unavailable/);
 writeFileSync(path,fixture);edit(s=>{s.actors.pc.conditions.push('blinded')});reject('preview',{revision:v.revision,intent:intent()},/able to see/);
 // Existing rest commands: short rest cannot restore the feat; reviewed long rest can.
 let calls=0;const e=engine(()=>{calls++;return .99;});
 let s=JSON.parse(fixture),cmd={type:'playerHealingWord',id:'healing-direct',expectedRevision:s.revision,actor:'pc',source:'feat-free',level:1,rollMode:'player',playerApproved:true,target:'pc',playerDice:{healing:[1,4]}};
 assert.equal(e.resolve(s,cmd).details.healing,8);assert.equal(calls,0);
 s= e.resolve(s,cmd).state;s.combat=null;
 let short=e.resolve(s,{type:'shortRest',id:'short',expectedRevision:s.revision,actor:'pc',dice:0}).state;
 assert.equal(short.actors.pc.resources.magicInitiateHealingWord.current,0);
 const long=e.resolve(short,{type:'longRest',id:'long',expectedRevision:short.revision,actor:'pc',dmApproved:true}).state;
 assert.equal(long.actors.pc.resources.magicInitiateHealingWord.current,1);
 // Separate restoration: Pact slots recharge on either rest; free feat only
 // on long rest. Legacy manual tracking is never silently filled.
 let spent=JSON.parse(fixture);spent.actors.pc.resources.magicInitiateHealingWord.current=0;
 spent=e.resolve(spent,{...cmd,id:'pact-direct',source:'feat-pact'}).state;
 assert.equal(spent.actors.pc.resources.pactMagic.current,0);spent.combat=null;
 const rested=e.resolve(spent,{type:'shortRest',id:'pact-short',expectedRevision:spent.revision,actor:'pc',dice:0}).state;
 assert.equal(rested.actors.pc.resources.pactMagic.current,1);assert.equal(rested.actors.pc.resources.magicInitiateHealingWord.current,0);
 const both=e.resolve(spent,{type:'longRest',id:'pact-long',expectedRevision:spent.revision,actor:'pc',dmApproved:true}).state;
 assert.equal(both.actors.pc.resources.pactMagic.current,1);assert.equal(both.actors.pc.resources.magicInitiateHealingWord.current,1);
 let legacy=JSON.parse(fixture);delete legacy.actors.pc.resources.pactMagic;legacy.combat=null;
 const manual=e.resolve(legacy,{type:'shortRest',id:'manual-short',expectedRevision:legacy.revision,actor:'pc',dice:0}).state;assert.equal(manual.actors.pc.resources.pactMagic,undefined);
 const approved=e.resolve(legacy,{type:'shortRest',id:'approved-short',expectedRevision:legacy.revision,actor:'pc',dice:0,dmApproved:true}).state;assert.deepEqual(approved.actors.pc.resources.pactMagic,{current:1,max:1,slotLevel:1});
 assert.deepEqual(e.resolve(legacy,{type:'longRest',id:'approved-long',expectedRevision:legacy.revision,actor:'pc',dmApproved:true}).state.actors.pc.resources.pactMagic,{current:1,max:1,slotLevel:1});

 // An actual chat short-rest receipt advances exactly one hour and only
 // restores the reviewed short-rest resources, with no RNG until commit.
 writeFileSync(path,JSON.stringify(spent));
 const rv=cli('resume'),rest={kind:'short-rest',dmReviewed:true,hitDice:1};
 reject('preview',{revision:rv.revision,intent:{...rest,dmReviewed:false}},/DM-reviewed/);
 reject('preview',{revision:rv.revision,intent:{...rest,actor:'sentinel'}},/not controlled/);
 for(const hitDice of [undefined,-1,0.5,2])reject('preview',{revision:rv.revision,intent:{...rest,hitDice}},/available Hit Dice/);
 edit(s=>{s.clock={day:2,minute:1420};s.actors.pc.hp=1;
  s.actors.pc.mageArmor={baseAc:s.actors.pc.ac,expiresMinute:2*1440+1421};
  s.actors.pc.ac=13+s.actors.pc.ability.dex;});
 const beforeRest=raw(),restPreview=preview(rv,rest);
 assert.equal(raw(),beforeRest);assert.deepEqual(restPreview.rest,{minutes:60,hitDice:1,hitDie:8});assert.equal(restPreview.needsApproval,true);assert.equal(restPreview.rollRequest,undefined);
 const receipt={requestId:restPreview.requestId};
 reject('commit',{...receipt,authorization:'player-intent'},/explicitly approve/);
 reject('commit',{...receipt,authorization:'approved',playerDice:{healing:[8]}},/Unexpected dice/);
 const restedResult=commit(restPreview,undefined,'approved'),restedSave=JSON.parse(raw());
 assert.deepEqual(restedResult.outcome,{minutes:60,hitDice:[8],healing:10,hp:11,hitDiceRemaining:0});
 assert.deepEqual(restedResult.view.clock,{day:3,minute:40});
 assert.deepEqual(restedResult.view.sheet.pactMagic,{current:1,max:1,slotLevel:1});
 assert.equal(restedResult.view.sheet.magicInitiateHealingWord.current,0);
 assert.equal(restedSave.actors.pc.mageArmor,undefined);assert.equal(restedSave.actors.pc.ac,spent.actors.pc.ac);
 assert.deepEqual(restedSave.actors.sentinel,spent.actors.sentinel);
 assert.deepEqual(cli('resume'),restedResult.view);
 reject('commit',{...receipt,authorization:'approved'},/already been applied/);
 const zero=commit(preview(restedResult.view,{...rest,hitDice:0}),undefined,'approved');
 assert.deepEqual(zero.outcome,{minutes:60,hitDice:[],healing:0,hp:11,hitDiceRemaining:0});
 // Reviewed eight-hour long rest through the real CLI. Advance the
 // fictional clock to just before and then exactly at the cooldown boundary.
 const lr={kind:'long-rest',dmReviewed:true};
 writeFileSync(path,JSON.stringify(spent));
 edit(s=>{s.clock={day:2,minute:1200};const a=s.actors.pc;a.hp=2;a.hitDice=0;a.tempHp=4;});
 const beforeLong=cli('resume');
 reject('preview',{revision:beforeLong.revision,intent:{...lr,dmReviewed:false}},/needs DM review/);
 const lp=preview(beforeLong,lr);
 assert.deepEqual(lp.rest,{minutes:480});assert.equal(lp.needsApproval,true);assert.equal(lp.rollRequest,undefined);
 reject('commit',{requestId:lp.requestId,authorization:'player-intent'},/explicitly approve/);
 reject('commit',{requestId:lp.requestId,authorization:'approved',playerDice:{hitDice:[1]}},/Unexpected dice/);
 const done=commit(lp,undefined,'approved');
 assert.deepEqual(done.view.clock,{day:3,minute:240});
 assert.equal(done.outcome.hp,spent.actors.pc.maxHp);assert.equal(done.outcome.healing,spent.actors.pc.maxHp-2);assert.equal(done.outcome.hitDiceRemaining,1);
 const afterLong=JSON.parse(raw());assert.equal(afterLong.actors.pc.tempHp,0);assert.equal(afterLong.actors.pc.resources.pactMagic.current,1);assert.equal(afterLong.actors.pc.resources.magicInitiateHealingWord.current,1);
 assert.deepEqual(afterLong.actors.sentinel,spent.actors.sentinel);assert.deepEqual(cli('resume'),done.view);
 reject('commit',{requestId:lp.requestId,authorization:'approved'},/already been applied/);
 reject('preview',{revision:done.revision,intent:lr},/16 hours/);
 edit(s=>{s.clock.minute=1199;});
 reject('preview',{revision:done.revision,intent:lr},/16 hours/);
 edit(s=>{s.clock.minute=1200;});
 const next=commit(preview(done.view,lr),undefined,'approved');
 assert.deepEqual(next.view.clock,{day:4,minute:240});
 writeFileSync(path,fixture);
 reject('preview',{revision:v.revision,intent:lr},/outside combat/);
 writeFileSync(path,fixture);
 reject('preview',{revision:v.revision,intent:rest},/outside combat/);
 writeFileSync(path,JSON.stringify(spent));
 edit(s=>{s.actors.pc.hp=0;s.actors.pc.death.stable=true});
 reject('preview',{revision:rv.revision,intent:rest},/conscious living/);

 // Reach and cover validation with a living party member (including revival at zero HP).
 s=JSON.parse(fixture);s.maps.waypost.width=s.map.width=21;
 const ally=structuredClone(s.actors.pc);Object.assign(ally,{id:'ally',name:'Ally Fixture',control:'companion',pos:{x:15,y:5},hp:0,death:{success:1,failure:1,dead:false,stable:false},conditions:['prone']});delete ally.resources;delete ally.characterPlan;delete ally.characterFinalized;s.actors.ally=ally;
 cmd={...cmd,target:'ally'};
 assert.equal(e.resolve(s,cmd).state.actors.ally.hp,8);
 s.actors.ally.pos.x=16;assert.throws(()=>e.resolve(s,cmd),/within 60 feet/);
 s.actors.ally.pos.x=15;
 const exploreAlly=structuredClone(s);exploreAlly.combat=null;
 const revived=e.resolve(exploreAlly,cmd).state;
 assert.equal(revived.actors.ally.hp,8);assert.equal(revived.actors.ally.death.success,0);assert.equal(revived.actors.ally.death.failure,0);assert.equal(revived.combat,null);
 assert.equal(revived.actors.pc.resources.magicInitiateHealingWord.current,0);
 const distant=structuredClone(exploreAlly);distant.actors.ally.pos.x=16;assert.throws(()=>e.resolve(distant,cmd),/within 60 feet/);
 const stunned=structuredClone(exploreAlly);stunned.actors.pc.conditions.push('stunned');assert.throws(()=>e.resolve(stunned,cmd),/capable player caster/);
 s.map.walls.push({x:10,y:5});s.maps.waypost.walls.push({x:10,y:5});assert.throws(()=>e.resolve(s,cmd),/within 60 feet/);
 s.combat=null;assert.throws(()=>e.resolve(s,cmd),/within 60 feet/);
}finally{rmSync(dir,{recursive:true,force:true})}
console.log('Fictional CLI reviewed exploration and combat Healing Word: feat-free vs explicit ordinary/Pact slots, selected CHA vs class ability, bonus action, raw healing, no double spend/forgery/replay, range and cover, explicit one-hour short and eight-hour long rests, cooldown, recovery and cold resume passed.');
