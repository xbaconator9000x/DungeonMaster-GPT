import { reviewedRogueExpertise, expertiseManualFeatures } from './skill-expertise.mjs';
// Guided setup for the chat campaign, independent of its eventual narrator.
const abilities=['str','dex','con','int','wis','cha'];
const classes=['barbarian','bard','cleric','druid','fighter','monk','paladin','ranger','rogue','sorcerer','warlock','wizard'];
const species=['dragonborn','dwarf','elf','gnome','goliath','halfling','human','orc','tiefling'];
const backgrounds=['acolyte','criminal','sage','soldier'];
const skills=['acrobatics','animal-handling','arcana','athletics','deception','history','insight','intimidation','investigation','medicine','nature','perception','performance','persuasion','religion','sleight-of-hand','stealth','survival'];
const fighterSkills=['acrobatics','animal-handling','history','insight','persuasion','perception','survival'];
const languages=['draconic','dwarvish','elvish','giant','gnomish','goblin','halfling','orc','common-sign-language'];
const gamingSets=['dice-set','dragonchess-set','playing-card-set','three-dragon-ante-set'];
const boostAbilities={acolyte:['int','wis','cha'],criminal:['dex','con','int'],sage:['con','int','wis'],soldier:['str','dex','con']};
const check=(ok,message)=>{if(!ok)throw Error(message)};
const narrow=b=>b?.identity?.class==='fighter'&&b.identity.species==='human'&&b.identity.background==='soldier';
const limits='The playable builder currently supports the level-one Human Soldier Fighter with Defense, Tough, and a longsword and shield. Other listed combinations can be drafted, not played through this builder.';
const cleanRecord=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>keys.includes(k));
export const characterSheetData=(p)=>({name:p.name,class:p.class,...(p.champion?{subclass:'champion'}:{}),species:p.species,background:p.background,level:p.level,xp:p.xp,scores:p.scores,
 hp:p.hp,maxHp:p.maxHp,ac:p.ac,speed:p.speed,proficiency:p.proficiency,skills:p.skills,languages:p.languages,size:p.size,
 saves:p.saveProficiencies,toolProficiencies:p.toolProficiencies,feats:p.feats,
 inventory:p.inventory.map(i=>({id:i.id,quantity:i.qty})),gold:p.gold,copper:Number.isInteger(p.startingCopper)?p.gold*100+p.startingCopper%100:undefined,secondWind:p.resources?.secondWind??null,...(p.resources?.actionSurge?{actionSurge:p.resources.actionSurge}:{}),...(p.resources?.magicInitiateHealingWord?{magicInitiateHealingWord:p.resources.magicInitiateHealingWord}:{}),...(p.resources?.pactMagic?{pactMagic:p.resources.pactMagic}:{}),...(p.resources?.magicalCunning?{magicalCunning:p.resources.magicalCunning}:{}),
 equipment:{armor:p.equipment?.armor??null,shield:p.equipment?.shield===true,weapon:p.equipment?.weapon??null},
 spellSlots:Object.fromEntries(Object.entries(p.maxSlots??{}).filter(([level])=>/^[1-9]$/.test(level)).map(([level,max])=>[level,{remaining:p.slots[level],max}])),
 hitDice:{remaining:p.hitDice,max:p.level,sides:p.hitDie},
 attack:{name:p.attack.name,bonus:p.attack.bonus,dice:p.attack.dice,sides:p.attack.sides,modifier:p.attack.mod,fixedDamage:p.attack.fixedDamage},...(reviewedRogueExpertise(p).length?{expertise:[...reviewedRogueExpertise(p)]}:{}),classPlan:p.characterPlan&&{...p.characterPlan,manual:expertiseManualFeatures(p,p.characterPlan.manual)},manualFeatures:expertiseManualFeatures(p,p.manualFeatures)});

