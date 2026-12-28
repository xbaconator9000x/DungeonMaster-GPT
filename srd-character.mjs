// Full guided level-one creation path. Data tables are facts, not automatic class-effect code.
import { classes } from './data/creation/classes.mjs';
import { species as srdSpecies, backgrounds as srdBackgrounds, feats, musicalInstruments, artisanTools, originTools } from './data/creation/origins.mjs';
import { playtestSpecies, playtestBackgrounds } from './data/creation/playtest-origins.mjs';
const species={...srdSpecies,...playtestSpecies};
const backgrounds={...srdBackgrounds,...playtestBackgrounds};
import { characterSheetData } from './chat-character.mjs';
import { originEquipment } from './data/creation/origin-equipment.mjs';
import { equipment, levelOneSpells } from './data/creation/catalogue.mjs';

const ABIL=['str','dex','con','int','wis','cha'];
const COST=[0,1,2,3,4,5,7,9];
const LANG=['common-sign-language','draconic','dwarvish','elvish','giant','gnomish','goblin','halfling','orc'];
const ALL_SKILLS=['acrobatics','animal-handling','arcana','athletics','deception','history','insight','intimidation','investigation','medicine','nature','perception','performance','persuasion','religion','sleight-of-hand','stealth','survival'];
const extra=[
 {id:'spellbook',name:'Spellbook',copper:5000,type:'gear'},
 {id:'arcane-focus-crystal',name:'Arcane Focus: Crystal',copper:1000,type:'gear'},
 {id:'arcane-focus-orb',name:'Arcane Focus: Orb',copper:2000,type:'gear'},
 {id:'druidic-focus-mistletoe',name:'Druidic Focus: Mistletoe',copper:100,type:'gear'},
 ...['arcane','druidic'].map(f=>({...equipment.find(x=>x.id==='quarterstaff'),id:f+'-focus-quarterstaff',name:'Focus Quarterstaff',copper:5000})),
 ...['amulet','emblem','reliquary'].map(f=>({id:'holy-symbol-'+f,name:'Holy Symbol: '+f,copper:500,type:'gear'}))
];
const priced=[...equipment,...originEquipment,...extra];
const GEAR=new Map(priced.map(e=>[e.id,e]));
const gearId=id=>id==='arrow'?'arrows':id;
const SPELL=new Map(levelOneSpells.map(e=>[e.id,e]));
const valid=(ok,m)=>{if(!ok)throw Error(m)};
const own=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const words=(s,max=100)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const slug=s=>String(s).toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const uniq=(arr,n)=>Array.isArray(arr)&&arr.length===n&&new Set(arr).size===n&&arr.every(x=>typeof x==='string');
const amount=(v,max=10000)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const clone=v=>JSON.parse(JSON.stringify(v));
const unique=xs=>[...new Set(xs)];
function choose(list,count,options,label) {
 valid(uniq(list,count)&&list.every(x=>options.includes(x)),'Choose exactly '+count+' distinct allowed '+label+'.');
 return [...list];
}
const phaseOrder=['identity','scores','training','gear','spells','review'];

