import assert from 'node:assert/strict';
import { engine } from './engine.mjs';
import { classes } from './data/creation/classes.mjs';
import { species, backgrounds } from './data/creation/origins.mjs';
import { levelOneSpells } from './data/creation/catalogue.mjs';
import { srdStep, srdCreationProjection, buildSRDCharacter } from './srd-character.mjs';
import { waypostDemo } from './web/waypost-demo.mjs';
const e=engine(()=>0.99);
const names=['barbarian','bard','cleric','druid','fighter','monk','paladin','ranger','rogue','sorcerer','warlock','wizard'];
assert.deepEqual(Object.keys(classes),names);
assert.equal(Object.keys(species).length,9);
assert.equal(Object.keys(backgrounds).length,4);
const standard={str:12,dex:14,con:13,int:15,wis:10,cha:8};
const choice={
 barbarian:{masteries:['greataxe','handaxe']},bard:{toolProficiencies:['lute','drum','flute']},
 cleric:{divineOrder:'protector'},druid:{primalOrder:'magician'},
 fighter:{fightingStyle:'defense',masteries:['longsword','greatsword','mace']},
 monk:{toolProficiencies:'calligraphers-supplies'},paladin:{masteries:['longsword','javelin']},
 ranger:{masteries:['longbow','scimitar']},rogue:{expertise:['stealth','perception'],extraLanguage:'orc',masteries:['dagger','shortbow']},
 warlock:{invocation:'pact-of-the-tome'}
};
for(const cls of names){
 const c=classes[cls];let state=waypostDemo(e);state.srdCreation={step:'identity'};
 const apply=(step,value)=>{state.srdCreation=srdStep(state,step,value);};
 apply('identity',{name:'Reviewed '+cls,class:cls,species:'dwarf',background:'criminal'});
 apply('scores',{method:'standard',scores:standard,boosts:{dex:1,con:2}});
 const options=c.skills.options.filter(id=>!backgrounds.criminal.skills.includes(id));
 const trained=options.slice(0,c.skills.count);
 if(cls==='rogue'&&!trained.includes('perception'))trained[trained.length-1]='perception';
 apply('training',{size:'medium',skills:trained,languages:['elvish','gnomish'],features:{class:choice[cls]??{}}});
 assert.throws(()=>apply('gear',{classPackage:'cash',backgroundPackage:'cash',purchases:[{id:'plate-armor',qty:1}]}),/exceed/);
 apply('gear',{classPackage:'cash',backgroundPackage:'cash',purchases:[{id:'dagger',qty:1},{id:'arrows',qty:2}],weapon:'dagger'});
 assert.equal(state.srdCreation.gear.inventory.find(i=>i.id==='arrows').quantity,40);
 if(c.casting){
  const opts=srdCreationProjection(state).options;
  assert.equal(opts.cantripCount,(c.casting.cantrips??0)+(cls==='druid'?1:0));
  const rankOne=opts.rankOne.filter(s=>!c.casting.alwaysPrepared?.includes(s.id)).map(s=>s.id);
  const spellbook=rankOne.slice(0,opts.bookCount);
  const cantrips=opts.cantrips.slice(0,opts.cantripCount).map(x=>x.id);
  const prepared=rankOne.slice(0,opts.preparedCount);
  if(spellbook.length)assert.throws(()=>apply('spells',{cantrips,spellbook,prepared:[...prepared.slice(1),rankOne.at(-1)]}),/allowed prepared spells/);
  apply('spells',{cantrips,spellbook,prepared});
 }
 const pc=buildSRDCharacter(state.srdCreation);
 assert.equal(pc.class,cls);assert.equal(pc.hp,c.hitDie+3);assert.equal(pc.ac,cls==='barbarian'?14:12);
 if(cls==='barbarian'){
  assert(pc.characterPlan.features.includes('barbarian-unarmored-defense'));
  assert(!pc.characterPlan.manual.includes('barbarian-unarmored-defense effect'));
  assert(pc.characterPlan.manual.includes('rage effect'));
 }
 assert.equal(pc.initiativeModifier,4);assert.deepEqual(pc.resistances,['poison']);
 if(cls==='warlock'){assert.deepEqual(pc.slots,{});assert.equal(pc.characterPlan.pactSlots,1);assert.deepEqual(pc.spells,['eldritch-blast']);}
 if(c.casting&&cls!=='warlock')assert.equal(pc.slots[1],c.casting.slots[1]);
 const result=e.resolve(state,{id:'finalize-srd-'+cls,type:'finalizeSRDCharacter',expectedRevision:state.revision,playerApproved:true});
 assert.equal(result.state.actors.pc.id,'pc');assert.equal(result.state.actors.pc.class,cls);
 const gearCmd=(st,id,value)=>e.resolve(st,{type:'chatGear',id,expectedRevision:st.revision,actor:'pc',slot:'weapon',value,dmReviewed:true,playerApproved:true}).state;
 const unarmed=gearCmd(result.state,'gear-off-'+cls,null);
 assert.equal(unarmed.actors.pc.attack.id,'unarmed');
 const rearmed=gearCmd(unarmed,'gear-on-'+cls,'dagger');
 assert.deepEqual(rearmed.actors.pc.attack,result.state.actors.pc.attack);
 assert.deepEqual(rearmed.actors.pc.inventory,result.state.actors.pc.inventory);
 assert.deepEqual(rearmed.actors.pc.resources,result.state.actors.pc.resources);
 if(cls==='fighter'){
  let promoted=e.resolve(rearmed,{type:'chatProgress',id:'award-reviewed-fighter',expectedRevision:rearmed.revision,actor:'pc',mode:'xp',amount:900,awardId:'fictional-achievement',reason:'Completed fictional challenge',dmApproved:true,playerApproved:true}).state;
  promoted=e.resolve(promoted,{type:'chatLevel',id:'level-reviewed-fighter',expectedRevision:promoted.revision,actor:'pc',hpMethod:'fixed',dmApproved:true,playerApproved:true}).state;
  assert.equal(promoted.actors.pc.level,2);assert.equal(promoted.actors.pc.classes[0].level,2);
  assert.equal(promoted.actors.pc.maxHp,rearmed.actors.pc.maxHp+9);
  assert.equal(promoted.progress.pendingLevels.pc,3);
  assert.equal(gearCmd(promoted,'gear-after-promotion',null).actors.pc.attack.id,'unarmed');
 }

}
assert(levelOneSpells.some(x=>x.id==='find-familiar'&&x.ritual));
console.log('General creator: all twelve tested SRD class profiles finalize a reviewed level-one actor; training, budget, slots and spellbook invariants pass.');

