// Local playtest extension, not part of the CC-BY SRD origin catalogue.
// 2024 Player's Handbook, Aasimar; public overview:
// https://www.dndbeyond.com/posts/1783-the-10-species-in-the-2024-players-handbook
// Structured mechanics only. Healing and vision are handled by the DM.
export const playtestSpecies = {
  aasimar: {
    label:'Aasimar', creatureType:'humanoid', speed:30, sizes:['small','medium'],
    darkvision:60, resistances:['necrotic','radiant'],
    features:['celestial-resistance','darkvision','healing-hands','light-bearer'],
    spells:[{id:'light',level:0,castingAbility:'cha'}],
    automation:'manual-partial',
    manual:['Darkvision 60 ft; adjudicate lighting manually.',
      'Healing Hands: 2d4 HP at level one, once per long rest; track manually.',
      'Light cantrip uses Charisma; adjudicate lighting manually.',
      'Celestial Revelation begins at level 3, not at character creation.']
  }
};
export const playtestBackgrounds = {
  'custom-origin': {
    label:'Custom Origin', boosts:['str','dex','con','int','wis','cha'],
    skills:[], tools:[],
    gold:50, packages:{b:{gold:50,items:{}}}
  }
};