function inputs(state) {
 const g=state.srdCreation;
 valid(g&&own(classes,g.identity?.class)&&own(species,g.identity?.species)&&own(backgrounds,g.identity?.background),'Choose an SRD class, species and background first.');
 return {g,c:classes[g.identity.class],s:species[g.identity.species],b:backgrounds[g.identity.background]};
}
const classEffects=(c,picks)=>Object.entries(picks??{}).map(([key,id])=>c.choiceEffects?.[key]?.[id]).filter(Boolean);
function poolFor(rule,c,pickedSkills,picked,bookList=null) {
 const effects=classEffects(c,picked);
 if(rule.spellListFrom)return levelOneSpells.filter(s=>s.level===rule.spellLevel&&s.classes.includes(bookList??picked[rule.spellListFrom])).map(s=>s.id);
 if(rule.options)return rule.options;
 switch(rule.pool){
  case 'proficient-skills':return pickedSkills;
  case 'languages':return LANG;
  case 'musical-instruments':return musicalInstruments;
  case 'artisan-or-musical':return [...artisanTools,...musicalInstruments];
  case 'holy-symbols':return ['holy-symbol-amulet','holy-symbol-emblem','holy-symbol-reliquary'];
  case 'simple-or-martial-melee':return equipment.filter(w=>w.type==='weapon'&&!w.ranged).map(w=>w.id);
  case 'proficient-weapons':return equipment.filter(w=>w.type==='weapon'&&equipAllowed(w,c,{additionalWeapons:effects.flatMap(x=>x.weapons??[])})).map(w=>w.id);
  default:throw Error('This published feature choice needs review: '+rule.pool);
 }
}
function selections(defs,provided,context,{fixed={},forGear=false}={}) {
 valid(provided&&typeof provided==='object'&&!Array.isArray(provided),'Provide the visible feature choices.');
 const output={...fixed},active=Object.fromEntries(Object.entries(defs??{}).filter(([,r])=>forGear===!!r.when?.equipmentPackage));
 valid(Object.keys(provided).every(k=>own(active,k)&&!own(fixed,k)),'Unrecognised or fixed feature choice.');
 for(const [key,rule] of Object.entries(active)){
  if(own(fixed,key))continue;
  const count=rule.count??1;
  const choices=poolFor(rule,context.class,context.skills,{...provided,...output});
  const selection=choose(count===1?[provided[key]]:provided[key],count,choices,key);
  output[key]=count===1?selection[0]:selection;
 }
 return output;
}
function spellOptions(c,g) {
 if(!c.casting)return null;
 const caster=g.identity.class;
 const cantrips=levelOneSpells.filter(s=>s.level===0&&s.classes.includes(caster));
 const rankOne=levelOneSpells.filter(s=>s.level===1&&s.classes.includes(caster));
 const shape=s=>({id:s.id,name:s.name,automated:s.automated&&(c.casting.pact!==true||s.level===0)});
 return {ability:c.casting.ability,cantripCount:(c.casting.cantrips??0)+classEffects(c,g.training?.features?.class).reduce((n,x)=>n+(x.extraClassCantrips??0),0),preparedCount:c.casting.prepared??0,bookCount:c.casting.known??0,pact:c.casting.pact===true,cantrips:cantrips.map(shape),rankOne:rankOne.map(shape)};
}
function equipAllowed(item, c, training) {
 if(item.type==='armor'){
  const proficiency=[...(c.armor??[]),...(training.additionalArmor??[])];
  return proficiency.includes(item.group);
 }
 if(item.type!=='weapon')return true;
 const trained=[...(c.weapons??[]),...(training.additionalWeapons??[])];
 return trained.includes(item.id)||trained.includes(item.group)||(item.group==='martial'&&(item.finesse||item.light)&&trained.includes('martial-finesse-light'))||
  (item.group==='martial'&&!item.ranged&&item.light&&(trained.includes('martial-light-melee')||trained.includes('martial-light')));
}
function equipmentPlan(raw,c,b,training,privateOrigin=false) {
 const p=c.packages??{},q=b.packages??{};
 const stock={},equipmentNames={};
 let copper=0;
 const add=(sourceId,n,authored=false)=>{
  const id=gearId(sourceId);
  valid(words(id,100)&&amount(n,999)&&n>0,'Invalid gear quantity.');
  valid(authored||GEAR.has(id)&&GEAR.get(id).copper!==null,'That item cannot be purchased from the reviewed price table.');
  stock[id]=(stock[id]??0)+n*(authored?1:GEAR.get(id).bundleSize??1);
  equipmentNames[id]=GEAR.get(id)?.name??id.replaceAll('-',' ');
 };
 for(const [kind,profile,choice,packages] of [['class',c,raw.classPackage,p],['background',b,raw.backgroundPackage,q]]){
  if(choice==='cash'){
   valid(amount(profile.gold,1000),'This '+kind+' does not offer starting cash.');
   copper+=100*profile.gold;
  }else{
   valid(own(packages,choice),'Choose a legal '+kind+' starting equipment option.');
   const offer=packages[choice];
   copper+=100*(offer.gold??0);
   for(const [id,n] of Object.entries(offer.items??{}))add(id,n,true);
   if(kind==='class'&&offer.choiceItem){
    const k=offer.choiceItem,r=c.choices[k],fromTraining=training.features.class[k];
    if(r.when?.equipmentPackage){
     const choices=selections({[k]:r},raw.packageChoices??{},{class:c,skills:training.skills},{forGear:true});
     add(choices[k],1,true);
    }else{
     valid(fromTraining,'Make the required class instrument or tool choice first.');
     for(const item of Array.isArray(fromTraining)?fromTraining:[fromTraining])add(item,1,true);
    }
   }
   if(kind==='background'&&b.packageItemFrom?.[choice])add(training.features.background[b.packageItemFrom[choice]],1,true);
  }
 }
 const purchases=raw.purchases??[];
 valid(Array.isArray(purchases)&&purchases.length<=30&&new Set(purchases.map(x=>x.id)).size===purchases.length,'Use up to 30 distinct purchase rows.');
 let subtotal=0;
 for(const {id,qty} of purchases){add(id,qty);subtotal+=GEAR.get(gearId(id)).copper*qty;}
 let offer;
 if(raw.reviewedOffer!==undefined){
  const q=raw.reviewedOffer;
  valid(privateOrigin&&q?.dmApproved===true&&words(q.merchant,100)&&words(q.reason,200)&&Array.isArray(q.items)&&q.items.length>0&&q.items.length<=purchases.length&&new Set(q.items.map(x=>x.id)).size===q.items.length&&q.items.every(x=>words(x.id,100)&&amount(x.qty,999)&&x.qty>0&&purchases.some(y=>y.id===x.id&&y.qty===x.qty)),'A negotiated offer needs an approved exact private cart.');
  const quotedSubtotal=q.items.reduce((n,x)=>n+GEAR.get(gearId(x.id)).copper*x.qty,0);
  valid(q.subtotalCopper===quotedSubtotal&&amount(q.totalCopper,quotedSubtotal)&&q.totalCopper>=Math.ceil(quotedSubtotal*0.75),'Negotiated price must match the catalogue and be within this reviewed discount limit.');
  offer={merchant:q.merchant,reason:q.reason,subtotalCopper:quotedSubtotal,totalCopper:q.totalCopper,items:clone(q.items)};
 }
 copper-=subtotal-(offer?offer.subtotalCopper-offer.totalCopper:0);
 valid(copper>=0,'Those purchases exceed your starting budget.');
 for(const [slot,id] of [['armor',raw.armor],['shield',raw.shield],['weapon',raw.weapon]]){
  if(id==null)continue;
  const record=GEAR.get(id);
  valid(stock[id]&&record&&equipAllowed(record,c,training)&&
   (slot==='weapon'?record.type==='weapon':record.type==='armor'&&(slot==='shield')===(record.group==='shield')),
   'Equip a carried and proficient '+slot+'.');
 }
 valid(!raw.shield||!GEAR.get(raw.weapon)?.twoHanded,'A shield cannot share the hand used by a two-handed weapon.');
 return {classPackage:raw.classPackage,backgroundPackage:raw.backgroundPackage,purchases:clone(purchases),inventory:Object.entries(stock).map(([id,quantity])=>({id,name:equipmentNames[id],quantity})),copper,
  armor:raw.armor??null,shield:raw.shield??null,weapon:raw.weapon??null,...(offer?{reviewedOffer:offer}:{})};
}