// Extra class-choice proficiency, heavy armor Strength penalty, and shield/two-hand gate.
for(const cls of ['fighter','cleric']){
 let state=waypostDemo(e);state.srdCreation={step:'identity'};
 const apply=(step,value)=>state.srdCreation=srdStep(state,step,value);
 apply('identity',{name:'Reviewed armor tester',class:cls,species:'dwarf',background:'criminal'});
 apply('scores',{method:'standard',scores:standard,boosts:{dex:1,con:2}});
 const c=classes[cls],trained=c.skills.options.filter(id=>!backgrounds.criminal.skills.includes(id)).slice(0,c.skills.count);
 apply('training',{size:'medium',skills:trained,languages:['elvish','gnomish'],features:{class:choice[cls]}});
 apply('gear',{classPackage:'cash',backgroundPackage:'cash',purchases:[{id:'chain-mail',qty:1},{id:'shield',qty:1},{id:'dagger',qty:1},{id:'greatsword',qty:1}],armor:'chain-mail',weapon:'dagger',shield:'shield'});
 if(cls==='cleric'){const opts=srdCreationProjection(state).options;apply('spells',{cantrips:opts.cantrips.slice(0,opts.cantripCount).map(x=>x.id),prepared:opts.rankOne.slice(0,opts.preparedCount).map(x=>x.id)});}
 state=e.resolve(state,{id:'reviewed-'+cls,type:'finalizeSRDCharacter',expectedRevision:state.revision,playerApproved:true}).state;
 const initial=state.actors.pc;assert.equal(initial.speed,20);assert.equal(initial.ac,cls==='fighter'?19:18);
 const cmd=(slot,value)=>({type:'chatGear',id:'gear-'+state.revision,expectedRevision:state.revision,actor:'pc',slot,value,dmReviewed:true,playerApproved:true});
 assert.throws(()=>e.resolve(state,cmd('weapon','greatsword')),/two-handed/);
 state=e.resolve(state,cmd('shield',false)).state;
 state=e.resolve(state,cmd('weapon','greatsword')).state;
 assert.equal(state.actors.pc.attack.sides,6);assert.equal(state.actors.pc.attack.dice,2);
 state=e.resolve(state,cmd('armor',null)).state;
 assert.equal(state.actors.pc.speed,30);assert.equal(state.actors.pc.ac,12);
}
console.log('Reviewed gear across all 12 class profiles, Protector additional training, heavy armor speed and two-handed shield gate PASS');