export function nextCharacterStep(state,step,value,draft,build) {
 const current=state.chatCharacter;
 check(current&&!state.combat&&!Object.values(state.actors).some(a=>a.control==='player'&&a.characterFinalized),'This campaign is not in guided character creation.');
 check(value&&typeof value==='object'&&!Array.isArray(value),'Give explicit character choices.');
 if(step==='identity'){
  check(typeof value.name==='string'&&value.name.trim()&&value.name.length<=100,'Give the character a name.');
  check(classes.includes(value.class)&&species.includes(value.species)&&backgrounds.includes(value.background),'That class, species or background is not supported by this guided builder; no substitution was made.');
  check(!Object.hasOwn(value,'subclass'),'A level-one subclass is not reviewed by this builder.');
  return {step:'scores',identity:{name:value.name.trim(),class:value.class,species:value.species,background:value.background}};
 }
 check(current.identity,'Choose name, class, species and background first.');
 if(step==='scores'){
  check(cleanRecord(value.scores,abilities)&&cleanRecord(value.boosts,boostAbilities[current.identity.background]),'Give the six ability scores and legal background boosts.');
  const input={...current.identity,method:value.method,scores:Object.fromEntries(abilities.map(a=>[a,value.scores[a]])),boosts:Object.fromEntries(Object.entries(value.boosts).sort())};
  const checked=draft(input);
  return {...current,step:narrow(current)?'training':'draft-only',input,choices:undefined,review:undefined,draft:checked};
 }
 check(step==='training'&&current.input&&narrow(current),'This combination can be drafted but cannot be finalized in the current builder; keep the draft or choose a supported combination.');
 check(Array.isArray(value.classSkills)&&value.classSkills.length===2&&Array.isArray(value.languages)&&value.languages.length===2,'Choose two fighter skills and two languages.');
 const choices={classSkills:Array.isArray(value.classSkills)?[...value.classSkills]:null,humanSkill:value.humanSkill,size:value.size,
  languages:Array.isArray(value.languages)?[...value.languages]:null,gamingSet:value.gamingSet,
  style:value.style,humanFeat:value.humanFeat,equipment:value.equipment};
 const candidate=build(current.input,choices);
 return {...current,step:'review',choices,review:characterSheetData(candidate)};
}

export function creationProjection(state) {
 const b=state.chatCharacter;if(!b)return null;
 if(b.step==='review')return {step:b.step,sheet:b.review,limits,prompt:'Review this sheet and its manual limits. Finalize only if you approve this exact build.'};
 if(b.step==='draft-only')return {step:b.step,identity:b.identity,scores:b.draft.scores,limits,prompt:'Draft saved, not playable. Keep it for later or explicitly choose a supported identity.'};
 if(b.step==='training')return {step:b.step,identity:b.identity,scores:b.draft.scores,limits,
  options:{classSkills:fighterSkills,humanSkills:skills,languages,gamingSets,sizes:['small','medium'],style:'defense',humanFeat:'tough',equipment:'sword-and-board'},
  prompt:'Choose two distinct Fighter skills, a different Human skill, two standard languages, a gaming set and size. Confirm the supported fixed loadout.'};
 if(b.step==='scores')return {step:b.step,identity:b.identity,limits,options:{methods:['standard','point-buy'],standard:[15,14,13,12,10,8],pointBuyBudget:27,pointBuyCosts:[0,1,2,3,4,5,7,9],boostAbilities:boostAbilities[b.identity.background]},
  prompt:'Assign Strength, Dexterity, Constitution, Intelligence, Wisdom and Charisma. Then choose +2/+1 or +1/+1/+1 within the background abilities.'};
 return {step:'identity',limits,options:{classes,species,backgrounds},prompt:'What name, class, species and background do you want? Tell the DM which choices you’d like help with.'};
}

export function finalSheet(state) {
 const p=Object.values(state.actors).find(x=>x.control==='player');
 return state.chatCharacterFinished&&p.characterFinalized?characterSheetData(p):null;
}
