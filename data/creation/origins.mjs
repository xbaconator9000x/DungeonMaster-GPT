// This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
// Adapted to structured level-one creation data; trait/feat IDs do not imply their effects are automated.
export const originSource = Object.freeze({
  version: '5.2.1', publisher: 'Wizards of the Coast LLC',
  url: 'https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf',
  license: 'CC-BY-4.0', pages: {languages: 20, origins: [83, 86], feats: 87, tools: [93, 94]},
  automation: 'not-assessed'
});
export const standardLanguages = [
  'common-sign-language','draconic','dwarvish','elvish','giant','gnomish','goblin','halfling','orc'
];
export const originSkills = [
  'acrobatics','animal-handling','arcana','athletics','deception','history','insight','intimidation',
  'investigation','medicine','nature','perception','performance','persuasion','religion','sleight-of-hand','stealth','survival'
];
export const gamingSets = ['dice-set','dragonchess-set','playing-card-set','three-dragon-ante-set'];
export const musicalInstruments = ['bagpipes','drum','dulcimer','flute','horn','lute','lyre','pan-flute','shawm','viol'];
export const artisanTools = [
  'alchemists-supplies','brewers-supplies','calligraphers-supplies','carpenters-tools','cartographers-tools',
  'cobblers-tools','cooks-utensils','glassblowers-tools','jewelers-tools','leatherworkers-tools','masons-tools',
  'painters-supplies','potters-tools','smiths-tools','tinkers-tools','weavers-tools','woodcarvers-tools'
];
export const originTools = [
  ...artisanTools,...gamingSets,...musicalInstruments,
  'disguise-kit','forgery-kit','herbalism-kit','navigators-tools','poisoners-kit','thieves-tools'
];
const castingAbilities=['int','wis','cha'];
const skillPick=(options=originSkills)=>({count:1,options});
const pick=(options)=>({count:1,options});
export const feats = {
  alert: {
    label:'Alert',category:'origin',repeatable:false,automation:'not-assessed',
    features:['initiative-proficiency','initiative-swap']
  },
  'magic-initiate': {
    label:'Magic Initiate',category:'origin',repeatable:true,distinctBy:'spellList',automation:'not-assessed',
    features:['magic-initiate-cantrips','magic-initiate-prepared-spell','magic-initiate-free-cast'],
    choices: {
      spellList:pick(['cleric','druid','wizard']),castingAbility:pick(castingAbilities),
      cantrips:{count:2,spellLevel:0,spellListFrom:'spellList'},
      spell:{count:1,spellLevel:1,spellListFrom:'spellList'}
    },
    freeCast:{uses:1,recharge:'long-rest',spellFrom:'spell'}
  },
  'savage-attacker': {
    label:'Savage Attacker',category:'origin',repeatable:false,automation:'not-assessed',
    features:['savage-attacker']
  },
  skilled: {
    label:'Skilled',category:'origin',repeatable:true,automation:'not-assessed',
    features:['skilled-training'],
    choices:{proficiencies:{count:3,options:[...originSkills,...originTools],skills:originSkills,tools:originTools}}
  }
};
const medium=['medium'],small=['small'],both=['small','medium'];
const speciesRow=(label,speed,sizes,features,rest={})=>({label,creatureType:'humanoid',speed,sizes,features,automation:'not-assessed',...rest});
const dragonTypes={
  black:'acid',blue:'lightning',brass:'fire',bronze:'lightning',copper:'acid',
  gold:'fire',green:'poison',red:'fire',silver:'cold',white:'cold'
};
export const species = {
  dragonborn:speciesRow('Dragonborn',30,medium,['draconic-ancestry','breath-weapon','damage-resistance','darkvision'],{
    darkvision:60,choices:{ancestry:pick(Object.keys(dragonTypes))},
    variants:{ancestry:Object.fromEntries(Object.entries(dragonTypes).map(([id,damage])=>[id,{breathDamageType:damage,resistances:[damage]}]))}
  }),
  dwarf:speciesRow('Dwarf',30,medium,['darkvision','dwarven-resilience','dwarven-toughness','stonecunning'],{
    darkvision:120,resistances:['poison'],maximumHitPointBonusPerLevel:1
  }),
  elf:speciesRow('Elf',30,medium,['darkvision','elven-lineage','fey-ancestry','keen-senses','trance'],{
    darkvision:60,
    choices:{lineage:pick(['drow','high-elf','wood-elf']),castingAbility:pick(castingAbilities),skill:skillPick(['insight','perception','survival'])},
    variants:{lineage:{
      drow:{darkvision:120,spells:[{id:'dancing-lights',level:0}]},
      'high-elf':{spells:[{id:'prestidigitation',level:0,replaceAfter:'long-rest',replacementList:'wizard'}]},
      'wood-elf':{speed:35,spells:[{id:'druidcraft',level:0}]}
    }}
  }),
  gnome:speciesRow('Gnome',30,small,['darkvision','gnomish-cunning','gnomish-lineage'],{
    darkvision:60,
    choices:{lineage:pick(['forest','rock']),castingAbility:pick(castingAbilities)},
    variants:{lineage:{
      forest:{spells:[{id:'minor-illusion',level:0},{id:'speak-with-animals',level:1,prepared:true,freeCast:{uses:'proficiency-bonus',recharge:'long-rest'}}]},
      rock:{features:['clockwork-device'],spells:[{id:'mending',level:0},{id:'prestidigitation',level:0}]}
    }}
  }),
  goliath:speciesRow('Goliath',35,medium,['giant-ancestry','powerful-build'],{
    choices:{ancestry:pick(['cloud','fire','frost','hill','stone','storm'])},
    variants:{ancestry:{
      cloud:{features:['clouds-jaunt']},fire:{features:['fires-burn']},frost:{features:['frosts-chill']},
      hill:{features:['hills-tumble']},stone:{features:['stones-endurance']},storm:{features:['storms-thunder']}
    }}
  }),
  halfling:speciesRow('Halfling',30,small,['brave','halfling-nimbleness','luck','naturally-stealthy']),
  human:speciesRow('Human',30,both,['resourceful','skillful','versatile'],{
    choices:{skill:skillPick(),feat:pick(Object.keys(feats))}
  }),
  orc:speciesRow('Orc',30,medium,['adrenaline-rush','darkvision','relentless-endurance'],{darkvision:120}),
  tiefling:speciesRow('Tiefling',30,both,['darkvision','fiendish-legacy','otherworldly-presence'],{
    darkvision:60,spells:[{id:'thaumaturgy',level:0}],
    choices:{legacy:pick(['abyssal','chthonic','infernal']),castingAbility:pick(castingAbilities)},
    variants:{legacy:{
      abyssal:{resistances:['poison'],spells:[{id:'poison-spray',level:0}]},
      chthonic:{resistances:['necrotic'],spells:[{id:'chill-touch',level:0}]},
      infernal:{resistances:['fire'],spells:[{id:'fire-bolt',level:0}]}
    }}
  })
};
const bg=(label,boosts,skills,tools,feat,gold,items,rest={})=>({
  label,boosts,skills,tools,feat,gold:50,packages:{a:{gold,items},b:{gold:50,items:{}}},...rest
});
export const backgrounds = {
  acolyte:bg('Acolyte',['int','wis','cha'],['insight','religion'],['calligraphers-supplies'],'magic-initiate',8,{
    'calligraphers-supplies':1,book:1,'holy-symbol':1,parchment:10,robe:1
  },{featFixed:{spellList:'cleric'},equipmentNotes:{book:'Prayers'}}),
  criminal:bg('Criminal',['dex','con','int'],['sleight-of-hand','stealth'],['thieves-tools'],'alert',16,{
    dagger:2,'thieves-tools':1,crowbar:1,pouch:2,'clothes-travelers':1
  }),
  sage:bg('Sage',['con','int','wis'],['arcana','history'],['calligraphers-supplies'],'magic-initiate',8,{
    quarterstaff:1,'calligraphers-supplies':1,book:1,parchment:8,robe:1
  },{featFixed:{spellList:'wizard'},equipmentNotes:{book:'History'}}),
  soldier:bg('Soldier',['str','dex','con'],['athletics','intimidation'],[],'savage-attacker',14,{
    spear:1,shortbow:1,arrows:20,'healers-kit':1,quiver:1,'clothes-travelers':1
  },{choices:{tool:pick(gamingSets)},packageItemFrom:{a:'tool'}})
};