export function srdStep(state,step,value) {
 const existing=state.srdCreation;
 valid(existing&&!state.combat&&!Object.values(state.actors).some(a=>a.control==='player'&&a.characterFinalized),'This campaign is not creating a character.');
 valid(value&&typeof value==='object'&&!Array.isArray(value),'Give the player’s explicit choices.');
 if(step==='identity'){
  valid(words(value.name)&&own(classes,value.class)&&own(species,value.species)&&own(backgrounds,value.background),'Choose a name and supported SRD class, species and background; no option was substituted.');
  valid(!Object.hasOwn(value,'subclass'),'This level-one builder does not assign a subclass.');
  const identity={name:value.name.trim(),class:value.class,species:value.species,background:value.background};
  if(value.background==='custom-origin'){
   identity.eligibleAbilities=choose(value.eligibleAbilities,3,ABIL,'background ability options');
   valid(own(feats,value.originFeat)&&feats[value.originFeat].category==='origin','Choose an allowed origin feat for the custom background.');identity.originFeat=value.originFeat;
   if(value.originName!==undefined){valid(words(value.originName,100),'Give a short origin title.');identity.originName=value.originName.trim();}
   if(value.appearance!==undefined){valid(words(value.appearance,500),'Give a brief appearance.');identity.appearance=value.appearance.trim();}
  }
  return {step:'scores',identity};
 }
 const {g,c,s,b}=inputs(state);
 if(step==='scores'){
  const scores=value.scores,boosts=value.boosts,allowed=g.identity.eligibleAbilities??b.boosts;
  let rollAudit;
  if(value.method==='rolled-custom'){
   valid(g.identity.background==='custom-origin','This custom roll method is reviewed for the private custom-origin playtest.');
   const rolls=value.rolls,assigned=value.assigned;
   const dice=d=>Array.isArray(d)&&d.length===4&&d.every(n=>Number.isInteger(n)&&n>=1&&n<=6);
   valid(Array.isArray(rolls)&&rolls.length===6&&rolls.every(r=>dice(r.original)&&dice(r.final)&&r.original.every((n,j)=>n===1||n===r.final[j])),'Record six original and final 4d6 rolls; only original 1s may change.');
   const totals=rolls.map(r=>r.final.reduce((a,b)=>a+b,0)-Math.min(...r.final)).sort((a,b)=>a-b);
   valid(assigned&&Object.keys(assigned).length===6&&ABIL.every(a=>Number.isInteger(assigned[a]))&&ABIL.map(a=>assigned[a]).sort((a,b)=>a-b).join()===totals.join(),'Assign each witnessed roll once.');
   valid(scores&&Object.keys(scores).length===6&&ABIL.every(a=>Number.isInteger(scores[a])&&scores[a]>=3&&scores[a]<=20),'All redistributed scores must be integers from 3 to 20.');
   const delta=ABIL.map(a=>scores[a]-assigned[a]);
   valid(delta.reduce((a,b)=>a+b,0)===0&&delta.filter(n=>n>0).reduce((a,b)=>a+b,0)<=2,'Redistribute at most two existing points, without creating points.');
   rollAudit={rolls:clone(rolls),assigned:clone(assigned),redistributed:clone(scores),rule:'4d6-reroll-ones-once-drop-lowest-reallocate-two'};
  }else{
   valid(scores&&Object.keys(scores).length===6&&ABIL.every(a=>Number.isInteger(scores[a])&&scores[a]>=8&&scores[a]<=15),'Assign all six base scores from 8 to 15.');
   const vals=ABIL.map(a=>scores[a]);
   valid(value.method==='standard'?vals.slice().sort((a,b)=>a-b).join()==='8,10,12,13,14,15':
    value.method==='point-buy'&&vals.reduce((p,n)=>p+COST[n-8],0)===27,'Use the standard array or spend exactly 27 point-buy points.');
  }
  valid(boosts&&Object.keys(boosts).every(a=>allowed.includes(a)&&[1,2].includes(boosts[a]))&&Object.values(boosts).reduce((a,b)=>a+b,0)===3,'Choose three legal background boosts, no more than two per score.');
  valid(ABIL.every(a=>scores[a]+(boosts[a]??0)<=20),'The final ability scores cannot exceed 20.');
  return {step:'training',identity:g.identity,scores:Object.fromEntries(ABIL.map(a=>[a,scores[a]+(boosts[a]??0)])),baseScores:clone(scores),boosts:clone(boosts),method:value.method,...(rollAudit?{rollAudit}:{})};
 }
 valid(g.scores,'Choose ability scores and background boosts first.');
 if(step==='training'){
  const custom=g.identity.background==='custom-origin';
  const bgSkills=custom?choose(value.backgroundSkills,2,ALL_SKILLS,'background skills'):b.skills??[];
  const skillOptions=c.skills.options.filter(x=>!bgSkills.includes(x));
  const skills=choose(value.skills,c.skills.count,skillOptions,'class skills');
  const size=value.size;valid(s.sizes.includes(size),'Choose a size allowed for this species.');
  const languages=choose(value.languages,2,LANG,'standard languages');
  const raw=value.features??{};
  valid(Object.keys(raw).every(k=>['class','species','background','feats'].includes(k)),'Use the class, species, background and feat choice groups.');
  const context={class:c,skills:[...bgSkills,...skills]};
  const speciesPicks=selections(s.choices,raw.species??{},context);
  const backgroundPicks=custom?selections({tool:{count:1,options:originTools}},raw.background??{},context):selections(b.choices,raw.background??{},context);
  const skill=speciesPicks.skill;
  if(skill)valid(!context.skills.includes(skill),'Choose a species skill you do not already know.');
  const featChoices=raw.feats??{},backgroundFeat=custom?g.identity.originFeat:b.feat;
  valid(own(feats,backgroundFeat),'Choose the custom origin feat in the identity step.');
  const featIDs=[backgroundFeat,...(speciesPicks.feat?[speciesPicks.feat]:[])];
  valid(Array.isArray(featChoices)||Object.keys(featChoices).every(k=>featIDs.includes(k)),'Unknown origin feat choice.');
  const pickedFeats=[];
  for(const [i,id] of featIDs.entries()){
   const feat=feats[id],fixed=i===0&&!custom?(b.featFixed??{}):{};
   const rawFeat=Array.isArray(featChoices)?featChoices[i]:featChoices[id];
   valid(feat,'That origin feat is not in this SRD.');
   const selected=selections(feat.choices,rawFeat??{},context,{fixed});
   if(id==='skilled')for(const extra of selected.proficiencies){if(ALL_SKILLS.includes(extra)){valid(!context.skills.includes(extra)&&extra!==skill,'Choose an additional Skilled proficiency.');context.skills.push(extra);}}
   valid(!pickedFeats.some(x=>x.id===id&&(!feat.repeatable||feat.distinctBy&&x.selected[feat.distinctBy]===selected[feat.distinctBy])),'The duplicate Origin feat is not allowed.');
   pickedFeats.push({id,selected});
  }
  if(skill)context.skills.push(skill);
  const classPicks=selections(c.choices,raw.class??{},context);
  if(classPicks.extraLanguage)valid(!languages.includes(classPicks.extraLanguage),'Choose a different bonus language.');
  const effects=classEffects(c,classPicks);
  const training={skills:context.skills,languages:['common',...languages],size,features:{species:speciesPicks,background:backgroundPicks,class:classPicks,feats:pickedFeats},
   additionalArmor:unique(effects.flatMap(x=>x.armor??[])),additionalWeapons:unique(effects.flatMap(x=>x.weapons??[]))};
  return {step:'gear',identity:g.identity,scores:g.scores,baseScores:g.baseScores,boosts:g.boosts,method:g.method,training,...(g.rollAudit?{rollAudit:g.rollAudit}:{})};
 }
 valid(g.training,'Choose legal training first.');
 if(step==='gear'){
  const gear=equipmentPlan(value,c,b,g.training,g.identity.background==='custom-origin');
  return {step:c.casting?'spells':'review',identity:g.identity,scores:g.scores,baseScores:g.baseScores,boosts:g.boosts,method:g.method,training:g.training,gear,...(g.rollAudit?{rollAudit:g.rollAudit}:{})};
 }
 valid(step==='spells'&&g.gear&&c.casting,'Choose the equipment first; only spellcasting classes have this step.');
 const spells=spellOptions(c,g);
 const cantrips=choose(value.cantrips??[],spells.cantripCount,spells.cantrips.map(x=>x.id),'cantrips');
 const book=spells.bookCount?choose(value.spellbook,spells.bookCount,spells.rankOne.map(x=>x.id),'spellbook spells'):[];
 const prepared=choose(value.prepared??[],spells.preparedCount,book.length?book:spells.rankOne.map(x=>x.id).filter(x=>!c.casting.alwaysPrepared?.includes(x)),'prepared spells');
 return {...g,step:'review',casting:{cantrips,prepared,spellbook:book}};
}

