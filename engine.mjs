import { srdStep, buildSRDCharacter, reviewedSRDGear } from './srd-character.mjs';
import { equipment, levelOneSpells } from "./data/creation/catalogue.mjs";
import { nextCharacterStep } from './chat-character.mjs';
export const SKILL_ABILITIES=Object.freeze({acrobatics:"dex","animal-handling":"wis",arcana:"int",athletics:"str",deception:"cha",history:"int",insight:"wis",intimidation:"cha",investigation:"int",medicine:"wis",nature:"int",perception:"wis",performance:"cha",persuasion:"cha",religion:"int","sleight-of-hand":"dex",stealth:"dex",survival:"wis"});
// Pure engine: inject RNG for tests; default Math.random for gameplay.
export function engine(random=Math.random){
 function sourceCatalog(){
 return {
  hgtmh1:{title:"Heliana's Guide to Monster Hunting: Part 1",kind:"third-party",access:"reference",scope:["monster hunts","harvesting","crafting"],url:"https://www.dndbeyond.com/sources/dnd/hgtmh1"},
  hgtmh2:{title:"Heliana's Guide to Monster Hunting: Part 2",kind:"third-party",access:"reference",scope:["monster hunts","species","items","crafting"],url:"https://www.dndbeyond.com/sources/dnd/hgtmh2"},
  egtw:{"title":"Explorer's Guide to Wildemount","year":2020,"kind":"setting","publisher":"Wizards of the Coast","access":"reference","scope":["Exandria","subclasses","dunamancy","backgrounds","monsters","items","starter adventures"],"url":"https://www.dndbeyond.com/sources/dnd/egtw"},
  tcsr:{"title":"Tal'Dorei Campaign Setting Reborn","year":2022,"kind":"third-party","publisher":"Darrington Press","access":"reference","scope":["Exandria","subclasses","hemocraft","feats","backgrounds","items","monsters"],"url":"https://www.dndbeyond.com/sources/dnd/tcsr"},
  cotn:{"title":"Critical Role: Call of the Netherdeep","year":2022,"kind":"adventure","publisher":"Wizards of the Coast","access":"reference","scope":["Exandria","adventure","rivals","monsters","items"],"url":"https://www.dndbeyond.com/sources/dnd/cotn"},
  crbh:{"title":"Critical Role: Blood Hunter","year":2020,"kind":"third-party","publisher":"Matthew Mercer","access":"reference","scope":["class","subclasses","hemocraft"],"url":"https://www.dndbeyond.com/classes/357975-blood-hunter"},
  srd:{title:"System Reference Document 5.2.1",year:2025,kind:"core",access:"cc-by",scope:["core rules","classes","spells","monsters","items"],url:"https://www.dndbeyond.com/srd"},
  phb24:{title:"Player's Handbook (2024)",year:2024,kind:"core",access:"reference",scope:["player options","spells","equipment"]},
  dmg24:{title:"Dungeon Master's Guide (2024)",year:2024,kind:"core",access:"reference",scope:["DM rules","magic items","bastions","campaigns"]},
  mm25:{title:"Monster Manual (2025)",year:2025,kind:"core",access:"reference",scope:["monsters","encounters"]},
  xge:{title:"Xanathar's Guide to Everything",year:2017,kind:"legacy",access:"reference",scope:["subclasses","spells","downtime","tools"]},
  tce:{title:"Tasha's Cauldron of Everything",year:2020,kind:"legacy",access:"reference",scope:["subclasses","artificer","feats","spells","patrons","sidekicks"]},
  mpmm:{title:"Mordenkainen Presents: Monsters of the Multiverse",year:2022,kind:"legacy",access:"reference",scope:["species","monsters"]},
  ftd:{title:"Fizban's Treasury of Dragons",year:2021,kind:"legacy",access:"reference",scope:["dragons","subclasses","spells","items"]},
  vrgr:{title:"Van Richten's Guide to Ravenloft",year:2021,kind:"setting",access:"reference",scope:["horror","lineages","dark gifts"]},
  eberron:{title:"Eberron: Rising from the Last War",year:2019,kind:"setting",access:"reference",scope:["artificer","species","patrons","setting"]},
  bmt:{title:"The Book of Many Things",year:2023,kind:"legacy",access:"reference",scope:["feats","items","encounters"]},
  planescape:{title:"Planescape: Adventures in the Multiverse",year:2023,kind:"setting",access:"reference",scope:["backgrounds","feats","planes","monsters"]},
  dragonlance:{title:"Dragonlance: Shadow of the Dragon Queen",year:2022,kind:"setting",access:"reference",scope:["backgrounds","feats","setting"]},
  bigby:{title:"Bigby Presents: Glory of the Giants",year:2023,kind:"legacy",access:"reference",scope:["subclasses","feats","giants","items"]},
  ggr:{title:"Guildmasters' Guide to Ravnica",year:2018,kind:"setting",access:"reference",scope:["species","guilds","backgrounds"]},
  theros:{title:"Mythic Odysseys of Theros",year:2020,kind:"setting",access:"reference",scope:["species","piety","monsters"]},
  strixhaven:{title:"Strixhaven: A Curriculum of Chaos",year:2021,kind:"setting",access:"reference",scope:["backgrounds","feats","spells"]},
  frhof:{title:"Forgotten Realms: Heroes of Faerûn",year:2025,kind:"revised",access:"reference",scope:["subclasses","backgrounds","feats","spells"]},
  frad:{title:"Forgotten Realms: Adventures in Faerûn",year:2025,kind:"setting",access:"reference",scope:["setting","adventures","DM resources"]},
  efoa:{title:"Eberron: Forge of the Artificer",year:2025,kind:"revised",access:"reference",scope:["artificer","subclasses","species","setting"]},
  rthw:{title:"Ravenloft: The Horrors Within",year:2026,kind:"revised",access:"reference",scope:["subclasses","species","dark gifts","horror","monsters"],url:"https://www.dndbeyond.com/sources/dnd/rthw"},
  au:{title:"Arcana Unleashed",year:2026,kind:"revised",access:"reference",scope:["subclasses","spells","feats","backgrounds","factions","patrons","items"],url:"https://www.dndbeyond.com/sources/dnd/au"}
 };
}

 function homebrewPacks(){
  const root="https://dnd2024.wikidot.com/";
  const entries=[["class:artificer","Artificer","efoa","artificer:main"],["subclass:artificer:alchemist","Alchemist","efoa","artificer:alchemist"],["subclass:artificer:armorer","Armorer","efoa","artificer:armorer"],["subclass:artificer:artillerist","Artillerist","efoa","artificer:artillerist"],["subclass:artificer:battle-smith","Battle Smith","efoa","artificer:battle-smith"],["subclass:artificer:cartographer","Cartographer","efoa","artificer:cartographer"],["subclass:artificer:reanimator","Reanimator","rthw","artificer:reanimator"]];
  return {...{"wildemount":{"id":"wildemount","name":"Explorer's Guide to Wildemount","category":"supplemental","origin":"published-supplements","version":"2026-12-12","sources":["egtw"],"indexUrl":"https://www.dndbeyond.com/sources/dnd/egtw","options":[{"key":"subclass:fighter:echo-knight","name":"Echo Knight","source":"egtw","version":"2020","locator":"https://www.dndbeyond.com/sources/dnd/egtw","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"subclass:wizard:chronurgy-magic","name":"Chronurgy Magic","source":"egtw","version":"2020","locator":"https://www.dndbeyond.com/sources/dnd/egtw","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"subclass:wizard:graviturgy-magic","name":"Graviturgy Magic","source":"egtw","version":"2020","locator":"https://www.dndbeyond.com/sources/dnd/egtw","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"background:grinner","name":"Grinner","source":"egtw","version":"2020","locator":"https://www.dndbeyond.com/sources/dnd/egtw","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"background:volstrucker-agent","name":"Volstrucker Agent","source":"egtw","version":"2020","locator":"https://www.dndbeyond.com/sources/dnd/egtw","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"rule:dunamancy","name":"Dunamancy","source":"egtw","version":"2020","locator":"https://www.dndbeyond.com/sources/dnd/egtw","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"rule:heroic-chronicle","name":"Heroic Chronicle","source":"egtw","version":"2020","locator":"https://www.dndbeyond.com/sources/dnd/egtw","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"}]},"taldorei-reborn":{"id":"taldorei-reborn","name":"Tal'Dorei Campaign Setting Reborn","category":"third-party","origin":"published-supplements","version":"2026-12-12","sources":["tcsr"],"indexUrl":"https://www.dndbeyond.com/sources/dnd/tcsr","options":[{"key":"subclass:barbarian:juggernaut","name":"Path of the Juggernaut","source":"tcsr","version":"2022","locator":"https://www.dndbeyond.com/sources/dnd/tcsr","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"subclass:bard:tragedy","name":"College of Tragedy","source":"tcsr","version":"2022","locator":"https://www.dndbeyond.com/sources/dnd/tcsr","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"subclass:cleric:blood","name":"Blood Domain","source":"tcsr","version":"2022","locator":"https://www.dndbeyond.com/sources/dnd/tcsr","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"subclass:cleric:moon","name":"Moon Domain","source":"tcsr","version":"2022","locator":"https://www.dndbeyond.com/sources/dnd/tcsr","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"subclass:druid:blighted","name":"Circle of the Blighted","source":"tcsr","version":"2022","locator":"https://www.dndbeyond.com/sources/dnd/tcsr","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"subclass:monk:cobalt-soul","name":"Way of the Cobalt Soul","source":"tcsr","version":"2022","locator":"https://www.dndbeyond.com/sources/dnd/tcsr","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"subclass:paladin:open-sea","name":"Oath of the Open Sea","source":"tcsr","version":"2022","locator":"https://www.dndbeyond.com/sources/dnd/tcsr","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"subclass:sorcerer:runechild","name":"Runechild","source":"tcsr","version":"2022","locator":"https://www.dndbeyond.com/sources/dnd/tcsr","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"subclass:wizard:blood-magic","name":"Blood Magic","source":"tcsr","version":"2022","locator":"https://www.dndbeyond.com/sources/dnd/tcsr","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"}]},"critical-role-blood-hunter":{"id":"critical-role-blood-hunter","name":"Critical Role: Blood Hunter","category":"third-party","origin":"published-supplements","version":"2026-12-12","sources":["crbh"],"indexUrl":"https://www.dndbeyond.com/classes/357975-blood-hunter","options":[{"key":"class:blood-hunter","name":"Blood Hunter","source":"crbh","version":"2020","locator":"https://www.dndbeyond.com/classes/357975-blood-hunter","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"subclass:blood-hunter:ghostslayer","name":"Order of the Ghostslayer","source":"crbh","version":"2020","locator":"https://www.dndbeyond.com/classes/357975-blood-hunter","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"subclass:blood-hunter:lycan","name":"Order of the Lycan","source":"crbh","version":"2020","locator":"https://www.dndbeyond.com/classes/357975-blood-hunter","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"subclass:blood-hunter:mutant","name":"Order of the Mutant","source":"crbh","version":"2020","locator":"https://www.dndbeyond.com/classes/357975-blood-hunter","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"},{"key":"subclass:blood-hunter:profane-soul","name":"Order of the Profane Soul","source":"crbh","version":"2020","locator":"https://www.dndbeyond.com/classes/357975-blood-hunter","compatibility":"unreviewed","status":"reference","verification":"published option name confirmed; 2024 conversion requires review"}]}},"artificer-expanded":{id:"artificer-expanded",name:"Expanded Artificer",category:"supplemental",origin:"published-supplements",version:"2026-12-12",sources:["efoa","rthw"],indexUrl:root+"home:home#Classes",options:entries.map(([key,name,source,path])=>({key,name,source,version:source==="efoa"?"2025":"2026",locator:root+path,compatibility:"2024",status:"reference",verification:key.endsWith(":reanimator")?"publisher-confirmed; supplied page inaccessible":"indexed source; mechanics require review"}))}};
 }
 function applyHomebrewPack(profile,id,enabled=true){
  const packs=homebrewPacks();if(!Object.hasOwn(packs,id)||typeof enabled!=="boolean")throw Error("unknown content pack");const pack=packs[id],p=JSON.parse(JSON.stringify(profile));policy.validateProfile(p);p.homebrewPacks??=[];
  if(enabled){if(!p.homebrewPacks.includes(id))p.homebrewPacks.push(id);for(const source of pack.sources)if(!p.enabled.includes(source))p.enabled.push(source);for(const o of pack.options)if(!p.options.some(v=>v.key===o.key&&v.source===o.source&&v.version===o.version))p.options.push({...o,packManaged:id})}
  else p.homebrewPacks=p.homebrewPacks.filter(x=>x!==id);
  // Disabling the pack does not revoke separately enabled books or references.
  return policy.validateProfile(p)
 }
 function artificerOptions(profile){
  policy.validateProfile(profile);if(!profile.enabled.includes("efoa"))return [];
  const list=["alchemist","armorer","artillerist","battle-smith","cartographer"];if(profile.enabled.includes("rthw")&&((profile.homebrewPacks??[]).includes("artificer-expanded")||profile.options.some(o=>o.key==="subclass:artificer:reanimator"&&o.source==="rthw"&&!o.packManaged)))list.push("reanimator");return list
 }

 function revisedCatalogueIndex(){return {"monster:aboleth":"monster:aboleth","monster:air-elemental":"monster:air-elemental","monster:animated-armor":"monster:animated-armor","monster:animated-flying-sword":"monster:animated-flying-sword","monster:animated-rug-of-smothering":"monster:animated-rug-of-smothering","monster:ankheg":"monster:ankheg","monster:assassin":"monster:assassin","monster:awakened-shrub":"monster:awakened-shrub","monster:awakened-tree":"monster:awakened-tree","monster:axe-beak":"monster:axe-beak","monster:azer-sentinel":"monster:azer-sentinel","monster:balor":"monster:balor","monster:bandit":"monster:bandit","monster:bandit-captain":"monster:bandit-captain","monster:barbed-devil":"monster:barbed-devil","monster:basilisk":"monster:basilisk","monster:bearded-devil":"monster:bearded-devil","monster:behir":"monster:behir","monster:berserker":"monster:berserker","monster:black-dragon-wyrmling":"monster:black-dragon-wyrmling","monster:young-black-dragon":"monster:young-black-dragon","monster:adult-black-dragon":"monster:adult-black-dragon","monster:ancient-black-dragon":"monster:ancient-black-dragon","monster:black-pudding":"monster:black-pudding","monster:blink-dog":"monster:blink-dog","monster:blue-dragon-wyrmling":"monster:blue-dragon-wyrmling","monster:young-blue-dragon":"monster:young-blue-dragon","monster:adult-blue-dragon":"monster:adult-blue-dragon","monster:ancient-blue-dragon":"monster:ancient-blue-dragon","monster:bone-devil":"monster:bone-devil","monster:brass-dragon-wyrmling":"monster:brass-dragon-wyrmling","monster:young-brass-dragon":"monster:young-brass-dragon","monster:adult-brass-dragon":"monster:adult-brass-dragon","monster:ancient-brass-dragon":"monster:ancient-brass-dragon","monster:bronze-dragon-wyrmling":"monster:bronze-dragon-wyrmling","monster:young-bronze-dragon":"monster:young-bronze-dragon","monster:adult-bronze-dragon":"monster:adult-bronze-dragon","monster:ancient-bronze-dragon":"monster:ancient-bronze-dragon","monster:bugbear-stalker":"monster:bugbear-stalker","monster:bugbear-warrior":"monster:bugbear-warrior","monster:bulette":"monster:bulette","monster:centaur-trooper":"monster:centaur-trooper","monster:chain-devil":"monster:chain-devil","monster:chimera":"monster:chimera","monster:chuul":"monster:chuul","monster:clay-golem":"monster:clay-golem","monster:cloaker":"monster:cloaker","monster:cloud-giant":"monster:cloud-giant","monster:cockatrice":"monster:cockatrice","monster:commoner":"monster:commoner","monster:copper-dragon-wyrmling":"monster:copper-dragon-wyrmling","monster:young-copper-dragon":"monster:young-copper-dragon","monster:adult-copper-dragon":"monster:adult-copper-dragon","monster:ancient-copper-dragon":"monster:ancient-copper-dragon","monster:couatl":"monster:couatl","monster:swarm-of-crawling-claws":"monster:swarm-of-crawling-claws","monster:cultist":"monster:cultist","monster:cultist-fanatic":"monster:cultist-fanatic","monster:darkmantle":"monster:darkmantle","monster:death-dog":"monster:death-dog","monster:deva":"monster:deva","monster:djinni":"monster:djinni","monster:doppelganger":"monster:doppelganger","monster:dragon-turtle":"monster:dragon-turtle","monster:dretch":"monster:dretch","monster:drider":"monster:drider","monster:druid":"monster:druid","monster:dryad":"monster:dryad","monster:earth-elemental":"monster:earth-elemental","monster:efreeti":"monster:efreeti","monster:erinyes":"monster:erinyes","monster:ettercap":"monster:ettercap","monster:ettin":"monster:ettin","monster:fire-elemental":"monster:fire-elemental","monster:fire-giant":"monster:fire-giant","monster:flesh-golem":"monster:flesh-golem","monster:frost-giant":"monster:frost-giant","monster:shrieker-fungus":"monster:shrieker-fungus","monster:violet-fungus":"monster:violet-fungus","monster:gargoyle":"monster:gargoyle","monster:gelatinous-cube":"monster:gelatinous-cube","monster:ghast":"monster:ghast","monster:ghost":"monster:ghost","monster:ghoul":"monster:ghoul","monster:gibbering-mouther":"monster:gibbering-mouther","monster:glabrezu":"monster:glabrezu","monster:gladiator":"monster:gladiator","monster:gnoll-warrior":"monster:gnoll-warrior","monster:goblin-minion":"monster:goblin-minion","monster:goblin-warrior":"monster:goblin-warrior","monster:goblin-boss":"monster:goblin-boss","monster:gold-dragon-wyrmling":"monster:gold-dragon-wyrmling","monster:young-gold-dragon":"monster:young-gold-dragon","monster:adult-gold-dragon":"monster:adult-gold-dragon","monster:ancient-gold-dragon":"monster:ancient-gold-dragon","monster:gorgon":"monster:gorgon","monster:gray-ooze":"monster:gray-ooze","monster:green-dragon-wyrmling":"monster:green-dragon-wyrmling","monster:young-green-dragon":"monster:young-green-dragon","monster:adult-green-dragon":"monster:adult-green-dragon","monster:ancient-green-dragon":"monster:ancient-green-dragon","monster:green-hag":"monster:green-hag","monster:grick":"monster:grick","monster:griffon":"monster:griffon","monster:grimlock":"monster:grimlock","monster:guardian-naga":"monster:guardian-naga","monster:guard":"monster:guard","monster:guard-captain":"monster:guard-captain","monster:half-dragon":"monster:half-dragon","monster:harpy":"monster:harpy","monster:hell-hound":"monster:hell-hound","monster:hezrou":"monster:hezrou","monster:hill-giant":"monster:hill-giant","monster:hippogriff":"monster:hippogriff","monster:hobgoblin-warrior":"monster:hobgoblin-warrior","monster:hobgoblin-captain":"monster:hobgoblin-captain","monster:homunculus":"monster:homunculus","monster:horned-devil":"monster:horned-devil","monster:hydra":"monster:hydra","monster:ice-devil":"monster:ice-devil","monster:imp":"monster:imp","monster:incubus":"monster:incubus","monster:invisible-stalker":"monster:invisible-stalker","monster:iron-golem":"monster:iron-golem","monster:knight":"monster:knight","monster:kobold-warrior":"monster:kobold-warrior","monster:kraken":"monster:kraken","monster:lamia":"monster:lamia","monster:lemure":"monster:lemure","monster:lich":"monster:lich","monster:mage":"monster:mage","monster:archmage":"monster:archmage","monster:magmin":"monster:magmin","monster:manticore":"monster:manticore","monster:marilith":"monster:marilith","monster:medusa":"monster:medusa","monster:dust-mephit":"monster:dust-mephit","monster:ice-mephit":"monster:ice-mephit","monster:magma-mephit":"monster:magma-mephit","monster:steam-mephit":"monster:steam-mephit","monster:merfolk-skirmisher":"monster:merfolk-skirmisher","monster:merrow":"monster:merrow","monster:mimic":"monster:mimic","monster:minotaur-of-baphomet":"monster:minotaur-of-baphomet","monster:mummy":"monster:mummy","monster:mummy-lord":"monster:mummy-lord","monster:nalfeshnee":"monster:nalfeshnee","monster:night-hag":"monster:night-hag","monster:nightmare":"monster:nightmare","monster:noble":"monster:noble","monster:ochre-jelly":"monster:ochre-jelly","monster:ogre":"monster:ogre","monster:oni":"monster:oni","monster:otyugh":"monster:otyugh","monster:owlbear":"monster:owlbear","monster:pegasus":"monster:pegasus","monster:phase-spider":"monster:phase-spider","monster:pirate":"monster:pirate","monster:pirate-captain":"monster:pirate-captain","monster:pit-fiend":"monster:pit-fiend","monster:planetar":"monster:planetar","monster:priest-acolyte":"monster:priest-acolyte","monster:priest":"monster:priest","monster:pseudodragon":"monster:pseudodragon","monster:purple-worm":"monster:purple-worm","monster:quasit":"monster:quasit","monster:rakshasa":"monster:rakshasa","monster:red-dragon-wyrmling":"monster:red-dragon-wyrmling","monster:young-red-dragon":"monster:young-red-dragon","monster:adult-red-dragon":"monster:adult-red-dragon","monster:ancient-red-dragon":"monster:ancient-red-dragon","monster:remorhaz":"monster:remorhaz","monster:roc":"monster:roc","monster:roper":"monster:roper","monster:rust-monster":"monster:rust-monster","monster:sahuagin-warrior":"monster:sahuagin-warrior","monster:salamander":"monster:salamander","monster:satyr":"monster:satyr","monster:scout":"monster:scout","monster:sea-hag":"monster:sea-hag","monster:shadow":"monster:shadow","monster:shambling-mound":"monster:shambling-mound","monster:shield-guardian":"monster:shield-guardian","monster:silver-dragon-wyrmling":"monster:silver-dragon-wyrmling","monster:young-silver-dragon":"monster:young-silver-dragon","monster:adult-silver-dragon":"monster:adult-silver-dragon","monster:ancient-silver-dragon":"monster:ancient-silver-dragon","monster:skeleton":"monster:skeleton","monster:warhorse-skeleton":"monster:warhorse-skeleton","monster:minotaur-skeleton":"monster:minotaur-skeleton","monster:solar":"monster:solar","monster:specter":"monster:specter","monster:sphinx-of-wonder":"monster:sphinx-of-wonder","monster:sphinx-of-lore":"monster:sphinx-of-lore","monster:sphinx-of-valor":"monster:sphinx-of-valor","monster:spirit-naga":"monster:spirit-naga","monster:sprite":"monster:sprite","monster:spy":"monster:spy","monster:stirge":"monster:stirge","monster:stone-giant":"monster:stone-giant","monster:stone-golem":"monster:stone-golem","monster:storm-giant":"monster:storm-giant","monster:succubus":"monster:succubus","monster:tarrasque":"monster:tarrasque","monster:tough":"monster:tough","monster:tough-boss":"monster:tough-boss","monster:treant":"monster:treant","monster:troll":"monster:troll","monster:troll-limb":"monster:troll-limb","monster:unicorn":"monster:unicorn","monster:vampire-familiar":"monster:vampire-familiar","monster:vampire-spawn":"monster:vampire-spawn","monster:vampire":"monster:vampire","monster:vrock":"monster:vrock","monster:warrior-infantry":"monster:warrior-infantry","monster:warrior-veteran":"monster:warrior-veteran","monster:water-elemental":"monster:water-elemental","monster:werebear":"monster:werebear","monster:wereboar":"monster:wereboar","monster:wererat":"monster:wererat","monster:weretiger":"monster:weretiger","monster:werewolf":"monster:werewolf","monster:white-dragon-wyrmling":"monster:white-dragon-wyrmling","monster:young-white-dragon":"monster:young-white-dragon","monster:adult-white-dragon":"monster:adult-white-dragon","monster:ancient-white-dragon":"monster:ancient-white-dragon","monster:wight":"monster:wight","monster:will-o-wisp":"monster:will-o-wisp","monster:winter-wolf":"monster:winter-wolf","monster:worg":"monster:worg","monster:wraith":"monster:wraith","monster:wyvern":"monster:wyvern","monster:xorn":"monster:xorn","monster:zombie":"monster:zombie","monster:ogre-zombie":"monster:ogre-zombie","monster:allosaurus":"monster:allosaurus","monster:ankylosaurus":"monster:ankylosaurus","monster:ape":"monster:ape","monster:archelon":"monster:archelon","monster:baboon":"monster:baboon","monster:badger":"monster:badger","monster:bat":"monster:bat","monster:black-bear":"monster:black-bear","monster:blood-hawk":"monster:blood-hawk","monster:boar":"monster:boar","monster:brown-bear":"monster:brown-bear","monster:camel":"monster:camel","monster:cat":"monster:cat","monster:constrictor-snake":"monster:constrictor-snake","monster:crab":"monster:crab","monster:crocodile":"monster:crocodile","monster:deer":"monster:deer","monster:dire-wolf":"monster:dire-wolf","monster:draft-horse":"monster:draft-horse","monster:eagle":"monster:eagle","monster:elephant":"monster:elephant","monster:elk":"monster:elk","monster:flying-snake":"monster:flying-snake","monster:frog":"monster:frog","monster:giant-ape":"monster:giant-ape","monster:giant-badger":"monster:giant-badger","monster:giant-bat":"monster:giant-bat","monster:giant-boar":"monster:giant-boar","monster:giant-centipede":"monster:giant-centipede","monster:giant-constrictor-snake":"monster:giant-constrictor-snake","monster:giant-crab":"monster:giant-crab","monster:giant-crocodile":"monster:giant-crocodile","monster:giant-eagle":"monster:giant-eagle","monster:giant-elk":"monster:giant-elk","monster:giant-fire-beetle":"monster:giant-fire-beetle","monster:giant-frog":"monster:giant-frog","monster:giant-goat":"monster:giant-goat","monster:giant-hyena":"monster:giant-hyena","monster:giant-lizard":"monster:giant-lizard","monster:giant-octopus":"monster:giant-octopus","monster:giant-owl":"monster:giant-owl","monster:giant-rat":"monster:giant-rat","monster:giant-scorpion":"monster:giant-scorpion","monster:giant-seahorse":"monster:giant-seahorse","monster:giant-shark":"monster:giant-shark","monster:giant-spider":"monster:giant-spider","monster:giant-toad":"monster:giant-toad","monster:giant-venomous-snake":"monster:giant-venomous-snake","monster:giant-vulture":"monster:giant-vulture","monster:giant-wasp":"monster:giant-wasp","monster:giant-weasel":"monster:giant-weasel","monster:giant-wolf-spider":"monster:giant-wolf-spider","monster:goat":"monster:goat","monster:hawk":"monster:hawk","monster:hippopotamus":"monster:hippopotamus","monster:hunter-shark":"monster:hunter-shark","monster:hyena":"monster:hyena","monster:jackal":"monster:jackal","monster:killer-whale":"monster:killer-whale","monster:lion":"monster:lion","monster:lizard":"monster:lizard","monster:mammoth":"monster:mammoth","monster:mastiff":"monster:mastiff","monster:mule":"monster:mule","monster:octopus":"monster:octopus","monster:owl":"monster:owl","monster:panther":"monster:panther","monster:piranha":"monster:piranha","monster:plesiosaurus":"monster:plesiosaurus","monster:polar-bear":"monster:polar-bear","monster:pony":"monster:pony","monster:pteranodon":"monster:pteranodon","monster:rat":"monster:rat","monster:raven":"monster:raven","monster:reef-shark":"monster:reef-shark","monster:rhinoceros":"monster:rhinoceros","monster:riding-horse":"monster:riding-horse","monster:saber-toothed-tiger":"monster:saber-toothed-tiger","monster:scorpion":"monster:scorpion","monster:seahorse":"monster:seahorse","monster:spider":"monster:spider","monster:swarm-of-bats":"monster:swarm-of-bats","monster:swarm-of-insects":"monster:swarm-of-insects","monster:swarm-of-piranhas":"monster:swarm-of-piranhas","monster:swarm-of-rats":"monster:swarm-of-rats","monster:swarm-of-ravens":"monster:swarm-of-ravens","monster:swarm-of-venomous-snakes":"monster:swarm-of-venomous-snakes","monster:tiger":"monster:tiger","monster:triceratops":"monster:triceratops","monster:tyrannosaurus-rex":"monster:tyrannosaurus-rex","monster:venomous-snake":"monster:venomous-snake","monster:vulture":"monster:vulture","monster:warhorse":"monster:warhorse","monster:weasel":"monster:weasel","monster:wolf":"monster:wolf","item:adamantine-armor":"magic-item:adamantine-armor","item:ammunition-plus-1-plus-2-or-plus-3":"magic-item:ammunition-plus-1-plus-2-or-plus-3","item:ammunition-of-slaying":"magic-item:ammunition-of-slaying","item:amulet-of-health":"magic-item:amulet-of-health","item:amulet-of-proof-against-detection-and-location":"magic-item:amulet-of-proof-against-detection-and-location","item:amulet-of-the-planes":"magic-item:amulet-of-the-planes","item:animated-shield":"magic-item:animated-shield","item:apparatus-of-the-crab":"magic-item:apparatus-of-the-crab","item:armor-plus-1-plus-2-or-plus-3":"magic-item:armor-plus-1-plus-2-or-plus-3","item:armor-of-invulnerability":"magic-item:armor-of-invulnerability","item:armor-of-resistance":"magic-item:armor-of-resistance","item:armor-of-vulnerability":"magic-item:armor-of-vulnerability","item:arrow-catching-shield":"magic-item:arrow-catching-shield","item:bag-of-beans":"magic-item:bag-of-beans","item:bag-of-devouring":"magic-item:bag-of-devouring","item:bag-of-holding":"magic-item:bag-of-holding","item:bag-of-tricks":"magic-item:bag-of-tricks","item:bead-of-force":"magic-item:bead-of-force","item:bead-of-nourishment":"magic-item:bead-of-nourishment","item:belt-of-dwarvenkind":"magic-item:belt-of-dwarvenkind","item:belt-of-giant-strength":"magic-item:belt-of-giant-strength","item:berserker-axe":"magic-item:berserker-axe","item:boots-of-elvenkind":"magic-item:boots-of-elvenkind","item:boots-of-levitation":"magic-item:boots-of-levitation","item:boots-of-speed":"magic-item:boots-of-speed","item:boots-of-striding-and-springing":"magic-item:boots-of-striding-and-springing","item:boots-of-the-winterlands":"magic-item:boots-of-the-winterlands","item:bowl-of-commanding-water-elementals":"magic-item:bowl-of-commanding-water-elementals","item:bracers-of-archery":"magic-item:bracers-of-archery","item:bracers-of-defense":"magic-item:bracers-of-defense","item:brazier-of-commanding-fire-elementals":"magic-item:brazier-of-commanding-fire-elementals","item:brooch-of-shielding":"magic-item:brooch-of-shielding","item:broom-of-flying":"magic-item:broom-of-flying","item:candle-of-invocation":"magic-item:candle-of-invocation","item:cape-of-the-mountebank":"magic-item:cape-of-the-mountebank","item:carpet-of-flying":"magic-item:carpet-of-flying","item:censer-of-controlling-air-elementals":"magic-item:censer-of-controlling-air-elementals","item:chime-of-opening":"magic-item:chime-of-opening","item:circlet-of-blasting":"magic-item:circlet-of-blasting","item:cloak-of-arachnida":"magic-item:cloak-of-arachnida","item:cloak-of-displacement":"magic-item:cloak-of-displacement","item:cloak-of-elvenkind":"magic-item:cloak-of-elvenkind","item:cloak-of-invisibility":"magic-item:cloak-of-invisibility","item:cloak-of-protection":"magic-item:cloak-of-protection","item:cloak-of-the-bat":"magic-item:cloak-of-the-bat","item:cloak-of-the-manta-ray":"magic-item:cloak-of-the-manta-ray","item:crystal-ball":"magic-item:crystal-ball","item:crystal-ball-of-mind-reading":"magic-item:crystal-ball-of-mind-reading","item:crystal-ball-of-telepathy":"magic-item:crystal-ball-of-telepathy","item:crystal-ball-of-true-seeing":"magic-item:crystal-ball-of-true-seeing","item:cube-of-force":"magic-item:cube-of-force","item:cubic-gate":"magic-item:cubic-gate","item:dagger-of-venom":"magic-item:dagger-of-venom","item:dancing-sword":"magic-item:dancing-sword","item:decanter-of-endless-water":"magic-item:decanter-of-endless-water","item:deck-of-illusions":"magic-item:deck-of-illusions","item:defender":"magic-item:defender","item:demon-armor":"magic-item:demon-armor","item:dimensional-shackles":"magic-item:dimensional-shackles","item:dragon-orb":"magic-item:dragon-orb","item:dragon-scale-mail":"magic-item:dragon-scale-mail","item:dragon-slayer":"magic-item:dragon-slayer","item:dust-of-disappearance":"magic-item:dust-of-disappearance","item:dust-of-dryness":"magic-item:dust-of-dryness","item:dust-of-sneezing-and-choking":"magic-item:dust-of-sneezing-and-choking","item:dwarven-plate":"magic-item:dwarven-plate","item:dwarven-thrower":"magic-item:dwarven-thrower","item:efficient-quiver":"magic-item:efficient-quiver","item:efreeti-bottle":"magic-item:efreeti-bottle","item:elemental-gem":"magic-item:elemental-gem","item:elixir-of-health":"magic-item:elixir-of-health","item:elven-chain":"magic-item:elven-chain","item:energy-bow":"magic-item:energy-bow","item:eversmoking-bottle":"magic-item:eversmoking-bottle","item:eyes-of-charming":"magic-item:eyes-of-charming","item:eyes-of-minute-seeing":"magic-item:eyes-of-minute-seeing","item:eyes-of-the-eagle":"magic-item:eyes-of-the-eagle","item:feather-token":"magic-item:feather-token","item:figurine-of-wondrous-power":"magic-item:figurine-of-wondrous-power","item:flame-tongue":"magic-item:flame-tongue","item:folding-boat":"magic-item:folding-boat","item:frost-brand":"magic-item:frost-brand","item:gauntlets-of-ogre-power":"magic-item:gauntlets-of-ogre-power","item:gem-of-brightness":"magic-item:gem-of-brightness","item:gem-of-seeing":"magic-item:gem-of-seeing","item:giant-slayer":"magic-item:giant-slayer","item:glamoured-studded-leather":"magic-item:glamoured-studded-leather","item:gloves-of-missile-snaring":"magic-item:gloves-of-missile-snaring","item:gloves-of-swimming-and-climbing":"magic-item:gloves-of-swimming-and-climbing","item:gloves-of-thievery":"magic-item:gloves-of-thievery","item:goggles-of-night":"magic-item:goggles-of-night","item:hammer-of-thunderbolts":"magic-item:hammer-of-thunderbolts","item:handy-haversack":"magic-item:handy-haversack","item:hat-of-disguise":"magic-item:hat-of-disguise","item:hat-of-many-spells":"magic-item:hat-of-many-spells","item:headband-of-intellect":"magic-item:headband-of-intellect","item:helm-of-brilliance":"magic-item:helm-of-brilliance","item:helm-of-comprehending-languages":"magic-item:helm-of-comprehending-languages","item:helm-of-telepathy":"magic-item:helm-of-telepathy","item:helm-of-teleportation":"magic-item:helm-of-teleportation","item:holy-avenger":"magic-item:holy-avenger","item:horn-of-blasting":"magic-item:horn-of-blasting","item:horn-of-valhalla":"magic-item:horn-of-valhalla","item:horseshoes-of-a-zephyr":"magic-item:horseshoes-of-a-zephyr","item:horseshoes-of-speed":"magic-item:horseshoes-of-speed","item:immovable-rod":"magic-item:immovable-rod","item:instant-fortress":"magic-item:instant-fortress","item:ioun-stone":"magic-item:ioun-stone","item:iron-bands":"magic-item:iron-bands","item:iron-flask":"magic-item:iron-flask","item:javelin-of-lightning":"magic-item:javelin-of-lightning","item:lantern-of-revealing":"magic-item:lantern-of-revealing","item:luck-blade":"magic-item:luck-blade","item:mace-of-disruption":"magic-item:mace-of-disruption","item:mace-of-smiting":"magic-item:mace-of-smiting","item:mace-of-terror":"magic-item:mace-of-terror","item:mantle-of-spell-resistance":"magic-item:mantle-of-spell-resistance","item:manual-of-bodily-health":"magic-item:manual-of-bodily-health","item:manual-of-gainful-exercise":"magic-item:manual-of-gainful-exercise","item:manual-of-golems":"magic-item:manual-of-golems","item:manual-of-quickness-of-action":"magic-item:manual-of-quickness-of-action","item:marvelous-pigments":"magic-item:marvelous-pigments","item:medallion-of-thoughts":"magic-item:medallion-of-thoughts","item:mirror-of-life-trapping":"magic-item:mirror-of-life-trapping","item:mithral-armor":"magic-item:mithral-armor","item:mysterious-deck":"magic-item:mysterious-deck","item:necklace-of-adaptation":"magic-item:necklace-of-adaptation","item:necklace-of-fireballs":"magic-item:necklace-of-fireballs","item:necklace-of-prayer-beads":"magic-item:necklace-of-prayer-beads","item:nine-lives-stealer":"magic-item:nine-lives-stealer","item:oathbow":"magic-item:oathbow","item:oil-of-etherealness":"magic-item:oil-of-etherealness","item:oil-of-sharpness":"magic-item:oil-of-sharpness","item:oil-of-slipperiness":"magic-item:oil-of-slipperiness","item:pearl-of-power":"magic-item:pearl-of-power","item:periapt-of-health":"magic-item:periapt-of-health","item:periapt-of-proof-against-poison":"magic-item:periapt-of-proof-against-poison","item:periapt-of-wound-closure":"magic-item:periapt-of-wound-closure","item:philter-of-love":"magic-item:philter-of-love","item:pipes-of-haunting":"magic-item:pipes-of-haunting","item:pipes-of-the-sewers":"magic-item:pipes-of-the-sewers","item:plate-armor-of-etherealness":"magic-item:plate-armor-of-etherealness","item:portable-hole":"magic-item:portable-hole","item:potion-of-animal-friendship":"magic-item:potion-of-animal-friendship","item:potion-of-clairvoyance":"magic-item:potion-of-clairvoyance","item:potion-of-climbing":"magic-item:potion-of-climbing","item:potion-of-diminution":"magic-item:potion-of-diminution","item:potion-of-flying":"magic-item:potion-of-flying","item:potion-of-gaseous-form":"magic-item:potion-of-gaseous-form","item:potion-of-giant-strength":"magic-item:potion-of-giant-strength","item:potion-of-growth":"magic-item:potion-of-growth","item:potions-of-healing":"magic-item:potions-of-healing","item:potion-of-heroism":"magic-item:potion-of-heroism","item:potion-of-invisibility":"magic-item:potion-of-invisibility","item:potion-of-invulnerability":"magic-item:potion-of-invulnerability","item:potion-of-longevity":"magic-item:potion-of-longevity","item:potion-of-mind-reading":"magic-item:potion-of-mind-reading","item:potion-of-poison":"magic-item:potion-of-poison","item:potion-of-resistance":"magic-item:potion-of-resistance","item:potion-of-speed":"magic-item:potion-of-speed","item:potion-of-vitality":"magic-item:potion-of-vitality","item:potion-of-water-breathing":"magic-item:potion-of-water-breathing","item:quarterstaff-of-the-acrobat":"magic-item:quarterstaff-of-the-acrobat","item:ring-of-animal-influence":"magic-item:ring-of-animal-influence","item:ring-of-djinni-summoning":"magic-item:ring-of-djinni-summoning","item:ring-of-elemental-command":"magic-item:ring-of-elemental-command","item:ring-of-evasion":"magic-item:ring-of-evasion","item:ring-of-feather-falling":"magic-item:ring-of-feather-falling","item:ring-of-free-action":"magic-item:ring-of-free-action","item:ring-of-invisibility":"magic-item:ring-of-invisibility","item:ring-of-jumping":"magic-item:ring-of-jumping","item:ring-of-mind-shielding":"magic-item:ring-of-mind-shielding","item:ring-of-protection":"magic-item:ring-of-protection","item:ring-of-regeneration":"magic-item:ring-of-regeneration","item:ring-of-resistance":"magic-item:ring-of-resistance","item:ring-of-shooting-stars":"magic-item:ring-of-shooting-stars","item:ring-of-spell-storing":"magic-item:ring-of-spell-storing","item:ring-of-spell-turning":"magic-item:ring-of-spell-turning","item:ring-of-swimming":"magic-item:ring-of-swimming","item:ring-of-telekinesis":"magic-item:ring-of-telekinesis","item:ring-of-the-ram":"magic-item:ring-of-the-ram","item:ring-of-three-wishes":"magic-item:ring-of-three-wishes","item:ring-of-warmth":"magic-item:ring-of-warmth","item:ring-of-water-walking":"magic-item:ring-of-water-walking","item:ring-of-x-ray-vision":"magic-item:ring-of-x-ray-vision","item:robe-of-eyes":"magic-item:robe-of-eyes","item:robe-of-scintillating-colors":"magic-item:robe-of-scintillating-colors","item:robe-of-stars":"magic-item:robe-of-stars","item:robe-of-the-archmagi":"magic-item:robe-of-the-archmagi","item:robe-of-useful-items":"magic-item:robe-of-useful-items","item:rod-of-absorption":"magic-item:rod-of-absorption","item:rod-of-alertness":"magic-item:rod-of-alertness","item:rod-of-lordly-might":"magic-item:rod-of-lordly-might","item:rod-of-resurrection":"magic-item:rod-of-resurrection","item:rod-of-rulership":"magic-item:rod-of-rulership","item:rod-of-security":"magic-item:rod-of-security","item:rope-of-climbing":"magic-item:rope-of-climbing","item:rope-of-entanglement":"magic-item:rope-of-entanglement","item:scarab-of-protection":"magic-item:scarab-of-protection","item:scimitar-of-speed":"magic-item:scimitar-of-speed","item:sending-stones":"magic-item:sending-stones","item:sentinel-shield":"magic-item:sentinel-shield","item:shield-plus-1-plus-2-or-plus-3":"magic-item:shield-plus-1-plus-2-or-plus-3","item:shield-of-missile-attraction":"magic-item:shield-of-missile-attraction","item:shield-of-the-cavalier":"magic-item:shield-of-the-cavalier","item:slippers-of-spider-climbing":"magic-item:slippers-of-spider-climbing","item:sovereign-glue":"magic-item:sovereign-glue","item:spellguard-shield":"magic-item:spellguard-shield","item:spell-scroll":"magic-item:spell-scroll","item:sphere-of-annihilation":"magic-item:sphere-of-annihilation","item:staff-of-charming":"magic-item:staff-of-charming","item:staff-of-fire":"magic-item:staff-of-fire","item:staff-of-frost":"magic-item:staff-of-frost","item:staff-of-healing":"magic-item:staff-of-healing","item:staff-of-power":"magic-item:staff-of-power","item:staff-of-striking":"magic-item:staff-of-striking","item:staff-of-swarming-insects":"magic-item:staff-of-swarming-insects","item:staff-of-the-magi":"magic-item:staff-of-the-magi","item:staff-of-the-python":"magic-item:staff-of-the-python","item:staff-of-the-woodlands":"magic-item:staff-of-the-woodlands","item:staff-of-thunder-and-lightning":"magic-item:staff-of-thunder-and-lightning","item:staff-of-withering":"magic-item:staff-of-withering","item:stone-of-controlling-earth-elementals":"magic-item:stone-of-controlling-earth-elementals","item:stone-of-good-luck-luckstone":"magic-item:stone-of-good-luck-luckstone","item:sun-blade":"magic-item:sun-blade","item:sword-of-life-stealing":"magic-item:sword-of-life-stealing","item:sword-of-sharpness":"magic-item:sword-of-sharpness","item:sword-of-wounding":"magic-item:sword-of-wounding","item:talisman-of-pure-good":"magic-item:talisman-of-pure-good","item:talisman-of-the-sphere":"magic-item:talisman-of-the-sphere","item:talisman-of-ultimate-evil":"magic-item:talisman-of-ultimate-evil","item:thunderous-greatclub":"magic-item:thunderous-greatclub","item:tome-of-clear-thought":"magic-item:tome-of-clear-thought","item:tome-of-leadership-and-influence":"magic-item:tome-of-leadership-and-influence","item:tome-of-understanding":"magic-item:tome-of-understanding","item:trident-of-fish-command":"magic-item:trident-of-fish-command","item:universal-solvent":"magic-item:universal-solvent","item:vicious-weapon":"magic-item:vicious-weapon","item:vorpal-sword":"magic-item:vorpal-sword","item:wand-of-binding":"magic-item:wand-of-binding","item:wand-of-enemy-detection":"magic-item:wand-of-enemy-detection","item:wand-of-fear":"magic-item:wand-of-fear","item:wand-of-fireballs":"magic-item:wand-of-fireballs","item:wand-of-lightning-bolts":"magic-item:wand-of-lightning-bolts","item:wand-of-magic-detection":"magic-item:wand-of-magic-detection","item:wand-of-magic-missiles":"magic-item:wand-of-magic-missiles","item:wand-of-paralysis":"magic-item:wand-of-paralysis","item:wand-of-polymorph":"magic-item:wand-of-polymorph","item:wand-of-secrets":"magic-item:wand-of-secrets","item:wand-of-the-war-mage-plus-1-plus-2-or-plus-3":"magic-item:wand-of-the-war-mage-plus-1-plus-2-or-plus-3","item:wand-of-web":"magic-item:wand-of-web","item:wand-of-wonder":"magic-item:wand-of-wonder","item:weapon-plus-1-plus-2-or-plus-3":"magic-item:weapon-plus-1-plus-2-or-plus-3","item:weapon-of-warning":"magic-item:weapon-of-warning","item:well-of-many-worlds":"magic-item:well-of-many-worlds","item:wind-fan":"magic-item:wind-fan","item:winged-boots":"magic-item:winged-boots","item:wings-of-flying":"magic-item:wings-of-flying","spell:acid-arrow":"spell:acid-arrow","spell:acid-splash":"spell:acid-splash","spell:aid":"spell:aid","spell:alarm":"spell:alarm","spell:alter-self":"spell:alter-self","spell:animal-friendship":"spell:animal-friendship","spell:animal-messenger":"spell:animal-messenger","spell:animal-shapes":"spell:animal-shapes","spell:animate-dead":"spell:animate-dead","spell:animate-objects":"spell:animate-objects","spell:antilife-shell":"spell:antilife-shell","spell:antimagic-field":"spell:antimagic-field","spell:antipathy-sympathy":"spell:antipathy-sympathy","spell:arcane-eye":"spell:arcane-eye","spell:arcane-hand":"spell:arcane-hand","spell:arcane-lock":"spell:arcane-lock","spell:arcane-sword":"spell:arcane-sword","spell:arcanists-magic-aura":"spell:arcanists-magic-aura","spell:astral-projection":"spell:astral-projection","spell:augury":"spell:augury","spell:aura-of-life":"spell:aura-of-life","spell:awaken":"spell:awaken","spell:bane":"spell:bane","spell:banishment":"spell:banishment","spell:barkskin":"spell:barkskin","spell:beacon-of-hope":"spell:beacon-of-hope","spell:befuddlement":"spell:befuddlement","spell:bestow-curse":"spell:bestow-curse","spell:black-tentacles":"spell:black-tentacles","spell:blade-barrier":"spell:blade-barrier","spell:bless":"spell:bless","spell:blight":"spell:blight","spell:blindness-deafness":"spell:blindness-deafness","spell:blink":"spell:blink","spell:blur":"spell:blur","spell:burning-hands":"spell:burning-hands","spell:call-lightning":"spell:call-lightning","spell:calm-emotions":"spell:calm-emotions","spell:chain-lightning":"spell:chain-lightning","spell:charm-monster":"spell:charm-monster","spell:charm-person":"spell:charm-person","spell:chill-touch":"spell:chill-touch","spell:chromatic-orb":"spell:chromatic-orb","spell:circle-of-death":"spell:circle-of-death","spell:clairvoyance":"spell:clairvoyance","spell:clone":"spell:clone","spell:cloudkill":"spell:cloudkill","spell:color-spray":"spell:color-spray","spell:command":"spell:command","spell:commune":"spell:commune","spell:commune-with-nature":"spell:commune-with-nature","spell:comprehend-languages":"spell:comprehend-languages","spell:compulsion":"spell:compulsion","spell:cone-of-cold":"spell:cone-of-cold","spell:confusion":"spell:confusion","spell:conjure-animals":"spell:conjure-animals","spell:conjure-celestial":"spell:conjure-celestial","spell:conjure-elemental":"spell:conjure-elemental","spell:conjure-fey":"spell:conjure-fey","spell:conjure-minor-elementals":"spell:conjure-minor-elementals","spell:conjure-woodland-beings":"spell:conjure-woodland-beings","spell:contact-other-plane":"spell:contact-other-plane","spell:contagion":"spell:contagion","spell:contingency":"spell:contingency","spell:continual-flame":"spell:continual-flame","spell:control-water":"spell:control-water","spell:control-weather":"spell:control-weather","spell:counterspell":"spell:counterspell","spell:create-food-and-water":"spell:create-food-and-water","spell:create-or-destroy-water":"spell:create-or-destroy-water","spell:create-undead":"spell:create-undead","spell:creation":"spell:creation","spell:cure-wounds":"spell:cure-wounds","spell:dancing-lights":"spell:dancing-lights","spell:darkness":"spell:darkness","spell:darkvision":"spell:darkvision","spell:daylight":"spell:daylight","spell:death-ward":"spell:death-ward","spell:delayed-blast-fireball":"spell:delayed-blast-fireball","spell:demiplane":"spell:demiplane","spell:detect-evil-and-good":"spell:detect-evil-and-good","spell:detect-magic":"spell:detect-magic","spell:detect-poison-and-disease":"spell:detect-poison-and-disease","spell:detect-thoughts":"spell:detect-thoughts","spell:dimension-door":"spell:dimension-door","spell:disguise-self":"spell:disguise-self","spell:disintegrate":"spell:disintegrate","spell:dispel-evil-and-good":"spell:dispel-evil-and-good","spell:dispel-magic":"spell:dispel-magic","spell:dissonant-whispers":"spell:dissonant-whispers","spell:divination":"spell:divination","spell:divine-favor":"spell:divine-favor","spell:divine-smite":"spell:divine-smite","spell:divine-word":"spell:divine-word","spell:dominate-beast":"spell:dominate-beast","spell:dominate-monster":"spell:dominate-monster","spell:dominate-person":"spell:dominate-person","spell:dragons-breath":"spell:dragons-breath","spell:dream":"spell:dream","spell:druidcraft":"spell:druidcraft","spell:earthquake":"spell:earthquake","spell:eldritch-blast":"spell:eldritch-blast","spell:elementalism":"spell:elementalism","spell:enhance-ability":"spell:enhance-ability","spell:enlarge-reduce":"spell:enlarge-reduce","spell:ensnaring-strike":"spell:ensnaring-strike","spell:entangle":"spell:entangle","spell:enthrall":"spell:enthrall","spell:etherealness":"spell:etherealness","spell:expeditious-retreat":"spell:expeditious-retreat","spell:eyebite":"spell:eyebite","spell:fabricate":"spell:fabricate","spell:faerie-fire":"spell:faerie-fire","spell:faithful-hound":"spell:faithful-hound","spell:false-life":"spell:false-life","spell:fear":"spell:fear","spell:feather-fall":"spell:feather-fall","spell:find-familiar":"spell:find-familiar","spell:find-steed":"spell:find-steed","spell:find-the-path":"spell:find-the-path","spell:find-traps":"spell:find-traps","spell:finger-of-death":"spell:finger-of-death","spell:fireball":"spell:fireball","spell:fire-bolt":"spell:fire-bolt","spell:fire-shield":"spell:fire-shield","spell:fire-storm":"spell:fire-storm","spell:flame-blade":"spell:flame-blade","spell:flame-strike":"spell:flame-strike","spell:flaming-sphere":"spell:flaming-sphere","spell:flesh-to-stone":"spell:flesh-to-stone","spell:floating-disk":"spell:floating-disk","spell:fly":"spell:fly","spell:fog-cloud":"spell:fog-cloud","spell:forbiddance":"spell:forbiddance","spell:forcecage":"spell:forcecage","spell:foresight":"spell:foresight","spell:freedom-of-movement":"spell:freedom-of-movement","spell:freezing-sphere":"spell:freezing-sphere","spell:gaseous-form":"spell:gaseous-form","spell:gate":"spell:gate","spell:geas":"spell:geas","spell:gentle-repose":"spell:gentle-repose","spell:giant-insect":"spell:giant-insect","spell:glibness":"spell:glibness","spell:globe-of-invulnerability":"spell:globe-of-invulnerability","spell:glyph-of-warding":"spell:glyph-of-warding","spell:goodberry":"spell:goodberry","spell:grease":"spell:grease","spell:greater-invisibility":"spell:greater-invisibility","spell:greater-restoration":"spell:greater-restoration","spell:guardian-of-faith":"spell:guardian-of-faith","spell:guards-and-wards":"spell:guards-and-wards","spell:guidance":"spell:guidance","spell:guiding-bolt":"spell:guiding-bolt","spell:gust-of-wind":"spell:gust-of-wind","spell:hallow":"spell:hallow","spell:hallucinatory-terrain":"spell:hallucinatory-terrain","spell:harm":"spell:harm","spell:haste":"spell:haste","spell:heal":"spell:heal","spell:healing-word":"spell:healing-word","spell:heat-metal":"spell:heat-metal","spell:hellish-rebuke":"spell:hellish-rebuke","spell:heroes-feast":"spell:heroes-feast","spell:heroism":"spell:heroism","spell:hex":"spell:hex","spell:hideous-laughter":"spell:hideous-laughter","spell:hold-monster":"spell:hold-monster","spell:hold-person":"spell:hold-person","spell:holy-aura":"spell:holy-aura","spell:hunters-mark":"spell:hunters-mark","spell:hypnotic-pattern":"spell:hypnotic-pattern","spell:ice-knife":"spell:ice-knife","spell:ice-storm":"spell:ice-storm","spell:identify":"spell:identify","spell:illusory-script":"spell:illusory-script","spell:imprisonment":"spell:imprisonment","spell:incendiary-cloud":"spell:incendiary-cloud","spell:inflict-wounds":"spell:inflict-wounds","spell:insect-plague":"spell:insect-plague","spell:instant-summons":"spell:instant-summons","spell:irresistible-dance":"spell:irresistible-dance","spell:invisibility":"spell:invisibility","spell:jump":"spell:jump","spell:knock":"spell:knock","spell:legend-lore":"spell:legend-lore","spell:lesser-restoration":"spell:lesser-restoration","spell:levitate":"spell:levitate","spell:light":"spell:light","spell:lightning-bolt":"spell:lightning-bolt","spell:locate-animals-or-plants":"spell:locate-animals-or-plants","spell:locate-creature":"spell:locate-creature","spell:locate-object":"spell:locate-object","spell:longstrider":"spell:longstrider","spell:mage-armor":"spell:mage-armor","spell:mage-hand":"spell:mage-hand","spell:magic-circle":"spell:magic-circle","spell:magic-jar":"spell:magic-jar","spell:magic-missile":"spell:magic-missile","spell:magic-mouth":"spell:magic-mouth","spell:magic-weapon":"spell:magic-weapon","spell:magnificent-mansion":"spell:magnificent-mansion","spell:major-image":"spell:major-image","spell:mass-cure-wounds":"spell:mass-cure-wounds","spell:mass-heal":"spell:mass-heal","spell:mass-healing-word":"spell:mass-healing-word","spell:mass-suggestion":"spell:mass-suggestion","spell:maze":"spell:maze","spell:meld-into-stone":"spell:meld-into-stone","spell:mending":"spell:mending","spell:message":"spell:message","spell:meteor-swarm":"spell:meteor-swarm","spell:mind-blank":"spell:mind-blank","spell:mind-spike":"spell:mind-spike","spell:minor-illusion":"spell:minor-illusion","spell:mirage-arcane":"spell:mirage-arcane","spell:mirror-image":"spell:mirror-image","spell:mislead":"spell:mislead","spell:misty-step":"spell:misty-step","spell:modify-memory":"spell:modify-memory","spell:moonbeam":"spell:moonbeam","spell:move-earth":"spell:move-earth","spell:nondetection":"spell:nondetection","spell:passwall":"spell:passwall","spell:pass-without-trace":"spell:pass-without-trace","spell:phantasmal-force":"spell:phantasmal-force","spell:phantasmal-killer":"spell:phantasmal-killer","spell:phantom-steed":"spell:phantom-steed","spell:planar-ally":"spell:planar-ally","spell:planar-binding":"spell:planar-binding","spell:plane-shift":"spell:plane-shift","spell:plant-growth":"spell:plant-growth","spell:poison-spray":"spell:poison-spray","spell:polymorph":"spell:polymorph","spell:power-word-heal":"spell:power-word-heal","spell:power-word-kill":"spell:power-word-kill","spell:power-word-stun":"spell:power-word-stun","spell:prayer-of-healing":"spell:prayer-of-healing","spell:prestidigitation":"spell:prestidigitation","spell:prismatic-spray":"spell:prismatic-spray","spell:prismatic-wall":"spell:prismatic-wall","spell:private-sanctum":"spell:private-sanctum","spell:produce-flame":"spell:produce-flame","spell:programmed-illusion":"spell:programmed-illusion","spell:project-image":"spell:project-image","spell:protection-from-energy":"spell:protection-from-energy","spell:protection-from-evil-and-good":"spell:protection-from-evil-and-good","spell:protection-from-poison":"spell:protection-from-poison","spell:purify-food-and-drink":"spell:purify-food-and-drink","spell:raise-dead":"spell:raise-dead","spell:ray-of-enfeeblement":"spell:ray-of-enfeeblement","spell:ray-of-frost":"spell:ray-of-frost","spell:regenerate":"spell:regenerate","spell:ray-of-sickness":"spell:ray-of-sickness","spell:reincarnate":"spell:reincarnate","spell:remove-curse":"spell:remove-curse","spell:resilient-sphere":"spell:resilient-sphere","spell:resistance":"spell:resistance","spell:resurrection":"spell:resurrection","spell:reverse-gravity":"spell:reverse-gravity","spell:revivify":"spell:revivify","spell:rope-trick":"spell:rope-trick","spell:sacred-flame":"spell:sacred-flame","spell:sanctuary":"spell:sanctuary","spell:scorching-ray":"spell:scorching-ray","spell:scrying":"spell:scrying","spell:searing-smite":"spell:searing-smite","spell:secret-chest":"spell:secret-chest","spell:see-invisibility":"spell:see-invisibility","spell:seeming":"spell:seeming","spell:sending":"spell:sending","spell:sequester":"spell:sequester","spell:shapechange":"spell:shapechange","spell:shatter":"spell:shatter","spell:shield":"spell:shield","spell:shield-of-faith":"spell:shield-of-faith","spell:shillelagh":"spell:shillelagh","spell:shining-smite":"spell:shining-smite","spell:shocking-grasp":"spell:shocking-grasp","spell:silence":"spell:silence","spell:silent-image":"spell:silent-image","spell:simulacrum":"spell:simulacrum","spell:sleep":"spell:sleep","spell:sleet-storm":"spell:sleet-storm","spell:slow":"spell:slow","spell:sorcerous-burst":"spell:sorcerous-burst","spell:spare-the-dying":"spell:spare-the-dying","spell:speak-with-animals":"spell:speak-with-animals","spell:speak-with-dead":"spell:speak-with-dead","spell:speak-with-plants":"spell:speak-with-plants","spell:spider-climb":"spell:spider-climb","spell:spike-growth":"spell:spike-growth","spell:spirit-guardians":"spell:spirit-guardians","spell:spiritual-weapon":"spell:spiritual-weapon","spell:starry-wisp":"spell:starry-wisp","spell:stinking-cloud":"spell:stinking-cloud","spell:stone-shape":"spell:stone-shape","spell:stoneskin":"spell:stoneskin","spell:storm-of-vengeance":"spell:storm-of-vengeance","spell:suggestion":"spell:suggestion","spell:summon-dragon":"spell:summon-dragon","spell:sunbeam":"spell:sunbeam","spell:sunburst":"spell:sunburst","spell:symbol":"spell:symbol","spell:telekinesis":"spell:telekinesis","spell:telepathic-bond":"spell:telepathic-bond","spell:teleport":"spell:teleport","spell:teleportation-circle":"spell:teleportation-circle","spell:thaumaturgy":"spell:thaumaturgy","spell:thunderwave":"spell:thunderwave","spell:time-stop":"spell:time-stop","spell:tiny-hut":"spell:tiny-hut","spell:tongues":"spell:tongues","spell:transport-via-plants":"spell:transport-via-plants","spell:tree-stride":"spell:tree-stride","spell:true-polymorph":"spell:true-polymorph","spell:true-resurrection":"spell:true-resurrection","spell:true-seeing":"spell:true-seeing","spell:true-strike":"spell:true-strike","spell:tsunami":"spell:tsunami","spell:unseen-servant":"spell:unseen-servant","spell:vampiric-touch":"spell:vampiric-touch","spell:vicious-mockery":"spell:vicious-mockery","spell:vitriolic-sphere":"spell:vitriolic-sphere","spell:wall-of-fire":"spell:wall-of-fire","spell:wall-of-force":"spell:wall-of-force","spell:wall-of-ice":"spell:wall-of-ice","spell:wall-of-stone":"spell:wall-of-stone","spell:wall-of-thorns":"spell:wall-of-thorns","spell:warding-bond":"spell:warding-bond","spell:water-breathing":"spell:water-breathing","spell:water-walk":"spell:water-walk","spell:web":"spell:web","spell:weird":"spell:weird","spell:wind-walk":"spell:wind-walk","spell:wind-wall":"spell:wind-wall","spell:wish":"spell:wish","spell:word-of-recall":"spell:word-of-recall","spell:zone-of-truth":"spell:zone-of-truth","equipment:club":"weapon:club","equipment:dagger":"weapon:dagger","equipment:greatclub":"weapon:greatclub","equipment:handaxe":"weapon:handaxe","equipment:javelin":"weapon:javelin","equipment:light-hammer":"weapon:light-hammer","equipment:mace":"weapon:mace","equipment:quarterstaff":"weapon:quarterstaff","equipment:sickle":"weapon:sickle","equipment:spear":"weapon:spear","equipment:dart":"weapon:dart","equipment:light-crossbow":"weapon:light-crossbow","equipment:shortbow":"weapon:shortbow","equipment:sling":"weapon:sling","equipment:battleaxe":"weapon:battleaxe","equipment:flail":"weapon:flail","equipment:glaive":"weapon:glaive","equipment:greataxe":"weapon:greataxe","equipment:greatsword":"weapon:greatsword","equipment:halberd":"weapon:halberd","equipment:lance":"weapon:lance","equipment:longsword":"weapon:longsword","equipment:maul":"weapon:maul","equipment:morningstar":"weapon:morningstar","equipment:pike":"weapon:pike","equipment:rapier":"weapon:rapier","equipment:scimitar":"weapon:scimitar","equipment:shortsword":"weapon:shortsword","equipment:trident":"weapon:trident","equipment:warhammer":"weapon:warhammer","equipment:war-pick":"weapon:war-pick","equipment:whip":"weapon:whip","equipment:blowgun":"weapon:blowgun","equipment:hand-crossbow":"weapon:hand-crossbow","equipment:heavy-crossbow":"weapon:heavy-crossbow","equipment:longbow":"weapon:longbow","equipment:musket":"weapon:musket","equipment:pistol":"weapon:pistol","equipment:padded-armor":"armor:padded-armor","equipment:leather-armor":"armor:leather-armor","equipment:studded-leather-armor":"armor:studded-leather-armor","equipment:hide-armor":"armor:hide-armor","equipment:chain-shirt":"armor:chain-shirt","equipment:scale-mail":"armor:scale-mail","equipment:breastplate":"armor:breastplate","equipment:half-plate-armor":"armor:half-plate-armor","equipment:ring-mail":"armor:ring-mail","equipment:chain-mail":"armor:chain-mail","equipment:splint-armor":"armor:splint-armor","equipment:plate-armor":"armor:plate-armor","equipment:shield":"armor:shield","equipment:acid":"gear:acid","equipment:alchemists-fire":"gear:alchemists-fire","equipment:ammunition":"gear:ammunition","equipment:antitoxin":"gear:antitoxin","equipment:arcane-focus":"gear:arcane-focus","equipment:backpack":"gear:backpack","equipment:ball-bearings":"gear:ball-bearings","equipment:barrel":"gear:barrel","equipment:basket":"gear:basket","equipment:bedroll":"gear:bedroll","equipment:bell":"gear:bell","equipment:blanket":"gear:blanket","equipment:block-and-tackle":"gear:block-and-tackle","equipment:book":"gear:book","equipment:bottle-glass":"gear:bottle-glass","equipment:bucket":"gear:bucket","equipment:burglars-pack":"gear:burglars-pack","equipment:caltrops":"gear:caltrops","equipment:candle":"gear:candle","equipment:case-crossbow-bolt":"gear:case-crossbow-bolt","equipment:case-map-or-scroll":"gear:case-map-or-scroll","equipment:chain":"gear:chain","equipment:chest":"gear:chest","equipment:climbers-kit":"gear:climbers-kit","equipment:clothes-fine":"gear:clothes-fine","equipment:clothes-travelers":"gear:clothes-travelers","equipment:component-pouch":"gear:component-pouch","equipment:costume":"gear:costume","equipment:crowbar":"gear:crowbar","equipment:diplomats-pack":"gear:diplomats-pack","equipment:druidic-focus":"gear:druidic-focus","equipment:dungeoneers-pack":"gear:dungeoneers-pack","equipment:entertainers-pack":"gear:entertainers-pack","equipment:explorers-pack":"gear:explorers-pack","equipment:flask":"gear:flask","equipment:grappling-hook":"gear:grappling-hook","equipment:healers-kit":"gear:healers-kit","equipment:holy-symbol":"gear:holy-symbol","equipment:holy-water":"gear:holy-water","equipment:hunting-trap":"gear:hunting-trap","equipment:ink":"gear:ink","equipment:ink-pen":"gear:ink-pen","equipment:jug":"gear:jug","equipment:ladder":"gear:ladder","equipment:lamp":"gear:lamp","equipment:lantern-bullseye":"gear:lantern-bullseye","equipment:lantern-hooded":"gear:lantern-hooded","equipment:lock":"gear:lock","equipment:magnifying-glass":"gear:magnifying-glass","equipment:manacles":"gear:manacles","equipment:map":"gear:map","equipment:mirror":"gear:mirror","equipment:net":"gear:net","equipment:oil":"gear:oil","equipment:paper":"gear:paper","equipment:parchment":"gear:parchment","equipment:perfume":"gear:perfume","equipment:poison-basic":"gear:poison-basic","equipment:pole":"gear:pole","equipment:pot-iron":"gear:pot-iron","equipment:potion-of-healing":"gear:potion-of-healing","equipment:pouch":"gear:pouch","equipment:priests-pack":"gear:priests-pack","equipment:quiver":"gear:quiver","equipment:ram-portable":"gear:ram-portable","equipment:rations":"gear:rations","equipment:robe":"gear:robe","equipment:rope":"gear:rope","equipment:sack":"gear:sack","equipment:scholars-pack":"gear:scholars-pack","equipment:shovel":"gear:shovel","equipment:signal-whistle":"gear:signal-whistle","equipment:spell-scroll":"gear:spell-scroll","equipment:spikes-iron":"gear:spikes-iron","equipment:spyglass":"gear:spyglass","equipment:string":"gear:string","equipment:tent":"gear:tent","equipment:tinderbox":"gear:tinderbox","equipment:torch":"gear:torch","equipment:vial":"gear:vial","equipment:waterskin":"gear:waterskin"}}
 function rulePolicy(){
 const books=sourceCatalog();
 const defaults=["srd","phb24","dmg24","mm25","xge","tce","mpmm","ftd","bmt","bigby","frhof","efoa","au"];
 const core=["srd","phb24","dmg24","mm25"];
 const aliases={...{"monster:flying-sword":"monster:animated-flying-sword","monster:rug-of-smothering":"monster:animated-rug-of-smothering","monster:azer":"monster:azer-sentinel","monster:bugbear":"monster:bugbear-warrior","monster:centaur":"monster:centaur-trooper","monster:cult-fanatic":"monster:cultist-fanatic","monster:gnoll":"monster:gnoll-warrior","monster:goblin":"monster:goblin-warrior","monster:half-red-dragon-veteran":"monster:half-dragon","monster:hobgoblin":"monster:hobgoblin-warrior","monster:kobold":"monster:kobold-warrior","monster:merfolk":"monster:merfolk-skirmisher","monster:minotaur":"monster:minotaur-of-baphomet","monster:acolyte":"monster:priest-acolyte","monster:sahuagin":"monster:sahuagin-warrior","monster:gynosphinx":"monster:sphinx-of-lore","monster:androsphinx":"monster:sphinx-of-valor","monster:thug":"monster:tough","monster:tribal-warrior":"monster:warrior-infantry","monster:veteran":"monster:warrior-veteran","monster:giant-sea-horse":"monster:giant-seahorse","monster:giant-poisonous-snake":"monster:giant-venomous-snake","monster:quipper":"monster:piranha","monster:sea-horse":"monster:seahorse","monster:swarm-of-quippers":"monster:swarm-of-piranhas","monster:swarm-of-poisonous-snakes":"monster:swarm-of-venomous-snakes","monster:poisonous-snake":"monster:venomous-snake","item:arrow-of-slaying":"item:ammunition-of-slaying","item:orb-of-dragonkind":"item:dragon-orb","item:iron-bands-of-binding":"item:iron-bands","item:deck-of-many-things":"item:mysterious-deck"},"subclass:barbarian:totem-warrior":"subclass:barbarian:wild-heart","subclass:monk:four-elements":"subclass:monk:elements","subclass:sorcerer:aberrant-mind":"subclass:sorcerer:aberrant-sorcery","subclass:sorcerer:clockwork-soul":"subclass:sorcerer:clockwork-sorcery","subclass:sorcerer:draconic-bloodline":"subclass:sorcerer:draconic-sorcery","subclass:sorcerer:wild-magic":"subclass:sorcerer:wild-magic-sorcery","subclass:wizard:school-of-abjuration":"subclass:wizard:abjurer","subclass:wizard:school-of-divination":"subclass:wizard:diviner","subclass:wizard:school-of-evocation":"subclass:wizard:evoker","subclass:wizard:school-of-illusion":"subclass:wizard:illusionist","spell:branding-smite":"spell:shining-smite","spell:feeblemind":"spell:befuddlement","subclass:monk:way-of-mercy":"subclass:monk:mercy","subclass:monk:way-of-shadow":"subclass:monk:shadow","subclass:monk:way-of-open-hand":"subclass:monk:open-hand","subclass:monk:way-of-four-elements":"subclass:monk:elements","subclass:barbarian:path-of-the-berserker":"subclass:barbarian:berserker","subclass:barbarian:path-of-the-wild-heart":"subclass:barbarian:wild-heart","subclass:barbarian:path-of-the-world-tree":"subclass:barbarian:world-tree","subclass:barbarian:path-of-the-zealot":"subclass:barbarian:zealot","subclass:bard:college-of-dance":"subclass:bard:dance","subclass:bard:college-of-glamour":"subclass:bard:glamour","subclass:bard:college-of-lore":"subclass:bard:lore","subclass:bard:college-of-valor":"subclass:bard:valor","subclass:cleric:life-domain":"subclass:cleric:life","subclass:cleric:light-domain":"subclass:cleric:light","subclass:cleric:trickery-domain":"subclass:cleric:trickery","subclass:cleric:war-domain":"subclass:cleric:war","subclass:druid:circle-of-the-land":"subclass:druid:land","subclass:druid:circle-of-the-moon":"subclass:druid:moon","subclass:druid:circle-of-the-sea":"subclass:druid:sea","subclass:druid:circle-of-the-stars":"subclass:druid:stars","subclass:monk:warrior-of-mercy":"subclass:monk:mercy","subclass:monk:warrior-of-shadow":"subclass:monk:shadow","subclass:monk:warrior-of-elements":"subclass:monk:elements","subclass:monk:warrior-of-open-hand":"subclass:monk:open-hand","subclass:paladin:oath-of-ancients":"subclass:paladin:ancients","subclass:paladin:oath-of-devotion":"subclass:paladin:devotion","subclass:paladin:oath-of-glory":"subclass:paladin:glory","subclass:paladin:oath-of-vengeance":"subclass:paladin:vengeance","subclass:warlock:archfey-patron":"subclass:warlock:archfey","subclass:warlock:celestial-patron":"subclass:warlock:celestial","subclass:warlock:fiend-patron":"subclass:warlock:fiend","subclass:warlock:great-old-one-patron":"subclass:warlock:great-old-one"};
 const canonicalKey=k=>{k=k.replace(/^magic-item:/,"item:").replace(/^(weapon|armor|gear):/,"equipment:");return Object.hasOwn(aliases,k)?aliases[k]:k};
 const catalogue=revisedCatalogueIndex(),substitutes={"monster:duergar":"monster:spy","monster:drow":"monster:priest-acolyte","monster:deep-gnome":"monster:scout","monster:svirfneblin":"monster:scout","monster:lizardfolk":"monster:scout","monster:orc":"monster:tough"};
 const replacement=k=>{const key=canonicalKey(k);return {key,required:requiredLatest[key]??null,catalogueId:catalogue[key]??null,substitute:substitutes[key]??null}};
 const requiredLatest={...{"feat:alert":"phb24","feat:crafter":"phb24","feat:healer":"phb24","feat:lucky":"phb24","feat:magic-initiate":"phb24","feat:musician":"phb24","feat:savage-attacker":"phb24","feat:skilled":"phb24","feat:tavern-brawler":"phb24","feat:tough":"phb24","feat:ability-score-improvement":"phb24","feat:grappler":"phb24","feat:archery":"phb24","feat:defense":"phb24","feat:dueling":"phb24","feat:great-weapon-fighting":"phb24","feat:protection":"phb24","feat:two-weapon-fighting":"phb24","feat:boon-of-combat-prowess":"phb24","feat:boon-of-dimensional-travel":"phb24","feat:boon-of-energy-resistance":"phb24","feat:boon-of-fate":"phb24","feat:boon-of-fortitude":"phb24","feat:boon-of-irresistible-offense":"phb24","feat:boon-of-recovery":"phb24","feat:boon-of-skill":"phb24","feat:boon-of-speed":"phb24","feat:boon-of-spell-recall":"phb24","feat:boon-of-the-night-spirit":"phb24","feat:boon-of-truesight":"phb24"},...{"class:barbarian":"phb24","subclass:barbarian:berserker":"phb24","subclass:barbarian:wild-heart":"phb24","subclass:barbarian:world-tree":"phb24","subclass:barbarian:zealot":"phb24","class:bard":"phb24","subclass:bard:dance":"phb24","subclass:bard:glamour":"phb24","subclass:bard:lore":"phb24","subclass:bard:valor":"phb24","class:cleric":"phb24","subclass:cleric:life":"phb24","subclass:cleric:light":"phb24","subclass:cleric:trickery":"phb24","subclass:cleric:war":"phb24","class:druid":"phb24","subclass:druid:land":"phb24","subclass:druid:moon":"phb24","subclass:druid:sea":"phb24","subclass:druid:stars":"phb24","class:fighter":"phb24","subclass:fighter:battle-master":"phb24","subclass:fighter:champion":"phb24","subclass:fighter:eldritch-knight":"phb24","subclass:fighter:psi-warrior":"phb24","class:monk":"phb24","subclass:monk:mercy":"phb24","subclass:monk:shadow":"phb24","subclass:monk:elements":"phb24","subclass:monk:open-hand":"phb24","class:paladin":"phb24","subclass:paladin:ancients":"phb24","subclass:paladin:devotion":"phb24","subclass:paladin:glory":"phb24","subclass:paladin:vengeance":"phb24","class:ranger":"phb24","subclass:ranger:beast-master":"phb24","subclass:ranger:fey-wanderer":"phb24","subclass:ranger:gloom-stalker":"phb24","subclass:ranger:hunter":"phb24","class:rogue":"phb24","subclass:rogue:arcane-trickster":"phb24","subclass:rogue:assassin":"phb24","subclass:rogue:soulknife":"phb24","subclass:rogue:thief":"phb24","class:sorcerer":"phb24","subclass:sorcerer:aberrant-sorcery":"phb24","subclass:sorcerer:clockwork-sorcery":"phb24","subclass:sorcerer:draconic-sorcery":"phb24","subclass:sorcerer:wild-magic-sorcery":"phb24","class:warlock":"phb24","subclass:warlock:archfey":"phb24","subclass:warlock:celestial":"phb24","subclass:warlock:fiend":"phb24","subclass:warlock:great-old-one":"phb24","class:wizard":"phb24","subclass:wizard:abjurer":"phb24","subclass:wizard:diviner":"phb24","subclass:wizard:evoker":"phb24","subclass:wizard:illusionist":"phb24","species:aasimar":"phb24","species:dragonborn":"phb24","species:dwarf":"phb24","species:elf":"phb24","species:gnome":"phb24","species:goliath":"phb24","species:halfling":"phb24","species:human":"phb24","species:orc":"phb24","species:tiefling":"phb24","background:acolyte":"phb24","background:artisan":"phb24","background:charlatan":"phb24","background:criminal":"phb24","background:entertainer":"phb24","background:farmer":"phb24","background:guard":"phb24","background:guide":"phb24","background:hermit":"phb24","background:merchant":"phb24","background:noble":"phb24","background:sage":"phb24","background:sailor":"phb24","background:scribe":"phb24","background:soldier":"phb24","background:wayfarer":"phb24","spell:shining-smite":"phb24","spell:befuddlement":"phb24","spell:cure-wounds":"phb24","spell:healing-word":"phb24","spell:magic-missile":"phb24","spell:fire-bolt":"phb24","spell:bless":"phb24"},"class:artificer":"efoa","subclass:artificer:alchemist":"efoa","subclass:artificer:armorer":"efoa","subclass:artificer:artillerist":"efoa","subclass:artificer:battle-smith":"efoa","subclass:artificer:cartographer":"efoa","subclass:artificer:reanimator":"rthw","species:goliath":"phb24","species:orc":"phb24","subclass:fighter:champion":"phb24","subclass:wizard:evoker":"phb24"};
 const kinds=["class","subclass","species","background","feat","spell","monster","item","rule","equipment","adventure"];
 const defaultProfile=()=>({edition:"2024",enabled:[...defaults],options:[],houseRules:[]});
 function assert(ok,msg){if(!ok)throw Error(msg)}
 function validateProfile(p){
  assert(p&&p.edition==="2024"&&Array.isArray(p.enabled)&&Array.isArray(p.options)&&Array.isArray(p.houseRules),"invalid rules profile");
  assert(new Set(p.enabled).size===p.enabled.length&&p.enabled.every(k=>Object.hasOwn(books,k))&&core.every(k=>p.enabled.includes(k)),"invalid enabled sources");
  if(p.homebrewPacks!==undefined)assert(Array.isArray(p.homebrewPacks)&&new Set(p.homebrewPacks).size===p.homebrewPacks.length&&p.homebrewPacks.every(id=>Object.hasOwn(homebrewPacks(),id)&&homebrewPacks()[id].sources.every(source=>p.enabled.includes(source))),"invalid homebrew pack selection");
  const ids=new Set();
  for(const o of p.options){
   assert(o&&typeof o.key==="string"&&kinds.includes(o.key.split(":")[0])&&/^[a-z][a-z0-9:-]*$/.test(o.key)&&typeof o.name==="string"&&o.name.trim()&&Object.hasOwn(books,o.source)&&typeof o.version==="string"&&o.version.trim(),"invalid option");
   assert(["reference","manual-verified","implemented"].includes(o.status)&&typeof o.locator==="string"&&o.locator.trim(),"option needs provenance");
   assert(o.status!=="implemented","supplement implementation requires reviewed engine code, not save metadata");
   assert(o.compatibility==="2024"||o.compatibility==="adapted-legacy"||o.compatibility==="unreviewed","invalid compatibility");
   if(o.packManaged!==undefined)assert(Object.hasOwn(homebrewPacks(),o.packManaged)&&homebrewPacks()[o.packManaged].options.some(x=>x.key===o.key&&x.source===o.source&&x.version===o.version),"invalid managed option");
   const id=o.key+"@"+o.source+"@"+o.version;assert(!ids.has(id),"duplicate option version");ids.add(id);
  }
  for(const h of p.houseRules)assert(h&&typeof h.id==="string"&&h.id.trim()&&typeof h.text==="string"&&h.text.trim(),"invalid house rule");
  return p;
 }
 function select(p,key){
  validateProfile(p);
  key=canonicalKey(key);const versions=p.options.filter(o=>canonicalKey(o.key)===key&&p.enabled.includes(o.source)&&(!o.packManaged||(p.homebrewPacks??[]).includes(o.packManaged)));
  const required=requiredLatest[key];
  if(required&&!p.enabled.includes(required))return {status:"unavailable",reason:"revised source not enabled",required};
  if(required&&!versions.some(o=>o.source===required))return {status:"reference-required",required,reason:"revised option must be verified"};
  const ranked=versions.filter(o=>!required||o.source===required).sort((a,b)=>(books[a.source].kind==="third-party")-(books[b.source].kind==="third-party")||(books[b.source].year??-1)-(books[a.source].year??-1));
  if(!ranked.length)return catalogue[key]?{status:"reference-required",reason:"revised SRD reference available; check exact source",catalogueId:catalogue[key]}:{status:"reference-required",reason:"option not registered"};
  const newest=ranked[0];if(ranked.length>1&&(books[newest.source].kind==="third-party")===(books[ranked[1].source].kind==="third-party")&&(books[ranked[1].source].year===undefined||books[newest.source].year===undefined||books[ranked[1].source].year===books[newest.source].year))return {status:"review-required",reason:"same-year versions need explicit resolution"};
  if(newest.compatibility==="unreviewed"||newest.status==="reference")return {status:"review-required",option:newest};
  return {status:"manual-only",option:newest};
 }
 function compatibility(p,key,source){
  validateProfile(p);assert(typeof key==="string"&&kinds.includes(canonicalKey(key).split(":")[0])&&Object.hasOwn(books,source),"unknown option or source");const canonical=canonicalKey(key),kind=canonical.split(":")[0],book=books[source],required=requiredLatest[canonical]??null,thirdParty=book.kind==="third-party",registered=p.options.some(o=>canonicalKey(o.key)===canonical&&o.source===source&&p.enabled.includes(source)&&(!o.packManaged||(p.homebrewPacks??[]).includes(o.packManaged)));
  const result={key,canonical,source,required,thirdParty,registered,automation:"not-established",catalogueId:catalogue[canonical]??null,substitute:substitutes[canonical]??null,guidance:[]};
  if(!p.enabled.includes(source))return {...result,eligibility:"source-disabled"};
  if(required&&!thirdParty&&source!==required&&source!=="srd")return {...result,eligibility:"superseded",guidance:["Use the verified revised option; do not silently fall back to the old version."]};
  if(source==="srd"&&required&&!["phb24","dmg24","mm25"].includes(required))return {...result,eligibility:"superseded"};
  const revised=book.kind==="revised"||book.kind==="core";
  if(!revised){if(kind==="species")result.guidance.push("Ignore legacy species ability increases; preserve other reviewed species traits.");if(kind==="background")result.guidance.push("Apply background increases and choose an Origin feat only if no feat is provided.");if(kind==="subclass")result.guidance.push("Use revised base class progression, including level-three subclass entry and revised class spell list where applicable.");if(kind==="adventure")result.guidance.push("Preserve published story; review encounter conversions and log changes.");if(["spell","feat","item","monster","equipment"].includes(kind))result.guidance.push("Use revised counterpart if verified; otherwise retain the older option after review.");}
  if(thirdParty)result.guidance.push("Campaign opt-in is not publisher certification or automation; verify feature interactions.");
  if(!required&&!revised)result.guidance.push("Check the exact option for newer replacements; this registry is not exhaustive.");
  if(!revised&&!thirdParty&&catalogue[canonical])return {...result,eligibility:"replacement-review",guidance:[...result.guidance,"A revised SRD reference exists; verify identity and use the revised version where it supersedes this option."]};
  if(!revised&&!thirdParty&&substitutes[canonical])return {...result,eligibility:"substitute-review",guidance:[...result.guidance,"Wizards recommends this SRD substitute; review encounter differences before replacing."]};
  return {...result,eligibility:revised?"revised":thirdParty?"third-party-eligible":kind==="class"?"class-review-required":"legacy-eligible",availability:registered?"reference-registered":"source-review-needed",resolution:select(p,canonical)}
 }
 function legacyOrigin(input){
  const abilities=["str","dex","con","int","wis","cha"];assert(input&&input.background&&Array.isArray(input.background.increases)&&input.background.increases.length===3&&input.background.increases.every(x=>abilities.includes(x)),"choose three +1 increments or +2/+1");
  const increases={};for(const k of input.background.increases)increases[k]=(increases[k]??0)+1;assert(Object.values(increases).every(n=>n<=2),"cannot put +3 into one ability");
  const feat=input.background.feat??input.chosenOriginFeat;assert(typeof feat==="string"&&feat.trim(),"choose an Origin feat if background has none");if(input.background.feat)assert(!input.chosenOriginFeat||input.chosenOriginFeat===input.background.feat,"no additional Origin feat from legacy conversion");else assert(input.originFeatVerified===true,"verify selected Origin feat");
  return {increases,feat,ignoredSpeciesIncreases:true,requiresReview:["Species traits and background proficiencies/equipment","Feat prerequisites and effects"]};
 }
 function legacySubclassLevels(levels,firstSubclassLevel=3){assert(firstSubclassLevel===3&&Array.isArray(levels)&&levels.length>0&&levels.every(n=>Number.isInteger(n)&&n>=1&&n<=20),"invalid subclass feature levels");return levels.map(original=>({original,earliest:Math.max(3,original),reviewTiming:true}));}
 return {books,core,defaultProfile,validateProfile,select,compatibility,canonicalKey,legacyOrigin,legacySubclassLevels,replacement,referenceIndex:()=>JSON.parse(JSON.stringify(catalogue)),replacementIndex:()=>({aliases:JSON.parse(JSON.stringify(aliases)),required:JSON.parse(JSON.stringify(requiredLatest)),substitutes:JSON.parse(JSON.stringify(substitutes))})};
}
 function characterDraft(input,profile=null){
 const abilities=["str","dex","con","int","wis","cha"];
 const classes={artificer:[8,["con","int"]],barbarian:[12,["str","con"]],bard:[8,["dex","cha"]],cleric:[8,["wis","cha"]],druid:[8,["int","wis"]],fighter:[10,["str","con"]],monk:[8,["str","dex"]],paladin:[10,["wis","cha"]],ranger:[10,["str","dex"]],rogue:[8,["dex","int"]],sorcerer:[6,["con","cha"]],warlock:[8,["wis","cha"]],wizard:[6,["int","wis"]]};
 const backgrounds={acolyte:{abilities:["int","wis","cha"],feat:"Magic Initiate (Cleric)",skills:["insight","religion"]},criminal:{abilities:["dex","con","int"],feat:"Alert",skills:["sleight-of-hand","stealth"]},sage:{abilities:["con","int","wis"],feat:"Magic Initiate (Wizard)",skills:["arcana","history"]},soldier:{abilities:["str","dex","con"],feat:"Savage Attacker",skills:["athletics","intimidation"]}};
 const species=["dragonborn","dwarf","elf","gnome","goliath","halfling","human","orc","tiefling"];
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 check(input&&typeof input.name==="string"&&input.name.trim().length>0&&input.name.length<=100,"name required");
 check(Object.hasOwn(classes,input.class),"unsupported class draft; verify supplemental options first");
 check(Object.hasOwn(backgrounds,input.background)&&species.includes(input.species),"unsupported origin draft");
 check(input.scores&&Object.keys(input.scores).length===6&&abilities.every(k=>Number.isInteger(input.scores[k])&&input.scores[k]>=8&&input.scores[k]<=15),"invalid base scores");
 const values=abilities.map(k=>input.scores[k]);
 if(input.method==="standard")check(values.slice().sort((a,b)=>a-b).join(",")==="8,10,12,13,14,15","invalid standard array");
 else if(input.method==="point-buy"){const cost=[0,1,2,3,4,5,7,9];check(values.reduce((n,v)=>n+cost[v-8],0)===27,"point buy must spend 27 points")}
 else check(false,"only standard array and point buy supported");
 const bg=backgrounds[input.background],boosts=input.boosts;
 check(boosts&&Object.keys(boosts).every(k=>bg.abilities.includes(k))&&Object.values(boosts).every(x=>Number.isInteger(x)&&x>=1&&x<=2)&&Object.values(boosts).reduce((n,x)=>n+x,0)===3,"invalid background boosts");
 const scores=Object.fromEntries(abilities.map(k=>[k,input.scores[k]+(boosts[k]??0)]));
 const mods=Object.fromEntries(abilities.map(k=>[k,Math.floor((scores[k]-10)/2)]));
 const [hitDie,saveProficiencies]=classes[input.class];
 return {status:"draft",name:input.name,class:input.class,species:input.species,background:input.background,level:1,baseScores:{...input.scores},scores,mods,hitDie,maxHp:Math.max(1,hitDie+mods.con),proficiency:2,saveProficiencies,backgroundSkills:bg.skills,originFeat:bg.feat,source:input.class==="artificer"?"efoa":"srd",...(input.class==="artificer"?{spellAbility:"int",subclassOptions:profile?artificerOptions(profile):["alchemist","armorer","artillerist","battle-smith","cartographer"],subclassLevel:3}:{}),pending:["species traits and choices","class features and choices","skills and languages","equipment and proficiencies","origin feat choices and mechanics","spell choices if applicable","engine support validation"],readyForPlay:false};
}

 function optionSlug(x){return String(x).toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")}
 function referenceSpec(r){check(r&&typeof r.key==="string"&&/^[a-z][a-z0-9:-]{1,160}$/.test(r.key)&&words(r.source,100)&&Object.hasOwn(policy.books,r.source)&&words(r.locator,500)&&["reviewed","revised-srd"].includes(r.review),"invalid rule provenance");return copy(r)}
 function reviewedReference(profile,raw,expected){const r=referenceSpec(raw),key=policy.canonicalKey(r.key);check(key===policy.canonicalKey(expected),"rule reference does not match option");const v=policy.compatibility(profile,r.key,r.source);check(!["source-disabled","superseded"].includes(v.eligibility),"rule source disabled or superseded: "+r.key);if(r.review==="revised-srd")check(r.source==="srd"&&v.catalogueId&&r.locator===v.catalogueId,"SRD reference mismatch");else check(r.review==="reviewed","source review required");check(v.eligibility!=="replacement-review"||r.retainedLegacy===true&&words(r.reason,500),"revised counterpart requires resolution");check(v.eligibility!=="substitute-review"||words(r.reason,500),"review suggested encounter substitute");return r}
 function characterRuleReview(profile,r){
  const refs=(r.ruleRefs??[]).map(referenceSpec),needs=[],used=[],resolved=[];
  const keys=[...r.classes.flatMap(c=>["class:"+c.name,...(c.subclass?["subclass:"+c.name+":"+optionSlug(c.subclass)]:[])]),"species:"+optionSlug(r.species),"background:"+optionSlug(r.background),...r.spells.map(x=>"spell:"+optionSlug(x)),...r.inventory.filter(i=>/^(item|magic-item|weapon|armor|gear|equipment):/.test(i.id)).map(i=>i.id)];
  for(const k of new Set(keys)){const key=policy.canonicalKey(k),ref=refs.find(x=>policy.canonicalKey(x.key)===key),target=policy.replacement(key);if(ref){used.push(ref);resolved.push(reviewedReference(profile,ref,key));continue}if(target.required){check(profile.enabled.includes(target.required),"required source disabled: "+key);if(k!==key)needs.push({key:k,reason:"renamed option needs reviewed provenance"});continue}if(target.catalogueId)continue;needs.push({key,reason:"no indexed revised source; provide reviewed rule reference"})}
  check(refs.every(x=>used.includes(x)),"unused character rule reference");return {needs,resolved}
 }
 function importSpec(raw){
  check(raw&&raw.schema==="dmgpt-character-1"&&words(raw.name,100),"invalid character import format");
  const abilities=["str","dex","con","int","wis","cha"],classes=["artificer","barbarian","bard","cleric","druid","fighter","monk","paladin","ranger","rogue","sorcerer","warlock","wizard"],dice={artificer:8,barbarian:12,bard:8,cleric:8,druid:8,fighter:10,monk:8,paladin:10,ranger:10,rogue:8,sorcerer:6,warlock:8,wizard:6};
  check(Array.isArray(raw.classes)&&raw.classes.length>=1&&raw.classes.length<=13&&new Set(raw.classes.map(c=>c.name)).size===raw.classes.length&&raw.classes.every(c=>classes.includes(c.name)&&int(c.level,1,20)&&(!c.subclass||words(c.subclass,100))),"invalid class levels");
  const level=raw.classes.reduce((n,c)=>n+c.level,0);check(level<=20,"level exceeds 20");check(raw.scores&&abilities.every(k=>int(raw.scores[k],1,30)),"review final ability scores");
  const mods=Object.fromEntries(abilities.map(k=>[k,Math.floor((raw.scores[k]-10)/2)]));check(raw.saves&&abilities.every(k=>int(raw.saves[k],-20,40)),"review final saving throws");
  check(words(raw.species,100)&&words(raw.background,100)&&int(raw.xp,0,1000000)&&int(raw.hp,1,raw.maxHp)&&int(raw.maxHp,1,100000)&&int(raw.tempHp,0,100000)&&int(raw.ac,1,100)&&int(raw.speed,0,500)&&int(raw.gold,0,100000000),"missing or invalid reviewed sheet statistics");
  check(Array.isArray(raw.attacks)&&raw.attacks.length>=1&&raw.attacks.length<=20&&new Set(raw.attacks.map(a=>a.id)).size===raw.attacks.length,"review at least one attack");for(const a of raw.attacks){check(key(a.id)&&["acid","bludgeoning","cold","fire","force","lightning","necrotic","piercing","poison","psychic","radiant","slashing","thunder"].includes(a.type)&&typeof a.melee==="boolean","invalid attack definition");attackSpec(a)}
  const attacks=raw.attacks.map(a=>Object.fromEntries(Object.entries(a).filter(([k])=>["id","name","bonus","dice","sides","mod","range","longRange","type","melee"].includes(k))));
  const strings=(a,max)=>Array.isArray(a)&&a.length<=max&&a.every(x=>words(x,200));
  check(strings(raw.spells,500)&&strings(raw.features,500)&&strings(raw.skills,100)&&strings(raw.languages,100),"review spell/features/skill/language lists");
  check(raw.slots&&raw.maxSlots&&Object.keys(raw.slots).length===Object.keys(raw.maxSlots).length&&Object.keys(raw.maxSlots).every(k=>/^[1-9]$/.test(k)&&int(raw.maxSlots[k],0,20)&&int(raw.slots[k],0,raw.maxSlots[k])),"review spell slots");
  check(Array.isArray(raw.inventory)&&raw.inventory.length<=500&&new Set(raw.inventory.map(i=>i.id)).size===raw.inventory.length&&raw.inventory.every(i=>typeof i.id==="string"&&/^[a-z0-9][a-z0-9:-]{0,99}$/.test(i.id)&&words(i.name,200)&&int(i.qty,1,100000)&&typeof i.equipped==="boolean"&&typeof i.attuned==="boolean"),"review inventory");
  check(int(raw.hitDice,0,level)&&int(raw.initiative,-20,40),"review hit dice/initiative");
  check(raw.spellAbility===undefined||abilities.includes(raw.spellAbility),"invalid spell ability");check(!raw.spells.length||raw.spellAbility!==undefined,"review spellcasting ability");
  if(raw.ruleRefs!==undefined)check(Array.isArray(raw.ruleRefs)&&raw.ruleRefs.length<=1000&&new Set(raw.ruleRefs.map(x=>policy.canonicalKey(x.key))).size===raw.ruleRefs.length,"invalid character rule references");
  const record={...(raw.ruleRefs?{ruleRefs:raw.ruleRefs.map(referenceSpec)}:{}),schema:raw.schema,name:raw.name,classes:raw.classes.map(c=>({name:c.name,level:c.level,...(c.subclass?{subclass:c.subclass}:{})})),species:raw.species,background:raw.background,scores:Object.fromEntries(abilities.map(k=>[k,raw.scores[k]])),saves:Object.fromEntries(abilities.map(k=>[k,raw.saves[k]])),xp:raw.xp,hp:raw.hp,maxHp:raw.maxHp,tempHp:raw.tempHp,ac:raw.ac,speed:raw.speed,gold:raw.gold,attacks,spells:[...raw.spells],features:[...raw.features],skills:[...raw.skills],languages:[...raw.languages],slots:copy(raw.slots),maxSlots:copy(raw.maxSlots),inventory:raw.inventory.map(i=>({id:i.id,name:i.name,qty:i.qty,equipped:i.equipped,attuned:i.attuned})),hitDice:raw.hitDice,initiative:raw.initiative,...(raw.spellAbility?{spellAbility:raw.spellAbility}:{}),source:["ddb-json","ddb-pdf","manual-json"].includes(raw.source)?raw.source:"manual-json"};
  const blockers=[];if(new Set(raw.classes.map(c=>dice[c.name])).size>1)blockers.push("Mixed hit dice need per-class recovery support");if(raw.classes.some(c=>c.name==="warlock"))blockers.push("Pact Magic needs separate slot tracking");if(raw.classes.length>1&&raw.spells.length)blockers.push("Multiclass spellcasting needs per-class ability support");
  const manual=["Imported class/subclass features, feats, item effects, proficiency details and resource counters require DM adjudication","Spell list retained as reference; only implemented spells may be resolved mechanically","Equipment AC and attack values are reviewed snapshots; changing equipment is not automated","Import does not verify character legality"];
  return {record,level,mods,hitDie:dice[raw.classes[0].name],blockers,manual}
 }
 function ddbReview(input){
  const d=input?.data??input;check(d&&words(d.name,100)&&Array.isArray(d.classes)&&d.classes.length>0&&Array.isArray(d.stats),"not a recognized D&D Beyond character payload");
  const names=["str","dex","con","int","wis","cha"],baseScores={};for(const row of d.stats)if(int(row.id,1,6)&&int(row.value,1,30))baseScores[names[row.id-1]]=row.value;
  const list=Array.isArray(d.inventory)?d.inventory.slice(0,500).map(i=>({externalId:String(i.id??""),name:String(i.definition?.name??i.name??"Unknown item").slice(0,200),qty:i.quantity??null,equipped:i.equipped??null,attuned:i.isAttuned??null})):[];
  const classes=d.classes.map(c=>({name:String(c.definition?.name??"").toLowerCase(),level:c.level??null,subclass:c.subclassDefinition?.name??null}));
  const spellNames=[...new Set([...(Array.isArray(d.classSpells)?d.classSpells.flatMap(c=>c.spells??[]):[]),...Object.values(d.spells??{}).flatMap(v=>Array.isArray(v)?v:[])].map(x=>x?.definition?.name).filter(x=>typeof x==="string"))];
  const featureNames=[...new Set([...d.classes.flatMap(c=>(c.classFeatures??[]).map(x=>x.definition?.name)),...(d.feats??[]).map(x=>x.definition?.name)].filter(x=>typeof x==="string"))];
  return {kind:"ddb-review",name:d.name,classes,baseScores,species:d.race?.fullName??d.race?.baseName??null,background:d.background?.definition?.name??null,xp:d.currentXp??null,rawHP:{base:d.baseHitPoints??null,bonus:d.bonusHitPoints??null,override:d.overrideHitPoints??null,removed:d.removedHitPoints??null,temp:d.temporaryHitPoints??null},inventory:list,spellNames,featureNames,reviewRequired:["Final ability scores (base values omit modifiers/overrides)","Final HP, AC, speed, saves, initiative, attack formulas","Spell slots and hit dice remaining, currencies and resource counters","Equipment effects, class features and rules version"],readyForPlay:false}
 }
 function importComparison(state,raw){
  const v=importSpec(raw),a=Object.values(state.actors).find(x=>x.control==="player"),sourceReview=characterRuleReview(state.rules??policy.defaultProfile(),v.record);return {sourceReview,incoming:v.record,level:v.level,blockers:v.blockers,manual:v.manual,existing:{name:a.name,level:a.level,hp:a.hp,maxHp:a.maxHp,xp:a.xp,ac:a.ac,gold:a.gold,slots:copy(a.slots),inventory:copy(a.inventory)},canInitialize:!state.combat&&!a.characterFinalized&&a.level===1&&a.xp===0&&state.events.every(e=>["rulesProfile","homebrewPack","configure","draftCharacter"].includes(e.command.type)),overwrite:false}
 }

 function starterBuild(input,choices){
 const d=characterDraft(input);
 if(d.class!=="fighter"||d.species!=="human"||d.background!=="soldier")throw Error("starter finalization supports Human Soldier Fighter only");
 const allowed=["acrobatics","animal-handling","history","insight","persuasion","perception","survival"],all=["acrobatics","animal-handling","arcana","athletics","deception","history","insight","intimidation","investigation","medicine","nature","perception","performance","persuasion","religion","sleight-of-hand","stealth","survival"];
 if(!choices||!Array.isArray(choices.classSkills)||choices.classSkills.length!==2||new Set(choices.classSkills).size!==2||!choices.classSkills.every(k=>allowed.includes(k))||!all.includes(choices.humanSkill)||[...choices.classSkills,...d.backgroundSkills].includes(choices.humanSkill))throw Error("choose distinct skill proficiencies");
 if(!["small","medium"].includes(choices.size)||choices.style!=="defense"||choices.humanFeat!=="tough"||choices.equipment!=="sword-and-board")throw Error("unsupported starter choices");
 if(!Array.isArray(choices.languages)||choices.languages.length!==2||new Set(choices.languages).size!==2||!choices.languages.every(x=>["draconic","dwarvish","elvish","giant","gnomish","goblin","halfling","orc","common-sign-language"].includes(x)))throw Error("choose two standard languages other than Common");
 if(!["dice-set","dragonchess-set","playing-card-set","three-dragon-ante-set"].includes(choices.gamingSet))throw Error("choose gaming set proficiency");
 if(d.scores.str<13)throw Error("starter armor requires Strength 13 to avoid speed penalty");
 return {name:d.name,class:"fighter",species:"human",background:"soldier",level:1,scores:d.scores,ability:d.mods,proficiency:2,maxHp:d.maxHp+2,hp:d.maxHp+2,ac:19,speed:30,size:choices.size,hitDie:10,hitDice:1,saveProficiencies:d.saveProficiencies,skills:[...d.backgroundSkills,...choices.classSkills,choices.humanSkill],languages:["common",...choices.languages],toolProficiencies:[choices.gamingSet],feats:["savage-attacker","tough","defense"],heroicInspiration:false,masteries:["longsword","greatsword","mace"],resources:{secondWind:{current:2,max:2}},attack:{id:"longsword",name:"Longsword",bonus:d.mods.str+2,dice:1,sides:8,mod:d.mods.str,range:5,type:"slashing",melee:true,mastery:"sap"},equipment:{armor:"chain-mail",shield:true,weapon:"longsword"},inventory:[{id:"chain-mail",qty:1},{id:"shield",qty:1},{id:"longsword",qty:1},{id:"greatsword",qty:1},{id:"mace",qty:1},{id:"explorers-pack",qty:1},{id:choices.gamingSet,qty:1}],gold:205-75-10-15-50-5-10-(choices.gamingSet==="dragonchess-set"?1:choices.gamingSet==="three-dragon-ante-set"?1:0),status:"starter-supported",manualFeatures:["Heroic Inspiration reroll and transfer","Savage Attacker optional reroll","equipment pack contents and encumbrance","changing weapon and armor outside current supported loadout"]};
 }
 const policy=rulePolicy();
 const copy=x=>JSON.parse(JSON.stringify(x));
 const fail=m=>{throw Error(m)};
 const check=(b,m)=>{if(!b)fail(m)};
 const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 const distance=(a,b)=>5*Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
 const roll=(n,s)=>{check(int(n,1,100)&&int(s,2,100),"invalid dice");return Array.from({length:n},()=>1+Math.floor(random()*s))};
 const sum=a=>a.reduce((x,y)=>x+y,0);
 const d20=(mode=0)=>{check([-1,0,1].includes(mode),"invalid roll mode");const dice=roll(mode?2:1,20);return {dice,value:mode===1?Math.max(...dice):mode===-1?Math.min(...dice):dice[0]}};
 const entity=(s,id)=>Object.hasOwn(s.actors,id)?s.actors[id]:fail("unknown actor "+id);
 const blocked=(s,p)=>s.map.walls.some(w=>w.x===p.x&&w.y===p.y)||(geometry(s).obstacles??[]).some(o=>o.x===p.x&&o.y===p.y&&o.blocksMove);
 const occupied=(s,p,id)=>Object.values(s.actors).some(a=>onMap(s,a)&&a.id!==id&&a.hp>0&&a.pos.x===p.x&&a.pos.y===p.y);
 const point=(s,p)=>p&&int(p.x,0,s.map.width-1)&&int(p.y,0,s.map.height-1);

 function adventureCatalog(){return {...{"call-of-the-netherdeep":{"id":"call-of-the-netherdeep","title":"Critical Role: Call of the Netherdeep","publisher":"Wizards of the Coast","year":2022,"edition":"2014-5e","levels":[3,12],"genre":"heroic fantasy","url":"https://www.dndbeyond.com/sources/dnd/cotn","availability":"source-required","source":"cotn"},"frozen-sick":{"id":"frozen-sick","title":"Frozen Sick","publisher":"Wizards of the Coast","year":2020,"edition":"2014-5e","levels":[1,3],"genre":"arctic mystery","url":"https://www.dndbeyond.com/sources/dnd/wa/frozen-sick","availability":"public-reference","source":"egtw"},"tide-of-retribution":{"id":"tide-of-retribution","title":"Tide of Retribution","publisher":"Wizards of the Coast","year":2020,"edition":"2014-5e","levels":[1,3],"genre":"Wildemount starter adventure","url":"https://www.dndbeyond.com/sources/dnd/egtw","availability":"source-required","source":"egtw"},"dangerous-designs":{"id":"dangerous-designs","title":"Dangerous Designs","publisher":"Wizards of the Coast","year":2020,"edition":"2014-5e","levels":[1,3],"genre":"Wildemount starter adventure","url":"https://www.dndbeyond.com/sources/dnd/egtw","availability":"source-required","source":"egtw"},"unwelcome-spirits":{"id":"unwelcome-spirits","title":"Unwelcome Spirits","publisher":"Wizards of the Coast","year":2020,"edition":"2014-5e","levels":[1,3],"genre":"Wildemount starter adventure","url":"https://www.dndbeyond.com/sources/dnd/egtw","availability":"source-required","source":"egtw"}},
  "curse-of-strahd":{id:"curse-of-strahd",title:"Curse of Strahd",publisher:"Wizards of the Coast",year:2016,edition:"2014-5e",levels:[1,10],genre:"gothic horror",url:"https://www.dndbeyond.com/sources/dnd/cos",availability:"source-required"},
  "descent-into-avernus":{id:"descent-into-avernus",title:"Baldur's Gate: Descent into Avernus",publisher:"Wizards of the Coast",year:2019,edition:"2014-5e",levels:[1,13],genre:"dark fantasy",url:"https://www.dndbeyond.com/sources/dnd/bgdia",availability:"source-required"}
 }}
 function adventureSpec(a){
  check(a&&a.schema==="dmgpt-adventure-1"&&key(a.id)&&words(a.title,150)&&words(a.version,100)&&["published","original"].includes(a.kind)&&["2014-5e","2024-5e"].includes(a.edition),"invalid adventure pack");
  if(a.kind==="published"){const d=adventureCatalog()[a.id];check(d&&a.title===d.title&&a.edition===d.edition&&a.sourceUrl===d.url,"published adventure provenance mismatch")}
  check(Array.isArray(a.nodes)&&a.nodes.length>0&&a.nodes.length<=1000&&new Set(a.nodes.map(n=>n.id)).size===a.nodes.length,"invalid adventure nodes");
  const ids=new Set(a.nodes.map(n=>n.id));check(ids.has(a.entry),"missing entry node");
  for(const n of a.nodes){check(key(n.id)&&words(n.title,150)&&words(n.locator,500)&&Array.isArray(n.links)&&new Set(n.links).size===n.links.length&&n.links.every(id=>ids.has(id)),"invalid adventure node");check(n.playerTitle===undefined||words(n.playerTitle,150),"invalid player title");check(n.level===undefined||int(n.level,1,20),"invalid recommended level")}
  return a
 }
 function adventureStateSpec(a){
  adventureSpec(a.pack);const ids=new Set(a.pack.nodes.map(n=>n.id));check(ids.has(a.current)&&Array.isArray(a.visited)&&a.visited.includes(a.current)&&new Set(a.visited).size===a.visited.length&&a.visited.every(id=>ids.has(id)),"invalid adventure position");
  check(Array.isArray(a.reviews)&&a.reviews.every(r=>ids.has(r.node)&&words(r.locator,500)&&words(r.reason,2000)&&["source-reviewed","original-authored"].includes(r.status)&&r.status===(a.pack.kind==="published"?"source-reviewed":"original-authored")),"invalid adventure source review");
  check(Array.isArray(a.adaptations)&&a.adaptations.every(r=>ids.has(r.node)&&words(r.locator,500)&&words(r.change,2000)&&words(r.reason,2000)&&["rules","difficulty","table-preference","player-consequence"].includes(r.kind)),"invalid adaptation log");
  check(Array.isArray(a.discoveries)&&new Set(a.discoveries.map(d=>d.id)).size===a.discoveries.length&&a.discoveries.every(d=>key(d.id)&&ids.has(d.node)&&words(d.text,2000)),"invalid adventure discoveries");return a
 }
 function adventureGate(s){const a=s.adventure;if(!a)return {ready:false,reason:"no adventure selected"};const n=a.pack.nodes.find(x=>x.id===a.current),r=a.reviews.filter(x=>x.node===n.id).at(-1);return {ready:!!r,reason:r?"DM source review recorded (not independent verification)":"inspect the authorized source before narrating this scene",node:n.id,locator:n.locator,sourceUrl:a.pack.sourceUrl??null}}
 function adventurePublic(s){const a=s.adventure;if(!a)return null;const n=a.pack.nodes.find(x=>x.id===a.current);return {title:a.pack.title,kind:a.pack.kind,edition:a.pack.edition,location:n.playerTitle??null,discoveries:a.discoveries.map(({id,text})=>({id,text}))}}

 function validate(s){
  check(s.schema===1&&int(s.revision,0,Number.MAX_SAFE_INTEGER),"invalid schema/revision");if(s.rules)policy.validateProfile(s.rules);if(s.adventure)adventureStateSpec(s.adventure);if(s.config)validateConfig(s.config);if(s.maps){check(Object.hasOwn(s.maps,s.activeMap),"active map missing");for(const [id,m] of Object.entries(s.maps)){mapSpec(m);check(id===m.id&&m.links.every(l=>Object.hasOwn(s.maps,l.to)),"invalid map registry")}const m=s.maps[s.activeMap];check(m.scaleFeet===5&&s.map.width===m.width&&s.map.height===m.height&&JSON.stringify(s.map.walls)===JSON.stringify(m.walls)&&JSON.stringify(s.map.difficult)===JSON.stringify(m.difficult),"active geometry mismatch");}if(s.progress){check(Array.isArray(s.progress.awards)&&Array.isArray(s.progress.milestones)&&s.progress.pendingLevels&&new Set(s.progress.awards.map(a=>a.id)).size===s.progress.awards.length,"invalid progress ledger");}if(s.characterDraft)check(s.characterDraft.status==="draft"&&s.characterDraft.readyForPlay===false,"invalid character draft");
  check(s.map&&int(s.map.width,1,200)&&int(s.map.height,1,200)&&Array.isArray(s.map.walls)&&Array.isArray(s.map.difficult),"invalid map");
  check(Object.values(s.actors).filter(a=>a.control==="player").length===1,"exactly one player");
  for(const [id,a] of Object.entries(s.actors)){
   check(a.id===id&&["player","companion","enemy"].includes(a.control),"invalid actor");if(a.pet){check(a.control==="companion"&&s.actors[a.pet.owner]?.control==="player"&&["steel-defender","custom"].includes(a.pet.kind)&&["free","owner-bonus","no-attack"].includes(a.pet.actionPolicy)&&Array.isArray(a.pet.upgrades),"invalid owned companion");if(a.pet.kind==="steel-defender")check(a.pet.actionPolicy==="owner-bonus"&&int(a.resources?.repair?.current,0,3)&&a.resources.repair.max===3,"invalid Steel Defender resources");check(a.inventory.filter(i=>i.attuned&&i.qty>0).length<=3,"pet attunement limit")}
   check(int(a.hp,0,a.maxHp)&&int(a.maxHp,1,100000)&&int(a.tempHp,0,100000),"invalid HP");
   check(int(a.ac,1,100)&&int(a.speed,0,500)&&(onMap(s,a)?point(s,a.pos)&&!blocked(s,a.pos):Object.hasOwn(s.maps,a.mapId)&&int(a.pos.x,0,s.maps[a.mapId].width-1)&&int(a.pos.y,0,s.maps[a.mapId].height-1)),"invalid statistics or position");
   check(!onMap(s,a)||!a.hp||!occupied(s,a.pos,a.id),"overlapping actors");if(a.profile)profileSpec(a.profile);
   check(int(a.level,1,20)&&int(a.xp,0,1000000)&&int(a.gold,0,100000000),"invalid progression");
   check(int(a.death.success,0,3)&&int(a.death.failure,0,3)&&!(a.hp>0&&(a.death.success||a.death.failure||a.death.dead||a.death.stable)),"invalid death saves");
   check(Array.isArray(a.conditions)&&a.conditions.every(x=>["prone","poisoned","blinded","restrained","incapacitated","stunned","paralyzed","unconscious","deafened"].includes(x))&&new Set(a.conditions).size===a.conditions.length&&Array.isArray(a.inventory)&&Array.isArray(a.known)&&Array.isArray(a.spells)&&a.slots&&a.maxSlots,"invalid trackers");
   for(const [k,v] of Object.entries(a.slots))check(int(v,0,a.maxSlots[k]),"invalid spell slots");
   for(const [k,v] of Object.entries(a.maxSlots))check(int(v,0,100)&&int(a.slots[k],0,v),"missing spell slot");
   check(int(a.hitDice,0,a.level)&&int(a.hitDie,4,12),"invalid hit dice");if(a.attackOptions){check(Array.isArray(a.attackOptions)&&a.attackOptions.length>0&&a.attackOptions.length<=20&&new Set(a.attackOptions.map(x=>x.id)).size===a.attackOptions.length,"invalid attack options");for(const x of a.attackOptions){check(key(x.id),"invalid attack id");attackSpec(x)}check(a.attackOptions.some(x=>JSON.stringify(x)===JSON.stringify(a.attack)),"default attack not in options")}if(a.initiativeModifier!==undefined)check(int(a.initiativeModifier,-10,25),"invalid initiative modifier");if(a.saveModifiers)check(["str","dex","con","int","wis","cha"].every(k=>int(a.saveModifiers[k],-10,25)),"invalid save modifiers");if(a.catalogueRef)check(a.control==="enemy"&&typeof a.catalogueRef.id==="string"&&words(a.catalogueRef.source,100)&&a.catalogueRef.coverage==="basic-attacks","invalid creature provenance");for(const key of ["resistances","immunities","vulnerabilities","conditionImmunities"])if(a[key])check(Array.isArray(a[key])&&a[key].every(x=>typeof x==="string"),"invalid defense");if(a.mageArmor)check(a.class==="warlock"&&hasInvocation(a,"armor-of-shadows")&&!a.equipment?.armor&&!a.equipment?.shield&&int(a.mageArmor.baseAc,1,40)&&Number.isSafeInteger(a.mageArmor.expiresMinute)&&a.mageArmor.expiresMinute>s.clock.day*1440+s.clock.minute&&a.ac===13+a.ability.dex,"invalid mage armour");if(a.characterPlan?.warlockLevelTwo)check(validWarlockLevelTwo(a)&&a.resources?.pactMagic&&a.resources?.magicalCunning,"invalid reviewed Warlock level-two plan");if(a.resources?.magicalCunning)check(pactMagicEligible(a)&&a.level===2&&a.resources.magicalCunning.max===1&&int(a.resources.magicalCunning.current,0,1),"invalid Magical Cunning resource");if(a.champion!==undefined)check(champion(a),"invalid reviewed Champion");if(a.resources?.actionSurge)check(a.class==="fighter"&&(a.level===2||champion(a))&&a.resources.actionSurge.max===1&&int(a.resources.actionSurge.current,0,1),"invalid Action Surge resource");if(a.resources?.secondWind)check(int(a.resources.secondWind.current,0,a.resources.secondWind.max)&&int(a.resources.secondWind.max,1,4),"invalid second wind");if(a.resources?.magicInitiateHealingWord)check(!!healingWordFeat(a)&&a.resources.magicInitiateHealingWord.max===1&&int(a.resources.magicInitiateHealingWord.current,0,1),"invalid Healing Word feat tracker");if(a.resources&&Object.hasOwn(a.resources,"pactMagic")){const p=a.resources.pactMagic;check(pactMagicEligible(a)&&p&&typeof p==="object"&&!Array.isArray(p)&&Object.keys(p).sort().join(",")==="current,max,slotLevel"&&p.max===a.level&&p.slotLevel===1&&int(p.current,0,p.max),"invalid reviewed Pact Magic tracker")};
   for(const i of a.inventory)check(typeof i.id==="string"&&int(i.qty,0,100000),"invalid inventory");
   if(a.manualActions)check(Array.isArray(a.manualActions)&&a.manualActions.length<=100&&a.manualActions.every(x=>words(x.name,100)&&words(x.description)&&["action","bonus","reaction","free","manual"].includes(x.economy)),"invalid manual actions");
  }
  if(s.combat){const c=s.combat;check(c.playerDeathSaves===undefined||c.playerDeathSaves===true,"invalid player death save mode");check(c.playerConcentrationSaves===undefined||c.playerConcentrationSaves===true,"invalid player concentration mode");if(c.deathSavePending!==undefined){const q=c.deathSavePending,a=s.actors[q?.actor];check(c.playerDeathSaves===true&&q&&Object.keys(q).length===2&&q.round===c.round&&q.actor===c.order[c.index]&&!c.pending&&a?.control==="player"&&!a.pet&&a.hp===0&&!a.death.dead&&!a.death.stable,"invalid pending player death save")}check(int(c.round,1,100000)&&int(c.index,0,c.order.length-1)&&new Set(c.order).size===c.order.length&&c.order.every(id=>Object.hasOwn(s.actors,id)&&onMap(s,s.actors[id])),"invalid initiative");check(c.economy&&typeof c.economy.action==="boolean"&&typeof c.economy.bonus==="boolean"&&int(c.economy.move,0,1000),"invalid action economy");if(c.group){const g=c.group,t=turnGroup(s);check(t&&t.owner===g.owner&&JSON.stringify(t.ids)===JSON.stringify(g.ids)&&Array.isArray(g.done)&&new Set(g.done).size===g.done.length&&g.done.every(id=>g.ids.includes(id))&&!g.done.includes(c.order[c.index])&&g.ids.every(id=>g.economies[id]&&typeof g.economies[id].action==="boolean"&&typeof g.economies[id].bonus==="boolean"&&int(g.economies[id].move,0,1000)),"invalid shared turn")}if(c.pending){const p=c.pending;check(Array.isArray(p.reactors)&&p.reactors.length>0&&new Set(p.reactors).size===p.reactors.length&&p.reactors.every(id=>c.order.includes(id)&&c.reactions[id]),"invalid pending reaction actors");if(p.type==="deflect"){check(p.attacker===c.order[c.index]&&c.order.includes(p.target)&&p.attack&&p.reactors.every(id=>deflectors(s,s.actors[p.attacker],s.actors[p.target]).includes(id)),"invalid deflect pending");attackReady(s,s.actors[p.attacker],s.actors[p.target],p.attack)}else check(p.type==="opportunity"&&p.mover===c.order[c.index]&&Array.isArray(p.path)&&p.path.length>0,"invalid pending opportunity");}}
  check(Array.isArray(s.events)&&s.events.length===s.revision&&s.events.every((e,i)=>e.revision===i+1),"event sequence invalid");
  if(s.combat)activeAttackHelp(s);
  validateHiding(s);
  if(s.events.at(-1)?.details?.missileShieldPending===true)check(s.missileShieldPending!==undefined,"missing pending Shield reaction");
  if(s.missileShieldPending!==undefined){
   const q=s.missileShieldPending,last=s.events.at(-1),cmd=last?.command,d=last?.details,c=s.combat,a=s.actors[q?.actor],caster=c?.order[c.index];
   check(q&&Object.keys(q).sort().join(",")==="actor,caster,die,level,revision,targets"&&q.revision===s.revision&&c?.playerConcentrationSaves===true&&!c.pending&&!c.deathSavePending&&!s.concentrationSavePending&&q.caster===caster&&s.actors[caster]?.control==="enemy"&&!c.economy.action&&c.economy.slotSpent===true&&canShield(s,a)&&last?.command.type==="cast"&&cmd.actor===caster&&cmd.spell==="magic-missile"&&(cmd.level??1)===q.level&&int(q.level,1,9)&&int(q.die,1,4)&&Array.isArray(q.targets)&&q.targets.length===q.level+2&&q.targets.includes(q.actor)&&q.targets.every(id=>s.actors[id]&&onMap(s,s.actors[id]))&&JSON.stringify(q.targets)===JSON.stringify(cmd.targets)&&d?.spell==="magic-missile"&&d.level===q.level&&d.die===q.die&&d.missileShieldPending===true&&d.hits===undefined&&Array.isArray(d.beforeShield)&&JSON.stringify(d.beforeShield)===JSON.stringify([...new Set(q.targets)].map(id=>({id,hp:s.actors[id].hp,tempHp:s.actors[id].tempHp}))),"invalid pending Shield reaction");
  }
  if(s.events.at(-1)?.details?.attackShieldPending===true)check(s.attackShieldPending!==undefined,"missing pending attack Shield reaction");
  if(s.attackShieldPending!==undefined)validateAttackShield(s);
  if(s.events.at(-1)?.details?.spellShieldPending===true)check(s.spellShieldPending!==undefined,"missing pending spell Shield reaction");
  if(s.spellShieldPending!==undefined)validateSpellShield(s);
  if(["shieldMagicMissile","shieldWeaponAttack","shieldSpellAttack"].includes(s.events.at(-1)?.command?.type)&&s.events.at(-1)?.details?.shield===true)check(s.combat?.shield!==undefined,"missing active Shield");
  if(s.combat?.shield!==undefined){
   const c=s.combat,h=c.shield,ev=s.events[h?.revision-1],prior=s.events[h?.revision-2];
   check(h&&Object.keys(h).sort().join(",")==="actor,revision"&&int(h.revision,2,s.revision)&&s.actors[h.actor]?.control==="player"&&c.order.includes(h.actor)&&c.reactions[h.actor]===false&&ev?.command.actor===h.actor&&ev.command.choice==="shield"&&ev.command.playerApproved===true&&ev.details?.shield===true&&(
    ev.command.type==="shieldMagicMissile"&&prior?.details?.missileShieldPending===true&&Array.isArray(prior.command?.targets)&&prior.command.targets.includes(h.actor)||
    ev.command.type==="shieldWeaponAttack"&&prior?.command.type==="attack"&&prior.command.target===h.actor&&prior.details?.attackShieldPending===true||
    ev.command.type==="shieldSpellAttack"&&reviewedSpellShieldTarget(prior?.command,h.actor)&&prior.details?.spellShieldPending===true),"invalid active Shield");
  }
  if(s.events.at(-1)?.details?.concentrationPending===true)check(s.concentrationSavePending!==undefined,"missing pending concentration save");
  if(s.concentrationSavePending!==undefined){
   const q=s.concentrationSavePending,a=s.actors[q?.actor],last=s.events.at(-1);
   const c=s.combat,cmd=last?.command,turn=c?.order[c.index];
   const reviewed=cmd?.type==="savingThrow"&&cmd.actor===a?.id&&(!c||turn===a.id);
   const spellTarget=cmd?.type==="cast"&&["fire-bolt","eldritch-blast"].includes(cmd.spell)&&cmd.spell===last.details?.spell&&(cmd.targets===undefined?cmd.target===a?.id:Array.isArray(cmd.targets)&&cmd.targets.length===1&&cmd.targets[0]===a?.id);
   // The legacy table groups simultaneous darts per target. Bind the paused
   // receipt to the entire resolved cast, not just a claimed damage total.
   const reactionCast=cmd?.type==="shieldMagicMissile"?s.events.at(-2):null;
   const missileCmd=reactionCast?.command??cmd;
   const declineValid=!reactionCast||(cmd.choice==="decline"&&cmd.actor===a?.id&&cmd.playerApproved===true&&reactionCast.details?.missileShieldPending===true&&reactionCast.details.die===last.details.die&&reactionCast.details.level===last.details.level&&last.details.shield===false);
   const missileGroups=declineValid&&missileCmd?.type==="cast"&&missileCmd.spell==="magic-missile"&&last.details?.spell==="magic-missile"&&Array.isArray(missileCmd.targets)&&int(last.details.level,1,9)&&(missileCmd.level??1)===last.details.level&&missileCmd.targets.length===last.details.level+2&&int(last.details.die,1,4)
    ? Object.entries(missileCmd.targets.reduce((g,id)=>{g[id]=(g[id]??0)+last.details.die+1;return g},Object.create(null))) : [];
   const missileHit=!!(c?.playerConcentrationSaves===true&&turn===missileCmd?.actor&&s.actors[turn]?.control==="enemy"&&!c.economy.action&&c.economy.slotSpent===true&&missileGroups.length&&Array.isArray(last.details.hits)&&last.details.hits.length===missileGroups.length&&missileGroups.every(([id,n],i)=>{
    const target=s.actors[id],hit=last.details.hits[i];return target&&hit?.id===id&&hit.rawDamage===n&&hit.damage===mitigate(target,n,"force")&&hit.hp===target.hp&&(id===a?.id?hit.concentrationPending===true&&hit.concentration===null&&hit.damage===q.damage:hit.concentrationPending!==true);
   })&&missileGroups.some(([id])=>id===a?.id));
   const previous=s.events.at(-2),reaction=previous?.details?.pending;
   const deflectHit=cmd?.type==="deflectAttack"&&reaction?.type==="deflect"&&reaction.attacker===turn&&reaction.target===a?.id&&reaction.reactors[0]===cmd.actor&&cmd.playerApproved===true&&["deflect","decline"].includes(cmd.choice)&&last.details?.reactionAttackSource===turn&&last.details?.reactionAttackTarget===a?.id&&(previous.command.type==="attack"&&previous.command.actor===turn&&previous.command.target===a?.id||previous.command.type==="deflectAttack"&&previous.command.choice==="decline");
   const shieldAttack=cmd?.type==="shieldWeaponAttack"&&cmd.actor===a?.id&&cmd.playerApproved===true&&["shield","decline"].includes(cmd.choice)&&previous?.command.type==="attack"&&previous.command.actor===turn&&previous.command.target===a?.id&&previous.details?.attackShieldPending===true&&last.details?.reactionAttackSource===turn&&last.details?.reactionAttackTarget===a?.id&&last.details?.value===previous.details.committedAttack?.value&&last.details?.total===previous.details.committedAttack?.total&&last.details?.damage===previous.details.committedAttack?.damage&&JSON.stringify(last.details?.damageDice)===JSON.stringify(previous.details.committedAttack?.damageDice);
   const shieldSpell=cmd?.type==="shieldSpellAttack"&&cmd.actor===a?.id&&cmd.playerApproved===true&&["shield","decline"].includes(cmd.choice)&&previous?.command.actor===turn&&reviewedSpellShieldTarget(previous.command,a?.id)&&previous.details?.spellShieldPending===true&&last.details?.reactionAttackSource===turn&&last.details?.reactionAttackTarget===a?.id&&last.details?.spell===previous.command.spell&&last.details?.value===previous.details.committedAttack?.value&&last.details?.total===previous.details.committedAttack?.total&&last.details?.damage===previous.details.committedAttack?.damage&&JSON.stringify(last.details?.attackDice)===JSON.stringify(previous.details.committedAttack?.dice)&&JSON.stringify(last.details?.dice)===JSON.stringify(previous.details.committedAttack?.damageDice);
   const enemyAttack=c?.playerConcentrationSaves===true&&s.actors[turn]?.control==="enemy"&&(turn===cmd?.actor&&(cmd.type==="attack"&&cmd.target===a?.id||spellTarget)||deflectHit||shieldAttack||shieldSpell)&&last.details?.hit===true&&!c.economy.action;
   // An opportunity interruption consumes only the current reaction. Its
   // original movement path and remaining reactors are held until the roll.
   const o=q?.opportunity;
   const opportunityHit=!!(o&&c?.playerConcentrationSaves===true&&turn===a?.id&&cmd?.type==="opportunity"&&cmd.choice==="attack"&&s.actors[cmd.actor]?.control==="enemy"&&c.reactions[cmd.actor]===false&&reaction?.type==="opportunity"&&reaction.mover===a.id&&reaction.reactors?.[0]===cmd.actor&&last.details?.reactor===cmd.actor&&last.details.attack?.hit===true&&last.details.attack?.concentrationPending===true&&last.details.attack.damage===q.damage&&["move","moveTo","opportunity","playerConcentrationSave"].includes(previous.command.type)&&JSON.stringify(o)===JSON.stringify(last.details.opportunityResume)&&Object.keys(o).sort().join(",")==="move,path,position,reactors"&&Array.isArray(o.path)&&o.path.length>0&&o.path.every(p=>point(s,p))&&Array.isArray(o.reactors)&&o.move===c.economy.move&&JSON.stringify(o.position)===JSON.stringify(a.pos)&&JSON.stringify(o.path)===JSON.stringify(reaction.path)&&JSON.stringify(o.reactors)===JSON.stringify(reaction.reactors.slice(1))&&o.reactors.every(id=>eligibleReactor(s,entity(s,id),a,o.path[0])));
   check(q&&Object.keys(q).sort().join(",")===(o?"actor,damage,opportunity,revision":"actor,damage,revision")&&q.revision===s.revision&&int(q.damage,1,100000)&&a?.control==="player"&&capable(a)&&a.concentration&&onMap(s,a)&&(!c||!c.pending&&!c.deathSavePending)&&(o?opportunityHit:reviewed||enemyAttack||missileHit)&&last.details?.concentrationPending===true&&last.details.damage===q.damage,"invalid pending concentration save");
  }
  return s;
 }
 function actor(id,name,control,x,y,over={}){
  return {id,name,control,level:1,xp:0,hp:12,maxHp:12,tempHp:0,ac:14,speed:30,pos:{x,y},ability:{str:2,dex:2,con:2,int:0,wis:0,cha:0},proficiency:2,attack:{name:"Sword",bonus:4,dice:1,sides:8,mod:2,range:5,type:"slashing"},hitDie:8,hitDice:1,slots:{},maxSlots:{},spells:[],inventory:[],gold:0,conditions:[],concentration:null,death:{success:0,failure:0,dead:false,stable:false},known:[],relationships:{},personality:null,...over};
 }

 function key(x){return typeof x==="string"&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(x)&&!["constructor","prototype"].includes(x)}
 function words(x,max=2000){return typeof x==="string"&&x.trim().length>0&&x.length<=max}
 function defaultConfig(){return {progression:"xp",xpDistribution:"individual",skillCheckXP:0,awardPolicy:"one-per-challenge",genre:"balanced",difficulty:"standard",rulings:"flexible",mapDetail:"detailed",fogOfWar:true,enemyHP:"hidden",companionAgency:"independent",conflict:"organic",worldClock:"in-game",heightRule:"raw",notes:""}}
 function validateConfig(c){
  check(c&&typeof c==="object"&&!Array.isArray(c)&&Object.keys(c).every(k=>Object.hasOwn(defaultConfig(),k))&&Object.keys(defaultConfig()).every(k=>k==="heightRule"||Object.hasOwn(c,k)),"invalid campaign configuration");
  for(const [k,values] of Object.entries({progression:["xp","milestone"],xpDistribution:["individual","equal-party"],awardPolicy:["one-per-challenge"],genre:["balanced","dungeon-crawler","sandbox","political","mystery","survival"],difficulty:["gentle","standard","hard","lethal"],rulings:["strict","flexible","rule-of-cool"],mapDetail:["simple","detailed","illustrated"],enemyHP:["hidden","exact"],companionAgency:["independent","tactical-orders"],conflict:["low","organic","high"],worldClock:["in-game"]}))check(values.includes(c[k]),"invalid campaign option: "+k);
  check(["raw","bg3","cinematic"].includes(c.heightRule??"raw"),"invalid height rule");check(int(c.skillCheckXP,0,1000)&&typeof c.fogOfWar==="boolean"&&typeof c.notes==="string"&&c.notes.length<=4000,"invalid settings");return c
 }
 function settings(s){return {...defaultConfig(),...s.config}}
 function participants(s){return Object.values(s.actors).filter(a=>a.control!=="enemy"&&!a.pet&&!a.death.dead)}
 function progress(s){return s.progress??(s.progress={awards:[],milestones:[],pendingLevels:{}})}
 const xpThresholds=[0,300,900,2700,6500,14000,23000,34000,48000,64000,85000,100000,120000,140000,165000,195000,225000,265000,305000,355000];
 function queueLevel(s,a){const pr=progress(s);let target=a.level;while(target<20&&a.xp>=xpThresholds[target])target++;if(target>a.level)pr.pendingLevels[a.id]=Math.max(pr.pendingLevels[a.id]??0,target)}
 function awardXP(s,id,amount,awardId,reason){
  check(key(awardId)&&int(amount,0,100000)&&words(reason),"invalid XP award");const pr=progress(s);check(!pr.awards.some(x=>x.id===awardId),"challenge already rewarded");
  check(settings(s).progression==="xp","XP disabled in milestone campaign");
  const actor=entity(s,id);check(actor.control!=="enemy"&&!actor.pet&&!actor.death.dead,"invalid XP recipient");const recipients=settings(s).xpDistribution==="equal-party"?participants(s):[actor];
  for(const a of recipients){a.xp+=amount;queueLevel(s,a)}
  pr.awards.push({id:awardId,amount,recipients:recipients.map(a=>a.id),reason,revision:s.revision+1});return recipients.map(a=>a.id)
 }
 // DM-reviewed chat progression uses the existing challenge/milestone ledger.
 // Explicit, source-bound loot. Legacy grantItem and authored quest rewards remain separate.
 function chatLootReady(s,cmd){
  const a=entity(s,cmd.actor);
  check(!s.combat&&a.control==="player"&&a.characterFinalized&&capable(a)&&onMap(s,a)&&cmd.dmApproved===true&&cmd.playerApproved===true,"Loot requires a finalized conscious player, DM review and no combat");
  check(Object.keys(cmd).every(k=>["type","id","expectedRevision","actor","sourceId","reason","gold","items","dmApproved","playerApproved"].includes(k))&&key(cmd.sourceId)&&words(cmd.reason,500)&&int(cmd.gold,0,10000)&&Array.isArray(cmd.items)&&cmd.items.length<=20&&(cmd.items.length||cmd.gold>0),"Invalid reviewed loot bundle");
  check(!s.events.some(e=>e.command?.type==="chatLoot"&&e.command.sourceId===cmd.sourceId),"Loot source already claimed");
  check(a.gold+cmd.gold<=100000000,"Gold limit exceeded");
  const ids=new Set(),items=[];
  for(const offer of cmd.items){
   check(offer&&Object.keys(offer).sort().join(",")==="id,quantity"&&int(offer.quantity,1,1000)&&!ids.has(offer.id),"Loot requires unique item IDs and positive quantities");
   const record=equipment.find(x=>x.id===offer.id),existing=a.inventory.filter(x=>x.id===offer.id);
   check(record&&existing.length<=1&&existing.every(x=>!x.ruleRef&&(x.qty+offer.quantity)<=100000),"Loot item must be a reviewed stock item with compatible inventory");
   ids.add(offer.id);items.push({id:offer.id,name:record.name,quantity:offer.quantity,totalQuantity:(existing[0]?.qty??0)+offer.quantity});
  }
  return {gold:cmd.gold,totalGold:a.gold+cmd.gold,items};
 }
 function addChatGold(a,gold){
  a.gold+=gold;
  if(Number.isInteger(a.startingCopper))a.startingCopper=a.gold*100+a.startingCopper%100;
 }
 function chatProgressReady(s,cmd){
  const a=entity(s,cmd.actor);
  check(!s.combat&&a.control==="player"&&!a.pet&&capable(a)&&onMap(s,a)&&a.characterFinalized&&cmd.dmApproved===true&&cmd.playerApproved===true&&s.config&&s.progress,"Progression requires a finalized conscious player, approved DM review, and no combat");
  if(cmd.mode==="configure"){
   check(["xp","milestone"].includes(cmd.progression)&&cmd.progression!==settings(s).progression&&!s.progress.awards.length&&!s.progress.milestones.length&&!Object.keys(s.progress.pendingLevels).length&&a.xp===0&&a.level===1,"Choose progression before awards or advancement");
   return {mode:cmd.progression,xp:a.xp,pendingLevel:null};
  }
  check(["xp","milestone"].includes(cmd.mode)&&settings(s).progression===cmd.mode,"Wrong campaign progression mode");
  check(key(cmd.awardId)&&words(cmd.reason,500)&&!s.progress.awards.some(x=>x.id===cmd.awardId)&&!s.progress.milestones.some(x=>x.id===cmd.awardId),"Invalid or duplicate challenge award");
  const trial=copy(s),p=trial.actors[a.id];
  if(cmd.mode==="xp"){
   check(int(cmd.amount,1,100000),"Choose a positive reviewed XP amount");
   awardXP(trial,a.id,cmd.amount,cmd.awardId,cmd.reason);
  }else{
   check(cmd.amount===undefined&&p.level<20,"Milestone has no XP amount");
   trial.progress.pendingLevels[a.id]=Math.min(20,Math.max(p.level,trial.progress.pendingLevels[a.id]??0)+1);
  }
  validate(trial);
  return {mode:cmd.mode,xp:p.xp,pendingLevel:trial.progress.pendingLevels[a.id]??null};
 }
 const warlockInvocationChoices=["armor-of-shadows","eldritch-mind","pact-of-the-blade","pact-of-the-chain","pact-of-the-tome","agonizing-blast"];
 function validWarlockLevelTwo(a){
  const p=a.characterPlan,q=p?.warlockLevelTwo,first=p?.choices?.class?.invocation,prepared=p?.casting?.prepared,cantrips=p?.casting?.cantrips;
  return a.class==="warlock"&&a.level===2&&q&&Object.keys(q).sort().join(",")==="invocations,preparedSpell"&&warlockInvocationChoices.slice(0,5).includes(first)&&Array.isArray(q.invocations)&&q.invocations.length===2&&new Set(q.invocations).size===2&&q.invocations.every(id=>warlockInvocationChoices.includes(id)&&id!==first)&&Array.isArray(cantrips)&&cantrips.length===2&&(!q.invocations.includes("agonizing-blast")||cantrips.includes("eldritch-blast"))&&Array.isArray(prepared)&&prepared.length===3&&new Set(prepared).size===3&&prepared.includes(q.preparedSpell)&&prepared.every(id=>levelOneSpells.some(x=>x.id===id&&x.level===1&&x.classes.includes("warlock")));
 }
 function hasInvocation(a,id){return a.class==="warlock"&&a.characterFinalized===true&&(a.characterPlan?.choices?.class?.invocation===id||validWarlockLevelTwo(a)&&a.characterPlan.warlockLevelTwo.invocations.includes(id))}
 function warlockLevelOptions(a){
  const p=a.characterPlan,first=p?.choices?.class?.invocation,prepared=p?.casting?.prepared,cantrips=p?.casting?.cantrips;
  if(a.level!==1||!pactMagicEligible(a)||!Array.isArray(prepared)||!Array.isArray(cantrips))return null;
  return {hpMethods:["fixed"],invocationCount:2,invocations:warlockInvocationChoices.filter(id=>id!==first&&(id!=="agonizing-blast"||cantrips.includes("eldritch-blast"))).map(id=>({id,automated:["armor-of-shadows","eldritch-mind","agonizing-blast"].includes(id)})),preparedSpellCount:1,preparedSpells:levelOneSpells.filter(x=>x.level===1&&x.classes.includes("warlock")&&!prepared.includes(x.id)).map(x=>({id:x.id,name:x.name,automated:false}))};
 }
 function warlockLevelChoices(a,cmd){
  const p=a.characterPlan,first=p?.choices?.class?.invocation,prepared=p?.casting?.prepared,cantrips=p?.casting?.cantrips;
  check(warlockInvocationChoices.slice(0,5).includes(first)&&Array.isArray(prepared)&&prepared.length===2&&Array.isArray(cantrips)&&cantrips.length===2&&!p.warlockLevelTwo,"Invalid reviewed first-level Warlock choices");
  check(Array.isArray(cmd.invocations)&&cmd.invocations.length===2&&new Set(cmd.invocations).size===2&&cmd.invocations.every(id=>warlockInvocationChoices.includes(id)&&id!==first),"Choose two distinct new reviewed invocations");
  check(!cmd.invocations.includes("agonizing-blast")||cantrips.includes("eldritch-blast"),"Agonizing Blast is reviewed only for a known Eldritch Blast cantrip");
  check(typeof cmd.preparedSpell==="string"&&!prepared.includes(cmd.preparedSpell)&&levelOneSpells.some(x=>x.id===cmd.preparedSpell&&x.level===1&&x.classes.includes("warlock")),"Choose one new rank-one Warlock spell");
  return {invocations:copy(cmd.invocations),preparedSpell:cmd.preparedSpell,manualFeatures:[...cmd.invocations.filter(x=>!["armor-of-shadows","eldritch-mind","agonizing-blast"].includes(x)).map(x=>x+": manual invocation mechanics"),cmd.preparedSpell+": manual spell effect"]};
 }
 function magicalCunningReady(s,cmd){
  const a=entity(s,cmd.actor);
  check(!s.combat&&a.level===2&&pactMagicEligible(a)&&capable(a)&&onMap(s,a)&&cmd.playerApproved===true&&cmd.dmApproved===true&&a.resources?.magicalCunning?.current===1&&a.resources?.pactMagic?.current<2,"Magical Cunning requires an uninterrupted approved minute, a missing pact slot and an unused feature");
  return {minutes:1,recovered:1,pactMagic:{current:a.resources.pactMagic.current+1,max:2,slotLevel:1},magicalCunning:{current:0,max:1}};
 }
 function champion(a){return a.class==="fighter"&&a.level===3&&a.champion===true&&a.characterFinalized===true&&!a.importSource&&a.control==="player"&&!a.pet&&a.resources?.actionSurge?.max===1}
 function criticalMinimum(a){return champion(a)?19:20}
 function chatLevelReady(s,cmd){
  const a=entity(s,cmd.actor),pr=s.progress;
  check(!s.combat&&a.control==="player"&&!a.pet&&capable(a)&&onMap(s,a)&&a.characterFinalized&&cmd.dmApproved===true&&cmd.playerApproved===true,"Level advancement requires reviewed approval outside combat");
  const fighter=a.level===1&&a.class==="fighter"&&a.hitDie===10&&a.proficiency===2&&a.resources?.secondWind?.max===2&&!a.resources.actionSurge&&!a.importSource&&(a.status==="starter-supported"||(a.characterPlan?.profile==="srd-level-one"&&a.classes?.length===1&&a.classes[0].level===1));
  const warlock=a.level===1&&a.hitDie===8&&a.proficiency===2&&pactMagicEligible(a)&&a.resources?.pactMagic?.max===1&&a.resources.pactMagic.slotLevel===1&&!a.importSource;
  const fighterThree=a.level===2&&a.class==="fighter"&&a.hitDie===10&&a.proficiency===2&&a.resources?.secondWind?.max===2&&a.resources?.actionSurge?.max===1&&!a.importSource&&!a.champion&&(a.status==="starter-supported"||(a.characterPlan?.profile==="srd-level-one"&&a.classes?.length===1&&a.classes[0].level===2));
  check(fighter||warlock||fighterThree,"Only reviewed single-class Fighter or Warlock level two, or Fighter Champion level three, is automated");
  if(fighterThree){
   check(int(pr?.pendingLevels?.[a.id],3,20)&&cmd.hpMethod==="fixed","A pending level three and fixed HP method are required");
   check(cmd.subclass==="champion"&&cmd.invocations===undefined&&cmd.preparedSpell===undefined,"Choose the reviewed Champion subclass explicitly");
   const bonus=(a.feats?.includes("tough")?2:0)+(a.characterPlan?.features?.includes("dwarven-toughness")?1:0),hpIncrease=Math.max(1,6+a.ability.con)+bonus;
   check(a.maxHp===Math.max(1,10+a.ability.con)+bonus+hpIncrease,"Existing maximum HP is not the reviewed level-two profile");
   return {level:3,subclass:"champion",hpIncrease,maxHp:a.maxHp+hpIncrease,hp:a.hp+hpIncrease,hitDice:a.hitDice+1,pendingLevel:pr.pendingLevels[a.id]>3?pr.pendingLevels[a.id]:null,actionSurge:copy(a.resources.actionSurge),manualFeatures:["Remarkable Athlete: critical reactions outside the player turn require DM adjudication"]};
  }
  check(cmd.subclass===undefined,"Subclass choice is not available at level two");
  check(int(pr?.pendingLevels?.[a.id],2,20)&&cmd.hpMethod==="fixed","A pending level and fixed HP method are required");
  const tough=a.feats?.includes("tough")?2:0,dwarven=a.characterPlan?.features?.includes("dwarven-toughness")?1:0;
  check(a.maxHp===Math.max(1,a.hitDie+a.ability.con)+tough+dwarven,"Existing maximum HP is not the reviewed starting profile");
  const hpIncrease=Math.max(1,(fighter?6:5)+a.ability.con)+tough+dwarven;
  const common={level:2,maxHp:a.maxHp+hpIncrease,hp:a.hp+hpIncrease,hpIncrease,hitDice:a.hitDice+1,pendingLevel:pr.pendingLevels[a.id]>2?pr.pendingLevels[a.id]:null};
  if(fighter){check(cmd.invocations===undefined&&cmd.preparedSpell===undefined,"Fighter advancement takes no Warlock choices");return {...common,actionSurge:{current:1,max:1},manualFeatures:[]};}
  const q=warlockLevelChoices(a,cmd);
  return {...common,...q,pactMagic:{current:a.resources.pactMagic.current+1,max:2,slotLevel:1},magicalCunning:{current:1,max:1}};
 }
 function tacticalMindRequest(s,cmd){
  const a=entity(s,cmd.actor),proof=s.events.at(-1);
  check(!s.combat&&a.class==="fighter"&&(a.level===2||champion(a))&&a.characterFinalized&&a.control==="player"&&!a.pet&&!a.importSource&&a.resources?.actionSurge?.max===1&&a.resources?.secondWind?.current>0&&capable(a)&&onMap(s,a)&&cmd.playerApproved===true&&cmd.rollMode==="player","Tactical Mind requires a reviewed level-two Fighter with Second Wind available");
  check(proof?.revision===s.revision&&cmd.checkRevision===proof.revision&&proof.command?.type==="guidedSkillCheck"&&proof.command.actor===a.id&&proof.details?.success===false&&Number.isInteger(proof.details.total)&&int(proof.command.dc,1,40)&&proof.details.total<proof.command.dc,"Tactical Mind requires the current failed exploration skill check");
  return {kind:"tactical-mind",diceCount:1,diceSides:10};
 }
 function surgeAttackReady(s,a,cmd){
  const c=s.combat;
  check(cmd.actionSurge===true&&cmd.playerApproved===true&&a.control==="player"&&a.class==="fighter"&&(a.level===2||champion(a))&&!a.pet&&a.resources?.actionSurge?.max===1&&a.resources.actionSurge.current===1&&c&&!c.pending&&!c.economy.action,"Action Surge requires your spent action, an unused surge and a reviewed level-two Fighter");
 }
 function cellKey(p){return p.x+","+p.y}
 const terrainTypes=["grass","earth","stone","wood","sand","water","mud","snow","lava","road","carpet","rubble","vegetation"];

 function assetCatalog(){return {
  "stone-wall":{label:"Stone wall",kind:"solid",width:1,depth:1,height:10,style:"masonry"},
  "castle-tower":{label:"Castle tower",kind:"solid",width:2,depth:2,height:20,style:"castle"},
  "battlement":{label:"Battlement",kind:"solid",width:1,depth:1,height:4,style:"castle"},
  "platform":{label:"Raised platform",kind:"surface",width:2,depth:2,height:10,style:"wood"},
  "stone-platform":{label:"Stone platform",kind:"surface",width:2,depth:2,height:10,style:"masonry"},
  "stairs":{label:"Stair landing",kind:"stairs",width:1,depth:1,height:5,style:"masonry"},
  "doorway":{label:"Doorway with door",kind:"door",width:1,depth:1,height:10,style:"wood"},
  "glass-panel":{label:"Glass barrier",kind:"glass",width:1,depth:1,height:8,style:"glass"},
  "pillar":{label:"Stone pillar",kind:"solid",width:1,depth:1,height:10,style:"pillar"},
  "crate":{label:"Crate",kind:"solid",width:1,depth:1,height:4,style:"wood"},
  "barrel":{label:"Barrel",kind:"solid",width:1,depth:1,height:3,style:"barrel"},
  "table":{label:"Table",kind:"solid",width:1,depth:1,height:3,style:"wood"},
  "tree":{label:"Tree",kind:"solid",width:1,depth:1,height:10,style:"tree"},
  "stone-floor":{label:"Stone floor",kind:"decor",width:1,depth:1,height:1,style:"masonry"},
  "wood-floor":{label:"Wood floor",kind:"decor",width:1,depth:1,height:1,style:"wood"},
  "bridge":{label:"Bridge deck",kind:"surface",width:1,depth:3,height:5,style:"wood"}
 }}
 function assetCells(a){const w=a.rotation%180?a.depth:a.width,d=a.rotation%180?a.width:a.depth;return Array.from({length:w*d},(_,i)=>({x:a.x+i%w,y:a.y+Math.floor(i/w)}))}
 function assetSpec(m,a){
  const def=assetCatalog()[a?.asset];check(a&&key(a.id)&&Object.hasOwn(assetCatalog(),a.asset)&&def&&int(a.x,0,m.width-1)&&int(a.y,0,m.height-1)&&int(a.width,1,12)&&int(a.depth,1,12)&&int(a.height,1,100)&&[0,90,180,270].includes(a.rotation)&&typeof a.hidden==="boolean","invalid modular asset");
  check(assetCells(a).every(p=>p.x<m.width&&p.y<m.height),"asset outside map");if(["door","stairs"].includes(def.kind))check(a.width===1&&a.depth===1,"door/stair must occupy one grid cell");
  if(["surface","stairs"].includes(def.kind))check(a.height%5===0,"surface height must align to 5 ft");if(def.kind==="door")check(typeof a.open==="boolean"&&typeof a.locked==="boolean"&&!(a.open&&a.locked),"invalid door state");else check(a.open===undefined&&a.locked===undefined,"door state on non-door asset");
  check(!a.hidden||!["surface","stairs","decor"].includes(def.kind),"hidden walkable assets unsupported");return a
 }
 function compileAssets(m){
  const out=copy(m),assets=out.assets??[],catalog=assetCatalog();
  check(Array.isArray(assets)&&assets.length<=300&&new Set(assets.map(a=>a.id)).size===assets.length,"invalid asset registry");
  out.obstacles=(out.obstacles??[]).filter(o=>!o.assetId);out.elevation=(out.elevation??[]).filter(o=>!o.assetId);out.connectors=(out.connectors??[]).filter(o=>!o.assetId);
  const used=new Set([...out.walls,...out.obstacles,...out.elevation].map(cellKey));
  for(const a of assets){assetSpec(out,a);const def=catalog[a.asset];for(const c of assetCells(a)){
    const k=cellKey(c);check(!used.has(k),"asset overlaps existing geometry");used.add(k);
    if(def.kind==="surface"||def.kind==="stairs")out.elevation.push({...c,z:a.height,assetId:a.id});
    else if(def.kind!=="decor"){const isDoor=def.kind==="door",open=isDoor&&a.open;out.obstacles.push({...c,id:"asset-"+a.id+"-"+c.x+"-"+c.y,assetId:a.id,height:a.height,blocksMove:!open,blocksSight:!open&&def.kind!=="glass",blocksEffect:!open,hidden:a.hidden,...(isDoor?{kind:"door",open:a.open,locked:a.locked}:{kind:"object"})})}
  }}
  const at=p=>p.x>=0&&p.x<out.width&&p.y>=0&&p.y<out.height;
  const z=p=>out.elevation.find(q=>cellKey(q)===cellKey(p))?.z??0;
  for(const a of assets.filter(a=>catalog[a.asset].kind==="stairs")){
    const v=[[1,0],[0,1],[-1,0],[0,-1]][a.rotation/90];const from={x:a.x-v[0],y:a.y-v[1]},to={x:a.x+v[0],y:a.y+v[1]},mid={x:a.x,y:a.y};
    check(at(from)&&at(to)&&z(from)===a.height-5&&z(to)===a.height+5,"stairs need adjacent lower and upper surfaces");
    check(![from,to].some(p=>out.walls.some(w=>cellKey(w)===cellKey(p))||out.obstacles.some(o=>o.blocksMove&&cellKey(o)===cellKey(p))),"stairs endpoints blocked");
    out.connectors.push({from,to:mid,kind:"stairs",assetId:a.id},{from:mid,to,kind:"stairs",assetId:a.id})
  }
  return out
 }
 function editAssets(s,cmd){
  check(!s.combat&&s.maps&&cmd.dmApproved===true&&words(cmd.reason),"scene editing requires DM approval outside combat");const m=currentMap(s),before=copy(m),next=copy(m);next.assets??=[];
  check(Array.isArray(cmd.edits)&&cmd.edits.length>0&&cmd.edits.length<=100,"invalid edit batch");
  for(const edit of cmd.edits){check(edit&&["place","transform","remove","duplicate"].includes(edit.op),"invalid asset operation");const i=next.assets.findIndex(a=>a.id===edit.id);
   if(edit.op==="place"){check(edit.placement&&i<0&&edit.id===edit.placement.id,"invalid placement");next.assets.push(copy(edit.placement))}
   else {check(i>=0,"unknown scene asset");const old=next.assets[i];if(edit.op==="remove")next.assets.splice(i,1);else if(edit.op==="transform"){check(edit.transform&&Object.keys(edit.transform).every(k=>["x","y","width","depth","height","rotation"].includes(k)),"invalid transform");next.assets[i]={...old,...copy(edit.transform)}}else{check(key(edit.newId)&&!next.assets.some(a=>a.id===edit.newId)&&int(edit.x,0,m.width-1)&&int(edit.y,0,m.height-1),"invalid duplicate");next.assets.push({...copy(old),id:edit.newId,x:edit.x,y:edit.y})}}
  }
  const compiled=compileAssets(next);mapSpec(compiled);for(const a of Object.values(s.actors).filter(a=>onMap(s,a))){const z1=before.elevation?.find(p=>cellKey(p)===cellKey(a.pos))?.z??0,z2=compiled.elevation.find(p=>cellKey(p)===cellKey(a.pos))?.z??0;check(z1===z2,"cannot change an occupied surface")}
  s.maps[s.activeMap]=compiled;return {assets:compiled.assets.length,edits:cmd.edits.length}
 }

 function mapSpec(m){
  check(m&&key(m.id)&&words(m.name,100)&&["world","region","settlement","interior","dungeon","battlefield"].includes(m.kind)&&int(m.width,1,120)&&int(m.height,1,120),"invalid map identity or dimensions");
  check([5,10,30,100,500,5280].includes(m.scaleFeet)&&(["interior","dungeon","battlefield"].includes(m.kind)?m.scaleFeet===5:true),"invalid map scale");
  const at=p=>p&&int(p.x,0,m.width-1)&&int(p.y,0,m.height-1);
  for(const k of ["walls","difficult","terrain","features","discovered"]){check(Array.isArray(m[k])&&m[k].length<=14400&&m[k].every(at),"invalid map layer "+k)}
  for(const k of ["walls","difficult","terrain","discovered"])check(new Set(m[k].map(cellKey)).size===m[k].length,"duplicate map cell: "+k);
  check(m.terrain.every(t=>terrainTypes.includes(t.type)),"invalid terrain type");
  check(m.features.every(f=>key(f.id)&&words(f.label,100)&&["door","stairs","tree","pillar","water","furniture","landmark","trap","chest","light","cover","bridge","exit"].includes(f.kind)&&typeof f.hidden==="boolean"),"invalid map feature");
  check(new Set(m.features.map(f=>f.id)).size===m.features.length,"duplicate map feature");
  if(m.elevation){check(Array.isArray(m.elevation)&&m.elevation.every(e=>at(e)&&int(e.z,-100,500)&&e.z%5===0)&&new Set(m.elevation.map(cellKey)).size===m.elevation.length,"invalid elevation layer")}if(m.obstacles){check(Array.isArray(m.obstacles)&&m.obstacles.every(o=>at(o)&&key(o.id)&&int(o.height,1,100)&&typeof o.blocksMove==="boolean"&&typeof o.blocksSight==="boolean"&&typeof o.blocksEffect==="boolean"&&typeof o.hidden==="boolean"&&(o.kind===undefined||["door","object"].includes(o.kind))&&(o.kind!=="door"||typeof o.open==="boolean"&&typeof o.locked==="boolean"&&(!o.open||!o.blocksMove&&!o.blocksSight&&!o.blocksEffect)&&(!o.open||!o.locked)))&&new Set(m.obstacles.map(o=>o.id)).size===m.obstacles.length,"invalid obstacle layer")}if(m.connectors){check(Array.isArray(m.connectors)&&m.connectors.every(l=>at(l.from)&&at(l.to)&&distance(l.from,l.to)===5&&["stairs","ladder","slope"].includes(l.kind)),"invalid elevation connectors")}if(m.visionRadius!==undefined)check(int(m.visionRadius,5,120),"invalid vision radius");
  if(m.assets){const rebuilt=compileAssets(m);for(const k of ["obstacles","elevation","connectors"])check(JSON.stringify(m[k]??[])===JSON.stringify(rebuilt[k]),"asset geometry mismatch: "+k)}
  check(Array.isArray(m.links)&&m.links.every(l=>key(l.to)&&words(l.label,100)&&typeof l.hidden==="boolean"),"invalid map links");
  return m
 }
 function currentMap(s){return s.maps?.[s.activeMap]??null}
 function onMap(s,a){return !s.maps||a.mapId===s.activeMap}
 function geometry(s){return currentMap(s)??s.map}
 function elevation(s,pos){return geometry(s).elevation?.find(p=>p.x===pos.x&&p.y===pos.y)?.z??0}
 function distance3(s,a,b){return Math.max(distance(a,b),Math.abs(elevation(s,a)-elevation(s,b)))}
 function physical(s){const m=geometry(s);return !!(m.elevation||m.obstacles||m.visionRadius)}
 function mapProjection(s,id=s.activeMap){
  if(!s.maps)return {...copy(s.map),tokens:Object.values(s.actors).filter(a=>a.control!=="enemy"||s.combat?.order.includes(a.id)).map(a=>({id:a.id,name:a.name,control:a.control,pos:copy(a.pos)}))};
  check(Object.hasOwn(s.maps,id),"unknown map");const m=s.maps[id],fog=settings(s).fogOfWar,seen=new Set(m.discovered.map(cellKey)),visible=p=>!fog||seen.has(cellKey(p));const live=id===s.activeMap?currentVision(s):null,liveSet=live?new Set(live.map(cellKey)):null;
  return {id:m.id,name:m.name,kind:m.kind,width:m.width,height:m.height,scaleFeet:m.scaleFeet,detail:settings(s).mapDetail,discovered:copy(m.discovered),fog,walls:m.walls.filter(visible),difficult:m.difficult.filter(visible),terrain:m.terrain.filter(visible),...(m.assets?{assets:m.assets.filter(a=>!a.hidden&&assetCells(a).every(visible))}:{}),...(m.elevation?{elevation:m.elevation.filter(visible)}:{}),...(m.obstacles?{obstacles:m.obstacles.filter(o=>!o.hidden&&visible(o))}:{}),...(m.connectors?{connectors:m.connectors.filter(l=>visible(l.from)&&visible(l.to))}:{}),...(live?{visible:live}:{}),features:m.features.filter(f=>!f.hidden&&visible(f)),links:m.links.filter(l=>!l.hidden&&s.maps[l.to]?.discovered.length>0),tokens:id===s.activeMap?Object.values(s.actors).filter(a=>onMap(s,a)&&(a.control!=="enemy"||visible(a.pos)&&(!fog||!liveSet||liveSet.has(cellKey(a.pos)))&&s.combat?.order.includes(a.id))).map(a=>({id:a.id,name:a.name,control:a.control,pos:copy(a.pos),...(m.elevation?{z:elevation(s,a.pos)}:{})})):[]}
 }
 function profileSpec(v){
  check(v&&words(v.voice,300)&&words(v.worldview,500)&&words(v.motive,500)&&words(v.fear,500)&&words(v.boundary,500)&&words(v.flaw,500)&&Array.isArray(v.values)&&v.values.length>=2&&v.values.length<=10&&v.values.every(x=>words(x,100))&&Array.isArray(v.goals)&&v.goals.length>=1&&v.goals.length<=10&&v.goals.every(x=>words(x,300)),"incomplete NPC personality");
  return v
 }
 function newCampaign(spec){
  check(spec&&key(spec.id)&&words(spec.title,150)&&words(spec.premise,2000),"invalid campaign identity");const config=validateConfig(copy(spec.config??defaultConfig()));
  check(Array.isArray(spec.maps)&&spec.maps.length>=1&&spec.maps.length<=100,"campaign needs authored maps");
  const maps={};for(const raw of spec.maps){const m=raw.assets?compileAssets(raw):raw;mapSpec(m);check(!Object.hasOwn(maps,m.id),"duplicate map");maps[m.id]=copy(m)}for(const m of Object.values(maps))for(const l of m.links)check(Object.hasOwn(maps,l.to),"unresolved map link");
  check(Object.hasOwn(maps,spec.startMap),"unknown starting map");
  const m=maps[spec.startMap];check(m.scaleFeet===5,"start on a local map");check(Array.isArray(spec.companions)&&spec.companions.length<=5,"invalid party");check(spec.player&&words(spec.player.name,100)&&spec.player.pos,"player placeholder required");
  const roster=[{id:"pc",name:spec.player.name,pos:spec.player.pos,control:"player"},...spec.companions.map(x=>({...x,control:"companion"}))],actors={};
  for(const r of roster){check(key(r.id)&&!Object.hasOwn(actors,r.id)&&words(r.name,100)&&r.pos,"invalid roster");if(r.control==="companion")profileSpec(r.profile);actors[r.id]=actor(r.id,r.name,r.control,r.pos.x,r.pos.y,{mapId:m.id,...(r.profile?{profile:copy(r.profile)}:{})})}
  for(const a of Object.values(actors))if(!m.discovered.some(p=>cellKey(p)===cellKey(a.pos)))m.discovered.push(copy(a.pos));
  const initial={schema:1,revision:0,campaign:{id:spec.id,title:spec.title,premise:spec.premise},config,progress:{awards:[],milestones:[],pendingLevels:{}},rules:policy.defaultProfile(),clock:{day:1,minute:540},location:m.name,scene:{present:Object.keys(actors),summary:spec.premise},map:{width:m.width,height:m.height,walls:copy(m.walls),difficult:copy(m.difficult)},maps,activeMap:m.id,actors,combat:null,quests:{},world:{locations:{[m.name]:{visited:true}},factions:{},scheduled:[],rumours:[],npcs:{},conflicts:{},rulings:[]},events:[]};validate(initial);updateVision(initial);return validate(initial)
 }


 function renderMap(m,options={}){
 const unit=options.unit??36;if(!Number.isInteger(unit)||unit<16||unit>80)throw Error("invalid cell size");
 if(!m||!Number.isInteger(m.width)||!Number.isInteger(m.height)||m.width<1||m.height<1||m.width>120||m.height>120)throw Error("invalid projected map");
 const esc=x=>String(x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
 const palette={grass:"#526549",earth:"#81705a",stone:"#777b76",wood:"#8e6b47",sand:"#b6a27b",water:"#427d91",mud:"#6c5949",snow:"#c8d3db",lava:"#bd5436",road:"#9b8c72",carpet:"#783f52",rubble:"#757268",vegetation:"#3a593e"};
 const seen=new Set((m.discovered??[]).map(p=>p.x+","+p.y)),terrain=new Map((m.terrain??[]).map(p=>[p.x+","+p.y,p.type])),walls=new Set((m.walls??[]).map(p=>p.x+","+p.y)),rough=new Set((m.difficult??[]).map(p=>p.x+","+p.y));
 const W=m.width*unit,H=m.height*unit,top=42,bottom=38,parts=[];
 const put=x=>parts.push(x),r=(x,y,w,h,fill,extra="")=>put('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" '+extra+'/>');
 const line=(x1,y1,x2,y2,stroke,extra="")=>put('<path d="M'+x1+' '+y1+' L'+x2+' '+y2+'" stroke="'+stroke+'" fill="none" '+extra+'/>');
 const circle=(x,y,rad,fill,extra="")=>put('<circle cx="'+x+'" cy="'+y+'" r="'+rad+'" fill="'+fill+'" '+extra+'/>');
 const text=(x,y,label,size,extra="")=>put('<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="#f0eee5" font-family="system-ui,sans-serif" '+extra+'>'+esc(label)+'</text>');
 put('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+(H+top+bottom)+'" role="img" aria-label="'+esc(m.name??"Battle map")+'">');
 r(0,0,W,H+top+bottom,"#222821");text(10,18,m.name??"Battle map",13,'font-weight="bold"');text(10,33,(m.kind??"local")+" | "+(m.scaleFeet??5)+" ft per cell",10);
 put('<g transform="translate(0 '+top+')">');
 for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){
  const k=x+","+y,X=x*unit,Y=y*unit,visible=!m.fog||seen.has(k);
  if(!visible){r(X,Y,unit,unit,"#242825",'stroke="#303630" stroke-width=".6"');continue}
  const type=terrain.get(k)??"stone",fill=palette[type]??palette.stone;
  r(X,Y,unit,unit,fill,'stroke="#222821" stroke-opacity=".45" stroke-width=".75"');
  if(m.detail!=="simple"){
   const q=(x*31+y*17)%11;
   if(type==="wood"){for(let j=1;j<4;j++)line(X,Y+j*unit/4,X+unit,Y+j*unit/4,"#4b3c2d",'stroke-opacity=".45"');}
   else if(type==="water"){for(let j=1;j<3;j++)put('<path d="M'+(X+4)+' '+(Y+j*unit/3)+' q'+(unit/8)+' -4 '+(unit/4)+' 0 t'+(unit/4)+' 0" fill="none" stroke="#a7d6d6" stroke-opacity=".5"/>');}
   else if(type==="grass"||type==="vegetation"){for(let j=0;j<3;j++)line(X+5+j*unit/4,Y+unit-7-q/2,X+8+j*unit/4,Y+unit-13-q/2,"#344f35",'stroke-width="1.3"');}
   else{line(X+4,Y+5+q,X+unit*.55,Y+6+q,"#242821",'stroke-opacity=".20"');circle(X+unit*.75,Y+unit*.7,1.5,"#d2c7a5",'opacity=".27"');}
  }
  if(rough.has(k)){for(let j=0;j<3;j++){const xx=X+unit*(.2+j*.25),yy=Y+unit*(.4+(j%2)*.25);circle(xx,yy,unit*.09,"#4d4c42",'stroke="#a5a18b" stroke-width=".8"')}}
  if(walls.has(k)){r(X,Y,unit,unit,"#363c37",'stroke="#181d19" stroke-width="1.2"');line(X,Y+unit/2,X+unit,Y+unit/2,"#787e72");line(X+unit*.5,Y,X+unit*.5,Y+unit/2,"#787e72");line(X+unit*.25,Y+unit/2,X+unit*.25,Y+unit,"#787e72");}
 }
 for(const z of m.elevation??[]){if(m.fog&&!seen.has(z.x+","+z.y))continue;const X=z.x*unit,Y=z.y*unit;if(z.z!==0){r(X,Y,unit,unit,z.z>0?"#e2ce93":"#2c4370",'opacity=".20"');text(X+3,Y+10,(z.z>0?"+":"")+z.z+"ft",8)}}
 for(const o of m.obstacles??[]){if(o.hidden||m.fog&&!seen.has(o.x+","+o.y))continue;const X=o.x*unit,Y=o.y*unit;const color=o.open?"#5b855d":o.blocksSight?"#53564d":o.blocksEffect?"#76b8c8":"#b7a075";r(X+unit*.09,Y+unit*.09,unit*.82,unit*.82,color,'rx="3" stroke="#d6d5bc" stroke-width="1.1" opacity=".75"');text(X+unit*.5,Y+unit*.61,o.open?"OPEN":o.height+"ft",8,'text-anchor="middle"')}
 for(const l of m.connectors??[]){const x1=(l.from.x+.5)*unit,y1=(l.from.y+.5)*unit,x2=(l.to.x+.5)*unit,y2=(l.to.y+.5)*unit;line(x1,y1,x2,y2,"#f0d28d",'stroke-dasharray="3 3" stroke-width="2"')}
 for(const f of m.features??[]){
  if(f.hidden||m.fog&&!seen.has(f.x+","+f.y))continue;
  const X=f.x*unit,Y=f.y*unit,cx=X+unit/2,cy=Y+unit/2;
  put('<g><title>'+esc(f.label)+'</title>');
  if(f.kind==="tree"){circle(cx,cy,unit*.38,"#304b35",'stroke="#263a28" stroke-width="2"');circle(cx-unit*.1,cy-unit*.12,unit*.21,"#52754b");}
  else if(f.kind==="pillar"){circle(cx,cy,unit*.33,"#444a47",'stroke="#c4bba7" stroke-width="2"');circle(cx,cy,unit*.19,"#92958b");}
  else if(f.kind==="door"||f.kind==="exit"){r(X+unit*.1,Y+unit*.27,unit*.8,unit*.46,"#7a4f31",'stroke="#e4c596" stroke-width="1.6"');circle(X+unit*.73,cy,2,"#e4c596");}
  else if(f.kind==="stairs"){for(let j=0;j<5;j++)line(X+unit*.12,Y+unit*(.15+j*.17),X+unit*.88,Y+unit*(.15+j*.17),"#d1c9b8",'stroke-width="2"');}
  else if(f.kind==="light"){circle(cx,cy,unit*.46,"#f5c16b",'opacity=".23"');circle(cx,cy,unit*.12,"#f9df92",'stroke="#a75c2d" stroke-width="1.5"');}
  else if(f.kind==="chest"){r(X+unit*.2,Y+unit*.27,unit*.6,unit*.46,"#704a2c",'rx="2" stroke="#d5b36a" stroke-width="1.6"');r(cx-2,cy-3,4,6,"#d5b36a");}
  else if(f.kind==="furniture"||f.kind==="cover"||f.kind==="bridge"){r(X+unit*.12,Y+unit*.15,unit*.76,unit*.7,"#785940",'rx="2" stroke="#b69b76" stroke-width="1.4"');line(X+unit*.2,Y+unit*.38,X+unit*.8,Y+unit*.38,"#47392c");}
  else {circle(cx,cy,unit*.22,"#594f3d",'stroke="#e0c27b" stroke-width="1.4"');text(cx,cy+4,f.kind==="trap"?"!":"•",12,'text-anchor="middle"');}
  put('</g>');
 }
 if(m.fog&&m.visible){const live=new Set(m.visible.map(p=>p.x+","+p.y));for(const k of seen){if(live.has(k))continue;const [x,y]=k.split(",").map(Number);r(x*unit,y*unit,unit,unit,"#151b20",'opacity=".45"')}}
 for(const t of m.tokens??[]){const cx=(t.pos.x+.5)*unit,cy=(t.pos.y+.5)*unit;if(m.fog&&t.control==="enemy"&&!seen.has(t.pos.x+","+t.pos.y))continue;const color=t.control==="player"?"#3879bd":t.control==="enemy"?"#a13c37":"#478854";put('<g><title>'+esc(t.name)+'</title>');circle(cx,cy,unit*.35,color,'stroke="#f4ead0" stroke-width="1.7"');text(cx,cy+unit*.11,t.control==="player"?"YOU":t.name.slice(0,2).toUpperCase(),unit*.25,'font-weight="bold" text-anchor="middle"');put('</g>')}
 put('</g>');text(9,H+top+16,"Blue: player  ·  Green: ally  ·  Red: enemy",Math.min(11,W/35));text(9,H+top+30,m.fog?"Dark cells: unexplored":"All mapped cells shown",10);put('</svg>');return parts.join("\n");
}

 function renderIsometric(m,options={}){
 const u=options.unit??42;if(!Number.isInteger(u)||u<20||u>80||!m||!Number.isInteger(m.width)||!Number.isInteger(m.height)||m.width<1||m.height<1||m.width>120||m.height>120)throw Error("invalid isometric map");
 const esc=x=>String(x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
 const key=p=>p.x+","+p.y,seen=new Set((m.discovered??[]).map(key)),live=m.visible?new Set(m.visible.map(key)):null,terrain=new Map((m.terrain??[]).map(p=>[key(p),p.type])),heights=new Map((m.elevation??[]).map(p=>[key(p),p.z])),walls=new Set((m.walls??[]).map(key)),rough=new Set((m.difficult??[]).map(key));
 const obstacles=new Map();for(const o of m.obstacles??[]){if(!o.hidden){const k=key(o);obstacles.set(k,[...(obstacles.get(k)??[]),o])}}
 const tokens=new Map();for(const t of m.tokens??[]){const k=key(t.pos);if(!m.fog||t.control!=="enemy"||seen.has(k)&&(!live||live.has(k)))tokens.set(k,[...(tokens.get(k)??[]),t])}
 const features=new Map();for(const f of m.features??[]){if(!f.hidden){const k=key(f);features.set(k,[...(features.get(k)??[]),f])}}
 const palette={grass:"#637951",earth:"#a18a65",stone:"#8b8b80",wood:"#b29263",sand:"#cbb88b",water:"#497f99",mud:"#80654d",snow:"#c8d3db",lava:"#bd5436",road:"#a99b80",carpet:"#783f52",rubble:"#857d69",vegetation:"#3a593e"};
 const H=(Math.max(0,...heights.values())+Math.max(10,...(m.obstacles??[]).map(o=>o.height)))*u/7.5+48,originX=m.height*u/2+24,originY=H,W=(m.width+m.height)*u/2+48,V=H+(m.width+m.height)*u/4+Math.max(0,-Math.min(0,...heights.values()))*u/7.5+52;
 const project=(x,y,z)=>[originX+(x-y)*u/2,originY+(x+y)*u/4-z*u/7.5],parts=[];
 const poly=(pts,fill,extra="")=>parts.push('<polygon points="'+pts.map(p=>p.join(",")).join(" ")+'" fill="'+fill+'" '+extra+'/>');
 const line=(a,b,color,width=1,extra="")=>parts.push('<path d="M'+a.join(" ")+' L'+b.join(" ")+'" stroke="'+color+'" stroke-width="'+width+'" fill="none" '+extra+'/>');
 const ellipse=(p,rx,ry,fill,extra="")=>parts.push('<ellipse cx="'+p[0]+'" cy="'+p[1]+'" rx="'+rx+'" ry="'+ry+'" fill="'+fill+'" '+extra+'/>');
 const text=(p,label,size=10,extra="")=>parts.push('<text x="'+p[0]+'" y="'+p[1]+'" fill="#f4efe0" font-size="'+size+'" font-family="system-ui,sans-serif" '+extra+'>'+esc(label)+'</text>');
 function prism(x,y,z,top,inset,fill,left,right,attrs=""){
  const a=project(x+inset,y+inset,top),b=project(x+1-inset,y+inset,top),c=project(x+1-inset,y+1-inset,top),d=project(x+inset,y+1-inset,top);
  const B=project(x+1-inset,y+inset,z),C=project(x+1-inset,y+1-inset,z),D=project(x+inset,y+1-inset,z);
  if(top>z){poly([b,c,C,B],right,'stroke="#252923" stroke-width=".7" '+attrs);poly([d,c,C,D],left,'stroke="#252923" stroke-width=".7" '+attrs)}
  poly([a,b,c,d],fill,'stroke="#30372e" stroke-width=".65" '+attrs);
  return [a,b,c,d]
 }
 parts.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+V+'" role="img" aria-label="'+esc((m.name??"Battlefield")+" isometric view")+'">','<rect width="'+W+'" height="'+V+'" fill="#202722"/>');
 text([12,20],m.name??"Battlefield",15,'font-weight="bold"');text([12,36],"Isometric · "+(m.scaleFeet??5)+" ft / tile",10);
 const route=new Set((options.path??[]).map(key)),dest=options.destination?key(options.destination):null;
 // Painter ordering by depth, then x. Only use projected data; no private geometry.
 for(let depth=0;depth<=m.width+m.height-2;depth++)for(let x=Math.max(0,depth-m.height+1);x<=Math.min(m.width-1,depth);x++){
  const y=depth-x,k=key({x,y}),known=!m.fog||seen.has(k),z=known?heights.get(k)??0:0,dim=known&&m.fog&&live&&!live.has(k),attrs='data-x="'+x+'" data-y="'+y+'"';
  parts.push('<g '+attrs+'>');
  const type=terrain.get(k)??"stone",color=known?(palette[type]??palette.stone):"#303933",floor=prism(x,y,Math.min(-1,z-1),z,0,color,known?"#655b49":"#212b24",known?"#4d493c":"#202a23",attrs);
  if(known&&m.detail!=="simple"){const [a,b,c,d]=floor;if(type==="wood"){for(const t of [.25,.5,.75])line(project(x+t,y,z+.01),project(x+t,y+1,z+.01),"#685438",.7)}else if(type==="water"){line(project(x+.15,y+.35,z),project(x+.85,y+.35,z),"#91bdca",1);line(project(x+.25,y+.7,z),project(x+.7,y+.7,z),"#91bdca",.8)}else{line(project(x+.1,y+.25,z),project(x+.45,y+.25,z),"#d3d1ae",.7,'opacity=".3"');}}
  if(known&&rough.has(k))for(const [dx,dy] of [[.25,.25],[.65,.35],[.45,.7]])ellipse(project(x+dx,y+dy,z),u*.09,u*.05,"#5c594e",'stroke="#b1a48a" stroke-width=".6"');
  if(route.has(k)||dest===k)poly(floor,route.has(k)?"#4eae7644":"#bf565644",'stroke="'+(route.has(k)?"#a5e2a9":"#f18d81")+'" stroke-width="2" '+attrs);
  if(known&&z)text(project(x+.18,y+.62,z+.15),(z>0?"+":"")+z+"ft",8,'paint-order="stroke" stroke="#33382c" stroke-width="2"');
  if(known&&walls.has(k)){prism(x,y,z,z+10,.03,"#a3a69a","#656e64","#4e584e",attrs);for(const h of [3,6]){line(project(x+.97,y+.03,z+h),project(x+.97,y+.97,z+h),"#abb1a0",.6);line(project(x+.03,y+.97,z+h),project(x+.97,y+.97,z+h),"#92998c",.6)}}
  if(known)for(const o of obstacles.get(k)??[]){if(o.open){line(project(x+.1,y+.1,z),project(x+.1,y+.9,z),"#93c99a",2);continue}const glass=!o.blocksSight&&o.blocksEffect,fill=glass?"#92c9d6":"#b6a78a";prism(x,y,z,z+o.height,.14,fill,glass?"#59899a":"#87765b",glass?"#416d7e":"#645641",attrs+(glass?' opacity=".68"':""))}
  if(known)for(const f of features.get(k)??[]){const center=project(x+.5,y+.5,z);if(f.kind==="tree"){line(center,project(x+.5,y+.5,z+6),"#78563a",4);ellipse(project(x+.5,y+.5,z+6),u*.3,u*.22,"#41633e",'stroke="#2a432f" stroke-width="1"');ellipse(project(x+.4,y+.4,z+8),u*.23,u*.18,"#6b8750")}else if(f.kind==="stairs"){for(let j=0;j<4;j++){const h=j*.8;line(project(x+j*.2,y+.08,z+h),project(x+j*.2,y+.92,z+h),"#f0d49a",2)}}else if(f.kind==="light"){ellipse(project(x+.5,y+.5,z+2),u*.13,u*.09,"#e9b95c",'opacity=".8"')}else if(["furniture","chest","cover","pillar"].includes(f.kind)){prism(x,y,z,z+(f.kind==="pillar"?7:3),.22,"#b28c5f","#846443","#624d37",attrs)}}
  if(dim)poly(floor,"#11191666",'pointer-events="none"');
  for(const t of tokens.get(k)??[]){const foot=project(x+.5,y+.5,z+.1),body=project(x+.5,y+.5,z+3.2),color=t.control==="player"?"#478cdd":t.control==="enemy"?"#b64c41":"#5c9e66";ellipse(foot,u*.25,u*.12,"#111b17",'opacity=".7"');ellipse(body,u*.21,u*.28,color,'stroke="#f2e4c7" stroke-width="1.6" '+attrs);text([body[0],body[1]+3],t.control==="player"?"YOU":t.name.slice(0,2).toUpperCase(),8,'text-anchor="middle" font-weight="bold" pointer-events="none"');}
  parts.push('</g>');
 }
 text([12,V-13],"Raised surfaces and walls are drawn from the same tactical geometry.",10);
 parts.push("</svg>");return parts.join("\n");
}
 function demo(){
  return validate({schema:1,revision:0,rules:policy.defaultProfile(),clock:{day:1,minute:540},location:"Briarwatch",scene:{present:["pc","mira","aldric","nyssa"],summary:"The party meets at the old tollhouse."},map:{width:12,height:10,walls:[{x:5,y:3},{x:5,y:4}],difficult:[{x:4,y:5}]},actors:{
   pc:actor("pc","Player","player",2,5,{hp:12,maxHp:12,ac:18,hitDie:10,inventory:[{id:"healing-potion",qty:2}]}),
   mira:actor("mira","Mira","companion",2,4,{hp:10,maxHp:10,personality:"Pragmatic scout; dry humour; dislikes needless cruelty."}),
   aldric:actor("aldric","Aldric","companion",2,6,{hp:10,maxHp:10,personality:"Patient healer; protects the innocent.",slots:{1:2},maxSlots:{1:2},spells:["cure-wounds","healing-word","bless"],spellAbility:"wis",ability:{str:1,dex:0,con:2,int:0,wis:3,cha:1}}),
   nyssa:actor("nyssa","Nyssa","companion",1,5,{hp:8,maxHp:8,hitDie:6,ac:12,personality:"Curious scholar; guarded and ambitious.",slots:{1:2},maxSlots:{1:2},spells:["magic-missile","fire-bolt"],spellAbility:"int",ability:{str:-1,dex:2,con:2,int:3,wis:1,cha:0}}),
   raider:actor("raider","Tollhouse raider","enemy",7,5,{hp:11,maxHp:11,ac:13,attack:{name:"Club",bonus:3,dice:1,sides:4,mod:1,range:5,type:"bludgeoning"}})
  },combat:null,quests:{tollhouse:{title:"Clear the old tollhouse",status:"active",progress:0,target:1}},world:{locations:{Briarwatch:{visited:true},Tollhouse:{visited:false}},factions:{},scheduled:[],rumours:[]},events:[]});
 }
 function damage(a,n,critical=false){
  check(int(n,0,100000),"invalid damage");
  if(a.death.dead)return;
  const absorbed=Math.min(a.tempHp,n);a.tempHp-=absorbed;n-=absorbed;
  if(!n)return;
  if(a.hp===0){
   if(n>=a.maxHp){a.death.dead=true;return}
   if(a.death.stable)a.death.success=0;a.death.stable=false;a.death.failure=Math.min(3,a.death.failure+(critical?2:1));if(a.death.failure===3)a.death.dead=true;return;
  }
  const old=a.hp;a.hp=Math.max(0,a.hp-n);
  if(!a.hp){a.concentration=null;if(n-old>=a.maxHp||a.control==="enemy"||a.pet?.kind==="steel-defender")a.death.dead=true;else {a.conditions=[...new Set([...a.conditions,"prone"])]}}
 }
 function blessActive(s,id){return Object.values(s.actors).some(p=>p.concentration?.spell==="bless"&&p.concentration.targets.includes(id))}
 function bless(s,id){return blessActive(s,id)?roll(1,4)[0]:0}
 function harm(s,a,n,critical=false){const was=a.concentration;damage(a,n,critical);if(n>0&&was&&a.concentration){const dc=Math.min(30,Math.max(10,Math.floor(n/2))),die=d20(hasInvocation(a,"eldritch-mind")?1:0).value,extra=bless(s,a.id),total=die+extra+(a.saveModifiers?.con??a.ability.con+(a.saveProficiencies?.includes("con")?a.proficiency:0));if(total<dc)a.concentration=null;return {dc,die,extra,total,maintained:!!a.concentration}}return null}
 function mitigate(a,n,type){if(a.immunities?.includes(type))return 0;if(a.resistances?.includes(type))n=Math.floor(n/2);if(a.vulnerabilities?.includes(type))n*=2;return n}
 function heal(a,n){check(int(n,0,100000)&&!a.death.dead,"invalid healing");a.hp=Math.min(a.maxHp,a.hp+n);if(a.hp)a.death={success:0,failure:0,dead:false,stable:false}}

 function playerControlled(a){return a.control==="player"||!!a.pet}
 function steelStats(owner){const cls=owner.classes?.find(x=>x.name==="artificer"),level=cls?.level??(owner.class==="artificer"?owner.level:0),sub=cls?.subclass??owner.subclass;check(level>=3&&typeof sub==="string"&&sub.toLowerCase().replace(/-/g," ")==="battle smith","Steel Defender requires Battle Smith level 3");const mod=owner.ability.int,pb=owner.proficiency;check(int(mod,-5,10)&&int(pb,2,6),"invalid owner modifiers");return {level,ac:12+mod,maxHp:5+5*level,speed:40,ability:{str:2,dex:1,con:2,int:-3,wis:0,cha:-2},proficiency:pb,attack:{id:"rend",name:"Force-Empowered Rend",bonus:mod+pb,dice:1,sides:8,mod:2+mod,range:5,type:"force",melee:true},hitDie:8,immunities:["poison"],conditionImmunities:["charmed","exhaustion","poisoned"]}}
 function addPet(s,cmd){
  const owner=entity(s,cmd.owner),v=cmd.pet;check(!s.combat&&owner.control==="player"&&onMap(s,owner)&&cmd.playerApproved===true&&cmd.dmApproved===true&&v&&key(v.id)&&!Object.hasOwn(s.actors,v.id)&&words(v.name,100)&&point(s,v.pos)&&!blocked(s,v.pos)&&!occupied(s,v.pos,v.id),"invalid companion registration");check(Object.values(s.actors).filter(a=>a.pet?.owner===owner.id).length<10,"pet limit");check(["steel-defender","custom"].includes(v.kind),"unsupported pet type");
  let stats,actionPolicy;if(v.kind==="steel-defender"){check(!Object.values(s.actors).some(a=>a.pet?.owner===owner.id&&a.pet.kind===v.kind&&!a.death.dead),"only one living Steel Defender");stats=steelStats(owner);actionPolicy="owner-bonus"}else{const t=v.stats;check(t&&int(t.maxHp,1,1000)&&int(t.ac,1,40)&&int(t.speed,0,120)&&int(t.level,1,20)&&int(t.hitDie,4,12)&&int(t.proficiency,0,6)&&["str","dex","con","int","wis","cha"].every(k=>int(t.ability?.[k],-5,10))&&["free","owner-bonus","no-attack"].includes(v.actionPolicy),"review custom pet statistics");attackSpec(t.attack);stats={maxHp:t.maxHp,ac:t.ac,speed:t.speed,level:t.level,hitDie:t.hitDie,proficiency:t.proficiency,ability:copy(t.ability),attack:copy(t.attack)};actionPolicy=v.actionPolicy}
  check(int(v.hp,1,stats.maxHp)&&int(v.hitDice,0,stats.level),"confirm current pet HP and hit dice");if(v.kind==="steel-defender")check(int(v.repairUses,0,3),"confirm remaining repair uses");const pet={owner:owner.id,kind:v.kind,actionPolicy,source:v.kind==="steel-defender"?"efoa-2025":"dm-approved",notes:typeof v.notes==="string"?v.notes.slice(0,2000):"",upgrades:[]};const a=actor(v.id,v.name,"companion",v.pos.x,v.pos.y,{...stats,hp:v.hp,hitDice:v.hitDice,pet,...(s.maps?{mapId:s.activeMap}:{}),...(v.kind==="steel-defender"?{resources:{repair:{current:v.repairUses,max:3}}}:{})});s.actors[a.id]=a;return a
 }
 function syncSteel(s,a){check(a.pet?.kind==="steel-defender","not a Steel Defender");const d=steelStats(entity(s,a.pet.owner)),missing=a.maxHp-a.hp,spent=a.level-a.hitDice;Object.assign(a,d,{hp:a.death.dead?0:Math.max(1,d.maxHp-missing),hitDice:Math.min(d.level,Math.max(0,d.level-spent))});}
 function petActionAllowed(s,a,kind){if(!a.pet)return;const owner=entity(s,a.pet.owner);check(!(a.pet.actionPolicy==="no-attack"&&kind==="attack"),"this pet cannot attack");if(a.pet.actionPolicy==="owner-bonus"&&capable(owner))check((s.combat.petCommands?.[a.id]===true||kind==="attack"&&s.combat.petCommands?.[a.id]==="rend"),"owner must command pet using bonus action or Rend substitution")}
 function smithExtra(a){return a.classes?.some(x=>x.name==="artificer"&&x.level>=5&&x.subclass?.toLowerCase().replace(/-/g," ")==="battle smith")??false}
 function spendAttack(c,a){if(smithExtra(a)){if(c.economy.action){spend(c,"action");c.economy.attacksRemaining=1}else{check(c.economy.attacksRemaining>0,"no attacks remaining");c.economy.attacksRemaining--}}else spend(c,"action")}
 function attackReady(s,a,t,cmd){const attack=cmd.attackId===undefined?a.attack:optionsFor(a).find(x=>x.id===cmd.attackId);check(attack,"unknown attack");const d=distance3(s,a.pos,t.pos);check(onMap(s,t)&&t.id!==a.id&&!t.death.dead&&d<=(attack.longRange??attack.range)&&!coverBetween(s,a.pos,t.pos).total,"target invalid/out of range or total cover");check([0,2,5].includes(cmd.cover??0)&&[-1,0,1].includes(cmd.mode??0),"invalid attack modifiers")}
 function deflectors(s,a,t){return s.combat.order.filter(id=>{const p=entity(s,id);return p.pet?.kind==="steel-defender"&&p.id!==t.id&&p.id!==a.id&&capable(p)&&s.combat.reactions[id]&&distance3(s,p.pos,a.pos)<=5&&sight(s,p.pos,a.pos)&&hostile(p,a)})}
 function turnGroup(s){const c=s.combat;if(!c)return null;const id=c.order[c.index],owner=s.actors[id].pet?.owner??id;const ids=c.order.filter(x=>x===owner||s.actors[x].pet?.owner===owner);return ids.length>1?{owner,ids}:null}
 function focusTurn(s,id){const c=s.combat,g=c?.group;check(g&&g.ids.includes(id)&&!g.done.includes(id)&&!c.pending,"actor is not available in shared turn");g.economies[c.order[c.index]]=copy(c.economy);c.index=c.order.indexOf(id);c.economy=copy(g.economies[id]);}
 function beginGroup(s){const c=s.combat,t=turnGroup(s);delete c.group;if(!t||c.order[c.index]!==t.owner)return;const economies={};for(const id of t.ids){const a=entity(s,id);economies[id]={action:true,bonus:true,move:speed(a),slotSpent:false};if(id!==t.owner){a.dodging=false;c.reactions[id]=true;for(const x of Object.values(s.actors))if(x.sapUntil?.actor===id&&c.round>=x.sapUntil.round)delete x.sapUntil;}}c.group={...t,economies,done:[]};}
 function finishGroupActor(s,a,details){const c=s.combat,g=c.group;if(!g)return false;if(a.pet){if(c.economy.action&&capable(a)){a.dodging=true;details.defaultDodge=true}if(c.petCommands)delete c.petCommands[a.id]}g.economies[a.id]=copy(c.economy);g.done.push(a.id);const next=g.ids.find(id=>!g.done.includes(id));if(next){c.index=c.order.indexOf(next);c.economy=copy(g.economies[next]);details.nextActor=next;return true}c.index=Math.max(...g.ids.map(id=>c.order.indexOf(id)));delete c.group;return false}
 function applyDeathSave(a,die,extra){
  if(die===20){heal(a,1);return "revived"}
  if(die===1||die+extra<10){a.death.failure=Math.min(3,a.death.failure+(die===1?2:1));if(a.death.failure===3){a.death.dead=true;return "dead"}return "failure"}
  a.death.success++;if(a.death.success===3){a.death.stable=true;a.death.success=0;a.death.failure=0;return "stable"}return "success"
 }
 function playerDeathSaveRequest(s,cmd){
  const c=s.combat,a=entity(s,cmd.actor),pending=c?.deathSavePending;
  check(cmd.type==="playerDeathSave"&&cmd.rollMode==="player"&&cmd.playerApproved===true&&c?.playerDeathSaves===true&&pending?.actor===a.id&&pending.round===c.round&&c.order[c.index]===a.id&&!c.pending&&a.control==="player"&&!a.pet&&a.hp===0&&!a.death.dead&&!a.death.stable,"no pending player death saving throw");
  return {kind:"death-saving-throw",d20Count:1,mode:"normal",modifier:0,bless:blessActive(s,a.id),successes:a.death.success,failures:a.death.failure}
 }
 function resetTurn(s){const c=s.combat,a=entity(s,c.order[c.index]);if(c.shield?.actor===a.id)delete c.shield;if(a.sapUntil&&c.round>=a.sapUntil.round&&a.id===a.sapUntil.actor)delete a.sapUntil;for(const t of Object.values(s.actors))if(t.sapUntil?.actor===a.id&&c.round>=t.sapUntil.round)delete t.sapUntil;c.economy={action:true,bonus:true,move:speed(a),slotSpent:false};c.reactions[a.id]=true;a.dodging=false;
  let result=null;if(a.hp===0&&!a.death.dead&&!a.death.stable){
   if(c.playerDeathSaves===true&&a.control==="player"&&!a.pet){c.deathSavePending={actor:a.id,round:c.round};result={pending:true}}
   else{const r=d20().value;result=r;applyDeathSave(a,r,0)}
  }
  for(const p of Object.values(s.actors)){if(p.concentration&&c.round>=p.concentration.expiresRound&&a.id===p.id)p.concentration=null}
  beginGroup(s);
  if(c.deathSavePending){c.economy.action=false;c.economy.bonus=false;c.economy.move=0;c.reactions[a.id]=false;if(c.group)c.group.economies[a.id]=copy(c.economy)}
  return result;
 }
 function active(s,id){check(s.combat&&s.combat.order[s.combat.index]===id,"not actor turn");const a=entity(s,id);check(capable(a),"actor cannot act");return a}
 function spend(c,key){check(c.economy[key],"resource unavailable: "+key);c.economy[key]=false}
 function rayCell(a,b,x,y){
  let lo=0,hi=1;for(const [u,v,min,max] of [[a.x,b.x,x,x+1],[a.y,b.y,y,y+1]]){const d=v-u;if(Math.abs(d)<1e-9){if(u<=min||u>=max)return null;continue}let t1=(min-u)/d,t2=(max-u)/d;if(t1>t2)[t1,t2]=[t2,t1];lo=Math.max(lo,t1);hi=Math.min(hi,t2);if(hi-lo<1e-8)return null}return [lo,hi]
 }
 function rayBlocked(s,a,b,channel,ignoreEndCell=false){
  const m=geometry(s);for(let y=Math.max(0,Math.floor(Math.min(a.y,b.y)));y<=Math.min(m.height-1,Math.floor(Math.max(a.y,b.y)));y++)for(let x=Math.max(0,Math.floor(Math.min(a.x,b.x)));x<=Math.min(m.width-1,Math.floor(Math.max(a.x,b.x)));x++){
   if(ignoreEndCell&&x===Math.floor(b.x)&&y===Math.floor(b.y))continue;const span=rayCell(a,b,x,y);if(!span)continue;const [lo,hi]=span,z=Math.min(a.z+(b.z-a.z)*lo,a.z+(b.z-a.z)*hi),ground=elevation(s,{x,y});if(z<ground-1e-7)return true;
   if(m.walls.some(w=>w.x===x&&w.y===y)&&z<ground+100)return true;
   if((m.obstacles??[]).some(o=>o.x===x&&o.y===y&&o[channel]&&z<ground+o.height-1e-7))return true;
  }return false
 }
 function sight(s,a,b){
  if(!physical(s)){const dx=b.x-a.x,dy=b.y-a.y,steps=Math.max(Math.abs(dx),Math.abs(dy));for(let i=1;i<steps;i++)if(blocked(s,{x:Math.round(a.x+dx*i/steps),y:Math.round(a.y+dy*i/steps)}))return false;return true}
  return !rayBlocked(s,{x:a.x+.5,y:a.y+.5,z:elevation(s,a)+5},{x:b.x+.5,y:b.y+.5,z:elevation(s,b)+5},"blocksSight")
 }
 function coverBetween(s,a,b){
  if(!physical(s))return sight(s,a,b)?{cover:0,visible:true,total:false}:{cover:0,visible:false,total:true};
  const from={x:a.x+.5,y:a.y+.5,z:elevation(s,a)+5};let blocked=0,total=0,seen=0;
  for(const x of [.2,.5,.8])for(const y of [.2,.5,.8])for(const h of [1,3,5,6]){const target={x:b.x+x,y:b.y+y,z:elevation(s,b)+h};total++;if(rayBlocked(s,from,target,"blocksEffect"))blocked++;if(!rayBlocked(s,from,target,"blocksSight"))seen++}
  const ratio=blocked/total;return {cover:ratio>=.75?5:ratio>=.5?2:0,total:blocked===total,visible:seen>0,blockedRays:blocked,totalRays:total}
 }
 function highGround(s,a,b,ranged){if(!ranged||settings(s).heightRule!=="bg3")return 0;const delta=elevation(s,a)-elevation(s,b);return delta>=10?2:delta<=-10?-2:0}
 function currentVision(s){
  const m=currentMap(s);if(!m?.visionRadius)return null;const cells=[];const viewers=Object.values(s.actors).filter(a=>onMap(s,a)&&a.control!=="enemy"&&a.hp>0&&!has(a,"blinded","unconscious"));
  for(const a of viewers){const radius=Math.ceil(m.visionRadius/5);for(let y=Math.max(0,a.pos.y-radius);y<=Math.min(m.height-1,a.pos.y+radius);y++)for(let x=Math.max(0,a.pos.x-radius);x<=Math.min(m.width-1,a.pos.x+radius);x++){const p={x,y};if(distance3(s,a.pos,p)>m.visionRadius)continue;const q={x:x+.5,y:y+.5,z:elevation(s,p)+5},from={x:a.pos.x+.5,y:a.pos.y+.5,z:elevation(s,a.pos)+5};if(!rayBlocked(s,from,q,"blocksSight",blocked(s,p)))cells.push(p)}}
  return [...new Map(cells.map(p=>[cellKey(p),p])).values()]
 }
 function updateVision(s){const m=currentMap(s),v=currentVision(s);if(v){const seen=new Set(m.discovered.map(cellKey));for(const p of v)if(!seen.has(cellKey(p))){m.discovered.push(p);seen.add(cellKey(p))}}}

 function hostile(a,b){return (a.control==="enemy")!==(b.control==="enemy")}
 function has(a,...conditions){return conditions.some(x=>a.conditions.includes(x))||(conditions.includes("unconscious")&&a.hp===0&&!a.death.dead)}
 function capable(a){return a.hp>0&&!a.death.dead&&!has(a,"incapacitated","stunned","paralyzed","unconscious")}
 function speed(a){return has(a,"restrained","stunned","paralyzed","unconscious")?0:a.speed}
 function modeWith(mode,adv,dis){check([-1,0,1].includes(mode),"invalid roll mode");adv=adv||mode===1;dis=dis||mode===-1;return adv===dis?0:adv?1:-1}
 // A skill-check Help is bound to one immediate, DM-reviewed exploration task.
 // No lingering advantage token; an unrelated check never consumes or gains it.
 // Social results are DM-reviewed requests, not mind control or an automatic scene rewrite.
 function influenceReady(s,cmd){
  const a=entity(s,cmd.actor),t=entity(s,cmd.target),c=s.combat;
  check(a.control==="player"&&a.characterFinalized&&capable(a)&&onMap(s,a)&&!playerControlled(t)&&t.id!==a.id&&capable(t)&&onMap(s,t)&&sight(s,a.pos,t.pos)&&cmd.playerApproved===true&&cmd.dmReviewed===true,"Influence needs a capable player, visible DM-controlled target and reviewed communication");
  check(!c||active(s,a.id)===a&&c.economy.action&&!c.pending,"Influence requires the player's unused action in combat");
  check(Object.keys(cmd).every(k=>["type","id","expectedRevision","actor","target","requestKey","reason","disposition","attitude","skill","dc","retryMinutes","dmReviewed","playerApproved","rollMode","playerDice"].includes(k))&&key(cmd.requestKey)&&words(cmd.reason,200)&&["willing","unwilling","hesitant"].includes(cmd.disposition),"Invalid reviewed Influence request");
  const now=s.clock.day*1440+s.clock.minute;
  check(Number.isSafeInteger(now)&&now>=0&&now<=Number.MAX_SAFE_INTEGER-10080,"Invalid Influence clock");
  const blocked=s.events.some(e=>e.command?.type==="influence"&&e.command.actor===a.id&&e.command.target===t.id&&e.command.requestKey===cmd.requestKey&&e.details?.retryAfter>now);
  check(!blocked,"This approach cannot be repeated yet");
  if(cmd.disposition!=="hesitant"){
   check(["attitude","skill","dc","retryMinutes","rollMode","playerDice"].every(k=>!Object.hasOwn(cmd,k)),"An automatic Influence result takes no dice or check settings");
   return null;
  }
  check(["friendly","indifferent","hostile"].includes(cmd.attitude)&&["deception","intimidation","performance","persuasion","animal-handling"].includes(cmd.skill)&&int(cmd.dc,1,40)&&int(cmd.retryMinutes??1440,1,10080)&&cmd.rollMode==="player","Hesitant Influence requires a reviewed skill, attitude, DC and player dice");
  const mode=modeWith(0,cmd.attitude==="friendly",cmd.attitude==="hostile"||has(a,"poisoned"));
  return {skill:cmd.skill,d20Count:mode===0?1:2,mode:mode===0?"normal":mode===1?"advantage":"disadvantage",guidance:false,modifier:a.ability[SKILL_ABILITIES[cmd.skill]]+(a.skills?.includes(cmd.skill)?a.proficiency:0)};
 }
 function guidedSkillRequest(s,cmd){
  const a=entity(s,cmd.actor),ability=SKILL_ABILITIES[cmd.skill],h=cmd.help;
  if(cmd.combatAction!==undefined){
   const c=s.combat,allowed=cmd.combatAction==="search"?["insight","medicine","perception","survival"]:cmd.combatAction==="study"?["arcana","history","investigation","nature","religion"]:[];
   check(c&&active(s,cmd.actor)===a&&a.control==="player"&&a.characterFinalized&&!a.pet&&onMap(s,a)&&c.economy.action&&!c.pending&&cmd.playerApproved===true&&cmd.dmReviewed===true&&cmd.rollMode==="player","Combat Search or Study requires the current player's unused action and DM review");
   check(allowed.includes(cmd.skill)&&int(cmd.dc,1,40)&&words(cmd.reason,200)&&h===undefined&&cmd.guidance===false&&Object.keys(cmd).every(k=>["type","id","expectedRevision","actor","combatAction","skill","dc","reason","sense","dmReviewed","playerApproved","guidance","rollMode","playerDice"].includes(k)),"Choose a reviewed Search or Study skill without a custom modifier");
   check(cmd.skill==="perception"?["sight","hearing","other"].includes(cmd.sense):cmd.sense===undefined,"Select the sense for a Perception search");
   check(!(cmd.sense==="sight"&&has(a,"blinded")||cmd.sense==="hearing"&&has(a,"deafened")),"That sensory check automatically fails; ask the DM to adjudicate instead");
  }

  if(h!==undefined){
   check(!s.combat&&a.control==="player"&&a.characterFinalized&&capable(a)&&onMap(s,a)&&cmd.playerApproved===true&&Object.hasOwn(SKILL_ABILITIES,cmd.skill)&&int(cmd.dc,1,40)&&words(cmd.reason,200),"invalid assisted exploration skill check");
   check(h&&typeof h==="object"&&!Array.isArray(h)&&Object.keys(h).sort().join(",")==="dmReviewed,helper,task"&&h.dmReviewed===true&&key(h.helper)&&words(h.task,200)&&Object.hasOwn(s.actors,h.helper),"Help requires a named ally and DM-reviewed task");
   const helper=s.actors[h.helper];
   check(helper.id!==a.id&&helper.control==="companion"&&capable(helper)&&onMap(s,helper)&&distance3(s,a.pos,helper.pos)<=5&&sight(s,a.pos,helper.pos)&&helper.skills?.includes(cmd.skill),"Help requires a nearby capable ally proficient in this skill");
  }
  const mode=modeWith(0,h!==undefined||champion(a)&&cmd.skill==="athletics",has(a,"poisoned"));
  return {skill:cmd.skill,d20Count:mode===0?1:2,mode:mode===0?"normal":mode===1?"advantage":"disadvantage",guidance:cmd.guidance===true,modifier:a.ability[ability]+(a.skills?.includes(cmd.skill)?a.proficiency:0)};
 }
 // Reviewed combat hiding is a separate state; it is not a generic invisibility spell.
 function hideFoes(s,a){return s.combat.order.map(id=>s.actors[id]).filter(t=>t.hp>0&&!t.death.dead&&hostile(a,t))}
 function hideSheltered(s,a){const foes=hideFoes(s,a);return foes.length>0&&foes.every(t=>{const cov=coverBetween(s,t.pos,a.pos);return !cov.visible&&(cov.total||cov.cover===5)})}
 function hideRequest(s,cmd){
  const a=active(s,cmd.actor),c=s.combat;
  check(cmd.type==="hide"&&cmd.playerApproved===true&&cmd.dmReviewed===true&&a.control==="player"&&!a.pet&&!c.pending&&c.economy.action&&!a.hiding,"Hide requires the current player's unused action and DM review");
  check(hideSheltered(s,a),"Hide requires reviewed three-quarters or total cover outside enemy sight");
  const noisyArmor=["padded","scale-mail","half-plate","ring-mail","chain-mail","splint","plate"].includes(a.equipment?.armor);
  const disadvantage=noisyArmor||has(a,"poisoned");
  return {skill:"stealth",d20Count:disadvantage?2:1,mode:disadvantage?"disadvantage":"normal",guidance:false,modifier:a.ability.dex+(a.skills?.includes("stealth")?a.proficiency:0)};
 }
 // A deliberately narrow reviewed starter loadout, not imported character snapshots.
 function chatGearReady(s,cmd){
  const a=entity(s,cmd.actor),eq=a.equipment;
  check(!s.combat&&a.control==="player"&&!a.pet&&capable(a)&&onMap(s,a)&&cmd.playerApproved===true&&cmd.dmReviewed===true,"Gear changes require a conscious player and DM review outside combat");
  if(a.characterPlan)return reviewedSRDGear(a,cmd);
  check(a.characterFinalized&&a.status==="starter-supported"&&a.class==="fighter"&&([1,2].includes(a.level)||champion(a))&&a.species==="human"&&a.background==="soldier"&&a.feats?.includes("defense")&&eq?.armor==="chain-mail"&&typeof eq.shield==="boolean"&&!a.mageArmor&&!a.attackOptions,"Only the reviewed level-one chain-mail Fighter loadout is supported");
  const specs={longsword:{id:"longsword",name:"Longsword",sides:8,type:"slashing",mastery:"sap"},mace:{id:"mace",name:"Mace",sides:6,type:"bludgeoning",mastery:"sap"}};
  const attackFor=id=>{const w=specs[id];return {id:w.id,name:w.name,bonus:a.ability.str+2,dice:1,sides:w.sides,mod:a.ability.str,range:5,type:w.type,melee:true,mastery:w.mastery}};
  const owns=id=>a.inventory.filter(i=>i.id===id&&i.qty===1&&!i.attuned&&!i.ruleRef).length===1;
  check(Object.hasOwn(specs,eq.weapon)&&owns(eq.weapon)&&owns("chain-mail")&&(!eq.shield||owns("shield"))&&a.ac===17+(eq.shield?2:0)&&a.proficiency===2&&Object.entries(attackFor(eq.weapon)).every(([k,v])=>a.attack[k]===v)&&Object.keys(a.attack).length===Object.keys(attackFor(eq.weapon)).length,"The current equipment/AC/attack snapshot is not the reviewed loadout");
  check(cmd.slot==="shield"||cmd.slot==="weapon","Choose shield or weapon");
  const next={...eq};if(cmd.slot==="shield"){
   check(typeof cmd.value==="boolean"&&eq.shield!==cmd.value&&owns("shield"),"Choose a different owned shield state");
   next.shield=cmd.value;
  }else{
   check(typeof cmd.value==="string"&&Object.hasOwn(specs,cmd.value)&&cmd.value!==eq.weapon&&owns(cmd.value)&&a.masteries.includes(cmd.value),"Choose a different owned reviewed one-handed weapon");
   next.weapon=cmd.value;
  }
  return {equipment:next,ac:17+(next.shield?2:0),speed:a.speed,attack:attackFor(next.weapon)};
 }
 function chatTransferReady(s,cmd){
  const a=entity(s,cmd.actor),t=entity(s,cmd.target);
  check(!s.combat&&a.control==="player"&&!a.pet&&capable(a)&&cmd.playerApproved===true,"Item handoff requires the player outside combat");
  check(t.control==="companion"&&!t.pet&&capable(t)&&onMap(s,a)&&onMap(s,t)&&distance3(s,a.pos,t.pos)<=5&&sight(s,a.pos,t.pos),"Choose a conscious adjacent companion with a clear path");
  check(typeof cmd.item==="string"&&int(cmd.qty,1,1000),"Invalid handoff quantity or item");
  check(cmd.item!=="waypost-lantern","Deliver the Waypost lantern through its quest handover");
  const item=a.inventory.find(i=>i.id===cmd.item),existing=t.inventory.find(i=>i.id===cmd.item);
  check(item&&item.qty>=cmd.qty&&!item.equipped&&!item.attuned&&a.equipment?.weapon!==cmd.item&&a.equipment?.armor!==cmd.item&&!(cmd.item==="shield"&&a.equipment?.shield),"Choose a sufficient unequipped, unattuned stack");
  check(!existing||(!existing.equipped&&!existing.attuned&&JSON.stringify(existing.ruleRef??null)===JSON.stringify(item.ruleRef??null)),"Incompatible recipient stack");
  check((existing?.qty??0)+cmd.qty<=100000,"Recipient stack is full");
  if(item.ruleRef)reviewedReference(s.rules??policy.defaultProfile(),item.ruleRef,item.ruleRef.key);
  return {item:cmd.item,quantity:cmd.qty,target:t.id,giverRemaining:item.qty-cmd.qty,recipientQuantity:(existing?.qty??0)+cmd.qty};
 }
 function administerPotionReady(s,cmd){
  const a=entity(s,cmd.actor),t=entity(s,cmd.target),c=s.combat;
  check(cmd.playerApproved===true&&a.control==="player"&&!a.pet&&capable(a),"A conscious player must administer the potion");
  if(c){
   active(s,a.id);
   check(!c.pending&&!c.deathSavePending&&c.economy.bonus&&c.order.includes(t.id),"Administering a potion requires the current player's unused Bonus Action");
  }
  check(t.id!==a.id&&t.control==="companion"&&!t.pet&&!t.death.dead&&onMap(s,a)&&onMap(s,t)&&distance3(s,a.pos,t.pos)<=5&&sight(s,a.pos,t.pos)&&!coverBetween(s,a.pos,t.pos).total,"Choose a reachable living companion within 5 feet");
  const item=a.inventory.find(i=>["healing-potion","potion-of-healing"].includes(i.id)&&i.qty>0);
  check(item,"No Potion of Healing is available");
  return {target:t.id,item:item.id,remaining:item.qty-1};
 }
 function firstAidRequest(s,cmd){
  const a=active(s,cmd.actor),c=s.combat,t=entity(s,cmd.target);
  check(cmd.type==="firstAid"&&cmd.playerApproved===true&&a.control==="player"&&!a.pet&&!c.pending&&!c.deathSavePending&&c.economy.action,"First aid requires the current player's unused action");
  check(t.id!==a.id&&c.order.includes(t.id)&&!hostile(a,t)&&t.hp===0&&!t.death.dead&&!t.death.stable&&distance3(s,a.pos,t.pos)<=5&&coverBetween(s,a.pos,t.pos).visible,"Choose a reachable dying ally within 5 feet");
  const disadvantage=has(a,"poisoned");
  return {skill:"medicine",d20Count:disadvantage?2:1,mode:disadvantage?"disadvantage":"normal",guidance:false,modifier:a.ability.wis+(a.skills?.includes("medicine")?a.proficiency:0)};
 }
 function endHiding(a,details,reason){if(a?.hiding){delete a.hiding;(details.hideEnded??=[]).push({actor:a.id,reason})}}
 function updateHiding(s,cmd,details){
  const a=cmd.actor?s.actors[cmd.actor]:null;
  if(cmd.type==="attack"&&details.hit!==undefined)endHiding(a,details,"attack");
  if(cmd.type==="deflectAttack"&&details.hit!==undefined)endHiding(s.actors[details.reactionAttackSource??s.combat?.order[s.combat.index]],details,"attack");
  if(cmd.type==="opportunity"&&details.attack?.hit!==undefined)endHiding(a,details,"attack");
  for(const t of Object.values(s.actors))if(t.hiding&&(!s.combat||!capable(t)||!hideSheltered(s,t)))endHiding(t,details,!s.combat?"combat ended":!capable(t)?"incapacitated":"exposed");
 }
 function validateHiding(s){
  for(const a of Object.values(s.actors))if(a.hiding){
   const h=a.hiding,ev=s.events[h.revision-1];
   check(s.combat?.order.includes(a.id)&&a.control==="player"&&!a.pet&&capable(a)&&hideSheltered(s,a)&&Object.keys(h).sort().join(",")==="revision,total"&&int(h.total,15,80)&&int(h.revision,1,s.revision)&&ev?.command?.type==="hide"&&ev.command.actor===a.id&&ev.details?.hidden===true&&ev.details.total===h.total&&!s.events.slice(h.revision).some(x=>x.details?.hideEnded?.some(y=>y.actor===a.id)),"invalid combat Hide evidence");
  }
 }
 function dodgeActive(s,a){return !!s.combat?.order.includes(a.id)&&!!a.dodging&&capable(a)&&speed(a)>0}
 // Attack Help is derived from committed combat evidence, so old saves remain compatible.
 function activeAttackHelp(s){
  const c=s.combat;if(!c)return [];
  const start=s.events.findLastIndex(e=>e.command?.type==="start");if(start<0)return [];
  const grants=new Map(),spent=new Set();
  for(const e of s.events.slice(start+1)){
   const g=e.details?.helpGrant,u=e.details?.helpUse??e.details?.attack?.helpUse;
   if(g){const h=s.actors[g.helper],t=s.actors[g.target];
    check(e.command.type==="helpAttack"&&g.helper===e.command.actor&&g.target===e.command.target&&int(g.round,1,c.round)&&h&&t&&c.order.includes(h.id)&&c.order.includes(t.id)&&hostile(h,t),"invalid attack Help grant");
    grants.set(e.revision,{...g,revision:e.revision});
   }
   if(u){const a=s.actors[u.actor],t=s.actors[u.target];check(a&&t&&["attack","cast","deflectAttack","opportunity","shieldWeaponAttack","shieldSpellAttack"].includes(e.command.type)&&Array.isArray(u.grants)&&u.grants.length>0&&new Set(u.grants).size===u.grants.length,"invalid attack Help use");
    for(const r of u.grants){const g=grants.get(r);check(g&&!spent.has(r)&&g.target===t.id&&g.helper!==a.id&&!hostile(s.actors[g.helper],a),"invalid attack Help consumption");spent.add(r)}
   }
  }
  const startIndex=id=>c.order.indexOf(s.actors[id].pet?.owner??id),turnIndex=c.group?c.order.indexOf(c.group.owner):c.index;
  return [...grants.values()].filter(g=>!spent.has(g.revision)&&(g.round===c.round||g.round===c.round-1&&turnIndex<startIndex(g.helper)));
 }
 function helpForAttack(s,a,t){return activeAttackHelp(s).filter(g=>g.target===t.id&&g.helper!==a.id&&!hostile(s.actors[g.helper],a))}
 function helpUse(s,a,t){const grants=helpForAttack(s,a,t).map(g=>g.revision);return grants.length?{helpUse:{actor:a.id,target:t.id,grants}}:{}}
 function helpAttackReady(s,id,target){const a=active(s,id),t=entity(s,target),c=s.combat;petActionAllowed(s,a,"help");
  check(c.economy.action,"resource unavailable: action");
  check(c.order.includes(t.id)&&t.hp>0&&!t.death.dead&&hostile(a,t)&&onMap(s,t)&&distance3(s,a.pos,t.pos)<=5&&sight(s,a.pos,t.pos)&&!coverBetween(s,a.pos,t.pos).total,"Help requires a hostile visible target within 5 feet");
  check(c.order.some(id=>id!==a.id&&!hostile(a,s.actors[id])&&!s.actors[id].death.dead),"Help requires another ally");
  return {a,t};
 }
 function attackMode(s,a,t,mode,ranged=false,extraDis=false,useHiding=true){const close=ranged&&Object.values(s.actors).some(p=>onMap(s,p)&&hostile(a,p)&&capable(p)&&distance3(s,a.pos,p.pos)<=5&&sight(s,p.pos,a.pos));return modeWith(mode,(useHiding&&!!a.hiding&&hostile(a,t))||helpForAttack(s,a,t).length>0||has(t,"blinded","restrained","stunned","paralyzed","unconscious")||(has(t,"prone")&&distance3(s,a.pos,t.pos)<=5),extraDis||has(a,"blinded","poisoned","prone","restrained")||(has(t,"prone")&&distance3(s,a.pos,t.pos)>5)||(dodgeActive(s,t)&&!has(t,"blinded")&&sight(s,t.pos,a.pos))||close)}
 function attackSpec(a){check(a&&words(a.name,100)&&int(a.bonus,-10,25)&&(a.fixedDamage===undefined?int(a.dice,1,20)&&int(a.sides,2,20):int(a.fixedDamage,0,20))&&int(a.mod,-10,25)&&int(a.range,5,300)&&words(a.type,40)&&(a.longRange===undefined||a.melee===false&&int(a.longRange,a.range,1000)),"invalid attack");return a}
 function optionsFor(a){return a.attackOptions??[a.attack]}
 function meleeOption(a){return optionsFor(a).find(x=>x.melee===true||x.melee!==false&&x.range<=10)}
 // Shared geometry and condition calculation: the preview and resolver use the same mode.
 function weaponRollContext(s,a,t,cmd,attack,deflected=false){
  const dist=distance3(s,a.pos,t.pos),geometryCover=coverBetween(s,a.pos,t.pos);
  check(onMap(s,t)&&t.id!==a.id&&!t.death.dead&&!(t.hiding&&hostile(a,t))&&dist<=(attack.longRange??attack.range)&&!geometryCover.total,"target invalid/out of range or total cover");
  check([0,2,5].includes(cmd.cover??0),"invalid cover");
  const ranged=attack.melee===false||(attack.range>10&&!attack.melee);
  return {cover:Math.max(geometryCover.cover,cmd.cover??0),heightBonus:highGround(s,a.pos,t.pos,ranged),mode:attackMode(s,a,t,cmd.mode??0,ranged,!!a.sapUntil||!geometryCover.visible||dist>attack.range||deflected)};
 }
 function playerWeaponRequest(s,cmd){
  const a=active(s,cmd.actor),t=entity(s,cmd.target),c=s.combat;
  check(cmd.type==="attack"&&cmd.rollMode==="player"&&a.control==="player"&&!a.pet&&cmd.playerApproved===true&&!c.pending&&cmd.attackId===undefined&&cmd.cover===undefined&&cmd.mode===undefined,"player dice supported only for reviewed default weapon attacks");
  petActionAllowed(s,a,"attack");attackReady(s,a,t,cmd);
  if(cmd.actionSurge!==undefined)surgeAttackReady(s,a,cmd);else check(c.economy.action||smithExtra(a)&&c.economy.attacksRemaining>0,"resource unavailable: action");
  check(!deflectors(s,a,t).length&&!Object.values(s.actors).some(p=>p.concentration?.spell==="bless"&&p.concentration.targets.includes(a.id))&&!(distance3(s,a.pos,t.pos)<=5&&has(t,"paralyzed","unconscious")),"this attack requires automatic roll or manual ruling");
  const attack=attackSpec(a.attack),{mode,heightBonus}=weaponRollContext(s,a,t,cmd,attack);
  return {kind:"weapon-attack",d20Count:mode===0?1:2,mode:mode===0?"normal":mode===1?"advantage":"disadvantage",modifier:attack.bonus+heightBonus,damageCount:attack.fixedDamage===undefined?attack.dice:0,damageSides:attack.fixedDamage===undefined?attack.sides:null,damageModifier:attack.mod+(attack.fixedDamage??0),...(champion(a)?{criticalMinimum:19}:{})};
 }
 function suppliedAttackDice(request,supplied){
  check(supplied&&typeof supplied==="object"&&Object.keys(supplied).length===2&&Object.keys(supplied).every(k=>["d20","damage"].includes(k))&&Array.isArray(supplied.d20)&&supplied.d20.length===request.d20Count&&supplied.d20.every(n=>int(n,1,20)),"submit exactly the requested attack dice");
  const dice=copy(supplied.d20),value=request.mode==="advantage"?Math.max(...dice):request.mode==="disadvantage"?Math.min(...dice):dice[0];
  check(Array.isArray(supplied.damage)&&supplied.damage.length===request.damageCount*(value>=(request.criticalMinimum??20)?2:1)&&supplied.damage.every(n=>int(n,1,request.damageSides)),"submit exactly the requested damage dice");
  return {dice,value,damage:copy(supplied.damage)};
 }
 // Ordinary hostile attacks, final Deflect Attack decisions and reviewed
 // single-hit spell attacks may suspend the spent enemy turn; opportunity
 // reactions can additionally suspend the mover without consuming movement.
 function canShield(s,a){
  const c=s.combat;
  // Guided creation still labels Shield as manual; for this
  // reviewed reaction only, the finalized ordinary prepared class spell is eligible.
  const p=a?.characterPlan,prepared=a?.spells?.includes("shield")||a?.characterFinalized===true&&a.level===1&&["wizard","sorcerer"].includes(a.class)&&a.classes?.length===1&&a.classes[0].name===a.class&&a.classes[0].level===1&&["srd-level-one","private-playtest-level-one"].includes(p?.profile)&&Array.isArray(p.casting?.prepared)&&p.casting.prepared.includes("shield");
  if(!c||!a||a.control!=="player"||!capable(a)||!c.order.includes(a.id)||!c.reactions[a.id]||c.shield?.actor===a.id||!prepared||!(a.slots[1]>0)||a.unresolvedRuleRefs?.some(x=>policy.canonicalKey(x.key)==="spell:shield"))return false;
  const ref=a.ruleRefs?.find(x=>policy.canonicalKey(x.key)==="spell:shield");if(ref)reviewedReference(s.rules??policy.defaultProfile(),ref,"spell:shield");
  return true;
 }
 function effectiveAc(s,t){return t.ac+(s.combat?.shield?.actor===t.id?5:0)}
 function missileDamage(s,caster,ids,die,details){
  const group=Object.create(null);for(const id of ids)group[id]=(group[id]??0)+die+1;
  details.hits=Object.entries(group).map(([id,n])=>{const t=entity(s,id),shield=s.combat.shield?.actor===id,dealt=shield?0:mitigate(t,n,"force");return {id,rawDamage:n,damage:dealt,...(shield?{shielded:true}:{}),...hostileHit(s,caster,t,dealt,false),hp:t.hp}});
  const interrupted=details.hits.find(hit=>hit.concentrationPending===true);
  if(interrupted){details.concentrationPending=true;details.damage=interrupted.damage}
 }
 function hostileHit(s,a,t,n,critical){
  if(s.combat?.playerConcentrationSaves!==true||a.control!=="enemy"||t.control!=="player"||!t.concentration)
   return {concentration:harm(s,t,n,critical)};
  damage(t,n,critical);
  if(!capable(t))t.concentration=null;
  if(n<=0||!t.concentration)return {concentration:null};
  s.concentrationSavePending={actor:t.id,damage:n,revision:s.revision+1};
  return {concentration:null,concentrationPending:true};
 }
 function validateAttackShield(s){
  const q=s.attackShieldPending,c=s.combat,t=s.actors[q?.actor],a=s.actors[q?.attacker],ev=s.events.at(-1),cmd=ev?.command,r=q?.result;
  const valid=q&&Object.keys(q).sort().join(",")==="actor,attacker,before,result,revision"&&q.revision===s.revision&&c?.playerConcentrationSaves===true&&!c.pending&&!c.deathSavePending&&!s.concentrationSavePending&&!s.missileShieldPending&&!s.spellShieldPending&&c.order[c.index]===a?.id&&a?.control==="enemy"&&!c.economy.action&&canShield(s,t)&&cmd?.type==="attack"&&cmd.actor===a.id&&cmd.target===t.id&&ev.details?.attackShieldPending===true&&JSON.stringify(ev.details.committedAttack)===JSON.stringify(r)&&JSON.stringify(ev.details.beforeShield)===JSON.stringify(q.before)&&JSON.stringify(q.before)===JSON.stringify({hp:t.hp,tempHp:t.tempHp,ac:t.ac,slot:t.slots[1],concentration:t.concentration??null})&&ev.details.hit===undefined;
  check(valid,"invalid pending attack Shield reaction");
  const attack=cmd.attackId===undefined?a.attack:optionsFor(a).find(x=>x.id===cmd.attackId);
  attackReady(s,a,t,cmd);const ctx=weaponRollContext(s,a,t,cmd,attack);
  check(r&&Object.keys(r).sort().join(",")==="attackId,attackName,blessBonus,cover,critical,damage,damageDice,dice,heightBonus,mode,rawDamage,total,value"&&r.attackId===(attack.id??null)&&r.attackName===attack.name&&r.mode===ctx.mode&&r.cover===ctx.cover&&r.heightBonus===ctx.heightBonus&&Array.isArray(r.dice)&&r.dice.length===(r.mode===0?1:2)&&r.dice.every(n=>int(n,1,20))&&r.value===(r.mode===1?Math.max(...r.dice):r.mode===-1?Math.min(...r.dice):r.dice[0])&&int(r.blessBonus,blessActive(s,a.id)?1:0,blessActive(s,a.id)?4:0)&&r.total===r.value+attack.bonus+r.blessBonus+r.heightBonus&&(r.value===20||r.value!==1&&r.total>=t.ac+r.cover)&&r.critical===(r.value===20)&&Array.isArray(r.damageDice)&&r.damageDice.length===(attack.fixedDamage===undefined?attack.dice*(r.critical?2:1):0)&&r.damageDice.every(n=>int(n,1,attack.sides))&&r.rawDamage===Math.max(0,sum(r.damageDice)+(attack.fixedDamage??0)+attack.mod)&&r.damage===mitigate(t,r.rawDamage,attack.type),"invalid pending attack Shield reaction");
 }
 function weaponAttack(s,a,t,cmd,deflected=false){
  const attack=cmd.type==="opportunity"?meleeOption(a):cmd.attackId===undefined?a.attack:optionsFor(a).find(x=>x.id===cmd.attackId);check(attack,"unknown or unavailable attack");if(cmd.type==="opportunity"&&cmd.attackId!==undefined)check(cmd.attackId===attack.id,"invalid opportunity attack selection");const dist=distance3(s,a.pos,t.pos);
  const {cover,heightBonus,mode}=weaponRollContext(s,a,t,cmd,attack,deflected),wasSapped=!!a.sapUntil;delete a.sapUntil;
  const supplied=cmd.rollMode==="player"?suppliedAttackDice(cmd.weaponRollRequest,cmd.playerDice):null;
  const r=supplied?{dice:supplied.dice,value:supplied.value}:d20(mode),blessBonus=bless(s,a.id),total=r.value+attack.bonus+blessBonus+heightBonus,hit=r.value>=criticalMinimum(a)||(r.value!==1&&total>=effectiveAc(s,t)+cover);const critical=hit&&(r.value>=criticalMinimum(a)||(distance3(s,a.pos,t.pos)<=5&&has(t,"paralyzed","unconscious")));let dealt=0,raw=0,dice=[],concentration={concentration:null};
  if(hit){dice=supplied?supplied.damage:attack.fixedDamage===undefined?roll(attack.dice*(critical?2:1),attack.sides):[];raw=Math.max(0,sum(dice)+(attack.fixedDamage??0)+attack.mod);dealt=mitigate(t,raw,attack.type);
   // Ordinary hostile weapon attack only; no nested opportunity/Deflect or
   // pre-existing Sap context. Commit private damage dice now; do not reroll
   // or reveal them on the reaction boundary.
   if(cmd.type==="attack"&&!deflected&&!wasSapped&&!supplied&&s.combat?.playerConcentrationSaves===true&&a.control==="enemy"&&canShield(s,t)){
    const result={...r,attackName:attack.name,attackId:attack.id??null,mode,total,blessBonus,cover,heightBonus,critical,damageDice:dice,rawDamage:raw,damage:dealt};
    const before={hp:t.hp,tempHp:t.tempHp,ac:t.ac,slot:t.slots[1],concentration:t.concentration??null};
    s.attackShieldPending={actor:t.id,attacker:a.id,result:copy(result),before:copy(before),revision:s.revision+1};
    return {attackShieldPending:true,committedAttack:result,beforeShield:before};
   }
   concentration=["attack","opportunity"].includes(cmd.type)?hostileHit(s,a,t,dealt,critical):{concentration:harm(s,t,dealt,critical)};
   if(attack.mastery==="sap"&&t.hp>0&&s.combat)t.sapUntil={actor:a.id,round:s.combat.round+1}}
  return {...r,...helpUse(s,a,t),...(supplied?{roller:"player",submittedDamage:supplied.damage}:{}),attackName:attack.name,attackId:attack.id??null,mode,total,blessBonus,cover,heightBonus,hit,critical,damageDice:dice,rawDamage:raw,damage:dealt,...concentration,targetHp:t.hp};
 }
 function spellCastContext(s,cmd){
    const a=active(s,cmd.actor),c=s.combat;check(a.spells.includes(cmd.spell),"spell not prepared");const ref=a.ruleRefs?.find(x=>policy.canonicalKey(x.key)==="spell:"+cmd.spell);if(ref)reviewedReference(s.rules??policy.defaultProfile(),ref,"spell:"+cmd.spell);check(!a.unresolvedRuleRefs?.some(x=>policy.canonicalKey(x.key)==="spell:"+cmd.spell),"spell source unresolved");check(["cure-wounds","healing-word","magic-missile","fire-bolt","eldritch-blast","bless"].includes(cmd.spell),"spell unsupported");
    const spell=cmd.spell,cantrip=["fire-bolt","eldritch-blast"].includes(spell),level=cmd.level??(cantrip?0:1),mod=a.ability[a.spellAbility??"int"];check(Number.isInteger(mod),"invalid spell ability");
    check(spell!=="eldritch-blast"||a.level<5,"Eldritch Blast multi-beam scaling is not yet reviewed");
    check(cantrip?level===0:int(level,1,9)&&a.slots[level]>0&&!c.economy.slotSpent,"slot unavailable");
    const ids=cmd.targets??[cmd.target];check(Array.isArray(ids)&&ids.length>0,"targets required");const ts=ids.map(id=>entity(s,id));const reach=spell==="cure-wounds"?5:spell==="healing-word"?60:spell==="bless"?30:120;
    for(const t of ts){const cov=coverBetween(s,a.pos,t.pos);check(onMap(s,t)&&!t.death.dead&&!(t.hiding&&hostile(a,t))&&distance3(s,a.pos,t.pos)<=reach&&!cov.total&&(cantrip||cov.visible),"target invalid/out of range or total cover")}
    return {a,c,spell,cantrip,level,mod,ids,ts};
 }
 function spellAttackContext(s,a,t,cmd){
  const cov=coverBetween(s,a.pos,t.pos);
  check([0,2,5].includes(cmd.cover??0),"invalid cover");
  return {cover:Math.max(cov.cover,cmd.cover??0),heightBonus:highGround(s,a.pos,t.pos,true),mode:attackMode(s,a,t,cmd.mode??0,true,!cov.visible,false),damageCount:1+[5,11,17].filter(x=>a.level>=x).length};
 }
 function reviewedSpellShieldTarget(cmd,id){
  return cmd?.type==="cast"&&["fire-bolt","eldritch-blast"].includes(cmd.spell)&&(cmd.level??0)===0&&(cmd.targets===undefined?cmd.target===id:Array.isArray(cmd.targets)&&cmd.targets.length===1&&cmd.targets[0]===id);
 }
 function spellShieldBefore(s,a,t){
  return {hp:t.hp,tempHp:t.tempHp,ac:t.ac,slot:t.slots[1],concentration:t.concentration??null,casterSlots:copy(a.slots),slotSpent:!!s.combat.economy.slotSpent};
 }
 function validateSpellShield(s){
  const q=s.spellShieldPending,c=s.combat,t=s.actors[q?.actor],a=s.actors[q?.caster],ev=s.events.at(-1),cmd=ev?.command,r=q?.result;
  const valid=q&&Object.keys(q).sort().join(",")==="actor,before,caster,result,revision"&&q.revision===s.revision&&c?.playerConcentrationSaves===true&&!c.pending&&!c.deathSavePending&&!s.concentrationSavePending&&!s.missileShieldPending&&!s.attackShieldPending&&c.order[c.index]===a?.id&&a?.control==="enemy"&&!c.economy.action&&canShield(s,t)&&reviewedSpellShieldTarget(cmd,t.id)&&cmd.actor===a.id&&cmd.rollMode===undefined&&!Object.hasOwn(cmd,"playerDice")&&ev.details?.spellShieldPending===true&&ev.details.spell===cmd.spell&&ev.details.level===0&&ev.details.hit===undefined&&JSON.stringify(ev.details.committedAttack)===JSON.stringify(r)&&JSON.stringify(ev.details.beforeShield)===JSON.stringify(q.before)&&JSON.stringify(q.before)===JSON.stringify(spellShieldBefore(s,a,t));
  check(valid,"invalid pending spell Shield reaction");
  const x=spellCastContext(s,cmd),ctx=spellAttackContext(s,a,t,cmd),type=x.spell==="eldritch-blast"?"force":"fire";
  check(x.cantrip&&x.ts.length===1&&x.ts[0]===t&&r&&Object.keys(r).sort().join(",")==="cover,critical,damage,damageDice,dice,extra,heightBonus,mode,rawDamage,total,value"&&r.mode===ctx.mode&&r.cover===ctx.cover&&r.heightBonus===ctx.heightBonus&&Array.isArray(r.dice)&&r.dice.length===(r.mode===0?1:2)&&r.dice.every(n=>int(n,1,20))&&r.value===(r.mode===1?Math.max(...r.dice):r.mode===-1?Math.min(...r.dice):r.dice[0])&&int(r.extra,blessActive(s,a.id)?1:0,blessActive(s,a.id)?4:0)&&r.total===r.value+a.proficiency+x.mod+r.extra+r.heightBonus&&(r.value===20||r.value!==1&&r.total>=t.ac+r.cover)&&r.critical===(r.value===20)&&Array.isArray(r.damageDice)&&r.damageDice.length===ctx.damageCount*(r.critical?2:1)&&r.damageDice.every(n=>int(n,1,10))&&r.rawDamage===sum(r.damageDice)&&r.damage===mitigate(t,r.rawDamage,type),"invalid pending spell Shield reaction");
 }
 // Only Healing Word is reviewed for player-submitted healing dice.
 function healingWordFeat(a){
  const feats=(a.characterPlan?.choices?.feats??[]).filter(f=>f.id==="magic-initiate"&&f.selected?.spell==="healing-word"&&f.selected?.spellList==="cleric"&&["int","wis","cha"].includes(f.selected?.castingAbility));
  return a.characterFinalized&&feats.length===1?feats[0].selected:null;
 }
 // Level-one single-class, guided Pact Magic only. Old manual saves are
 // deliberately not assigned a fresh slot during migration or ordinary play.
 function pactMagicEligible(a){
  return a.characterFinalized===true&&a.control==="player"&&a.class==="warlock"&&[1,2].includes(a.level)&&Array.isArray(a.classes)&&a.classes.length===1&&a.classes[0].name==="warlock"&&a.classes[0].level===a.level&&["srd-level-one","private-playtest-level-one"].includes(a.characterPlan?.profile)&&a.characterPlan.pactSlots===a.level&&(a.level===1||validWarlockLevelTwo(a))&&Object.keys(a.maxSlots??{}).length===0&&Object.keys(a.slots??{}).length===0;
 }
 function recoverPactMagic(a,cmd){
  if(!pactMagicEligible(a))return;
  if(a.resources?.pactMagic)a.resources.pactMagic.current=a.resources.pactMagic.max;
  else if(a.level===1&&cmd.dmApproved===true){a.resources??={};a.resources.pactMagic={current:1,max:1,slotLevel:1}}
 }
 function playerHealingWordRequest(s,cmd){
  const c=s.combat,a=c?active(s,cmd.actor):entity(s,cmd.actor);
  check(cmd.type==="playerHealingWord"&&cmd.rollMode==="player"&&cmd.playerApproved===true&&a.control==="player"&&!a.pet&&capable(a)&&onMap(s,a)&&!c?.pending&&!has(a,"blinded"),"Healing Word requires a capable player caster able to see a target");
  check(!c||c.economy.bonus,"resource unavailable: bonus");
  check(["class-slot","feat-free","feat-slot","feat-pact"].includes(cmd.source),"explicit Healing Word casting source required");
  const feat=cmd.source==="class-slot"?null:healingWordFeat(a);
  check(cmd.source==="class-slot"?a.spells.includes("healing-word")&&["int","wis","cha"].includes(a.spellAbility):!!feat,"Healing Word is not known from the selected source");
  const ref=a.ruleRefs?.find(x=>policy.canonicalKey(x.key)==="spell:healing-word");
  if(ref)reviewedReference(s.rules??policy.defaultProfile(),ref,"spell:healing-word");
  check(!a.unresolvedRuleRefs?.some(x=>policy.canonicalKey(x.key)==="spell:healing-word"),"spell source unresolved");
  if(cmd.source==="feat-free")check(a.resources?.magicInitiateHealingWord?.current===1,"feat free use unavailable or not tracked; review manually");
  else if(cmd.source==="feat-pact")check(pactMagicEligible(a)&&a.resources?.pactMagic?.current>0&&a.resources.pactMagic.slotLevel===1&&!c?.economy.slotSpent,"rank-one Pact Magic slot unavailable or not tracked; review manually");
  else check(int(cmd.level??1,1,1)&&a.slots[1]>0&&!c?.economy.slotSpent,"level-one slot unavailable");
  check(cmd.level===undefined||cmd.level===1,"only level-one Healing Word is supported");
  const t=entity(s,cmd.target),cov=coverBetween(s,a.pos,t.pos);
  check(t.control!=="enemy"&&onMap(s,t)&&!t.death.dead&&distance3(s,a.pos,t.pos)<=60&&cov.visible&&!cov.total,"choose one living visible party target within 60 feet");
  // Recovery from a 0-HP unconscious condition added by another reviewed effect
  // cannot safely distinguish that condition's cause here.
  check(!has(t,"unconscious")||t.hp===0&&!t.conditions.includes("unconscious"),"explicit unconscious condition requires a manual ruling");
  const modifier=a.ability[feat?.castingAbility??a.spellAbility];check(Number.isInteger(modifier),"invalid healing ability");
  return {kind:"healing",spell:"healing-word",source:cmd.source,level:1,diceCount:2,diceSides:4,modifier};
 }
 function chatLongRestRequest(s,cmd){
  const a=entity(s,cmd.actor),{day,minute}=s.clock;
  check(cmd.type==="longRest"&&cmd.chatRest===true&&cmd.dmApproved===true&&cmd.playerApproved===true&&!s.combat&&a.hp>0&&a.control==="player"&&!a.pet&&capable(a)&&onMap(s,a),"A long rest requires a conscious living main character outside combat and DM review.");
  const start=day*1440+minute,end=start+480;
  check(int(day,1,Number.MAX_SAFE_INTEGER)&&int(minute,0,1439)&&Number.isSafeInteger(end),"Invalid long rest clock.");
  const last=s.events.findLast(e=>e.command?.type==="longRest"&&e.command.actor===a.id&&e.command.chatRest===true);
  if(last){
   const completed=last.details?.restEndMinute;
   check(Number.isSafeInteger(completed)&&completed>=1440&&start-completed>=960,"Wait at least 16 hours after finishing the last tracked long rest.");
  }
  return {minutes:480,end};
 }
 function playerShortRestRequest(s,cmd){
  const a=entity(s,cmd.actor);
  check(cmd.type==="shortRest"&&cmd.chatRest===true&&cmd.rollMode==="player"&&cmd.playerApproved===true&&cmd.dmApproved===true&&!s.combat&&a.hp>0&&a.control==="player"&&!a.pet&&capable(a)&&onMap(s,a),"invalid reviewed player short rest");
  check(int(cmd.dice,1,Math.min(a.hitDice,20))&&[6,8,10,12].includes(a.hitDie)&&int(a.ability.con,-20,30),"invalid reviewed Hit Dice");
  return {kind:"short-rest-healing",diceCount:cmd.dice,diceSides:a.hitDie,modifier:a.ability.con};
 }
 function suppliedHealingDice(request,dice){
  check(dice&&typeof dice==="object"&&Object.keys(dice).length===1&&Array.isArray(dice.healing)&&dice.healing.length===request.diceCount&&dice.healing.every(n=>int(n,1,request.diceSides)),"submit exactly the requested healing dice");
  return copy(dice.healing);
 }
 function suppliedMissileDie(request,dice){
  check(request.kind==="spell-damage"&&dice&&typeof dice==="object"&&Object.keys(dice).length===1&&Array.isArray(dice.damage)&&dice.damage.length===1&&int(dice.damage[0],1,4),"submit exactly one requested Magic Missile d4");
  return dice.damage[0];
 }
 function playerSpellRequest(s,cmd){
  const {a,c,spell,cantrip,mod,ts}=spellCastContext(s,cmd);
  if(spell==="magic-missile"){
   check(cmd.type==="cast"&&cmd.rollMode==="player"&&a.control==="player"&&!a.pet&&cmd.playerApproved===true&&!c.pending&&!has(a,"blinded")&&cmd.cover===undefined&&cmd.mode===undefined,"reviewed Magic Missile requires an active visible player caster");
   check(c.economy.action,"resource unavailable: action");
   const level=cmd.level??1;
   check(Array.isArray(cmd.targets)&&ts.length===level+2&&ts.every(t=>t.hp>0&&c.order.includes(t.id)&&hostile(a,t)),"allocate every dart to a living hostile combat target");
   check(ts.every(t=>!t.concentration&&!t.spells.includes("shield")),"Shield or concentrating targets require a manual ruling");
   return {kind:"spell-damage",spell,convention:"grouped-shared-d4",level,diceCount:1,diceSides:4,damageModifierPerDart:1,targets:copy(cmd.targets)};
  }
  check(cmd.type==="cast"&&cmd.rollMode==="player"&&cantrip&&a.control==="player"&&!a.pet&&cmd.playerApproved===true&&!c.pending&&cmd.cover===undefined&&cmd.mode===undefined,"player dice supported only for reviewed single-target spell attacks");
  check(ts.length===1&&ts[0].id!==a.id&&c.order.includes(ts[0].id)&&hostile(a,ts[0]),"choose one hostile combat target");
  check(c.economy.action,"resource unavailable: action");
  const t=ts[0];
  check(!deflectors(s,a,t).length&&!a.sapUntil&&!Object.values(s.actors).some(p=>p.concentration?.spell==="bless"&&p.concentration.targets.includes(a.id))&&!(distance(a.pos,t.pos)<=5&&has(t,"paralyzed","unconscious")),"this spell attack requires automatic roll or manual ruling");
  const {mode,heightBonus,damageCount}=spellAttackContext(s,a,t,cmd);
  return {kind:"spell-attack",spell,d20Count:mode===0?1:2,mode:mode===0?"normal":mode===1?"advantage":"disadvantage",modifier:a.proficiency+mod+heightBonus,damageCount,damageSides:10,damageModifier:spell==="eldritch-blast"&&hasInvocation(a,"agonizing-blast")?mod:0};
 }
 // Shared save geometry, modifiers and condition logic. No random calls during preview.
 function savingRollContext(s,a,cmd){
  check(a&&a.hp>0&&Object.hasOwn(a.ability,cmd.ability)&&int(cmd.dc,1,40)&&typeof cmd.reason==="string"&&cmd.reason.trim(),"invalid saving throw");
  if(["str","dex"].includes(cmd.ability)&&has(a,"stunned","paralyzed","unconscious"))return {automaticFailure:true};
  check(!cmd.origin||point(s,cmd.origin),"invalid save origin");
  const cover=cmd.ability==="dex"&&cmd.origin?coverBetween(s,cmd.origin,a.pos).cover:0,mode=modeWith(cmd.mode??0,cmd.ability==="dex"&&dodgeActive(s,a),cmd.ability==="dex"&&has(a,"restrained"));
  const proficiency=a.saveProficiencies?.includes(cmd.ability)?a.proficiency:0,modifier=(a.saveModifiers?.[cmd.ability]??a.ability[cmd.ability]+(a.pet?.kind==="steel-defender"?a.proficiency:proficiency))+cover;
  return {automaticFailure:false,mode,proficiency,cover,modifier,blessed:blessActive(s,a.id)};
 }
 function playerSavingRequest(s,cmd){
  const a=entity(s,cmd.actor),c=s.combat;
  check(cmd.type==="savingThrow"&&cmd.rollMode==="player"&&cmd.dmApproved===true&&cmd.playerApproved===true&&a.control==="player"&&onMap(s,a)&&a.hp>0&&!a.death.dead&&!s.srdCreation&&!s.chatCharacter&&(!c||!c.pending&&c.order[c.index]===a.id),"player save requires a reviewed trigger at a stable player decision");
  check(key(cmd.saveId)&&words(cmd.reason,200)&&["str","dex","con","int","wis","cha"].includes(cmd.ability)&&int(cmd.dc,1,40)&&[-1,0,1].includes(cmd.mode??0),"invalid reviewed saving throw");
  check(!s.events.some(e=>e.command?.type==="savingThrow"&&e.command.actor===a.id&&e.command.saveId===cmd.saveId),"this saving throw trigger was already resolved");
  if(cmd.origin!==undefined){
   check(cmd.ability==="dex"&&point(s,cmd.origin)&&Object.keys(cmd.origin).length===2&&Object.hasOwn(cmd.origin,"x")&&Object.hasOwn(cmd.origin,"y"),"invalid reviewed save origin");
   check(!coverBetween(s,cmd.origin,a.pos).total,"total cover requires a manual ruling");
  }
  if(Object.hasOwn(cmd,"effect")){
   const effect=cmd.effect;
   check(effect&&typeof effect==="object"&&Object.keys(effect).length===2&&effect.spell==="burning-hands"&&Array.isArray(effect.damageDice)&&effect.damageDice.length===3&&effect.damageDice.every(n=>int(n,1,6))&&cmd.ability==="dex"&&cmd.origin&&distance3(s,cmd.origin,a.pos)>0&&distance3(s,cmd.origin,a.pos)<=15,"only a reviewed first-level Burning Hands target within 15 feet is supported");
   check(!s.concentrationSavePending,"resolve pending concentration save first");
  }
  const ctx=savingRollContext(s,a,cmd);
  const effectLabel=cmd.effect?{effect:cmd.effect.spell}:{};
  if(ctx.automaticFailure)return {kind:"saving-throw",ability:cmd.ability,automaticFailure:true,d20Count:0,bless:false,...effectLabel};
  return {kind:"saving-throw",ability:cmd.ability,automaticFailure:false,d20Count:ctx.mode===0?1:2,mode:ctx.mode===0?"normal":ctx.mode===1?"advantage":"disadvantage",modifier:ctx.modifier,bless:ctx.blessed,...effectLabel};
 }
 function playerConcentrationRequest(s,cmd){
  const a=entity(s,cmd.actor),q=s.concentrationSavePending;
  check(cmd.type==="playerConcentrationSave"&&cmd.rollMode==="player"&&cmd.playerApproved===true&&q?.actor===a.id&&q.revision===s.revision&&a.concentration&&capable(a),"no pending player concentration save");
  const dc=Math.min(30,Math.max(10,Math.floor(q.damage/2)));
  const ctx=savingRollContext(s,a,{ability:"con",dc,reason:"Maintain concentration"});
  return {kind:"concentration-saving-throw",ability:"con",dc,d20Count:hasInvocation(a,"eldritch-mind")?2:1,mode:hasInvocation(a,"eldritch-mind")?"advantage":"normal",modifier:ctx.modifier,bless:ctx.blessed};
 }
 function suppliedSavingDice(request,supplied){
  check(supplied&&typeof supplied==="object"&&Object.keys(supplied).length===(request.bless?2:1)&&Object.keys(supplied).every(k=>k==="d20"||request.bless&&k==="bless")&&Array.isArray(supplied.d20)&&supplied.d20.length===request.d20Count&&supplied.d20.every(n=>int(n,1,20))&&(!request.bless||int(supplied.bless,1,4)),"submit exactly the requested saving throw dice");
  const dice=copy(supplied.d20),value=request.mode==="advantage"?Math.max(...dice):request.mode==="disadvantage"?Math.min(...dice):dice[0];
  return {dice,value,extra:request.bless?supplied.bless:0};
 }
 function stepCost(s,a,p,from=a.pos){check(point(s,p)&&distance(from,p)===5&&!blocked(s,p)&&!occupied(s,p,a.id),"illegal movement");if(p.x!==from.x&&p.y!==from.y)check(!blocked(s,{x:p.x,y:from.y})&&!blocked(s,{x:from.x,y:p.y}),"blocked corner");const dz=Math.abs(elevation(s,p)-elevation(s,from)),connector=geometry(s).connectors?.find(l=>(cellKey(l.from)===cellKey(from)&&cellKey(l.to)===cellKey(p))||(cellKey(l.to)===cellKey(from)&&cellKey(l.from)===cellKey(p)));check(!dz||connector,"height change requires stairs, ladder or slope");return Math.max(5,dz)+(connector?.kind==="ladder"?Math.max(5,dz):0)+(s.map.difficult.some(w=>w.x===p.x&&w.y===p.y)?5:0)+(has(a,"prone")?5:0)}
 function planPath(s,id,destination,options={}){
  validate(s);const a=entity(s,id);check(onMap(s,a)&&capable(a)&&point(s,destination),"invalid path actor/destination");const budget=s.combat?(s.combat.order[s.combat.index]===id&&!s.combat.pending?s.combat.economy.move:0):speed(a);const max=Math.min(budget,options.budget??budget);check(int(max,0,1000),"invalid path budget");
  const known=s.maps&&settings(s).fogOfWar&&options.knownOnly!==false?new Set(currentMap(s).discovered.map(cellKey)):null;
  const start=cellKey(a.pos),queue=[{p:a.pos,cost:0,path:[]}],best=new Map([[start,queue[0]]]);while(queue.length){queue.sort((a,b)=>a.cost-b.cost);const node=queue.shift();if(best.get(cellKey(node.p))!==node)continue;if(cellKey(node.p)===cellKey(destination))return {reachable:true,cost:node.cost,path:copy(node.path),remaining:max-node.cost,revision:s.revision};
   for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){if(!dx&&!dy)continue;const p={x:node.p.x+dx,y:node.p.y+dy};if(known&&!known.has(cellKey(p)))continue;let step;try{step=stepCost(s,a,p,node.p)}catch{continue}const cost=node.cost+step,k=cellKey(p);if(cost>max||best.has(k)&&best.get(k).cost<=cost)continue;const next={p,cost,path:[...node.path,p]};best.set(k,next);queue.push(next)}
  }return {reachable:false,cost:null,path:[],remaining:max,revision:s.revision}
 }

 function eligibleReactor(s,r,a,p){const reach=r.pet?.actionPolicy==="no-attack"?0:meleeOption(r)?.range??0;return reach>0&&!a.hiding&&hostile(r,a)&&capable(r)&&s.combat.reactions[r.id]&&sight(s,r.pos,a.pos)&&distance3(s,r.pos,a.pos)<=reach&&distance3(s,r.pos,p)>reach}
 function advancePath(s,a,path,skipFirst=false,protectedMove=false){
  const c=s.combat;let moved=0;
  for(let i=0;i<path.length;i++){const p=path[i],cost=stepCost(s,a,p);check(c.economy.move>=cost,"movement exceeded");
   if(!protectedMove&&!(skipFirst&&i===0)&&!c.economy.disengaged){const reactors=c.order.filter(id=>eligibleReactor(s,entity(s,id),a,p));if(reactors.length){c.pending={type:"opportunity",mover:a.id,reactors,path:copy(path.slice(i))};return {position:copy(a.pos),moved,pending:copy(c.pending)}}}
   c.economy.move-=cost;a.pos=copy(p);for(const t of Object.values(s.actors))if(t.hiding&&!hideSheltered(s,t))delete t.hiding;if(s.maps&&a.control!=="enemy"){const m=currentMap(s);if(!m.discovered.some(q=>cellKey(q)===cellKey(p)))m.discovered.push(copy(p))}moved+=cost;
  }return {position:copy(a.pos),moved,pending:null}
 }
 function athleteMoveBudget(s,a){
  const c=s.combat,p=s.events.at(-1);
  return champion(a)&&c&&c.order[c.index]===a.id&&!c.pending&&!c.deathSavePending&&!s.concentrationSavePending&&!s.attackShieldPending&&!s.spellShieldPending&&!s.missileShieldPending&&capable(a)&&onMap(s,a)&&p?.revision===s.revision&&p.command?.type==="attack"&&p.command.actor===a.id&&p.details?.critical===true?Math.floor(speed(a)/2):0;
 }
 function athleteMoveReady(s,cmd){
  const a=entity(s,cmd.actor),budget=athleteMoveBudget(s,a);
  check(budget>0&&cmd.playerApproved===true&&cmd.checkRevision===s.revision,"Remarkable Athlete requires the immediate critical-hit window");
  const trial=copy(s);trial.combat.economy.move=budget;
  const plan=planPath(trial,a.id,cmd.destination);
  check(plan.reachable&&plan.path.length>0,"Choose a reachable destination within half your current Speed");
  return plan;
 }
 function resumeOpportunity(s,mover,pending){
  const c=s.combat;
  if(!capable(mover)){c.pending=null;return {movementCancelled:true}}
  if(pending.reactors.length){c.pending=copy(pending);return {pending:copy(c.pending)}}
  c.pending=null;return advancePath(s,mover,pending.path,true);
 }
 // Waiting advances elapsed game time, never awards rest benefits or resolves an event.
 function explorationWaitReady(s,cmd){
  const a=s.actors[cmd.actor],clock=s.clock;
  check(!s.combat&&!s.srdCreation&&!s.chatCharacter&&a?.control==="player"&&a.characterFinalized&&capable(a)&&onMap(s,a)&&cmd.dmApproved===true&&cmd.playerApproved===true,"Waiting requires a capable player and DM-reviewed exploration");
  check(Object.keys(cmd).every(k=>["id","type","expectedRevision","actor","minutes","dmApproved","playerApproved"].includes(k))&&int(cmd.minutes,1,59),"Wait between 1 and 59 whole minutes without resting");
  check(!Object.values(s.actors).some(t=>t.control!=="enemy"&&onMap(s,t)&&t.hp===0&&!t.death.dead&&!t.death.stable),"Resolve any dying party member before waiting");
  check(int(clock?.day,0,Math.floor((Number.MAX_SAFE_INTEGER-1500)/1440))&&int(clock?.minute,0,1439),"Invalid exploration clock");
  const next=clock.minute+cmd.minutes;
  return {minutes:cmd.minutes,from:{day:clock.day,minute:clock.minute},until:{day:clock.day+Math.floor(next/1440),minute:next%1440}};
 }
 function resolve(input,cmd){
  validate(input);check(cmd.expectedRevision===input.revision,"stale save");check(typeof cmd.id==="string"&&cmd.id.length>0&&!input.events.some(e=>e.id===cmd.id),"duplicate/missing command id");
  const s=copy(input),c=s.combat,details={};const a=cmd.actor?entity(s,cmd.actor):null;
  if(a?.pet&&["move","moveTo","exploreTo","attack","dash","dodge","helpAttack","disengage","stand","endTurn","opportunity","petRepair","check","door","shortRest","longRest"].includes(cmd.type))check(cmd.playerApproved===true,"owned companion needs player choice");if(a?.pet&&["cast","potion","secondWind"].includes(cmd.type))fail("pet action requires its own reviewed rules");
  if(s.concentrationSavePending)check(cmd.type==="playerConcentrationSave","resolve pending concentration save before continuing");
  if(s.missileShieldPending)check(cmd.type==="shieldMagicMissile","resolve pending Shield reaction before continuing");
  if(s.attackShieldPending)check(cmd.type==="shieldWeaponAttack","resolve pending Shield reaction before continuing");
  if(s.spellShieldPending)check(cmd.type==="shieldSpellAttack","resolve pending Shield reaction before continuing");
  if(c?.deathSavePending)check(cmd.type==="playerDeathSave","resolve pending player death save before continuing");
  if(c?.pending)check(cmd.type===(c.pending.type==="deflect"?"deflectAttack":"opportunity"),"resolve pending reaction before continuing");
  switch(cmd.type){
   case "start":{check(!c,"already in combat");check(cmd.playerDeathSaves===undefined||cmd.playerDeathSaves===true,"invalid player death save mode");check(cmd.playerConcentrationSaves===undefined||cmd.playerConcentrationSaves===true,"invalid player concentration mode");check(Array.isArray(cmd.participants)&&new Set(cmd.participants).size===cmd.participants.length&&cmd.participants.length>=2,"invalid participants");const included=[...cmd.participants];for(const id of cmd.participants){const a=entity(s,id);if(a.pet)check(cmd.participants.includes(a.pet.owner),"pet owner must join initiative");else if(a.control==="player")for(const pet of Object.values(s.actors).filter(x=>x.pet?.owner===a.id&&onMap(s,x)&&x.hp>0&&!x.death.dead)){if(pet.pet.kind==="steel-defender")syncSteel(s,pet);if(!included.includes(pet.id))included.push(pet.id)}}for(const id of included)check(onMap(s,s.actors[id])&&s.actors[id].hp>0&&!s.actors[id].death.dead,"unavailable participant");const entries=included.filter(id=>!s.actors[id].pet).map(id=>{const p=entity(s,id);check(onMap(s,p)&&p.hp>0&&!p.death.dead,"unavailable participant");const die=d20(champion(p)?1:0);return {id,die:die.value,total:die.value+(p.initiativeModifier??p.ability.dex)}}).sort((x,y)=>y.total-x.total||x.id.localeCompare(y.id));const grouped=entries.flatMap(x=>[x,...included.filter(id=>s.actors[id].pet?.owner===x.id).map(id=>({id,die:null,total:x.total,linkedTo:x.id}))]);for(const id of included)s.actors[id].dodging=false;s.combat={round:1,index:0,order:grouped.map(x=>x.id),initiative:grouped,...(cmd.playerDeathSaves?{playerDeathSaves:true}:{}),...(cmd.playerConcentrationSaves?{playerConcentrationSaves:true}:{}),reactions:Object.fromEntries(grouped.map(x=>[x.id,true])),...(grouped.some(x=>x.linkedTo)?{petCommands:{}}:{})};resetTurn(s);details.initiative=grouped;break}
   case "registerPet":{const pet=addPet(s,cmd);details.pet=pet.id;break}
   case "syncPet":{check(!c&&a?.pet&&cmd.playerApproved===true&&cmd.dmApproved===true,"pet sync requires review outside combat");syncSteel(s,a);details.maxHp=a.maxHp;details.ac=a.ac;break}
   case "focusCompanion":{check(cmd.playerApproved===true&&a&&playerControlled(a),"shared turn focus requires player choice");focusTurn(s,a.id);details.actor=a.id;break}
   case "commandRend":{check(a?.control==="player"&&smithExtra(a)&&cmd.playerApproved===true,"Battle Smith Extra Attack required");active(s,a.id);const t=entity(s,cmd.target);check(t.pet?.owner===a.id&&t.pet.kind==="steel-defender"&&capable(t)&&c.group?.ids.includes(t.id)&&!c.group.done.includes(t.id)&&!c.petCommands?.[t.id]&&c.group.economies[t.id].action,"Rend unavailable");spendAttack(c,a);c.petCommands[t.id]="rend";details.pet=t.id;break}
   case "commandPet":{check(a?.control==="player"&&cmd.playerApproved===true,"owner command requires player choice");active(s,a.id);const t=entity(s,cmd.target);check(t.pet?.owner===a.id&&t.pet.actionPolicy==="owner-bonus"&&c.order.includes(t.id)&&capable(t)&&!c.group?.done.includes(t.id)&&!c.petCommands?.[t.id],"pet unavailable");spend(c,"bonus");c.petCommands??={};c.petCommands[t.id]=true;details.pet=t.id;break}
   case "petRepair":{check(a?.pet?.kind==="steel-defender"&&a.resources.repair.current>0,"repair unavailable");active(s,a.id);petActionAllowed(s,a,"repair");const t=entity(s,cmd.target??a.id);check(t.pet?.kind==="steel-defender"&&!t.death.dead&&distance3(s,a.pos,t.pos)<=5&&sight(s,a.pos,t.pos),"repair target unsupported");spend(c,"action");a.resources.repair.current--;const dice=roll(2,8),amount=Math.max(0,sum(dice)+entity(s,a.pet.owner).ability.int);heal(t,amount);Object.assign(details,{dice,amount,hp:t.hp,remaining:a.resources.repair.current});break}
   case "petTransfer":{check(!c&&a?.control==="player"&&cmd.playerApproved===true&&cmd.dmApproved===true&&int(cmd.qty,1,1000),"pet equipment transfer requires approval");const pet=entity(s,cmd.target);check(pet.pet?.owner===a.id&&["give","take"].includes(cmd.direction),"invalid pet transfer");const [from,to]=cmd.direction==="give"?[a,pet]:[pet,a],i=from.inventory.find(x=>x.id===cmd.item&&x.qty>=cmd.qty);check(i&&!to.inventory.some(x=>x.id===i.id&&x.qty>0),"item missing or duplicate instance");if(i.ruleRef)reviewedReference(s.rules??policy.defaultProfile(),i.ruleRef,i.ruleRef.key);const moved={...copy(i),qty:cmd.qty,equipped:false,attuned:false};i.qty-=cmd.qty;if(!i.qty)from.inventory=from.inventory.filter(x=>x!==i);to.inventory=to.inventory.filter(x=>x.id!==moved.id||x.qty>0);to.inventory.push(moved);details.item=moved.id;break}
   case "petAttune":{check(!c&&a?.pet&&cmd.playerApproved===true&&cmd.dmApproved===true&&typeof cmd.attuned==="boolean"&&words(cmd.reason),"attunement requires reviewed eligibility and rest");const i=a.inventory.find(x=>x.id===cmd.item&&x.qty===1);check(i,"pet must own unique item");check(!cmd.attuned||i.attuned||a.inventory.filter(x=>x.attuned&&x.qty>0).length<3,"pet attunement limit");i.attuned=cmd.attuned;details.attuned=i.attuned;break}
   case "petUpgrade":{check(!c&&a?.pet&&cmd.playerApproved===true&&cmd.dmApproved===true&&words(cmd.name,100)&&words(cmd.description)&&words(cmd.reason),"upgrade requires review");check(a.pet.upgrades.length<100,"upgrade limit");a.pet.upgrades.push({name:cmd.name,description:cmd.description,reason:cmd.reason,status:"manual"});details.upgrade=cmd.name;break}
   case "adjudicate":{
    check(!c&&a&&cmd.dmApproved===true&&cmd.playerApproved===true&&words(cmd.intent)&&words(cmd.reason)&&words(cmd.ruleReference,500),"reviewed adjudication requires player and DM approval outside combat");
    check(Array.isArray(cmd.edits)&&cmd.edits.length>0&&cmd.edits.length<=12,"adjudication needs 1-12 edits");
    const linked=cmd.sourceRulingId===undefined?null:s.world.rulings?.find(r=>r.id===cmd.sourceRulingId);
    if(cmd.sourceRulingId!==undefined){
     const source=s.events.find(event=>event.id===cmd.sourceRulingId&&event.command?.type==="ruling"&&event.command?.playerApproved===true);
     const effect=linked?.reviewedEffect,edit=cmd.edits[0];
     check(source&&linked?.decision==="allow"&&linked.revision===source.revision&&effect?.type==="petUpgrade"&&
      JSON.stringify(source.command.reviewedEffect)===JSON.stringify(effect)&&
      cmd.intent===linked.intent&&cmd.reason===linked.reason&&cmd.ruleReference===linked.ruleReference&&
      effect.actor===a.id&&a.pet?.owner===Object.values(s.actors).find(x=>x.control==="player")?.id&&
      cmd.edits.length===1&&edit?.op==="petUpgrade"&&effect.name===edit.name&&effect.description===edit.description&&
      !s.world.rulings.some(r=>r.sourceRulingId===cmd.sourceRulingId),"approved matching unused upgrade ruling required");
    }
    const changes=[];
    for(const edit of cmd.edits){
     check(edit&&typeof edit==="object","invalid adjudication edit");
     if(edit.op==="item"){
      check(key(edit.item)&&int(edit.delta,-1000,1000)&&edit.delta!==0,"invalid item change");
      const item=a.inventory.find(i=>i.id===edit.item);
      if(edit.delta<0){check(item&&item.qty>=-edit.delta,"insufficient item quantity");item.qty+=edit.delta;if(!item.qty)a.inventory=a.inventory.filter(i=>i!==item)}
      else if(item){check(item.qty+edit.delta<=100000,"item quantity exceeded");item.qty+=edit.delta}
      else a.inventory.push({id:edit.item,name:words(edit.name,100)?edit.name:edit.item,qty:edit.delta});
      changes.push({op:"item",item:edit.item,delta:edit.delta});
     }else if(edit.op==="stat"){
      check(["hp","maxHp","tempHp","ac","speed","gold"].includes(edit.field)&&int(edit.value,0,100000000),"unsupported stat edit");
      check(edit.field!=="maxHp"||edit.value>=1,"maximum HP must be positive");
      a[edit.field]=edit.value;
      changes.push({op:"stat",field:edit.field,value:edit.value});
     }else if(edit.op==="ability"){
      check(["str","dex","con","int","wis","cha"].includes(edit.field)&&int(edit.value,-10,25),"invalid ability modifier");
      a.ability[edit.field]=edit.value;changes.push({op:"ability",field:edit.field,value:edit.value});
     }else if(edit.op==="spell"){
      check(key(edit.spell)&&["add","remove"].includes(edit.change),"invalid spell edit");
      if(edit.change==="add"){check(!a.spells.includes(edit.spell),"spell already known");a.spells.push(edit.spell)}
      else{check(a.spells.includes(edit.spell),"spell not known");a.spells=a.spells.filter(x=>x!==edit.spell)}
      changes.push({op:"spell",spell:edit.spell,change:edit.change});
     }else if(edit.op==="attack"){
      attackSpec(edit.profile);const profile=copy(edit.profile);
      if(a.attackOptions){check(key(profile.id),"attack profile id required");a.attackOptions=a.attackOptions.filter(x=>x.id!==profile.id);a.attackOptions.push(profile);check(a.attackOptions.length<=20,"too many attacks")}
      a.attack=profile;changes.push({op:"attack",name:profile.name});
     }else if(edit.op==="feature"){
      check(words(edit.name,100)&&words(edit.description)&&["add","remove"].includes(edit.change),"invalid feature edit");
      a.manualFeatures??=[];check(Array.isArray(a.manualFeatures),"invalid feature ledger");
      if(edit.change==="add"){check(!a.manualFeatures.some(x=>x.name===edit.name),"feature already recorded");a.manualFeatures.push({name:edit.name,description:edit.description,source:"DM adjudication"})}
      else{check(a.manualFeatures.some(x=>x.name===edit.name),"feature not recorded");a.manualFeatures=a.manualFeatures.filter(x=>x.name!==edit.name)}
      changes.push({op:"feature",name:edit.name,change:edit.change});
     }else if(edit.op==="manualAction"){
      check(words(edit.name,100)&&words(edit.description)&&["action","bonus","reaction","free","manual"].includes(edit.economy)&&["add","remove"].includes(edit.change),"invalid custom action");
      a.manualActions??=[];
      if(edit.change==="add"){check(!a.manualActions.some(x=>x.name===edit.name)&&a.manualActions.length<100,"custom action already exists or limit reached");a.manualActions.push({name:edit.name,description:edit.description,economy:edit.economy})}
      else{check(a.manualActions.some(x=>x.name===edit.name),"custom action not recorded");a.manualActions=a.manualActions.filter(x=>x.name!==edit.name)}
      changes.push({op:"manualAction",name:edit.name,change:edit.change});
     }else if(edit.op==="petUpgrade"){
      check(a.pet&&words(edit.name,100)&&words(edit.description)&&a.pet.upgrades.length<100,"invalid companion upgrade");
      a.pet.upgrades.push({name:edit.name,description:edit.description,reason:cmd.reason,status:"manual"});changes.push({op:"petUpgrade",name:edit.name});
     }else fail("unsupported adjudication edit");
    }
    s.world.rulings??=[];s.world.rulings.push({revision:s.revision+1,intent:cmd.intent,decision:"allow",reason:cmd.reason,ruleReference:cmd.ruleReference,conditions:cmd.conditions??null,actor:a.id,changes:copy(changes),...(linked?{sourceRulingId:linked.id}:{})});
    details.changes=changes;break;
   }
   case "editScene":{Object.assign(details,editAssets(s,cmd));break}
   case "door":{check(s.maps&&a&&onMap(s,a)&&capable(a)&&["open","close"].includes(cmd.choice),"invalid door interaction");if(c){active(s,a.id);petActionAllowed(s,a,"interact")}else if(a.control==="player")check(cmd.playerApproved===true,"player approval required");const door=currentMap(s).obstacles?.find(o=>o.id===cmd.obstacle);check(door&&door.kind==="door"&&!door.hidden&&distance3(s,a.pos,door)<=5&&door.open!==(cmd.choice==="open"),"door unavailable");check(!door.locked,"door is locked");if(cmd.choice==="close")check(!occupied(s,door,null),"doorway occupied");if(c){check(!c.economy.interaction,"free object interaction already used");c.economy.interaction=true}door.open=cmd.choice==="open";door.blocksMove=door.blocksSight=door.blocksEffect=!door.open;if(door.assetId){const a=currentMap(s).assets.find(a=>a.id===door.assetId);check(a,"asset door missing");a.open=door.open;}details.open=door.open;break}
   case "forcedDrop":{check(s.maps&&a&&onMap(s,a)&&!a.death.dead&&cmd.dmApproved===true&&words(cmd.reason)&&point(s,cmd.destination)&&distance(a.pos,cmd.destination)===5&&!blocked(s,cmd.destination)&&!occupied(s,cmd.destination,a.id),"invalid forced drop");const feet=elevation(s,a.pos)-elevation(s,cmd.destination);check(feet>0,"destination must be below actor");const n=Math.min(20,Math.floor(feet/10)),dice=n?roll(n,6):[],raw=sum(dice),dealt=mitigate(a,raw,"bludgeoning");a.pos=copy(cmd.destination);const concentration=harm(s,a,dealt);if(dealt>0&&!a.conditionImmunities?.includes("prone")&&!a.death.dead)a.conditions=[...new Set([...a.conditions,"prone"])];Object.assign(details,{feet,dice,rawDamage:raw,damage:dealt,concentration,hp:a.hp,position:copy(a.pos)});break}
   case "athleteMove":{const plan=athleteMoveReady(s,cmd),remaining=c.economy.move;
    c.economy.move=Math.floor(speed(a)/2);
    Object.assign(details,advancePath(s,a,plan.path,false,true));c.economy.move=remaining;
    details.movementRemaining=remaining;break;
   }
   case "dropConcentration":{check(a?.control==="player"&&a.characterFinalized&&a.concentration&&cmd.playerApproved===true&&!a.pet&&!c?.pending&&!s.concentrationSavePending,"No active player concentration to release");details.spell=a.concentration.spell;a.concentration=null;break;}
   case "moveTo":{active(s,a.id);const plan=planPath(s,a.id,cmd.destination);check(plan.reachable&&plan.path.length,"destination unreachable");Object.assign(details,advancePath(s,a,plan.path));break}
   case "exploreTo":{check(!c&&a&&playerControlled(a)&&cmd.playerApproved===true,"exploration requires player approval outside combat");const plan=planPath(s,a.id,cmd.destination);check(plan.reachable&&plan.path.length,"destination unreachable");a.pos=copy(plan.path.at(-1));details.path=plan.path;details.cost=plan.cost;details.position=copy(a.pos);break}
   case "move":{active(s,a.id);check(speed(a)>0,"speed is zero");check(Array.isArray(cmd.path)&&cmd.path.length>0,"path required");let total=0,from=a.pos;for(const p of cmd.path){total+=stepCost(s,a,p,from);from=p}check(c.economy.move>=total,"movement exceeded");Object.assign(details,advancePath(s,a,cmd.path));break}
   case "opportunity":{
    check(c?.pending?.type==="opportunity"&&a?.id===c.pending.reactors[0],"wrong reaction actor");check(["attack","decline"].includes(cmd.choice),"reaction choice required");
    const pending=c.pending,mover=entity(s,pending.mover);check(eligibleReactor(s,a,mover,pending.path[0]),"reaction no longer legal");
    if(cmd.choice==="attack"){check(a.pet?.actionPolicy!=="no-attack","pet cannot attack");c.reactions[a.id]=false;details.attack=weaponAttack(s,a,mover,cmd)}
    pending.reactors.shift();details.reactor=a.id;details.choice=cmd.choice;
    if(details.attack?.concentrationPending){
     const opportunity={move:c.economy.move,path:copy(pending.path),position:copy(mover.pos),reactors:copy(pending.reactors)};
     s.concentrationSavePending.opportunity=opportunity;details.opportunityResume=copy(opportunity);details.damage=details.attack.damage;details.concentrationPending=true;c.pending=null;
    }else Object.assign(details,resumeOpportunity(s,mover,pending));
    break
   }
   case "attack":{active(s,a.id);petActionAllowed(s,a,"attack");const t=entity(s,cmd.target);attackReady(s,a,t,cmd);if(cmd.rollMode==="player"){const req=playerWeaponRequest(s,cmd);suppliedAttackDice(req,cmd.playerDice);cmd={...cmd,weaponRollRequest:req}}else check(cmd.rollMode===undefined&&!Object.hasOwn(cmd,"playerDice"),"unexpected player dice");if(cmd.actionSurge!==undefined){surgeAttackReady(s,a,cmd);a.resources.actionSurge.current--;details.actionSurge=true;}else spendAttack(c,a);const reactors=c.order.includes(t.id)?deflectors(s,a,t):[];if(reactors.length){c.pending={type:"deflect",attacker:a.id,target:t.id,reactors,attack:{...(cmd.attackId!==undefined?{attackId:cmd.attackId}:{}),cover:cmd.cover??0,mode:cmd.mode??0}};details.pending=copy(c.pending)}else Object.assign(details,weaponAttack(s,a,t,cmd));break}
   case "deflectAttack":{check(c?.pending?.type==="deflect"&&a?.id===c.pending.reactors[0]&&cmd.playerApproved===true&&["deflect","decline"].includes(cmd.choice),"wrong Deflect Attack decision");const q=c.pending,attacker=entity(s,q.attacker),target=entity(s,q.target);check(deflectors(s,attacker,target).includes(a.id),"Deflect Attack no longer legal");if(cmd.choice==="deflect"){c.reactions[a.id]=false;c.pending=null;details.deflected=true;Object.assign(details,weaponAttack(s,attacker,target,{...q.attack,type:"attack"},true))}else{q.reactors.shift();if(q.reactors.length)details.pending=copy(q);else{c.pending=null;Object.assign(details,weaponAttack(s,attacker,target,{...q.attack,type:"attack"}))}}if(details.concentrationPending){details.reactionAttackSource=attacker.id;details.reactionAttackTarget=target.id}break}
   case "disengage":{active(s,a.id);petActionAllowed(s,a,"disengage");spend(c,"action");c.economy.disengaged=true;break}
   case "firstAid":{
    const q=firstAidRequest(s,cmd),t=entity(s,cmd.target);let r;
    if(cmd.rollMode==="player"){const p=cmd.playerDice;check(p&&Object.keys(p).join(",")==="d20"&&Array.isArray(p.d20)&&p.d20.length===q.d20Count&&p.d20.every(n=>int(n,1,20)),"submit exactly the requested First aid dice");r={dice:copy(p.d20),value:Math.min(...p.d20)};}
    else{check(cmd.rollMode===undefined&&!Object.hasOwn(cmd,"playerDice"),"unexpected First aid dice");r=d20(q.d20Count===2?-1:0);}
    spend(c,"action");const total=r.value+q.modifier,stable=total>=10;
    if(stable)t.death={success:0,failure:0,dead:false,stable:true};
    Object.assign(details,{target:t.id,dice:r.dice,d20:r.value,modifier:q.modifier,total,stable});break
   }
   case "hide":{const q=hideRequest(s,cmd),mode=q.mode==="disadvantage"?-1:0;let r;if(cmd.rollMode==="player"){const p=cmd.playerDice;check(p&&Object.keys(p).join(",")==="d20"&&Array.isArray(p.d20)&&p.d20.length===q.d20Count&&p.d20.every(n=>int(n,1,20)),"submit exactly the requested Hide dice");r={dice:copy(p.d20),value:Math.min(...p.d20)};}else{check(cmd.rollMode===undefined&&!Object.hasOwn(cmd,"playerDice"),"unexpected Hide dice");r=d20(mode)}spend(c,"action");const total=r.value+q.modifier,hidden=total>=15;if(hidden)a.hiding={revision:s.revision+1,total};Object.assign(details,{dice:r.dice,d20:r.value,modifier:q.modifier,total,hidden});break}
   case "withdrawHide":{check(c&&a?.control==="player"&&a.hiding&&cmd.playerApproved===true&&!c.pending&&c.order[c.index]===a.id,"no active Hide to withdraw");endHiding(a,details,"withdrawn");break}
   case "revealHide":{check(c&&a?.hiding&&cmd.dmApproved===true&&["noise","found","unsupported"].includes(cmd.reason),"reviewed Hide discovery required");endHiding(a,details,cmd.reason);break}
   case "helpAttack":{const {a,t}=helpAttackReady(s,cmd.actor,cmd.target);spend(c,"action");details.helpGrant={helper:a.id,target:t.id,round:c.round};break}
   case "dodge":{active(s,a.id);spend(c,"action");a.dodging=true;break}
   case "stand":{active(s,a.id);check(has(a,"prone")&&speed(a)>0,"cannot stand");const cost=Math.floor(speed(a)/2);check(c.economy.move>=cost,"insufficient movement");c.economy.move-=cost;a.conditions=a.conditions.filter(x=>x!=="prone");details.cost=cost;break}
   case "condition":{check(a&&typeof cmd.reason==="string"&&cmd.reason.trim()&&cmd.dmApproved===true&&["prone","poisoned","blinded","restrained","incapacitated","stunned","paralyzed","unconscious","deafened"].includes(cmd.condition)&&["apply","remove"].includes(cmd.change),"invalid condition adjudication");
    if(cmd.change==="apply"){if(a.conditionImmunities?.includes(cmd.condition)){details.immune=true;break}a.conditions=[...new Set([...a.conditions,cmd.condition])];if(has(a,"unconscious"))a.conditions=[...new Set([...a.conditions,"prone"])];if(!capable(a))a.concentration=null;if(c&&speed(a)===0){if(c.order[c.index]===a.id)c.economy.move=0;else if(c.group?.economies[a.id])c.group.economies[a.id].move=0}}
    else a.conditions=a.conditions.filter(x=>x!==cmd.condition);details.conditions=a.conditions;break}
   case "secondWind":{active(s,a.id);check(a.class==="fighter"&&a.resources?.secondWind?.current>0,"Second Wind unavailable");spend(c,"bonus");a.resources.secondWind.current--;const dice=roll(1,10),n=dice[0]+a.level;heal(a,n);Object.assign(details,{dice,healing:n,hp:a.hp,remaining:a.resources.secondWind.current});break}
   case "grantItem":{check(!c&&a&&cmd.dmApproved===true&&typeof cmd.item==="string"&&/^[a-z0-9-]+$/.test(cmd.item)&&int(cmd.qty,1,1000)&&typeof cmd.reason==="string"&&cmd.reason.trim(),"invalid loot grant");const ref=cmd.ruleRef?reviewedReference(s.rules??policy.defaultProfile(),cmd.ruleRef,cmd.ruleRef.key):null;if(ref)check(policy.canonicalKey(ref.key).split(":").at(-1)===cmd.item,"item rule reference mismatch");const item=a.inventory.find(i=>i.id===cmd.item);if(item){check(!ref||JSON.stringify(item.ruleRef)===JSON.stringify(ref),"item provenance conflict");item.qty+=cmd.qty}else a.inventory.push({id:cmd.item,qty:cmd.qty,...(ref?{ruleRef:ref}:{})});details.quantity=a.inventory.find(i=>i.id===cmd.item).qty;break}
   case "chatGear":{const q=chatGearReady(s,cmd);a.equipment=q.equipment;a.ac=q.ac;a.speed=q.speed;a.attack=q.attack;Object.assign(details,q);break}
   case "chatTransferItem":Object.assign(details,chatTransferReady(s,cmd));
   // Share the existing inventory transaction after the stricter chat checks.
   case "transferItem":{check(!c&&a&&cmd.playerApproved===true&&int(cmd.qty,1,1000),"invalid transfer");const t=entity(s,cmd.target);check(t.id!==a.id&&a.control!=="enemy"&&t.control!=="enemy"&&!a.pet&&!t.pet,"use petTransfer for owned companions");const item=a.inventory.find(i=>i.id===cmd.item);check(item&&item.qty>=cmd.qty,"insufficient quantity");item.qty-=cmd.qty;const target=t.inventory.find(i=>i.id===cmd.item);if(item.ruleRef)reviewedReference(s.rules??policy.defaultProfile(),item.ruleRef,item.ruleRef.key);if(target){check(JSON.stringify(target.ruleRef??null)===JSON.stringify(item.ruleRef??null),"item provenance conflict");target.qty+=cmd.qty}else t.inventory.push({...copy(item),qty:cmd.qty, ...(item.equipped!==undefined?{equipped:false}:{}),...(item.attuned!==undefined?{attuned:false}:{})});break}

   case "shieldWeaponAttack":{
    const q=s.attackShieldPending;check(q&&q.actor===a?.id&&q.revision===s.revision&&cmd.playerApproved===true&&["shield","decline"].includes(cmd.choice)&&canShield(s,a)&&!Object.hasOwn(cmd,"playerDice"),"invalid Shield reaction");
    delete s.attackShieldPending;
    if(cmd.choice==="shield"){a.slots[1]--;c.reactions[a.id]=false;c.shield={actor:a.id,revision:s.revision+1}}
    const r=q.result,attacker=entity(s,q.attacker),previous=s.events.at(-1).command,attack=previous.attackId===undefined?attacker.attack:optionsFor(attacker).find(x=>x.id===previous.attackId);
    const hit=r.value===20||r.value!==1&&r.total>=effectiveAc(s,a)+r.cover;
    const concentration=hit?hostileHit(s,attacker,a,r.damage,r.critical):{concentration:null};
    if(hit&&attack.mastery==="sap"&&a.hp>0)a.sapUntil={actor:attacker.id,round:c.round+1};
    Object.assign(details,{...r,...helpUse(s,attacker,a),hit,critical:hit&&r.critical,damageDice:hit?r.damageDice:[],rawDamage:hit?r.rawDamage:0,damage:hit?r.damage:0,...concentration,targetHp:a.hp,shield:cmd.choice==="shield",reactionAttackSource:attacker.id,reactionAttackTarget:a.id});break
   }
   case "shieldSpellAttack":{
    const q=s.spellShieldPending;check(q&&q.actor===a?.id&&q.revision===s.revision&&cmd.playerApproved===true&&["shield","decline"].includes(cmd.choice)&&canShield(s,a)&&!Object.hasOwn(cmd,"playerDice"),"invalid Shield reaction");
    delete s.spellShieldPending;
    if(cmd.choice==="shield"){a.slots[1]--;c.reactions[a.id]=false;c.shield={actor:a.id,revision:s.revision+1}}
    const r=q.result,caster=entity(s,q.caster),previous=s.events.at(-1).command;
    const hit=r.value===20||r.value!==1&&r.total>=effectiveAc(s,a)+r.cover;
    const concentration=hit?hostileHit(s,caster,a,r.damage,r.critical):{concentration:null};
    Object.assign(details,{...helpUse(s,caster,a),spell:previous.spell,level:0,attackDice:copy(r.dice),value:r.value,extra:r.extra,total:r.total,cover:r.cover,heightBonus:r.heightBonus,hit,critical:hit&&r.critical,dice:hit?r.damageDice:[],rawDamage:hit?r.rawDamage:0,damage:hit?r.damage:0,...concentration,targetHp:a.hp,shield:cmd.choice==="shield",reactionAttackSource:caster.id,reactionAttackTarget:a.id});break
   }
   case "shieldMagicMissile":{
    const q=s.missileShieldPending;check(q&&q.actor===a?.id&&q.revision===s.revision&&cmd.playerApproved===true&&["shield","decline"].includes(cmd.choice)&&canShield(s,a)&&!Object.hasOwn(cmd,"playerDice"),"invalid Shield reaction");
    delete s.missileShieldPending;
    if(cmd.choice==="shield"){a.slots[1]--;c.reactions[a.id]=false;c.shield={actor:a.id,revision:s.revision+1}}
    Object.assign(details,{spell:"magic-missile",level:q.level,die:q.die,shield:cmd.choice==="shield"});
    missileDamage(s,entity(s,q.caster),q.targets,q.die,details);break
   }
   case "playerConcentrationSave":{
    const request=playerConcentrationRequest(s,cmd),r=suppliedSavingDice(request,cmd.playerDice),total=r.value+request.modifier+r.extra,success=total>=request.dc;
    if(!success)a.concentration=null;
    const opportunity=s.concentrationSavePending.opportunity;
    delete s.concentrationSavePending;
    Object.assign(details,{roller:"player",dice:r.dice,value:r.value,extra:r.extra,modifier:request.modifier,total,dc:request.dc,success,maintained:!!a.concentration});
    if(opportunity)Object.assign(details,resumeOpportunity(s,a,{type:"opportunity",mover:a.id,path:opportunity.path,reactors:opportunity.reactors}));break
   }
   case "playerDeathSave":{
    const request=playerDeathSaveRequest(s,cmd),r=suppliedSavingDice(request,cmd.playerDice),status=applyDeathSave(a,r.value,r.extra);
    delete c.deathSavePending;
    if(a.hp>0){c.economy.action=true;c.economy.bonus=true;c.economy.move=speed(a);c.reactions[a.id]=true;if(c.group)c.group.economies[a.id]=copy(c.economy)}
    Object.assign(details,{roller:"player",dice:r.dice,value:r.value,extra:r.extra,total:r.value+r.extra,status,hp:a.hp,successes:a.death.success,failures:a.death.failure,stable:a.death.stable,dead:a.death.dead});break
   }
   case "savingThrow":{
    const player=cmd.rollMode==="player",request=player?playerSavingRequest(s,cmd):null;
    if(!player)check(cmd.rollMode===undefined&&!Object.hasOwn(cmd,"playerDice")&&!Object.hasOwn(cmd,"saveId")&&!Object.hasOwn(cmd,"effect"),"unexpected player dice or reviewed save trigger");
    const ctx=savingRollContext(s,a,cmd);
    if(ctx.automaticFailure){check(!Object.hasOwn(cmd,"playerDice"),"automatic failure does not take a roll");details.success=false;details.automaticFailure=true}
    else {
     const r=player?suppliedSavingDice(request,cmd.playerDice):d20(ctx.mode),extra=player?r.extra:bless(s,a.id),total=r.value+ctx.modifier+extra;
     Object.assign(details,{dice:r.dice,value:r.value,mode:ctx.mode,extra,proficiency:ctx.proficiency,cover:ctx.cover,total,success:total>=cmd.dc,...(player?{roller:"player",modifier:ctx.modifier}:{})});
    }
    if(cmd.effect){
     const raw=sum(cmd.effect.damageDice),afterSave=details.success?Math.floor(raw/2):raw,n=mitigate(a,afterSave,"fire");
     // This resolves only the already reviewed incoming effect for this target.
     // No caster action, slot or other target is simulated here.
     damage(a,n);
     if(a.concentration&&!capable(a))a.concentration=null;
     if(n>0&&a.concentration){
      s.concentrationSavePending={actor:a.id,damage:n,revision:s.revision+1};
      details.concentrationPending=true;
     }
     Object.assign(details,{effect:"burning-hands",damageDice:copy(cmd.effect.damageDice),rawDamage:raw,afterSave,damage:n,hp:a.hp,tempHp:a.tempHp});
    }
    break
   }
   case "shopPriceAdjustment":{
    check(!c&&a?.control==="player"&&a.characterFinalized&&a.characterPlan?.profile==="private-playtest-level-one"&&cmd.dmApproved===true&&cmd.playerApproved===true,"price correction requires approved private playtest");
    const final=s.events.at(-1);
    check(final?.command?.type==="finalizeSRDCharacter","price correction is restricted to immediately after starting purchases");
    const gear=s.events.findLast(e=>e.command?.type==="srdCreationStep"&&e.command.step==="gear");
    const value=gear?.command?.value, row=value?.purchases?.find(x=>x.id===cmd.item),record=equipment.find(x=>x.id===cmd.item);
    check(row?.qty===1&&record&&int(record.copper,1,1000000)&&a.inventory.some(x=>x.id===cmd.item&&x.qty===1)&&!value?.reviewedOffer?.items?.some(x=>x.id===cmd.item),"correction requires one previously purchased unquoted item");
    check(int(cmd.priceCopper,Math.ceil(record.copper*0.75),record.copper)&&words(cmd.merchant,100)&&words(cmd.reason,200)&&int(a.startingCopper,0,1000000)&&a.gold===Math.floor(a.startingCopper/100),"invalid reviewed price correction");
    const refund=record.copper-cmd.priceCopper;check(refund>0,"correction must lower the original price");
    a.startingCopper+=refund;a.gold=Math.floor(a.startingCopper/100);
    a.characterPlan.shopAdjustment={item:cmd.item,merchant:cmd.merchant,previousCopper:record.copper,priceCopper:cmd.priceCopper,refundCopper:refund,reason:cmd.reason};
    details.refundCopper=refund;details.gold=a.gold;break;
   }
   case "waypostPeacefulHandover":{
    check(!c&&s.chatCharacterFinished&&s.campaign?.id==="waypost-mini"&&s.activeMap==="waypost"&&a?.control==="player"&&a.hp>0&&s.actors.sentinel?.hp>0&&!s.world.waypostPeaceful&&cmd.dmApproved===true&&cmd.playerApproved===true,"invalid peaceful handover");
    const proof=s.events.find(e=>e.revision===cmd.checkRevision);
    check(["guidedSkillCheck","tacticalMind"].includes(proof?.command?.type)&&proof.command.actor===a.id&&proof.details?.skill==="persuasion"&&proof.details.success===true&&cmd.checkRevision===s.revision&&words(cmd.terms,300),"peaceful handover requires the just-resolved successful persuasion");
    check(!a.inventory.some(i=>i.id==="waypost-lantern"&&i.qty>0),"lantern already carried");
    a.inventory.push({id:"waypost-lantern",qty:1});
    s.world.waypostPeaceful={checkRevision:cmd.checkRevision,terms:cmd.terms,lanternOwner:a.id};
    details.lanternReleased=true;break;
   }
   case "reportWaypost":{
    check(!c&&s.campaign?.id==="waypost-mini"&&s.activeMap==="warden"&&a?.control==="player"&&a.hp>0&&onMap(s,a)&&s.quests.lantern?.status==="active"&&cmd.playerApproved===true,"invalid lantern report");
    const peaceful=s.world.waypostPeaceful?.lanternOwner===a.id;
    if(peaceful){const i=a.inventory.find(i=>i.id==="waypost-lantern"&&i.qty===1);check(i,"the lantern must be carried");i.qty=0;}
    else check(s.actors.sentinel?.hp===0,"the Sentinel encounter must be resolved");
    const awardId="waypost-lantern-completion";
    check(!s.progress?.awards.some(x=>x.id===awardId)&&!s.world.waypostReward,"Waypost already rewarded");
    const xp=settings(s).progression==="xp"?100:0,gold=35;
    if(xp)details.recipients=awardXP(s,a.id,xp,awardId,"Completed the Waypost lantern quest");
    addChatGold(a,gold);
    s.quests.lantern.progress=1;s.quests.lantern.status="completed";
    s.world.waypostReward={awardId,actor:a.id,xp,gold,revision:s.revision+1};
    Object.assign(details,{returnedLantern:true,peaceful,xp,gold,totalXP:a.xp,totalGold:a.gold});break;
   }
   case "reportPeacefulWaypost":{
    check(!c&&s.campaign?.id==="waypost-mini"&&s.activeMap==="warden"&&s.world.waypostPeaceful?.lanternOwner===a?.id&&a.hp>0&&s.quests.lantern?.status==="active"&&cmd.playerApproved===true,"invalid lantern report");
    const i=a.inventory.find(i=>i.id==="waypost-lantern"&&i.qty===1);check(i,"the lantern must be carried");i.qty=0;
    s.quests.lantern.progress=1;s.quests.lantern.status="completed";details.returnedLantern=true;break;
   }
   case "minorIllusion":{
    check(!c&&a?.control==="player"&&a.characterFinalized&&capable(a)&&onMap(s,a)&&cmd.playerApproved===true&&a.characterPlan?.casting?.cantrips?.includes("minor-illusion"),"Minor Illusion requires a known cantrip outside combat");
    const mode=cmd.mode??"image",t=cmd.target===undefined?null:entity(s,cmd.target),pos=t?.pos??cmd.position;
    check((t?cmd.position===undefined&&onMap(s,t):cmd.target===undefined&&pos&&Object.keys(pos).sort().join(",")==="x,y")&&point(s,pos)&&["image","sound"].includes(mode)&&words(cmd.description,160),"choose one illusion position and description");
    const map=currentMap(s),cov=coverBetween(s,a.pos,pos);
    check(distance3(s,a.pos,pos)<=30&&cov.visible&&!cov.total&&!has(a,"blinded")&&(!map||!settings(s).fogOfWar||map.discovered.some(p=>cellKey(p)===cellKey(pos))),"illusion needs a visible position within 30 ft");
    check(mode==="image"?int(cmd.sizeFeet,1,5):cmd.sizeFeet===undefined,"illusion requires a small static image or a sound without image size");
    a.minorIllusion={mode,description:cmd.description,position:copy(pos),...(mode==="image"?{sizeFeet:cmd.sizeFeet}:{}),...(s.maps?{mapId:s.activeMap}:{}),expiresMinute:s.clock.day*1440+s.clock.minute+1};
    Object.assign(details,{mode,description:cmd.description,position:copy(pos),durationMinutes:1});break;
   }
   case "armorOfShadows":{
    check(a&&a.control==="player"&&a.characterFinalized&&a.hp>0&&onMap(s,a)&&a.class==="warlock"&&hasInvocation(a,"armor-of-shadows")&&!a.equipment?.armor&&!a.equipment?.shield&&cmd.playerApproved===true,"Armor of Shadows requires an unarmoured trained Warlock");
    if(c){active(s,a.id);spend(c,"action");endHiding(a,details,"verbal spell")}
    const base=a.mageArmor?.baseAc??a.ac;
    a.mageArmor={baseAc:base,expiresMinute:s.clock.day*1440+s.clock.minute+480};
    a.ac=13+a.ability.dex;
    details.ac=a.ac;details.expiresMinute=a.mageArmor.expiresMinute;break;
   }
   case "playerHealingWord":{
    const request=playerHealingWordRequest(s,cmd),dice=suppliedHealingDice(request,cmd.playerDice),t=entity(s,cmd.target);
    if(c)spend(c,"bonus");endHiding(a,details,"verbal spell");
    if(cmd.source==="feat-free")a.resources.magicInitiateHealingWord.current--;
    else if(cmd.source==="feat-pact"){a.resources.pactMagic.current--;if(c)c.economy.slotSpent=true}
    else {a.slots[1]--;if(c)c.economy.slotSpent=true}
    const before=t.hp,amount=Math.max(0,sum(dice)+request.modifier);heal(t,amount);
    Object.assign(details,{spell:"healing-word",roller:"player",source:cmd.source,level:1,dice,modifier:request.modifier,healing:t.hp-before,hp:t.hp,target:t.id});break
   }
   case "cast":{
    endHiding(a,details,"verbal spell");
    const {spell,cantrip,level,mod,ids,ts}=spellCastContext(s,cmd);
    const supplied=cmd.rollMode==="player"?(spell==="magic-missile"?{missileDie:suppliedMissileDie(playerSpellRequest(s,cmd),cmd.playerDice)}:suppliedAttackDice(playerSpellRequest(s,cmd),cmd.playerDice)):null;
    if(!supplied)check(cmd.rollMode===undefined&&!Object.hasOwn(cmd,"playerDice"),"unexpected player dice");
    spend(c,spell==="healing-word"?"bonus":"action");if(!cantrip){a.slots[level]--;c.economy.slotSpent=true}details.spell=spell;details.level=level;
    if(spell==="cure-wounds"||spell==="healing-word"){check(ts.length===1,"one target");const dice=roll(2*level,spell==="cure-wounds"?8:4),t=ts[0];heal(t,Math.max(0,sum(dice)+mod));Object.assign(details,{dice,target:t.id,hp:t.hp})}
    if(cantrip){
     check(ts.length===1&&!ts[0].death.dead,"one living target");
     const t=ts[0],{cover,heightBonus,mode,damageCount}=spellAttackContext(s,a,t,cmd),r=supplied?{dice:supplied.dice,value:supplied.value}:d20(mode),extra=bless(s,a.id),total=r.value+a.proficiency+mod+extra+heightBonus,hit=r.value===20||(r.value!==1&&total>=effectiveAc(s,t)+cover);
     const critical=hit&&(r.value===20||(distance(a.pos,t.pos)<=5&&has(t,"paralyzed","unconscious")));
     const dice=hit?(supplied?supplied.damage:roll(damageCount*(critical?2:1),10)):[],raw=hit?Math.max(0,sum(dice)+(spell==="eldritch-blast"&&hasInvocation(a,"agonizing-blast")?mod:0)):0,n=mitigate(t,raw,spell==="eldritch-blast"?"force":"fire");
     // Reviewed hostile single-hit attack cantrips only. The action is
     // already spent; retain both the attack and potential damage privately
     // and resolve them once after the player's explicit reaction choice.
     if(hit&&!supplied&&c.playerConcentrationSaves===true&&a.control==="enemy"&&canShield(s,t)){
      const result={...r,extra,total,cover,heightBonus,mode,critical,damageDice:dice,rawDamage:raw,damage:n},before=spellShieldBefore(s,a,t);
      s.spellShieldPending={actor:t.id,caster:a.id,result:copy(result),before:copy(before),revision:s.revision+1};
      Object.assign(details,{spellShieldPending:true,committedAttack:result,beforeShield:before});break
     }
     Object.assign(details,{...r,...helpUse(s,a,t),extra,total,cover,heightBonus,hit,critical,dice,rawDamage:raw,damage:n,...(hit?hostileHit(s,a,t,n,critical):{concentration:null}),targetHp:t.hp,...(supplied?{roller:"player",attackDice:supplied.dice,submittedDamage:supplied.damage}:{})})
    }
    if(spell==="magic-missile"){
     check(ids.length===level+2,"assign every dart");
     // Preserve the existing shared-d4 grouped-per-target table interpretation.
     // All targets resolve once before the single controlled target's receipt.
     check(!(c.playerConcentrationSaves===true&&a.control==="enemy")||new Set(ts.filter(t=>t.control==="player"&&t.concentration).map(t=>t.id)).size<=1,"multiple player concentration targets require manual review");
     const die=supplied?supplied.missileDie:roll(1,4)[0];details.die=die;if(supplied)details.roller="player";
     const target=c.playerConcentrationSaves===true&&a.control==="enemy"?ts.find(t=>canShield(s,t)):null;
     if(target){
      s.missileShieldPending={actor:target.id,caster:a.id,die,level,targets:copy(ids),revision:s.revision+1};details.missileShieldPending=true;
      details.beforeShield=[...new Set(ids)].map(id=>({id,hp:s.actors[id].hp,tempHp:s.actors[id].tempHp}));
     }else missileDamage(s,a,ids,die,details)
    }
    if(spell==="bless"){check(new Set(ids).size===ids.length&&ids.length<=level+2,"invalid bless targets");a.concentration={spell,targets:ids,expiresRound:c.round+10};details.targets=ids}
    break
   }
   case "dash":active(s,a.id);petActionAllowed(s,a,"dash");spend(c,"action");c.economy.move+=speed(a);break;
   case "endTurn":{check(c&&c.order[c.index]===a.id,"not current turn");const grouped=!!c.group;if(finishGroupActor(s,a,details))break;if(a.pet&&!grouped){if(c.economy.action&&capable(a)){a.dodging=true;details.defaultDodge=true}if(c.petCommands)delete c.petCommands[a.id]}c.index++;if(c.index===c.order.length){c.index=0;c.round++}details.nextActor=c.order[c.index];details.deathSave=resetTurn(s);break}
   case "endCombat":{check(c,"no combat");const activeEnemies=Object.values(s.actors).some(p=>p.control==="enemy"&&p.hp>0&&c.order.includes(p.id));check(!activeEnemies||cmd.dmReason,"active enemies require DM reason");for(const id of c.order)s.actors[id].dodging=false;s.combat=null;details.reason=cmd.dmReason||"enemies defeated";details.outcome=activeEnemies?"ended":"victory";break}
   case "tacticalMind":{
    tacticalMindRequest(s,cmd);
    const proof=s.events.at(-1),dice=cmd.playerDice;
    check(dice&&Object.keys(dice).join(",")==="tacticalMind"&&int(dice.tacticalMind,1,10),"Submit exactly one Tactical Mind d10");
    const total=proof.details.total+dice.tacticalMind,success=total>=proof.command.dc;
    if(success)a.resources.secondWind.current--;
    Object.assign(details,{skill:proof.details.skill,checkRevision:proof.revision,originalTotal:proof.details.total,d10:dice.tacticalMind,total,success,spent:success,secondWind:a.resources.secondWind.current});break;
   }
   case "influence":{
    const request=influenceReady(s,cmd);
    if(c)spend(c,"action");
    details.target=cmd.target;
    if(!request){details.success=cmd.disposition==="willing";break;}
    const supplied=cmd.playerDice;
    check(supplied&&Object.keys(supplied).length===1&&Array.isArray(supplied.d20)&&supplied.d20.length===request.d20Count&&supplied.d20.every(n=>int(n,1,20)),"Submit exactly the requested Influence dice");
    const dice=copy(supplied.d20),d20=request.mode==="advantage"?Math.max(...dice):request.mode==="disadvantage"?Math.min(...dice):dice[0],total=d20+request.modifier;
    Object.assign(details,{skill:cmd.skill,dice,d20,modifier:request.modifier,total,success:total>=cmd.dc,roller:"player"});
    if(!details.success)details.retryAfter=s.clock.day*1440+s.clock.minute+(cmd.retryMinutes??1440);
    break;
   }
   case "guidedSkillCheck":{
    const abilities=SKILL_ABILITIES;
    check((!c&&cmd.combatAction===undefined||c&&cmd.combatAction!==undefined)&&a?.control==="player"&&a.characterFinalized&&a.hp>0&&onMap(s,a)&&Object.hasOwn(abilities,cmd.skill)&&int(cmd.dc,1,40)&&words(cmd.reason,200)&&cmd.playerApproved===true,"invalid exploration skill check");
    const ability=abilities[cmd.skill],knownGuidance=(a.characterPlan?.choices?.feats??[]).some(f=>f.id==="magic-initiate"&&f.selected?.cantrips?.includes("guidance"))||a.characterPlan?.casting?.cantrips?.includes("guidance");
    check(cmd.guidance!==true||knownGuidance,"Guidance is not known");
    check(!Object.hasOwn(cmd,"guidance")||typeof cmd.guidance==="boolean","invalid Guidance choice");
    const request=guidedSkillRequest(s,cmd),mode=request.mode==="advantage"?1:request.mode==="disadvantage"?-1:0;
    let value,guidance,dice;
    if(cmd.rollMode==="player"){
      const supplied=cmd.playerDice;
      check(supplied&&Object.keys(supplied).every(k=>["d20","guidance"].includes(k))&&Array.isArray(supplied.d20)&&supplied.d20.length===(mode===0?1:2)&&supplied.d20.every(n=>int(n,1,20))&&(cmd.guidance?int(supplied.guidance,1,4):supplied.guidance===0||supplied.guidance===undefined),"submit exactly the requested dice");
      dice=copy(supplied.d20);value=mode<0?Math.min(...dice):mode>0?Math.max(...dice):dice[0];guidance=supplied.guidance??0;
    }else{
      check(cmd.rollMode===undefined&&!Object.hasOwn(cmd,"playerDice"),"unexpected player dice");
      value=d20(mode).value;guidance=cmd.guidance?roll(1,4)[0]:0;
    }
    const proficiency=a.skills?.includes(cmd.skill)?a.proficiency:0,modifier=a.ability[ability]+proficiency,total=value+modifier+guidance;
    if(cmd.combatAction!==undefined){spend(c,"action");details.combatAction=cmd.combatAction;}
    Object.assign(details,{skill:cmd.skill,d20:value,modifier,guidance,total,success:total>=cmd.dc,...(cmd.help?{helpedBy:cmd.help.helper,mode}:{}),...(dice?{dice,roller:"player"}:{})});break;
   }
   case "check":{check(a&&a.hp>0&&Object.hasOwn(a.ability,cmd.ability)&&int(cmd.dc,1,40)&&[0,1,2].includes(cmd.proficiency??0),"invalid check");const r=d20(modeWith(cmd.mode??0,false,has(a,"poisoned"))),total=r.value+a.ability[cmd.ability]+a.proficiency*(a.pet?.kind==="steel-defender"?1:cmd.proficiency??0);Object.assign(details,{...r,total,success:total>=cmd.dc});if(details.success&&!a.pet&&s.config&&settings(s).progression==="xp"&&settings(s).skillCheckXP>0&&cmd.challengeId&&cmd.meaningful===true){const pr=progress(s);if(!pr.awards.some(x=>x.id===cmd.challengeId)){details.xpRecipients=awardXP(s,a.id,settings(s).skillCheckXP,cmd.challengeId,"Meaningful skill check: "+cmd.ability);details.xpAward=settings(s).skillCheckXP}}break}
   case "administerPotion":{
    const use=administerPotionReady(s,cmd),t=entity(s,use.target);
    if(c)spend(c,"bonus");
    a.inventory.find(i=>i.id===use.item&&i.qty>0).qty--;
    const dice=roll(2,4),before=t.hp;
    heal(t,sum(dice)+2);
    Object.assign(details,use,{dice,healing:t.hp-before,hp:t.hp});
    break;
   }
   case "potion":{check(a&&a.hp>0,"invalid actor");if(c){active(s,a.id);spend(c,"bonus")}const p=a.inventory.find(i=>["healing-potion","potion-of-healing"].includes(i.id)&&i.qty>0);check(p,"no potion");p.qty--;const dice=roll(2,4);heal(a,sum(dice)+2);Object.assign(details,{dice,hp:a.hp});break}
   case "shortRest":{
    check(!c&&a?.hp>0&&int(cmd.dice,0,a.hitDice),"invalid short rest");
    if(cmd.chatRest!==undefined){
     check(cmd.chatRest===true&&a.control==="player"&&!a.pet&&capable(a)&&onMap(s,a)&&cmd.playerApproved===true&&cmd.dmApproved===true,
      "invalid reviewed chat short rest");
     const {day,minute}=s.clock,next=minute+60;
     check(Number.isSafeInteger(day*1440+next)&&Number.isInteger(day)&&day>=1&&int(minute,0,1439),"invalid short rest clock");
     s.clock.day+=Math.floor(next/1440);s.clock.minute=next%1440;details.minutes=60;
    }
    let dice;
    if(cmd.rollMode==="player"){
     const r=playerShortRestRequest(s,cmd),d=cmd.playerDice;
     check(d&&typeof d==="object"&&Object.keys(d).length===1&&Array.isArray(d.hitDice)&&d.hitDice.length===r.diceCount&&d.hitDice.every(n=>int(n,1,r.diceSides)),"submit exactly the requested Hit Dice");
     dice=copy(d.hitDice);details.roller="player";
    }else{
     check(!Object.hasOwn(cmd,"playerDice"),"unexpected Hit Dice");
     dice=cmd.dice?roll(cmd.dice,a.hitDie):[];
    }
    const before=a.hp;
    a.hitDice-=cmd.dice;heal(a,sum(dice.map(d=>Math.max(0,d+a.ability.con))));
    if(a.resources?.secondWind)a.resources.secondWind.current=Math.min(a.resources.secondWind.max,a.resources.secondWind.current+1);if(a.resources?.actionSurge)a.resources.actionSurge.current=1;
    recoverPactMagic(a,cmd);details.dice=dice;
    if(cmd.chatRest)Object.assign(details,{healing:a.hp-before,hp:a.hp,hitDiceRemaining:a.hitDice});
    break
   }
   case "explorationWait":{
    Object.assign(details,explorationWaitReady(s,cmd));
    s.clock=copy(details.until);break;
   }
   case "longRest":{check(!c&&a?.hp>0&&cmd.dmApproved===true,"long rest requires DM eligibility");
    let rest,before=a.hp;
    if(cmd.chatRest!==undefined){
     rest=chatLongRestRequest(s,cmd);check(!Object.hasOwn(cmd,"playerDice"),"Unexpected dice for long rest.");
     s.clock.day=Math.floor(rest.end/1440);s.clock.minute=rest.end%1440;a.tempHp=0;
    }
    heal(a,a.maxHp);a.hitDice=a.level;a.slots=copy(a.maxSlots);a.concentration=null;if(a.resources?.secondWind)a.resources.secondWind.current=a.resources.secondWind.max;if(a.resources?.actionSurge)a.resources.actionSurge.current=1;if(a.resources?.magicalCunning)a.resources.magicalCunning.current=1;recoverPactMagic(a,cmd);if(healingWordFeat(a)){a.resources??={};a.resources.magicInitiateHealingWord={current:1,max:1}}if(a.pet?.kind==="steel-defender")a.resources.repair.current=3;if(a.species==="human")a.heroicInspiration=true;if(rest)Object.assign(details,{minutes:rest.minutes,restEndMinute:rest.end,healing:a.hp-before,hp:a.hp,hitDiceRemaining:a.hitDice});break}
   case "travel":{check(!s.maps,"mapped campaigns use enterMap");check(!c&&typeof cmd.location==="string"&&int(cmd.minutes,1,10080),"invalid travel");s.location=cmd.location;const minutes=s.clock.minute+cmd.minutes;s.clock.day+=Math.floor(minutes/1440);s.clock.minute=minutes%1440;s.world.locations[cmd.location]={...(s.world.locations[cmd.location]||{}),visited:true};break}
   case "homebrewPack":{check(!c&&cmd.playerApproved===true&&typeof cmd.enabled==="boolean","content pack changes need approval outside combat");check(!s.characterDraft,"finish or replace existing draft before changing content packs");const next=applyHomebrewPack(s.rules??policy.defaultProfile(),cmd.pack,cmd.enabled);for(const actor of Object.values(s.actors))for(const ref of actor.ruleRefs??[]){const old=(s.rules?.options??[]).find(o=>o.key===ref.key&&o.source===ref.source&&o.packManaged===cmd.pack);if(old&&!cmd.enabled)check(next.options.some(o=>o.key===ref.key&&o.source===ref.source&&!o.packManaged),"active character depends on this content pack")}s.rules=next;details.pack=cmd.pack;details.enabled=cmd.enabled;break}
   case "rulesProfile":{
    check(!c,"source policy cannot change during combat");check(cmd.playerApproved===true,"source policy needs player approval");const p=copy(cmd.profile);policy.validateProfile(p);for(const actor of Object.values(s.actors)){for(const ref of actor.ruleRefs??[])reviewedReference(p,ref,ref.key);for(const item of actor.inventory.filter(i=>i.qty>0))if(item.ruleRef)reviewedReference(p,item.ruleRef,item.ruleRef.key)}s.rules=p;details.enabled=p.enabled;break
   }
   case "importCharacter":{check(!c&&cmd.playerApproved===true&&cmd.manualApproved===true,"import requires explicit review and manual-mechanics approval");const v=importSpec(cmd.record),comparison=importComparison(s,cmd.record);check(comparison.canInitialize,"existing campaign character cannot be overwritten");check(!v.blockers.length,v.blockers.join("; "));const r=v.record,pc=Object.values(s.actors).find(x=>x.control==="player"),sourceReview=characterRuleReview(s.rules??policy.defaultProfile(),r);check(!sourceReview.needs.length||cmd.manualSourceApproved===true,"unresolved character source references: "+sourceReview.needs.map(x=>x.key).join(", "));check(!r.classes.some(x=>x.name==="artificer")||(s.rules??policy.defaultProfile()).enabled.includes("efoa"),"Artificer source disabled");check(!r.classes.some(x=>x.name==="artificer"&&x.subclass?.toLowerCase()==="reanimator")||artificerOptions(s.rules??policy.defaultProfile()).includes("reanimator"),"Reanimator source disabled");Object.assign(pc,{name:r.name,class:r.classes[0].name,classes:r.classes,species:r.species,background:r.background,level:v.level,scores:r.scores,ability:v.mods,saveModifiers:r.saves,proficiency:2+Math.floor((v.level-1)/4),xp:r.xp,hp:r.hp,maxHp:r.maxHp,tempHp:r.tempHp,ac:r.ac,speed:r.speed,gold:r.gold,attack:r.attacks[0],attackOptions:r.attacks,hitDie:v.hitDie,hitDice:r.hitDice,initiativeModifier:r.initiative,spells:r.spells.map(x=>x.toLowerCase().replace(/[^a-z0-9]+/g,"-")),slots:r.slots,maxSlots:r.maxSlots,inventory:r.inventory,skills:r.skills,languages:r.languages,spellAbility:r.spellAbility??null,importedFeatures:r.features,ruleRefs:sourceReview.resolved,unresolvedRuleRefs:sourceReview.needs,importSource:r.source,manualFeatures:v.manual,characterFinalized:true});s.characterDraft=null;details.character=pc.name;details.manualFeatures=v.manual;break}
   case "srdCreationStep":{check(cmd.playerApproved===true,"character choice requires clear player intent");s.srdCreation=srdStep(s,cmd.step,cmd.value);details.step=s.srdCreation.step;break}
   case "finalizeSRDCharacter":{
    const pc=Object.values(s.actors).find(a=>a.control==="player");
    check(!c&&cmd.playerApproved===true&&s.srdCreation?.step==="review"&&!pc.characterFinalized&&pc.xp===0&&pc.level===1,"finalization requires the approved reviewed SRD build");
    const b=buildSRDCharacter(s.srdCreation);
    Object.assign(pc,b,{characterFinalized:true});delete s.srdCreation;s.chatCharacterFinished=true;details.character=pc.name;break;
   }
   case "chatCharacterStep":{check(cmd.playerApproved===true,"character choice requires clear player intent");s.chatCharacter=nextCharacterStep(s,cmd.step,cmd.value,characterDraft,starterBuild);s.characterDraft=s.chatCharacter.draft??null;details.step=s.chatCharacter.step;break}
   case "finalizeStarter":{check(!c&&cmd.playerApproved===true&&s.characterDraft&&cmd.input,"finalization requires player-approved draft");const d=characterDraft(cmd.input);check(JSON.stringify(d)===JSON.stringify(s.characterDraft),"input differs from saved draft");if(s.chatCharacter)check(s.chatCharacter.step==="review"&&JSON.stringify(s.chatCharacter.input)===JSON.stringify(cmd.input)&&JSON.stringify(s.chatCharacter.choices)===JSON.stringify(cmd.choices),"finalize the exact reviewed chat character");
    const b=starterBuild(cmd.input,cmd.choices);const pc=Object.values(s.actors).find(x=>x.control==="player");check(!pc.characterFinalized&&pc.xp===0&&pc.level===1,"cannot replace an established character");Object.assign(pc,b,{characterFinalized:true});s.characterDraft=null;if(s.chatCharacter){delete s.chatCharacter;s.chatCharacterFinished=true;}details.character=pc.name;details.manualFeatures=b.manualFeatures;break}
   case "draftCharacter":{
    check(!c&&cmd.playerApproved===true,"draft requires explicit player choices outside combat");check(cmd.input?.class!=="artificer"||(s.rules??policy.defaultProfile()).enabled.includes("efoa"),"Artificer source disabled");s.characterDraft=characterDraft(cmd.input,s.rules??policy.defaultProfile());details.draft=s.characterDraft;break
   }
   case "relationship":{
    check(a&&s.actors[cmd.target]&&cmd.target!==a.id&&typeof cmd.reason==="string"&&cmd.reason.trim()&&int(cmd.delta,-5,5),"invalid relationship");
    const old=a.relationships[cmd.target]??{trust:0,history:[]};check(typeof old.trust==="number"&&Array.isArray(old.history),"invalid prior relationship");
    const trust=Math.min(100,Math.max(-100,old.trust+cmd.delta));a.relationships[cmd.target]={trust,history:[...old.history,{revision:s.revision+1,delta:trust-old.trust,reason:cmd.reason}]};details.trust=trust;break
   }
   case "sessionCheckpoint":{
    check(!c&&cmd.playerApproved===true,"finish combat before recording a player-approved session checkpoint");
    check(words(cmd.summary,1000)&&words(cmd.nextStep,500),"enter a session summary and next step");
    const start=s.events.findLastIndex(event=>event.command?.type==="sessionCheckpoint")+1;
    const encounter=s.events.slice(start).findLast(event=>event.command?.type==="endCombat");
    details.checkpoint={revision:s.revision+1,mapId:s.activeMap??null,summary:cmd.summary.trim(),nextStep:cmd.nextStep.trim(),encounter:encounter?(encounter.details?.outcome??(!encounter.command?.dmReason&&encounter.details?.reason==="enemies defeated"?"victory":"ended")):null};
    break
   }
   case "journal":{check(typeof cmd.summary==="string"&&Array.isArray(cmd.present)&&cmd.present.every(id=>s.actors[id]),"invalid scene");s.scene={summary:cmd.summary,present:cmd.present};break}
   case "knowledge":{check(a&&typeof cmd.fact==="string"&&typeof cmd.source==="string","knowledge needs source");a.known.push({fact:cmd.fact,source:cmd.source,revision:s.revision+1});break}
   case "quest":{const q=s.quests[cmd.quest];check(q&&int(cmd.progress,0,q.target)&&["active","completed","failed"].includes(cmd.status),"invalid quest update");q.progress=cmd.progress;q.status=cmd.status;break}
   case "chatLoot":{
    const q=chatLootReady(s,cmd);addChatGold(a,q.gold);
    for(const item of q.items){const old=a.inventory.find(x=>x.id===item.id);if(old)old.qty=item.totalQuantity;else a.inventory.push({id:item.id,qty:item.quantity});}
    Object.assign(details,q);break;
   }
   case "chatProgress":{const q=chatProgressReady(s,cmd);
    if(cmd.mode==="configure")s.config={...s.config,progression:cmd.progression};
    else if(cmd.mode==="xp")awardXP(s,a.id,cmd.amount,cmd.awardId,cmd.reason);
    else{const pr=progress(s);pr.pendingLevels[a.id]=q.pendingLevel;pr.milestones.push({id:cmd.awardId,reason:cmd.reason,recipients:[a.id],revision:s.revision+1});}
    Object.assign(details,q);break;
   }
   case "magicalCunning":{const q=magicalCunningReady(s,cmd);a.resources.pactMagic=q.pactMagic;a.resources.magicalCunning=q.magicalCunning;const next=s.clock.minute+1;s.clock.day+=Math.floor(next/1440);s.clock.minute=next%1440;Object.assign(details,q);break;}
   case "chatLevel":{const q=chatLevelReady(s,cmd);a.level=q.level;if(a.classes)a.classes[0].level=q.level;
    a.hp=q.hp;a.maxHp=q.maxHp;a.hitDice=q.hitDice;if(q.subclass==="champion"){a.champion=true;if(a.classes)a.classes[0].subclass="champion";}if(q.actionSurge)a.resources.actionSurge=q.actionSurge;else{a.resources.pactMagic=q.pactMagic;a.resources.magicalCunning=q.magicalCunning;a.characterPlan.pactSlots=2;a.characterPlan.warlockLevelTwo={invocations:q.invocations,preparedSpell:q.preparedSpell};a.characterPlan.casting.prepared.push(q.preparedSpell);}
    a.manualFeatures=[...(a.manualFeatures??[]),...q.manualFeatures];if(a.characterPlan){a.characterPlan.features.push(...(q.subclass?["improved-critical","remarkable-athlete"]:q.actionSurge?["action-surge","tactical-mind"]:["magical-cunning",...q.invocations]));a.characterPlan.manual.push(...q.manualFeatures);}
    if(q.pendingLevel===null)delete s.progress.pendingLevels[a.id];Object.assign(details,q);break;
   }
   case "reward":{check(a&&int(cmd.xp??0,0,100000)&&int(cmd.gold??0,0,100000)&&words(cmd.reason),"invalid reward");if(cmd.xp){check(!a.pet,"pets advance through owner or reviewed upgrades");if(s.config){details.recipients=awardXP(s,a.id,cmd.xp,cmd.awardId,cmd.reason)}else a.xp+=cmd.xp;}a.gold+=cmd.gold??0;break}
   case "attachAdventure":{check(!c&&!s.adventure&&cmd.dmApproved===true&&cmd.playerApproved===true,"adventure attachment requires approval and a fresh module");const pack=adventureSpec(copy(cmd.pack));if(pack.kind==="published")check(cmd.authorizedSource===true,"authorized adventure source required");s.adventure={pack,current:pack.entry,visited:[pack.entry],reviews:[],adaptations:[],discoveries:[]};details.title=pack.title;break}
   case "reviewAdventureNode":{check(!c&&s.adventure&&cmd.dmApproved===true&&words(cmd.reason,2000),"DM source review required outside combat");const a=s.adventure,n=a.pack.nodes.find(x=>x.id===a.current);check(cmd.locator===n.locator,"review must reference the current source section");if(a.pack.kind==="published")check(cmd.sourceInspected===true,"source must be inspected, not inferred");a.reviews.push({node:n.id,locator:n.locator,reason:cmd.reason,status:a.pack.kind==="published"?"source-reviewed":"original-authored"});details.ready=true;break}
   case "advanceAdventure":{check(!c&&s.adventure&&cmd.dmApproved===true&&cmd.playerApproved===true&&adventureGate(s).ready,"review current scene before advancing");const a=s.adventure,n=a.pack.nodes.find(x=>x.id===a.current);check(n.links.includes(cmd.node),"unregistered adventure transition");a.current=cmd.node;if(!a.visited.includes(cmd.node))a.visited.push(cmd.node);a.reviews=a.reviews.filter(r=>r.node!==cmd.node);details.sourceReviewRequired=true;break}
   case "adventureDiscovery":{check(s.adventure&&cmd.dmApproved===true&&adventureGate(s).ready&&key(cmd.discoveryId)&&words(cmd.text,2000)&&!s.adventure.discoveries.some(x=>x.id===cmd.discoveryId),"invalid or unreviewed discovery");s.adventure.discoveries.push({id:cmd.discoveryId,node:s.adventure.current,text:cmd.text});details.discovery=cmd.discoveryId;break}
   case "adventureAdaptation":{check(s.adventure&&cmd.dmApproved===true&&adventureGate(s).ready&&["rules","difficulty","table-preference","player-consequence"].includes(cmd.kind)&&words(cmd.change,2000)&&words(cmd.reason,2000),"invalid adaptation");if(["difficulty","table-preference"].includes(cmd.kind))check(cmd.playerApproved===true,"table adaptation requires player approval");const a=s.adventure,n=a.pack.nodes.find(x=>x.id===a.current);a.adaptations.push({node:n.id,locator:n.locator,kind:cmd.kind,change:cmd.change,reason:cmd.reason});details.logged=true;break}
   case "configure":{check(!c&&cmd.playerApproved===true,"configuration changes require approval outside combat");const cfg=validateConfig(copy(cmd.config));s.config=cfg;details.config=copy(cfg);break}
   case "milestone":{check(!c&&settings(s).progression==="milestone"&&key(cmd.milestoneId)&&words(cmd.reason)&&cmd.dmApproved===true,"invalid milestone");const pr=progress(s);check(!pr.milestones.some(m=>m.id===cmd.milestoneId),"duplicate milestone");const eligible=participants(s),ids=cmd.recipients??eligible.map(a=>a.id);check(Array.isArray(ids)&&ids.length&&new Set(ids).size===ids.length&&ids.every(id=>eligible.some(a=>a.id===id)),"invalid milestone recipients");for(const id of ids){const p=entity(s,id);pr.pendingLevels[id]=Math.min(20,Math.max(p.level,pr.pendingLevels[id]??0)+1)}pr.milestones.push({id:cmd.milestoneId,reason:cmd.reason,recipients:ids,revision:s.revision+1});details.pendingLevels=copy(pr.pendingLevels);break}
   case "spawnEncounter":{check(!c&&s.maps&&cmd.dmApproved===true&&Array.isArray(cmd.enemies)&&cmd.enemies.length>=1&&cmd.enemies.length<=20,"invalid encounter spawn");const ids=[];for(const enemy of cmd.enemies){if(enemy.ruleRef)reviewedReference(s.rules??policy.defaultProfile(),enemy.ruleRef,"monster:"+optionSlug(enemy.name));if(enemy.catalogueRef)check(enemy.catalogueRef.source==="srd-5.2.1"&&policy.replacement(enemy.catalogueRef.id).catalogueId===enemy.catalogueRef.id,"invalid revised monster catalogue reference");check(key(enemy.id)&&!Object.hasOwn(s.actors,enemy.id)&&words(enemy.name,100)&&point(s,enemy.pos)&&!blocked(s,enemy.pos)&&!occupied(s,enemy.pos,enemy.id)&&int(enemy.hp,1,10000)&&int(enemy.ac,1,40)&&int(enemy.speed,0,120)&&int(enemy.level??1,1,20)&&enemy.ability&&["str","dex","con","int","wis","cha"].every(k=>int(enemy.ability[k],-10,20))&&enemy.attack&&words(enemy.attack.name,100)&&int(enemy.attack.bonus,-10,25)&&int(enemy.attack.dice,1,20)&&int(enemy.attack.sides,2,20)&&int(enemy.attack.mod,-10,25)&&int(enemy.attack.range,5,300)&&words(enemy.attack.type,40),"invalid enemy stat block");s.actors[enemy.id]=actor(enemy.id,enemy.name,"enemy",enemy.pos.x,enemy.pos.y,{mapId:s.activeMap,hp:enemy.hp,maxHp:enemy.hp,ac:enemy.ac,speed:enemy.speed,level:enemy.level??1,ability:copy(enemy.ability),attack:copy(enemy.attack),...(enemy.resistances?{resistances:copy(enemy.resistances)}:{}),...(enemy.immunities?{immunities:copy(enemy.immunities)}:{}),...(enemy.vulnerabilities?{vulnerabilities:copy(enemy.vulnerabilities)}:{}),...(enemy.conditionImmunities?{conditionImmunities:copy(enemy.conditionImmunities)}:{}),...(enemy.attackOptions?{attackOptions:copy(enemy.attackOptions)}:{}),...(enemy.saveModifiers?{saveModifiers:copy(enemy.saveModifiers)}:{}),...(enemy.initiativeModifier!==undefined?{initiativeModifier:enemy.initiativeModifier}:{}),...(enemy.catalogueRef?{catalogueRef:copy(enemy.catalogueRef)}:{}),...(enemy.ruleRef?{ruleRefs:[referenceSpec(enemy.ruleRef)]}:{})});ids.push(enemy.id)}details.spawned=ids;break}
   case "registerMap":{check(!c&&s.maps&&cmd.dmApproved===true,"map registration requires a mapped campaign");const m=mapSpec(cmd.map.assets?compileAssets(cmd.map):copy(cmd.map));check(!Object.hasOwn(s.maps,m.id)&&m.links.every(l=>l.to===m.id||Object.hasOwn(s.maps,l.to)),"duplicate map or unknown link");s.maps[m.id]=m;break}
   case "linkMaps":{check(!c&&s.maps&&cmd.dmApproved===true&&Object.hasOwn(s.maps,cmd.from)&&Object.hasOwn(s.maps,cmd.to)&&cmd.from!==cmd.to&&words(cmd.label,100)&&typeof cmd.hidden==="boolean","invalid map link");const a=s.maps[cmd.from];check(!a.links.some(l=>l.to===cmd.to),"duplicate link");a.links.push({to:cmd.to,label:cmd.label,hidden:cmd.hidden});break}
   case "enterMap":{check(!c&&s.maps&&Object.hasOwn(s.maps,cmd.mapId)&&cmd.playerApproved===true&&int(cmd.minutes,0,10080),"invalid map entry");const m=s.maps[cmd.mapId],old=currentMap(s);check(m.scaleFeet===5&&(m.id===old.id||old.links.some(l=>l.to===m.id&&!l.hidden)),"map must be connected and local");const pc=Object.values(s.actors).find(a=>a.control==="player");check(cmd.positions&&Object.hasOwn(cmd.positions,pc.id)&&Object.keys(cmd.positions).every(id=>Object.hasOwn(s.actors,id)&&onMap(s,s.actors[id])&&s.actors[id].control!=="enemy"),"invalid travelling party");s.activeMap=m.id;s.map={width:m.width,height:m.height,walls:copy(m.walls),difficult:copy(m.difficult)};for(const [id,pos] of Object.entries(cmd.positions)){const a=entity(s,id);a.mapId=m.id;a.pos=copy(pos);if(!m.discovered.some(p=>cellKey(p)===cellKey(pos)))m.discovered.push(copy(pos))}s.location=m.name;const minutes=s.clock.minute+cmd.minutes;s.clock.day+=Math.floor(minutes/1440);s.clock.minute=minutes%1440;s.scene={present:Object.keys(cmd.positions),summary:"Arrived at "+m.name};s.world.locations[m.name]={visited:true};break}
   case "revealMap":{check(s.maps&&cmd.dmApproved===true&&Array.isArray(cmd.cells)&&cmd.cells.length<=14400,"invalid discovery");const m=currentMap(s);for(const pos of cmd.cells){check(int(pos.x,0,m.width-1)&&int(pos.y,0,m.height-1),"invalid discovery cell");if(!m.discovered.some(p=>cellKey(p)===cellKey(pos)))m.discovered.push(copy(pos))}break}
   case "revealFeature":{check(s.maps&&cmd.dmApproved===true,"invalid feature reveal");const f=currentMap(s).features.find(f=>f.id===cmd.feature);check(f&&currentMap(s).discovered.some(p=>cellKey(p)===cellKey(f)),"feature location not discovered");f.hidden=false;break}
   case "npcProfile":{check(cmd.dmApproved===true&&key(cmd.npcId)&&words(cmd.name,100)&&cmd.npcId!=="pc","invalid NPC profile");profileSpec(cmd.profile);s.world.npcs??={};const prev=s.world.npcs[cmd.npcId];check(!prev||words(cmd.reason),"personality change requires reason");const target=s.actors[cmd.npcId];check(!target||target.control!=="player","player personality is theirs");s.world.npcs[cmd.npcId]={name:cmd.name,profile:copy(cmd.profile),history:[...(prev?.history??[]),{revision:s.revision+1,reason:cmd.reason??"introduced",previous:prev?.profile??null}]};if(target)target.profile=copy(cmd.profile);break}
   case "conflict":{check(cmd.dmApproved===true&&key(cmd.conflictId)&&Array.isArray(cmd.parties)&&cmd.parties.length>=2&&new Set(cmd.parties).size===cmd.parties.length&&cmd.parties.every(id=>Object.hasOwn(s.actors,id)||Object.hasOwn(s.world.npcs??{},id))&&words(cmd.cause)&&words(cmd.consequence)&&["latent","active","resolved","escalated"].includes(cmd.status),"invalid conflict");s.world.conflicts??={};const prev=s.world.conflicts[cmd.conflictId];if(prev)check(JSON.stringify(prev.parties)===JSON.stringify(cmd.parties),"conflict identity changed");s.world.conflicts[cmd.conflictId]={parties:copy(cmd.parties),cause:prev?.cause??cmd.cause,status:cmd.status,history:[...(prev?.history??[]),{revision:s.revision+1,consequence:cmd.consequence,status:cmd.status}]};break}
   case "ruling":{check(cmd.dmApproved===true&&words(cmd.intent)&&words(cmd.reason)&&["raw","allow","conditional","deny"].includes(cmd.decision)&&words(cmd.ruleReference,500),"invalid DM ruling");check(cmd.decision!=="conditional"||words(cmd.conditions),"conditional ruling requires conditions");check(settings(s).rulings!=="strict"||["raw","deny"].includes(cmd.decision)||cmd.playerApproved===true,"strict campaign exception needs approval");const effect=cmd.reviewedEffect;if(effect!==undefined){
    check(!c&&cmd.decision==="allow"&&cmd.playerApproved===true&&effect?.type==="petUpgrade"&&
     Object.hasOwn(s.actors,effect.actor)&&s.actors[effect.actor].pet?.owner===Object.values(s.actors).find(x=>x.control==="player")?.id&&
     words(effect.name,100)&&words(effect.description,800),"reviewed upgrade proposal requires the player’s owned companion and explicit approval");
   }s.world.rulings??=[];s.world.rulings.push({id:cmd.id,revision:s.revision+1,intent:cmd.intent,decision:cmd.decision,reason:cmd.reason,ruleReference:cmd.ruleReference,conditions:cmd.conditions??null,...(effect?{reviewedEffect:copy(effect)}:{})});details.rulingId=cmd.id;details.decision=cmd.decision;break}
   default:fail("unsupported command: "+cmd.type);
  }
  for(const a of Object.values(s.actors))if(a.mageArmor&&s.clock.day*1440+s.clock.minute>=a.mageArmor.expiresMinute){a.ac=a.mageArmor.baseAc;delete a.mageArmor}
  for(const a of Object.values(s.actors))if(a.minorIllusion&&(s.clock.day*1440+s.clock.minute>=a.minorIllusion.expiresMinute||a.minorIllusion.mapId===undefined&&s.activeMap!==input.activeMap))delete a.minorIllusion;
  updateHiding(s,cmd,details);
  for(const t of Object.values(input.actors))if(t.hiding&&!s.actors[t.id].hiding&&!details.hideEnded?.some(x=>x.actor===t.id))(details.hideEnded??=[]).push({actor:t.id,reason:"exposed"});
  updateVision(s);s.revision++;s.events.push({revision:s.revision,id:cmd.id,command:copy(cmd),details});return {state:validate(s),details};
 }
 function hud(s){validate(s);const map=mapProjection(s);return {revision:s.revision,campaign:s.campaign??null,adventure:adventurePublic(s),config:settings(s),progress:s.progress?{pendingLevels:copy(s.progress.pendingLevels),milestoneCount:s.progress.milestones.length,awardCount:s.progress.awards.length}:null,clock:s.clock,location:s.location,scene:s.scene,sessionCheckpoint:copy(s.events.findLast(e=>e.command?.type==="sessionCheckpoint")?.details?.checkpoint??null),combat:s.combat,characterDraft:s.characterDraft??null,party:Object.values(s.actors).filter(a=>a.control!=="enemy").map(({known,relationships,personality,profile,hiding,...publicActor})=>({...publicActor,...(hiding?{hidden:true}:{})})),enemies:Object.values(s.actors).filter(a=>a.control==="enemy"&&s.combat?.order.includes(a.id)&&(!s.maps||map.tokens.some(t=>t.id===a.id))).map(a=>({id:a.id,name:a.name,pos:a.pos,defeated:a.death.dead,wounded:a.hp<a.maxHp,...(settings(s).enemyHP==="exact"?{hp:a.hp,maxHp:a.maxHp,ac:a.ac}:{})})),map,quests:s.quests}}
 function propose(s,id){
  validate(s);const a=entity(s,id),c=s.combat;check(c&&!playerControlled(a),"NPC turns only");
  const command=(type,extra={})=>({type,actor:id,id:"npc-"+s.revision+"-"+id,expectedRevision:s.revision,...extra});
  if(c.pending){check(c.pending.reactors[0]===id,"not current reaction");return command("opportunity",{choice:"attack"})}check(c.order[c.index]===id,"not current turn");
  if(!capable(a))return command("endTurn");if(has(a,"prone")&&speed(a)>0&&c.economy.move>=Math.floor(speed(a)/2))return command("stand");if(a.class==="fighter"&&a.resources?.secondWind?.current>0&&a.hp/a.maxHp<0.5&&c.economy.bonus)return command("secondWind");
  const foes=Object.values(s.actors).filter(t=>t.hp>0&&!t.hiding&&c.order.includes(t.id)&&(a.control==="enemy"?t.control!=="enemy":t.control==="enemy")).sort((x,y)=>distance(a.pos,x.pos)-distance(a.pos,y.pos)||x.id.localeCompare(y.id));
  const allies=Object.values(s.actors).filter(t=>t.control!=="enemy"&&!t.death.dead&&c.order.includes(t.id)).sort((x,y)=>x.hp/x.maxHp-y.hp/y.maxHp);
  const wounded=allies.find(t=>t.hp/t.maxHp<0.5&&distance(a.pos,t.pos)<=60&&sight(s,a.pos,t.pos));
  if(a.control==="companion"&&wounded&&c.economy.bonus&&!c.economy.slotSpent&&a.slots[1]>0&&a.spells.includes("healing-word"))return command("cast",{spell:"healing-word",target:wounded.id});
  const t=foes[0];if(!t)return command("endTurn");
  if(c.economy.action&&sight(s,a.pos,t.pos)&&!coverBetween(s,a.pos,t.pos).total){
   if(a.spells.includes("magic-missile")&&a.slots[1]>0&&!c.economy.slotSpent&&distance3(s,a.pos,t.pos)<=120)return command("cast",{spell:"magic-missile",targets:[t.id,t.id,t.id]});
   if(a.spells.includes("fire-bolt")&&distance3(s,a.pos,t.pos)<=120)return command("cast",{spell:"fire-bolt",target:t.id});
   if(a.control==="enemy"&&s.combat.playerConcentrationSaves===true&&a.level<5&&a.spells.includes("eldritch-blast")&&distance3(s,a.pos,t.pos)<=120)return command("cast",{spell:"eldritch-blast",target:t.id});
   const d=distance3(s,a.pos,t.pos),choice=optionsFor(a).filter(x=>d<=(x.longRange??x.range)).sort((x,y)=>(d>x.range)-(d>y.range)||(x.melee===false)-(y.melee===false))[0];if(choice)return command("attack",{target:t.id,...(choice.id?{attackId:choice.id}:{})});
  }
  if(c.economy.action&&c.economy.move>=5&&speed(a)>0){
   const candidates=[];for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){if(!dx&&!dy)continue;const p={x:a.pos.x+dx,y:a.pos.y+dy};if(!point(s,p)||blocked(s,p)||occupied(s,p,a.id))continue;if(dx&&dy&&(blocked(s,{x:p.x,y:a.pos.y})||blocked(s,{x:a.pos.x,y:p.y})))continue;let cost;try{cost=stepCost(s,a,p)}catch{continue}if(cost<=c.economy.move&&distance(p,t.pos)<distance(a.pos,t.pos))candidates.push(p)}
   candidates.sort((x,y)=>distance(x,t.pos)-distance(y,t.pos));if(candidates.length)return command("move",{path:[candidates[0]]});
  }
  return command("endTurn");
 }
 return {demo,validate,resolve,dodgeActive,activeAttackHelp,helpAttackReady,influenceReady,guidedSkillRequest,chatLootReady,chatProgressReady,chatLevelReady,warlockLevelOptions,magicalCunningReady,athleteMoveBudget,explorationWaitReady,athleteMoveReady,tacticalMindRequest,hasInvocation,surgeAttackReady,chatGearReady,chatTransferReady,administerPotionReady,firstAidRequest,hideRequest,playerWeaponRequest,playerSpellRequest,playerSavingRequest,playerConcentrationRequest,playerDeathSaveRequest,playerHealingWordRequest,playerShortRestRequest,chatLongRestRequest,hud,roll,d20,distance,propose,sourceCatalog,rulePolicy,characterDraft,starterBuild,defaultConfig,validateConfig,newCampaign,mapProjection,renderMap,renderIsometric,planPath,coverBetween,distance3,elevation,assetCatalog,assetCells,compileAssets,homebrewPacks,applyHomebrewPack,artificerOptions,importSpec,ddbReview,importComparison,playerControlled,steelStats,adventureCatalog,adventureSpec,adventureGate,adventurePublic,characterRuleReview};
}
