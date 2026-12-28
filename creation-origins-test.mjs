import assert from 'node:assert/strict';
import { originEquipment } from './data/creation/origin-equipment.mjs';
import { species, backgrounds, feats, standardLanguages, gamingSets, originTools, originSkills, originSource } from './data/creation/origins.mjs';
assert.equal(originSource.version,'5.2.1');
assert.deepEqual(Object.keys(species),['dragonborn','dwarf','elf','gnome','goliath','halfling','human','orc','tiefling']);
assert.deepEqual(Object.keys(backgrounds),['acolyte','criminal','sage','soldier']);
assert.deepEqual(Object.keys(feats),['alert','magic-initiate','savage-attacker','skilled']);
for (const data of Object.values(species)) {
  assert.equal(data.automation,'not-assessed');
  assert.equal(data.creatureType,'humanoid');
  for (const [key,rows] of Object.entries(data.variants ?? {})) assert.deepEqual(data.choices[key].options,Object.keys(rows));
}
assert.equal(new Set(originTools).size,37);
assert.equal(originSkills.length,18);
assert.equal(standardLanguages.length,9);
assert.equal(standardLanguages.includes('common'),false);
assert.deepEqual(species.human.choices.feat.options,Object.keys(feats));
assert.equal(species.dwarf.maximumHitPointBonusPerLevel,1);
assert.equal(species.elf.variants.lineage['wood-elf'].speed,35);
assert.equal(species.elf.variants.lineage.drow.darkvision,120);
assert.equal(species.orc.darkvision,120);
assert.equal(species.gnome.variants.lineage.forest.spells[1].freeCast.uses,'proficiency-bonus');
assert.deepEqual(species.dragonborn.variants.ancestry.green.resistances,['poison']);
assert.deepEqual(species.tiefling.variants.legacy.chthonic.resistances,['necrotic']);
for (const b of Object.values(backgrounds)) {
  assert.equal(new Set(b.boosts).size,3);
  assert.equal(b.skills.length,2);
  assert.ok(b.skills.every(x=>originSkills.includes(x)));
  assert.ok(b.tools.every(x=>originTools.includes(x)));
  assert.ok(feats[b.feat]);
  assert.deepEqual(b.packages.b,{gold:50,items:{}});
}
assert.deepEqual(backgrounds.soldier.choices.tool.options,gamingSets);
assert.equal(backgrounds.soldier.packageItemFrom.a,'tool');
assert.equal(backgrounds.soldier.packages.a.items.arrows,20);
assert.equal(backgrounds.acolyte.featFixed.spellList,'cleric');
assert.equal(backgrounds.sage.featFixed.spellList,'wizard');
assert.equal(feats['magic-initiate'].choices.cantrips.count,2);
assert.equal(feats['magic-initiate'].choices.spell.spellListFrom,'spellList');
assert.equal(feats['magic-initiate'].distinctBy,'spellList');
assert.equal(feats.skilled.choices.proficiencies.count,3);
const equipment = new Map(originEquipment.map(x=>[x.id,x]));
assert.equal(equipment.size,originEquipment.length);
assert.ok(originTools.every(x=>equipment.get(x)?.type==='tool'));
assert.equal(equipment.get('arrows').bundleSize,20);
assert.equal(equipment.get('arrows').copper,100);
assert.equal(equipment.get('dice-set').copper,10);
console.log('SRD 5.2.1 origin catalogue passed (9 species, 4 backgrounds, 4 origin feats).');