// Same catalogue arithmetic is used for initial review and later reviewed gear changes.
function gearProfile(classId,scores,mods,s,picks,eq){
 const armor=GEAR.get(eq.armor),weapon=GEAR.get(eq.weapon),pick=picks.class;
 const variants=Object.entries(picks.species).map(([field,value])=>s.variants?.[field]?.[value]).filter(Boolean);
 const defenses=(classId==='barbarian'?mods.con:classId==='monk'?mods.wis:0);
 const baseAc=armor?armor.base+(armor.addsDex?Math.min(mods.dex,armor.dexCap??99):0):10+mods.dex+(!eq.shield||classId==='barbarian'?defenses:0);
 const speed=Math.max(0,(variants.find(v=>v.speed)?.speed??s.speed)-(armor?.strength>scores.str?10:0));
 const attack=weapon?{id:weapon.id,name:weapon.name,bonus:2+(pick.fightingStyle==='archery'&&weapon.ranged?2:0)+(weapon.finesse?Math.max(mods.str,mods.dex):weapon.ranged?mods.dex:mods.str),
  ...(weapon.flat===undefined?{dice:weapon.dice,sides:weapon.sides}:{fixedDamage:weapon.flat}),
  mod:weapon.finesse?Math.max(mods.str,mods.dex):weapon.ranged?mods.dex:mods.str,
  range:weapon.ranged?weapon.range:weapon.reach, ...(weapon.ranged?{longRange:weapon.longRange}:{}), type:weapon.damage,melee:!weapon.ranged}
  :{id:'unarmed',name:'Unarmed Strike',bonus:2+mods.str,fixedDamage:1,mod:mods.str,range:5,type:'bludgeoning',melee:true};
 const masteries=pick.masteries??[];
 if(masteries.includes(weapon?.id)&&weapon.mastery==='sap')attack.mastery='sap';
 return {ac:baseAc+(eq.shield?2:0)+(pick.fightingStyle==='defense'&&armor?1:0),speed,attack};
}
export function reviewedSRDGear(actor,cmd){
 const a=actor,plan=a.characterPlan,picks=plan?.choices,c=classes[a.class],sp=species[a.species],eq=a.equipment;
 valid(a.characterFinalized&&(a.level===1||a.level===3&&a.class==='fighter'&&a.champion===true&&a.resources?.actionSurge?.max===1||a.level===2&&(a.class==='fighter'&&a.resources?.actionSurge?.max===1||a.class==='warlock'&&a.resources?.magicalCunning?.max===1))&&a.proficiency===2&&!a.importSource&&!a.attackOptions&&!a.mageArmor&&['srd-level-one','private-playtest-level-one'].includes(plan?.profile)&&c&&sp&&picks?.class&&picks.species&&eq&&typeof eq.shield==='boolean','Only finalized level-one catalogue profiles without active Mage Armor or imported gear are supported');
 valid(ABIL.every(k=>Number.isInteger(a.scores?.[k])&&a.ability[k]===Math.floor((a.scores[k]-10)/2)),'Ability snapshot differs from reviewed scores');
 const effects=classEffects(c,picks.class),training={additionalArmor:effects.flatMap(x=>x.armor??[]),additionalWeapons:effects.flatMap(x=>x.weapons??[])};
 const owns=id=>a.inventory.some(i=>i.id===id&&i.qty>0&&!i.attuned&&!i.ruleRef);
 function validLoadout(g){
  for(const [slot,id] of [['armor',g.armor],['shield',g.shield?'shield':null],['weapon',g.weapon]]){
   if(id===null||id===undefined)continue;
   const row=GEAR.get(id);
   valid(owns(id)&&row&&equipAllowed(row,c,training)&&(slot==='weapon'?row.type==='weapon':row.type==='armor'&&(slot==='shield')===(row.group==='shield')),'Choose owned and proficient '+slot);
  }
  valid(!g.shield||!GEAR.get(g.weapon)?.twoHanded,'A two-handed weapon cannot share a shield');
 }
 validLoadout(eq);
 const before=gearProfile(a.class,a.scores,a.ability,sp,picks,eq);
 valid(a.ac===before.ac&&a.speed===before.speed&&Object.keys(a.attack).length===Object.keys(before.attack).length&&Object.entries(before.attack).every(([k,v])=>a.attack[k]===v),'Current AC, speed or attack snapshot differs from the reviewed catalogue');
 const next={...eq};
 valid(['armor','shield','weapon'].includes(cmd.slot),'Choose armor, shield or weapon');
 if(cmd.slot==='shield')valid(typeof cmd.value==='boolean','Shield state must be true or false');
 else valid(cmd.value===null||typeof cmd.value==='string','Choose an explicit item or null to remove it');
 valid(next[cmd.slot]!==cmd.value,'Choose a different equipment state');
 next[cmd.slot]=cmd.value;
 validLoadout(next);
 if(cmd.slot==='weapon'&&next.weapon!==null){
  const row=GEAR.get(next.weapon);
  valid(!row.ranged&&!row.ammunition,'Ranged/ammunition weapon changes remain manual');
 }
 return {equipment:next,...gearProfile(a.class,a.scores,a.ability,sp,picks,next)};
}

