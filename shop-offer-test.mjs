import assert from 'node:assert/strict';
import {engine} from './engine.mjs';
import {waypostDemo} from './web/waypost-demo.mjs';
import {srdStep,buildSRDCharacter} from './srd-character.mjs';
const s=waypostDemo(engine(()=>.5));s.srdCreation={step:'identity'};
const step=(k,v)=>s.srdCreation=srdStep(s,k,v);
step('identity',{name:'Negotiation fixture',class:'warlock',species:'dwarf',background:'custom-origin',eligibleAbilities:['cha','con','wis'],originFeat:'alert'});
step('scores',{method:'standard',scores:{str:8,dex:14,con:13,int:10,wis:12,cha:15},boosts:{cha:2,con:1}});
step('training',{size:'medium',skills:['arcana','history'],backgroundSkills:['medicine','survival'],languages:['dwarvish','giant'],features:{class:{invocation:'armor-of-shadows'},background:{tool:'herbalism-kit'},feats:{alert:{}}}});
const purchases=[{id:'quarterstaff',qty:1},{id:'backpack',qty:1},{id:'rope',qty:1}];
const q={merchant:'Fixture market',reason:'Reviewed persuasion bargain',subtotalCopper:320,totalCopper:260,dmApproved:true,items:purchases};
const gear={classPackage:'cash',backgroundPackage:'b',weapon:'quarterstaff',purchases,reviewedOffer:q};
assert.throws(()=>srdStep(s,'gear',{...gear,reviewedOffer:{...q,dmApproved:false}}),/approved exact/);
assert.throws(()=>srdStep(s,'gear',{...gear,reviewedOffer:{...q,totalCopper:1}}),/discount limit/);
assert.throws(()=>srdStep(s,'gear',{...gear,purchases:purchases.slice(1)}),/exact private cart/);
assert.throws(()=>srdStep(s,'gear',{...gear,reviewedOffer:{...q,subtotalCopper:310}}),/match the catalogue/);
step('gear',gear);
step('spells',{cantrips:['eldritch-blast','minor-illusion'],prepared:['charm-person','expeditious-retreat']});
const pc=buildSRDCharacter(s.srdCreation);
assert.equal(pc.gold,147);assert.equal(pc.inventory.length,3);assert.equal(pc.characterPlan.reviewedOffer.totalCopper,260);
console.log('Reviewed private shop discount: exact-cart, budget, approval, and final gold validated.');

// Additional items outside the quote are charged at full catalogue price.
step('gear',{...gear,purchases:[...purchases,{id:'potion-of-healing',qty:1}]});
step('spells',{cantrips:['eldritch-blast','minor-illusion'],prepared:['charm-person','expeditious-retreat']});
const plusPotion=buildSRDCharacter(s.srdCreation);
assert.equal(plusPotion.gold,97);assert.equal(plusPotion.inventory.length,4);assert.equal(plusPotion.characterPlan.reviewedOffer.items.length,3);
console.log('Additional unquoted potion charged at full price.');