export function buildSRDCharacter(g) {
 valid(g?.step==='review','No reviewed SRD character is ready.');
 const {c,s,b}=inputs({srdCreation:g});
 const mods=Object.fromEntries(ABIL.map(a=>[a,Math.floor((g.scores[a]-10)/2)]));
 const gear=g.gear,weapon=GEAR.get(gear.weapon);
 const pick=g.training.features.class,origins=g.training.features.species,featIds=unique(g.training.features.feats.map(x=>x.id));
 const variants=Object.entries(origins).map(([field,value])=>s.variants?.[field]?.[value]).filter(Boolean);
 const {ac,speed,attack}=gearProfile(g.identity.class,g.scores,mods,s,g.training.features,{...gear,shield:!!gear.shield});
 const hp=Math.max(1,c.hitDie+mods.con)+(s.maximumHitPointBonusPerLevel??0);
 const plans=g.casting??{cantrips:[],prepared:[],spellbook:[]};
 const implemented=[...plans.cantrips,...plans.prepared].filter(id=>SPELL.get(id)?.automated&&(c.casting?.pact!==true||SPELL.get(id)?.level===0));
 const reviewedHealingWord=g.training.features.feats.some(f=>f.id==='magic-initiate'&&f.selected?.spell==='healing-word'&&f.selected?.spellList==='cleric');
 const slotCount=c.casting?.slots?.[1]??0;
 const slots=slotCount&&!c.casting?.pact?{1:slotCount}:{};
 const training=[...(c.tools??[]),...(b.tools??[]),...(g.training.features.background.tool?[g.training.features.background.tool]:[]),...(Array.isArray(pick.toolProficiencies)?pick.toolProficiencies:pick.toolProficiencies?[pick.toolProficiencies]:[]),...g.training.features.feats.flatMap(x=>(x.selected.proficiencies??[]).filter(id=>!ALL_SKILLS.includes(id)))];
 // This is applied to the reviewed starting AC above, not a manual feature.
 const startingEffects=new Set(['second-wind','spellcasting','barbarian-unarmored-defense',...(g.identity.class==='rogue'?['expertise']:[])]);
 const manual=unique([...(c.manual??[]),...(s.manual??[]),...(b.manual??[]),...featIds.filter(x=>!['tough','alert'].includes(x)).map(id=>id+' effect'),...((c.features??[]).filter(id=>!startingEffects.has(id)).map(id=>id==='pact-magic'?'Pact Magic: reviewed Healing Word slot tracking only; other spell effects manual':id+' effect')),
  ...((featIds.includes('alert'))?['Alert initiative swap is manual']:[]),...(g.training.features.feats.filter(f=>f.id==='magic-initiate').map(f=>f.selected?.spell==='healing-word'&&f.selected?.spellList==='cleric'?'Magic Initiate Healing Word: reviewed level-one combat receipt; other origin casting is manual':'Magic Initiate origin casting is manual')), ...((weapon?.ammunition)?['Track ammunition and weapon handling manually']:[]),
  ...([...plans.cantrips,...plans.prepared].filter(x=>!implemented.includes(x)).map(x=>x+' spell effect')),
  'Unimplemented class, origin and equipment effects require a reviewed DM ruling.']);
 return {name:g.identity.name,class:g.identity.class,species:g.identity.species,background:g.identity.background,classes:[{name:g.identity.class,level:1}],level:1,
  scores:clone(g.scores),ability:mods,proficiency:2,hp,maxHp:hp,ac,
  speed,hitDie:c.hitDie,hitDice:1,size:g.training.size,saveProficiencies:[...c.saves],skills:g.training.skills,languages:unique([...g.training.languages,...(pick.extraLanguage?[pick.extraLanguage]:[]),...(c.languages??[])]),
  featIds,feats:featIds,toolProficiencies:unique(training),attack,inventory:gear.inventory.map(i=>({id:i.id,qty:i.quantity})),
  gold:Math.floor(gear.copper/100),startingCopper:gear.copper,equipment:{armor:gear.armor,shield:!!gear.shield,weapon:gear.weapon},
  resistances:unique([...(s.resistances??[]),...variants.flatMap(v=>v.resistances??[])]),
  spells:implemented,slots,maxSlots:clone(slots),...(c.casting?{spellAbility:c.casting.ability}:{}),
  ...((g.identity.class==='fighter'||reviewedHealingWord||c.casting?.pact===true)?{resources:{...(c.casting?.pact===true?{pactMagic:{current:slotCount,max:slotCount,slotLevel:1}}:{}),...(g.identity.class==='fighter'?{secondWind:{current:2,max:2}}:{}),...(reviewedHealingWord?{magicInitiateHealingWord:{current:1,max:1}}:{})}}:{}),
  ...(featIds.includes('alert')?{initiativeModifier:mods.dex+2}:{}),
  characterPlan:{profile:(own(playtestSpecies,g.identity.species)||own(playtestBackgrounds,g.identity.background))?'private-playtest-level-one':'srd-level-one',features:unique([...(c.features??[]),...(s.features??[]),...variants.flatMap(v=>v.features??[])]),choices:clone(g.training.features),casting:{...clone(plans),alwaysPrepared:c.casting?.alwaysPrepared??[],originSpells:[...(s.spells??[]),...variants.flatMap(v=>v.spells??[])]},pactSlots:c.casting?.pact?slotCount:0,manual,...(g.rollAudit?{rollAudit:clone(g.rollAudit)}:{}),...(g.identity.originName?{originName:g.identity.originName}:{}),...(g.identity.appearance?{appearance:g.identity.appearance}:{}),...(g.gear.reviewedOffer?{reviewedOffer:clone(g.gear.reviewedOffer)}:{})},
  manualFeatures:manual
 };
}

export function srdCreationProjection(state) {
 const g=state.srdCreation;
 if(g.step==='identity')return {step:g.step,options:{classes:Object.keys(classes),species:Object.keys(species),backgrounds:Object.keys(backgrounds),customOrigin:{originFeats:Object.keys(feats),eligibleAbilities:ABIL,abilityChoices:3}},prompt:'Choose class, species, background and name. For a Custom Origin, choose three eligible abilities and an origin feat.',limits:'Level one; Aasimar and Custom Origin are experimental optional extensions, not part of the CC-BY SRD catalogue. The sheet identifies which effects need manual adjudication.'};
 const {c,s,b}=inputs(state);
 if(g.step==='scores')return {step:g.step,identity:g.identity,options:{methods:['standard','point-buy',...(g.identity.background==='custom-origin'?['rolled-custom']:[])],standard:[15,14,13,12,10,8],pointBuyBudget:27,pointBuyCosts:COST,boostAbilities:g.identity.eligibleAbilities??b.boosts},prompt:'Assign all six ability scores and select your background boosts.'};
 if(g.step==='training')return {step:g.step,identity:g.identity,scores:g.scores,options:{skills:c.skills,sizes:s.sizes,languages:LANG,features:{class:c.choices,species:s.choices,background:g.identity.background==='custom-origin'?{tool:{count:1,options:originTools},backgroundSkills:{count:2,options:ALL_SKILLS}}:b.choices,feats:Object.fromEntries(unique([g.identity.background==='custom-origin'?g.identity.originFeat:b.feat,...(s.choices?.feat?.options??[])]).map(id=>[id,feats[id]])),fixedBackgroundFeat:b.featFixed??{}}},prompt:'Choose your proficiencies, languages, size and class or origin features.'};
 if(g.step==='gear')return {step:g.step,identity:g.identity,options:{classPackages:c.packages,classCash:c.gold,backgroundPackages:b.packages,backgroundCash:b.gold,packageChoices:Object.fromEntries(Object.entries(c.choices??{}).filter(([,v])=>v.when?.equipmentPackage)),pricedGear:priced.map(({id,name,copper,type,bundleSize})=>({id,name,copper,type,...(bundleSize?{bundleSize}:{})}))},prompt:'Choose equipment packages or starting cash, then list purchases and equipment to wear or wield.'};
 if(g.step==='spells')return {step:g.step,identity:g.identity,options:spellOptions(c,g),prompt:'Choose your cantrips and spells, including the initial spellbook if required.'};
 return {step:'review',sheet:characterSheetData(buildSRDCharacter(g)),prompt:'Review the complete sheet and its manual effects. Finalize only with the player’s explicit approval.'};
}
