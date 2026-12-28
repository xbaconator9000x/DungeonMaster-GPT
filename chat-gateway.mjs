import { expertiseCheckAffected } from './skill-expertise.mjs';
import { srdStep, srdCreationProjection } from './srd-character.mjs';
import { nextCharacterStep, creationProjection, finalSheet } from './chat-character.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, rmSync, openSync, closeSync, linkSync, writeFileSync, fsyncSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { engine, SKILL_ABILITIES } from './engine.mjs';
import { readSave, withSaveLock, writeSave } from './save-store.mjs';
import { authoredRoutes, waypostCanReport, waypostDemo, waypostPorter } from './web/waypost-demo.mjs';

const fail=message=>{throw Error(message)};
const requireThat=(ok,message)=>{if(!ok)fail(message)};
const words=(value,max)=>typeof value==='string'&&value.trim()&&value.length<=max;
const digest=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex');
const current=s=>s.combat?.pending?.reactors[0]??s.combat?.order[s.combat.index];
const kinds=Object.freeze(['begin','attack','move','athlete-move','drop-concentration','end-turn','deflect','opportunity','travel','report','checkpoint','ruling','companion-upgrade','character-choice','finalize-character','adopt-waypost-porter','focus-companion','help-attack','give-item','change-gear','progression-mode','award-xp','award-milestone','claim-loot','level-up','tactical-mind','magical-cunning','action-surge-attack','first-aid','hide','withdraw-hide','dodge','dash','disengage','stand','cast','armor-of-shadows','short-rest','long-rest','wait','drink-potion','administer-potion','second-wind','shop-price-adjustment','skill-check','search','study','influence','saving-throw','concentration-save','death-save','shield','minor-illusion','peaceful-waypost-handover']);
const sameMap=(s,a)=>!s.maps||a.mapId===s.activeMap;

export function chatGateway(path,e=engine()) {
 const pendingPath=path+'.chat-pending';
 const load=()=>readSave(path,e.validate);
 const receipt=s=>({type:'dmgpt-chat-handoff-1',campaignId:s.campaign?.id??null,revision:s.revision,fingerprint:digest(s)});
 function verifyReceipt(s,expected) {
  const exact=receipt(s);
  requireThat(expected&&expected.type===exact.type&&expected.campaignId===exact.campaignId&&expected.revision===exact.revision&&expected.fingerprint===exact.fingerprint,
   'This file does not match the approved campaign, revision and exact private checkpoint. Do not advance play.');
 }
 const signature=(s,revision)=>requireThat(s.revision===revision,'The save changed. Review the current scene before trying again.');
 function view(s) {
  if(s.srdCreation)return {revision:s.revision,campaign:s.campaign?.title??null,creation:srdCreationProjection(s)};
  if(s.chatCharacter)return {revision:s.revision,campaign:s.campaign?.title??null,creation:creationProjection(s)};
  const c=s.combat,m=e.mapProjection(s);
  const mapIds=new Set((m.tokens??[]).map(t=>t.id));
  const party=Object.values(s.actors).filter(a=>a.control!=='enemy'&&sameMap(s,a)&&mapIds.has(a.id));
  const publicName=id=>mapIds.has(id)?s.actors[id]?.name:null;
  const turn=current(s), waiting=c&&e.playerControlled(s.actors[turn]);
  const involved=c?new Set(c.order):null;
  const visibleHelp=e.activeAttackHelp(s).filter(g=>s.actors[g.helper].control!=='enemy'&&mapIds.has(g.helper)&&mapIds.has(g.target)).map(g=>({helper:g.helper,helperName:publicName(g.helper),target:g.target,targetName:publicName(g.target)}));
  const checkpoint=e.hud(s).sessionCheckpoint;
  const clock=s.clock;
  const objective=s.campaign?.id==='waypost-mini'&&s.quests.lantern?{title:'Return the waypost lantern',complete:s.quests.lantern.status==='completed'}:null;
  return {revision:s.revision,campaign:s.campaign?.title??null,location:s.location,sheet:finalSheet(s),
   ...(Number.isInteger(clock?.day)&&Number.isInteger(clock?.minute)&&clock.minute>=0&&clock.minute<1440?{clock:{day:clock.day,minute:clock.minute}}:{}),objective,
   ...(s.concentrationSavePending?{concentrationSave:{actor:s.concentrationSavePending.actor,needsRoll:true}}:{}),
   ...(s.missileShieldPending?{shieldReaction:{actor:s.missileShieldPending.actor,spell:"magic-missile",needsChoice:true}}:s.attackShieldPending?{shieldReaction:{actor:s.attackShieldPending.actor,trigger:"weapon-attack",needsChoice:true}}:s.spellShieldPending?{shieldReaction:{actor:s.spellShieldPending.actor,trigger:"spell-attack",needsChoice:true}}:{}),
   ...(c?.shield?{shield:{actor:c.shield.actor,acBonus:5}}:{}),
   party:party.map(a=>({id:a.id,name:a.name,hp:a.hp,maxHp:a.maxHp,playerControlled:e.playerControlled(a),...(e.playerControlled(a)&&e.dodgeActive(s,a)?{dodging:true}:{}),...(a.hiding?{hidden:true}:{}),...(a.pet?{manualUpgrades:a.pet.upgrades.filter(u=>u.status==='manual').map(u=>({name:u.name,description:u.description}))}:{}),position:{x:a.pos.x,y:a.pos.y}})),
   ...(s.progress&&s.config?{progression:{mode:s.config.progression,pendingLevel:s.progress.pendingLevels[Object.values(s.actors).find(a=>a.control==='player').id]??null,...(Object.values(s.actors).some(a=>a.control==='player'&&s.progress.pendingLevels[a.id]>=2&&e.warlockLevelOptions(a))?{levelChoices:e.warlockLevelOptions(Object.values(s.actors).find(a=>a.control==='player'))}:{}) ,...(Object.values(s.actors).some(a=>a.control==='player'&&a.class==='fighter'&&a.level===2&&!a.importSource&&a.resources?.actionSurge?.max===1&&s.progress.pendingLevels[a.id]>=3)?{subclassChoices:['champion']}:{})}}:{}),
   ...(()=>{const proof=s.events.at(-1);
    if(proof?.command?.type!=='guidedSkillCheck'||proof.details?.success!==false)return {};
    const actor=s.actors[proof.command.actor];
    try{e.tacticalMindRequest(s,{actor:actor?.id,checkRevision:s.revision,playerApproved:true,rollMode:'player'});}
    catch{return {};}
    return {tacticalMind:{checkRevision:s.revision,skill:proof.details.skill}};
   })(),
   ...(()=>{const a=Object.values(s.actors).find(a=>a.control==='player');const budget=e.athleteMoveBudget(s,a);return {...(budget?{athleteMove:{checkRevision:s.revision,budget}}:{}),...(a?.concentration?{concentration:{spell:a.concentration.spell}}:{})};})(),
   ...(()=>{const a=party.find(x=>x.control==='player'),i=a?.minorIllusion;if(!i||!['image','sound'].includes(i.mode??'image')||!words(i.description,160)||!Number.isInteger(i.position?.x)||!Number.isInteger(i.position?.y)||!Number.isInteger(i.expiresMinute)||i.mapId!==undefined&&i.mapId!==s.activeMap||i.expiresMinute<=s.clock.day*1440+s.clock.minute)return {};return {minorIllusion:{mode:i.mode??'image',description:i.description,position:{x:i.position.x,y:i.position.y},...(i.sizeFeet===undefined?{}:{sizeFeet:i.sizeFeet}),expiresMinute:i.expiresMinute}};})(),
   canAdoptWaypostPorter:!!waypostPorter(s),
   combat:c?{round:c.round,turn:publicName(turn),waitingForPlayer:!!(waiting||s.concentrationSavePending||s.missileShieldPending||s.attackShieldPending||s.spellShieldPending),
    ...((s.missileShieldPending||s.attackShieldPending||s.spellShieldPending)?{reaction:"shield"}:waiting&&c.pending?{reaction:c.pending.type==='deflect'?'deflect':'opportunity'}:{}),
    ...(waiting&&!c.pending&&!s.concentrationSavePending&&c.group?{sharedChoices:c.group.ids.filter(id=>id!==turn&&!c.group.done.includes(id)&&e.playerControlled(s.actors[id])).map(id=>({id,name:s.actors[id].name}))}:{}),
    ...(waiting&&c.deathSavePending?{deathSave:{successes:s.actors[turn].death.success,failures:s.actors[turn].death.failure,needsRoll:true}}:{}),
    ...(waiting&&!c.pending&&!c.deathSavePending&&!s.concentrationSavePending?{movement:c.economy.move,action:c.economy.action,bonus:c.economy.bonus}:{}),
    ...(visibleHelp.length?{attackHelp:visibleHelp}:{}),
    targets:(m.tokens??[]).filter(t=>t.control==='enemy'&&involved.has(t.id)&&s.actors[t.id].hp>0).map(t=>({id:t.id,name:t.name,position:{x:t.pos.x,y:t.pos.y}}))
   }:null,
   encounters:!c&&s.campaign?.id==='waypost-mini'&&s.activeMap==='waypost'&&s.actors.sentinel?.hp>0&&!s.world.waypostPeaceful?[{id:'sentinel',name:'Scrap Sentinel'}]:[],
   destinations:authoredRoutes(s).map(({id,label})=>({id,label})),
   canReport:waypostCanReport(s),
   waypostCompleted:s.campaign?.id==='waypost-mini'&&s.quests.lantern?.status==='completed',
   checkpoint:checkpoint?{revision:checkpoint.revision,summary:checkpoint.summary,nextStep:checkpoint.nextStep,encounter:checkpoint.encounter}:null};
 }
 function commandFor(s,input,id) {
  requireThat(input&&kinds.includes(input.kind),'This intention is outside the supported chat actions. Ask the player what to try instead.');
  const pc=Object.values(s.actors).find(a=>a.control==='player');
  const a=Object.hasOwn(s.actors,input.actor??pc.id)?s.actors[input.actor??pc.id]:null,c=s.combat;
  const controlled=()=>requireThat(a&&e.playerControlled(a)&&sameMap(s,a),'That actor is not controlled by the player here.');
  const available=()=>{controlled();requireThat(!c||(!c.pending&&current(s)===a.id),'Wait for the current turn or reaction decision.');};
  const cmd=(type,extra={})=>({type,id,expectedRevision:s.revision,...extra});
  if(s.srdCreation||s.chatCharacter)requireThat(['character-choice','finalize-character'].includes(input.kind),'Finish the reviewed character before starting the adventure.');
  if(s.concentrationSavePending)requireThat(input.kind==="concentration-save","Resolve your pending concentration save first.");
  if(s.missileShieldPending||s.attackShieldPending||s.spellShieldPending)requireThat(input.kind==="shield","Resolve your pending Shield reaction first.");
  if(c?.deathSavePending)requireThat(input.kind==="death-save","Resolve your pending death saving throw first.");
  switch(input.kind){
   case 'character-choice': {
    if(s.srdCreation){
     srdStep(s,input.step,input.value);
     return cmd('srdCreationStep',{step:input.step,value:input.value,playerApproved:true});
    }
    const next=nextCharacterStep(s,input.step,input.value,e.characterDraft,e.starterBuild);
    return cmd('chatCharacterStep',{step:input.step,value:input.step==='identity'?next.identity:input.step==='training'?next.choices:{method:next.input.method,scores:next.input.scores,boosts:next.input.boosts},playerApproved:true});
   }
   case 'finalize-character': {
    if(s.srdCreation){requireThat(s.srdCreation.step==='review','No reviewed SRD build is ready to finalize.');return cmd('finalizeSRDCharacter',{playerApproved:true});}
    const b=s.chatCharacter;
    requireThat(b?.step==='review','No playable reviewed build is ready to finalize.');
    return cmd('finalizeStarter',{input:b.input,choices:b.choices,playerApproved:true});
   }
   case 'adopt-waypost-porter': {
    const pet=waypostPorter(s);
    requireThat(pet,'The Waypost porter is not available.');
    return cmd('registerPet',{owner:pc.id,pet,dmApproved:true,playerApproved:true});
   }
   case 'focus-companion':
    controlled();requireThat(c?.group&&!c.pending&&c.group.ids.includes(a.id)&&!c.group.done.includes(a.id)&&view(s).combat.waitingForPlayer,'That shared-turn companion is not available.');
    return cmd('focusCompanion',{actor:a.id,playerApproved:true});
   case 'claim-loot':{
    available();requireThat(input.dmReviewed===true&&Object.keys(input).every(k=>['kind','actor','sourceId','reason','items','gold','dmReviewed'].includes(k)),'Loot requires exact DM-reviewed inputs.');
    const action=cmd('chatLoot',{actor:a.id,sourceId:input.sourceId,reason:input.reason,items:input.items??[],gold:input.gold??0,dmApproved:true,playerApproved:true});
    e.chatLootReady(s,action);return action;
   }
   case 'progression-mode':
   case 'award-xp':
   case 'award-milestone': {
    available();
    const mode=input.kind==='progression-mode'?'configure':input.kind==='award-xp'?'xp':'milestone';
    const allowed=mode==='configure'?['kind','actor','progression','dmReviewed']:['kind','actor','awardId','reason','dmReviewed',...(mode==='xp'?['amount']:[])];
    requireThat(Object.keys(input).every(k=>allowed.includes(k))&&input.dmReviewed===true,'Progression requires exact DM-reviewed inputs.');
    const action=cmd('chatProgress',{actor:a.id,mode,dmApproved:true,playerApproved:true,...(mode==='configure'?{progression:input.progression}:{awardId:input.awardId,reason:input.reason,...(mode==='xp'?{amount:input.amount}:{})})});
    e.chatProgressReady(s,action);return action;
   }
   case 'level-up': {
    available();requireThat(Object.keys(input).every(k=>['kind','actor','hpMethod','dmReviewed','invocations','preparedSpell','subclass'].includes(k))&&input.dmReviewed===true,'Level-up requires explicit reviewed choices.');
    const action=cmd('chatLevel',{actor:a.id,dmApproved:true,playerApproved:true,hpMethod:input.hpMethod,...(input.subclass===undefined?{}:{subclass:input.subclass}),...(input.invocations===undefined?{}:{invocations:input.invocations}),...(input.preparedSpell===undefined?{}:{preparedSpell:input.preparedSpell})});
    e.chatLevelReady(s,action);return action;
   }
   case 'magical-cunning': {
    available();requireThat(Object.keys(input).every(k=>['kind','actor','dmReviewed'].includes(k))&&input.dmReviewed===true,'Review an uninterrupted minute for Magical Cunning.');
    const action=cmd('magicalCunning',{actor:a.id,dmApproved:true,playerApproved:true});
    e.magicalCunningReady(s,action);return action;
   }
   case 'action-surge-attack': {
    available();requireThat(Object.keys(input).every(k=>['kind','actor','target','rollByPlayer'].includes(k))&&c&&view(s).combat.targets.some(t=>t.id===input.target),'Choose one visible enemy for the extra attack.');
    const action=cmd('attack',{actor:a.id,target:input.target,playerApproved:true,actionSurge:true,...(input.rollByPlayer===true?{rollMode:'player'}:{})});
    e.surgeAttackReady(s,a,action);return action;
   }
   case 'change-gear': {
    available();
    requireThat(Object.keys(input).every(k=>['kind','actor','slot','value','dmReviewed'].includes(k))&&input.dmReviewed===true,'Gear change requires DM review and only slot/value.');
    const action=cmd('chatGear',{actor:a.id,slot:input.slot,value:input.value,dmReviewed:true,playerApproved:true});
    e.chatGearReady(s,action);return action;
   }
   case 'give-item': {
    available();
    requireThat(Object.keys(input).every(k=>['kind','actor','target','item','quantity'].includes(k)),'Handoff takes only a companion, item and quantity.');
    requireThat(view(s).party.some(t=>t.id===input.target),'Choose a visible party member.');
    const action=cmd('chatTransferItem',{actor:a.id,target:input.target,item:input.item,qty:input.quantity,playerApproved:true});
    e.chatTransferReady(s,action);return action;
   }
   case 'first-aid': {
    available();
    requireThat(Object.keys(input).every(k=>['kind','actor','target','rollByPlayer'].includes(k))&&(input.rollByPlayer===undefined||typeof input.rollByPlayer==='boolean'),'First aid takes a target and optional player roll, not a custom DC.');
    requireThat(view(s).party.some(t=>t.id===input.target),'Choose a visible party member.');
    const action=cmd('firstAid',{actor:a.id,target:input.target,playerApproved:true,...(input.rollByPlayer?{rollMode:'player'}:{})});
    e.firstAidRequest(s,action);return action;
   }
   case 'hide': {
    available();
    requireThat(Object.keys(input).every(k=>['kind','actor','dmReviewed','rollByPlayer'].includes(k))&&input.dmReviewed===true,'Hide requires DM review, not a custom roll/DC.');
    const hide=cmd('hide',{actor:a.id,playerApproved:true,dmReviewed:true,...(input.rollByPlayer===true?{rollMode:'player'}:{})});
    e.hideRequest(s,hide);return hide;
   }
   case 'withdraw-hide':
    available();requireThat(c&&a.hiding&&Object.keys(input).every(k=>['kind','actor'].includes(k)),'No active Hide to withdraw.');
    return cmd('withdrawHide',{actor:a.id,playerApproved:true});
   case 'help-attack':
    available();
    requireThat(Object.keys(input).every(k=>['kind','actor','target'].includes(k)),'Help takes only an actor and target.');
    requireThat(c&&view(s).combat.targets.some(t=>t.id===input.target),'Choose a visible enemy participating in this combat.');
    e.helpAttackReady(s,a.id,input.target);
    return cmd('helpAttack',{actor:a.id,target:input.target,playerApproved:true});
   case 'dodge':
    available();
    requireThat(Object.keys(input).every(k=>k==='kind'||k==='actor'),'Dodge takes no target, destination, dice or modifier.');
    requireThat(c&&a.hp>0&&!a.death.dead&&!a.conditions.some(x=>['incapacitated','stunned','paralyzed','unconscious'].includes(x)),'Dodge is unavailable on this turn.');
    requireThat(c.economy.action,'There is no action available to Dodge.');
    return cmd('dodge',{actor:a.id,playerApproved:true});
   case 'dash':
   case 'disengage':
   case 'stand':
    available();
    requireThat(Object.keys(input).every(k=>k==='kind'||k==='actor'),'Movement options take no target, destination, dice or modifier.');
    requireThat(c&&a.id===pc.id&&a.hp>0&&!a.death.dead&&!a.conditions.some(x=>['incapacitated','stunned','paralyzed','unconscious'].includes(x)), 'This movement option is unavailable on this turn.');
    if(input.kind!=='stand')requireThat(c.economy.action,'There is no action available.');
    else {
     requireThat(a.conditions.includes('prone')&&!a.conditions.includes('restrained')&&a.speed>0,'This character cannot stand.');
     requireThat(c.economy.move>=Math.floor(a.speed/2),'There is insufficient movement to stand.');
    }
    return cmd(input.kind,{actor:a.id,playerApproved:true});
   case 'second-wind':
    available();
    requireThat(Object.keys(input).every(k=>k==='kind'||k==='actor'),'Second Wind takes no target, dice or modifier.');
    requireThat(c&&c.economy.bonus&&a.id===pc.id&&!a.pet&&a.class==='fighter'&&([1,2].includes(a.level)||a.level===3&&a.champion===true)&&a.resources?.secondWind?.current>0&&a.hp>0&&!a.death.dead&&!a.conditions.some(x=>['incapacitated','stunned','paralyzed','unconscious'].includes(x)), 'Second Wind is unavailable on this turn.');
    return cmd('secondWind',{actor:a.id,playerApproved:true});
   case 'begin':
    requireThat(!c&&pc.hp>0&&view(s).encounters.some(x=>x.id===input.target),'There is no matching visible encounter to begin here.');
    return cmd('start',{participants:[pc.id,input.target],playerDeathSaves:true,playerConcentrationSaves:true});
   case 'attack':
    available();requireThat(a.pet?.actionPolicy!=='no-attack','This companion does not attack.');requireThat(c&&view(s).combat.targets.some(x=>x.id===input.target),'Choose a visible target in the active combat.');
    return cmd('attack',{actor:a.id,target:input.target,playerApproved:true,...(input.rollByPlayer===true?{rollMode:'player'}:{})});
   case 'peaceful-waypost-handover': {
    available();requireThat(!c&&a.control==='player'&&s.campaign?.id==='waypost-mini'&&s.activeMap==='waypost'&&!s.world.waypostPeaceful,'No peaceful handover is available.');
    return cmd('waypostPeacefulHandover',{actor:a.id,checkRevision:input.checkRevision,terms:input.terms,dmApproved:true,playerApproved:true});
   }
   case 'minor-illusion': {
    available();requireThat(!c&&a.control==='player'&&a.characterPlan?.casting?.cantrips?.includes('minor-illusion')&&words(input.description,160),'Choose a visible object position for the known Minor Illusion cantrip.');
    requireThat(Object.keys(input).every(k=>['kind','actor','target','position','mode','description','sizeFeet'].includes(k)),'Minor Illusion cannot include mechanical effects.');
    const target=input.target!==undefined;
    requireThat(target?input.position===undefined&&view(s).encounters.some(t=>t.id===input.target):input.position&&Object.keys(input.position).sort().join(',')==='x,y'&&Number.isInteger(input.position.x)&&Number.isInteger(input.position.y),'Choose exactly one visible target position or map cell.');
    return cmd('minorIllusion',{actor:a.id,...(target?{target:input.target}:{position:input.position}),...(input.mode===undefined?{}:{mode:input.mode}),description:input.description,...(input.sizeFeet===undefined?{}:{sizeFeet:input.sizeFeet}),playerApproved:true});
   }
   case 'shield': {
    controlled();requireThat((s.missileShieldPending??s.attackShieldPending??s.spellShieldPending)?.actor===a.id&&["shield","decline"].includes(input.choice),'Choose whether to cast Shield or decline this incoming attack reaction.');
    return cmd(s.spellShieldPending?'shieldSpellAttack':s.attackShieldPending?'shieldWeaponAttack':'shieldMagicMissile',{actor:a.id,choice:input.choice,playerApproved:true});
   }
   case 'concentration-save': {
    controlled();requireThat(input.rollByPlayer===true&&s.concentrationSavePending?.actor===a.id,'Choose the pending player concentration save and roll it yourself.');
    return cmd('playerConcentrationSave',{actor:a.id,playerApproved:true,rollMode:'player'});
   }
   case 'death-save': {
    controlled();requireThat(input.rollByPlayer===true&&c?.deathSavePending?.actor===a.id,'Choose the pending player death save and roll it yourself.');
    return cmd('playerDeathSave',{actor:a.id,playerApproved:true,rollMode:'player'});
   }
   case 'saving-throw': {
    available();requireThat(input.rollByPlayer===true&&a.control==='player'&&input.dmReviewed===true,'Review the actual saving throw trigger before requesting player dice.');
    return cmd('savingThrow',{actor:a.id,ability:input.ability,dc:input.dc,reason:input.reason,saveId:input.saveId,dmApproved:true,playerApproved:true,rollMode:'player',...(input.mode===undefined?{}:{mode:input.mode}),...(input.origin===undefined?{}:{origin:input.origin}),...(Object.hasOwn(input,'effect')?{effect:input.effect}:{})});
   }
   case 'tactical-mind': {
    available();requireThat(input.rollByPlayer===true&&Number.isInteger(input.checkRevision)&&Object.keys(input).every(k=>['kind','actor','checkRevision','rollByPlayer'].includes(k)),'Choose to roll Tactical Mind immediately after the failed check.');
    return cmd('tacticalMind',{actor:a.id,checkRevision:input.checkRevision,rollMode:'player',playerApproved:true});
   }
   case 'influence': {
    available();requireThat(input.dmReviewed===true&&Object.keys(input).every(k=>['kind','actor','target','requestKey','reason','disposition','attitude','skill','dc','retryMinutes','dmReviewed','rollByPlayer'].includes(k)),'Influence requires DM review without custom modifiers.');
    requireThat(input.disposition==='hesitant'?input.rollByPlayer===true:input.rollByPlayer===undefined,'Only a hesitant target requires player dice.');
    const action=cmd('influence',{actor:a.id,target:input.target,requestKey:input.requestKey,reason:input.reason,disposition:input.disposition,...Object.fromEntries(['attitude','skill','dc','retryMinutes'].filter(k=>Object.hasOwn(input,k)).map(k=>[k,input[k]])),...(input.rollByPlayer===true?{rollMode:'player'}:{}),dmReviewed:true,playerApproved:true});
    e.influenceReady(s,action);return action;
   }
   case 'search':
   case 'study': {
    available();
    requireThat(input.dmReviewed===true&&input.rollByPlayer===true&&Object.keys(input).every(k=>['kind','actor','skill','dc','reason','sense','dmReviewed','rollByPlayer'].includes(k)),'Combat Search or Study requires DM review, player dice and no custom modifiers.');
    const action=cmd('guidedSkillCheck',{actor:a.id,combatAction:input.kind,skill:input.skill,dc:input.dc,reason:input.reason,...(input.sense===undefined?{}:{sense:input.sense}),guidance:false,dmReviewed:true,playerApproved:true,rollMode:'player'});
    e.guidedSkillRequest(s,action);return action;
   }
   case 'skill-check': {
    available();requireThat(!c&&a.control==='player'&&Object.hasOwn(SKILL_ABILITIES,input.skill)&&Number.isInteger(input.dc)&&words(input.reason,200),'Only reviewed exploration skill checks are allowed.');
    const checkCommand=cmd('guidedSkillCheck',{actor:a.id,skill:input.skill,dc:input.dc,reason:input.reason,guidance:input.guidance===true,playerApproved:true,...(input.rollByPlayer===true?{rollMode:'player'}:{})});
    if(Object.hasOwn(input,'help')){
     requireThat(Object.keys(input).every(k=>['kind','actor','skill','dc','reason','guidance','rollByPlayer','help'].includes(k)),'Assisted check does not accept custom roll modifiers.');
     checkCommand.help=input.help;
     e.guidedSkillRequest(s,checkCommand);
     requireThat(view(s).party.some(p=>p.id===input.help.helper),'Choose a visible ally.');
    }
    return checkCommand;
   }
   case 'shop-price-adjustment': {
    available();requireThat(!c&&a.control==='player','Only approved pre-campaign shopping corrections are allowed.');
    return cmd('shopPriceAdjustment',{actor:a.id,item:input.item,priceCopper:input.priceCopper,merchant:input.merchant,reason:input.reason,dmApproved:true,playerApproved:true});
   }
   case 'short-rest': {
    controlled();requireThat(a===pc&&!c&&a.hp>0&&!a.death.dead&&!a.conditions.some(x=>['incapacitated','stunned','paralyzed','unconscious'].includes(x))&&input.dmReviewed===true,
     'A short rest requires a conscious living main character outside combat and a DM-reviewed uninterrupted hour.');
    requireThat(Number.isInteger(input.hitDice)&&input.hitDice>=0&&input.hitDice<=a.hitDice,
     'Choose how many available Hit Dice to spend, including zero.');
    return cmd('shortRest',{actor:a.id,dice:input.hitDice,chatRest:true,dmApproved:true,playerApproved:true,...(input.rollByPlayer===true&&input.hitDice>0?{rollMode:'player'}:{})});
   }
   case 'wait': {
    controlled();
    requireThat(a===pc&&input.dmReviewed===true&&Object.keys(input).every(k=>['kind','actor','minutes','dmReviewed'].includes(k)),'Wait takes a DM-reviewed duration only, outside combat.');
    const action=cmd('explorationWait',{actor:a.id,minutes:input.minutes,dmApproved:true,playerApproved:true});
    e.explorationWaitReady(s,action);return action;
   }
   case 'long-rest': {
    controlled();requireThat(a===pc&&input.dmReviewed===true,'A long rest needs DM review of an eligible uninterrupted eight hours.');
    const rest=cmd('longRest',{actor:a.id,chatRest:true,dmApproved:true,playerApproved:true});
    e.chatLongRestRequest(s,rest);return rest;
   }
   case 'administer-potion': {
    available();
    requireThat(Object.keys(input).every(k=>['kind','actor','target'].includes(k)),'Administering a potion takes only a companion target.');
    requireThat(a===pc&&view(s).party.some(t=>t.id===input.target),'Choose a visible party companion.');
    const action=cmd('administerPotion',{actor:a.id,target:input.target,playerApproved:true});
    e.administerPotionReady(s,action);return action;
   }
   case 'drink-potion': {
    available();requireThat(a.control==='player'&&a.hp>0&&a.inventory.some(i=>['healing-potion','potion-of-healing'].includes(i.id)&&i.qty>0),'No Potion of Healing is available.');
    return cmd('potion',{actor:a.id,playerApproved:true});
   }
   case 'armor-of-shadows': {
    available();requireThat(a.control==='player'&&a.class==='warlock'&&e.hasInvocation(a,'armor-of-shadows')&&!a.equipment?.armor&&!a.equipment?.shield,'Armour of Shadows requires an unarmoured Warlock with the invocation.');
    return cmd('armorOfShadows',{actor:a.id,playerApproved:true});
   }
   case 'cast': {
    available();
    if(input.spell==='healing-word'&&input.rollByPlayer===true){
     const targets=input.targets??[input.target];
     requireThat(Array.isArray(targets)&&targets.length===1&&view(s).party.some(t=>t.id===targets[0]),'Choose one visible party target for Healing Word.');
     return cmd('playerHealingWord',{actor:a.id,target:targets[0],source:input.healingSource,level:input.level??1,playerApproved:true,rollMode:'player'});
    }
    requireThat(input.healingSource===undefined,'Explicit healing sources require player dice.');
    requireThat(c&&a.spells.includes(input.spell),'This spell is not prepared and automated for this actor.');
    const hostile=['magic-missile','fire-bolt','eldritch-blast'].includes(input.spell);
    const targets=input.targets??[input.target];
    const publicTargets=hostile?view(s).combat.targets:view(s).party;
    requireThat(Array.isArray(targets)&&targets.length>0&&targets.length<=11&&targets.every(id=>publicTargets.some(t=>t.id===id)),'Choose supported visible spell targets.');
    return cmd('cast',{actor:a.id,spell:input.spell,targets,playerApproved:true,...(input.spell==='magic-missile'&&input.rollByPlayer===true?{level:input.level??1}:{}),...(input.rollByPlayer===true?{rollMode:'player'}:{})});
   }
   case 'athlete-move': {
    available();requireThat(Object.keys(input).every(k=>['kind','actor','x','y','checkRevision'].includes(k))&&Number.isInteger(input.x)&&Number.isInteger(input.y),'Choose a destination for Remarkable Athlete.');
    const action=cmd('athleteMove',{actor:a.id,checkRevision:input.checkRevision,destination:{x:input.x,y:input.y},playerApproved:true});e.athleteMoveReady(s,action);return action;
   }
   case 'drop-concentration':
    controlled();requireThat(a===pc&&a.concentration&&Object.keys(input).every(k=>['kind','actor'].includes(k)),'No active player concentration to release.');
    return cmd('dropConcentration',{actor:a.id,playerApproved:true});
   case 'move': {
    available();
    const destination={x:input.x,y:input.y};
    requireThat(Number.isInteger(destination.x)&&Number.isInteger(destination.y)&&e.planPath(s,a.id,destination).reachable,'Choose a reachable destination.');
    return cmd(c?'moveTo':'exploreTo',{actor:a.id,destination,playerApproved:true});
   }
   case 'end-turn':
    available();requireThat(c,'There is no turn to end.');
    return cmd('endTurn',{actor:a.id,playerApproved:true});
   case 'deflect':
   case 'opportunity':
    controlled();requireThat(c?.pending&&current(s)===a.id&&(c.pending.type==='deflect')===(input.kind==='deflect'),'There is no matching player reaction to resolve.');
    requireThat(input.choice==='decline'||input.choice===(input.kind==='deflect'?'deflect':'attack'),'Choose whether to use or decline the reaction.');
    return cmd(input.kind==='deflect'?'deflectAttack':'opportunity',{actor:a.id,choice:input.choice,playerApproved:true});
   case 'travel': {
    const route=authoredRoutes(s).find(r=>r.id===input.destination);
    requireThat(route,'That route is not available.');
    return cmd('enterMap',{mapId:route.id,minutes:route.minutes,positions:route.positions,playerApproved:true});
   }
   case 'report':
    requireThat(waypostCanReport(s),'There is no Waypost objective ready to report.');
    return cmd('reportWaypost',{actor:pc.id,playerApproved:true});
   case 'checkpoint':
    requireThat(!c&&words(input.summary,1000)&&words(input.nextStep,500),'Finish combat and supply a public recap and next step.');
    return cmd('sessionCheckpoint',{summary:input.summary,nextStep:input.nextStep,playerApproved:true});
   case 'companion-upgrade': {
    requireThat(!c&&words(input.rulingId,80),'Select an explicitly approved companion-upgrade ruling outside combat.');
    const ruling=s.world.rulings?.find(r=>r.id===input.rulingId);
    const effect=ruling?.reviewedEffect;
    requireThat(ruling?.decision==='allow'&&effect?.type==='petUpgrade'&&
      Object.hasOwn(s.actors,effect.actor)&&s.actors[effect.actor].pet?.owner===pc.id&&
      !s.world.rulings.some(r=>r.sourceRulingId===ruling.id),'This ruling is not an approved unused companion-upgrade proposal.');
    return cmd('adjudicate',{actor:effect.actor,intent:ruling.intent,reason:ruling.reason,ruleReference:ruling.ruleReference,sourceRulingId:ruling.id,playerApproved:true,dmApproved:true,
     edits:[{op:'petUpgrade',name:effect.name,description:effect.description}]});
   }
   case 'ruling': {
    const r=input.ruling;
    requireThat(!c&&r&&words(r.intent,800)&&words(r.explanation,800)&&words(r.reference,500)&&['allow','conditional','deny','raw'].includes(r.decision),'Propose a specific out-of-combat ruling first.');
    requireThat(r.decision!=='conditional'||words(r.conditions,800),'Explain the condition before proposing the ruling.');
    const effect=r.upgrade;
    if(effect!==undefined)requireThat(r.decision==='allow'&&effect&&Object.hasOwn(s.actors,effect.actor)&&s.actors[effect.actor].pet?.owner===pc.id&&words(effect.name,100)&&words(effect.description,800),'An upgrade proposal needs an owned companion, a name, and a public description.');
    return cmd('ruling',{...(effect?{reviewedEffect:{type:'petUpgrade',actor:effect.actor,name:effect.name,description:effect.description}}:{}),intent:r.intent,reason:r.explanation,ruleReference:r.reference,decision:r.decision,...(r.decision==='conditional'?{conditions:r.conditions}:{}),dmApproved:true,playerApproved:true});
   }
  }
 }
 function settle(s) {
  for(let n=0;n<80&&s.combat;n++){
   const c=s.combat;
   if(c.deathSavePending||s.concentrationSavePending||s.missileShieldPending||s.attackShieldPending||s.spellShieldPending)return s;
   if(!c.pending&&!c.order.some(id=>s.actors[id].control==='enemy'&&s.actors[id].hp>0)){
    return e.resolve(s,{type:'endCombat',id:'chat-victory-'+s.revision,expectedRevision:s.revision}).state;
   }
   const id=current(s);
   if(e.playerControlled(s.actors[id]))return s;
   s=e.resolve(s,e.propose(s,id)).state;
  }
  requireThat(!s.combat||e.playerControlled(s.actors[current(s)]),'NPC resolution could not reach a player decision. No turn was saved.');
  return s;
 }
 function publicRollRequest(s,cmd,requestId) {
  if(cmd.rollMode!=='player')return;
  let request;
  switch(cmd.type){
   case 'attack':request=e.playerWeaponRequest(s,cmd);break;
   case 'cast':request=e.playerSpellRequest(s,cmd);break;
   case 'shortRest':request=e.playerShortRestRequest(s,cmd);break;
   case 'playerHealingWord':request=e.playerHealingWordRequest(s,cmd);break;
   case 'playerConcentrationSave':request=e.playerConcentrationRequest(s,cmd);break;
   case 'playerDeathSave':request=e.playerDeathSaveRequest(s,cmd);break;
   case 'savingThrow':request=e.playerSavingRequest(s,cmd);break;
   case 'tacticalMind':request=e.tacticalMindRequest(s,cmd);break;
   case 'influence':request=e.influenceReady(s,cmd);break;
   case 'guidedSkillCheck':request=e.guidedSkillRequest(s,cmd);break;
   case 'firstAid':request=e.firstAidRequest(s,cmd);break;
   case 'hide':request=e.hideRequest(s,cmd);break;
   default:return;
  }
  return {requestId,...request};
 }
 function verifiedStage(s,requestId,provided) {
  const checkId=id=>requireThat(typeof id==='string'&&/^[0-9a-f-]{36}$/.test(id)&&!s.events.some(x=>x.id==='chat-'+id),'This turn has already been applied or the receipt is invalid.');
  if(requestId!==undefined)checkId(requestId);
  requireThat(provided!==undefined||existsSync(pendingPath),'No turn is staged. Preview an action first.');
  const staged=provided??readSave(pendingPath,value=>value);
  if(requestId!==undefined)requireThat(staged.requestId===requestId,'That preview was replaced. Review the current preview first.');
  else checkId(staged.requestId);
  requireThat(staged.cmd?.id==='chat-'+staged.requestId&&staged.commandFingerprint===digest(staged.cmd),'The staged action changed. Preview the action again.');
  signature(s,staged.revision);
  requireThat(digest(s)===staged.fingerprint,'The exact private save changed. Preview the action again.');
  // Do not silently reinterpret an outstanding pre-upgrade Expertise check.
  if(expertiseCheckAffected(s.actors[staged.cmd.actor],staged.cmd))requireThat(staged.expertiseRule==='rogue-srd-v1'&&staged.expertiseRequest===digest(publicRollRequest(s,staged.cmd,staged.requestId)??null),'Expertise rules changed since preview. Re-preview the action before rolling or committing.');
  return staged;
 }
 function verifiedPendingRoll(s) {
  const staged=verifiedStage(s);
  const rollRequest=publicRollRequest(s,staged.cmd,staged.requestId);
  requireThat(rollRequest,'The staged action is not a player roll.');
  return {staged,rollRequest};
 }
 function pendingReceipt(s,staged) {
  return {...receipt(s),type:'dmgpt-chat-pending-handoff-1',requestId:staged.requestId,stageFingerprint:digest(staged)};
 }
 // A bundle is private data, never a player projection. It is immutable,
 // so an earlier valid snapshot cannot silently overwrite a newer one.
 function bundleReceipt(body) {
  return {type:'dmgpt-private-bundle-1',campaignId:body.save.campaign?.id??null,revision:body.save.revision,
   requestId:body.stage?.requestId??null,fingerprint:digest(body)};
 }
 function bundleBody(s,stage) {return {save:s,stage:stage??null};}
 function verifyBundle(bundle,expected) {
  requireThat(bundle&&Object.keys(bundle).sort().join() === 'body,receipt','Invalid private checkpoint bundle.');
  const body=bundle.body;
  requireThat(body&&Object.keys(body).sort().join()==='save,stage','Invalid private checkpoint body.');
  const actual=bundleReceipt(body);
  requireThat(expected&&Object.keys(actual).every(k=>expected[k]===actual[k])&&Object.keys(actual).every(k=>bundle.receipt?.[k]===actual[k]),'Private checkpoint fingerprint, revision or pending request mismatch.');
  const beforeValidation=digest(body.save),s=e.validate(body.save);
  requireThat(digest(s)===beforeValidation,'Private checkpoint save changed during validation.');
  if(body.stage!==null)verifiedStage(s,undefined,body.stage);
  return body;
 }
 function exportBundle(dir,expectedRevision,expectedRequest) {
  return withSaveLock(path,()=>{
   const s=load();
   if(expectedRevision!==undefined)signature(s,expectedRevision);
   let stage=null;
   if(existsSync(pendingPath)) {
    const candidate=readSave(pendingPath,value=>value);
    // A committed ID can remain if the prior cleanup failed. Do not revive it.
    if(!s.events.some(row=>row.id==='chat-'+candidate.requestId))stage=verifiedStage(s);
   }
   if(expectedRequest!==undefined)requireThat((stage?.requestId??null)===expectedRequest,'The staged action changed before checkpoint export.');
   const body=bundleBody(s,stage),r=bundleReceipt(body);
   const folder=resolve(dir),file=join(folder,'checkpoint-'+r.revision+'-'+r.fingerprint+'.json');
   requireThat(file!==resolve(path)&&file!==resolve(pendingPath),'Checkpoint must not be the active save.');
   const tmp=join(folder,'.checkpoint-'+randomUUID()+'.tmp');
   const fd=openSync(tmp,'wx',0o600);
   try{
    writeFileSync(fd,JSON.stringify({receipt:r,body})+'\n');fsyncSync(fd);closeSync(fd);
    try{linkSync(tmp,file);}catch(error){
     if(error.code!=='EEXIST')throw error;
     verifyBundle(JSON.parse(readFileSync(file,'utf8')),r);
    }
   }finally{try{closeSync(fd);}catch{}rmSync(tmp,{force:true});}
   return {receipt:r,file};
  });
 }
 function restoreBundle(file,expected) {
  return withSaveLock(path,()=>{
   requireThat(!existsSync(path)&&!existsSync(pendingPath)&&!existsSync(path+'.bak'),'Refusing to overwrite an existing private campaign or stage.');
   requireThat(resolve(file)!==resolve(path)&&resolve(file)!==resolve(pendingPath),'Use a separate checkpoint bundle.');
   const body=verifyBundle(JSON.parse(readFileSync(file,'utf8')),expected);
   // Publish the authoritative save last. A process interruption may leave
   // an orphan stage but never a playable save missing its pending request.
   let createdStage=false;
   try{
    if(body.stage){writeSave(pendingPath,body.stage,{create:true});createdStage=true;}
    writeSave(path,body.save,{create:true});
   }catch(error){if(createdStage&&!existsSync(path))rmSync(pendingPath,{force:true});throw error;}
   const s=load();
   if(body.stage)verifiedStage(s,body.stage.requestId);
   return {view:view(s),...(body.stage?{pending:{requestId:body.stage.requestId,needsApproval:body.stage.needsApproval,rollRequest:publicRollRequest(s,body.stage.cmd,body.stage.requestId)??null}}:{})};
  });
 }
 return {
  exportBundle,restoreBundle,
  newSRDCampaign:()=>withSaveLock(path,()=>{const s=waypostDemo(e);s.srdCreation={step:'identity'};writeSave(path,s,{create:true});return view(load());}),
  newCampaign:()=>withSaveLock(path,()=>{const s=waypostDemo(e);s.chatCharacter={step:'identity'};writeSave(path,s,{create:true});return view(load());}),
  newDemo:()=>withSaveLock(path,()=>{writeSave(path,waypostDemo(e),{create:true});return view(load());}),
  newCompanionDemo:()=>withSaveLock(path,()=>{const example=e.validate(JSON.parse(readFileSync(new URL('./campaign/companion-demo.json',import.meta.url),'utf8')));writeSave(path,example,{create:true});return view(load());}),
  resume:(expected)=>{const s=load();if(expected!==undefined)verifyReceipt(s,expected);return view(s);},
  handoff:()=>{const s=load();requireThat(s.events.at(-1)?.command?.type==='sessionCheckpoint','Record a new approved session checkpoint before making a handoff receipt.');return receipt(s);},
  preview:(revision,intent)=>withSaveLock(path,()=>{
   const s=load();signature(s,revision);
   const requestId=randomUUID(),cmd=commandFor(s,intent,'chat-'+requestId);
   const needsApproval=['ruling','companion-upgrade','finalize-character','adopt-waypost-porter','shop-price-adjustment','short-rest','long-rest','wait','change-gear','progression-mode','award-xp','award-milestone','claim-loot','level-up','magical-cunning'].includes(intent.kind);
   // Store only the validated engine command. The public receipt cannot expose any private state.
   const projected=view(s),rollRequest=publicRollRequest(s,cmd,requestId);
   const preview={action:intent.kind,revision:s.revision,requestId,needsApproval,
    ...(intent.kind==='adopt-waypost-porter'?{companion:{name:cmd.pet.name,hp:cmd.pet.hp,role:'Optional non-attacking porter; the player chooses its movement and Dodge.'}}:{}),
    ...(intent.kind==='finalize-character'?{sheet:projected.creation.sheet}:{}),
    ...(intent.kind==='ruling'?{ruling:{intent:cmd.intent,decision:cmd.decision,explanation:cmd.reason,reference:cmd.ruleReference,conditions:cmd.conditions??null,...(cmd.reviewedEffect?{proposedManualUpgrade:cmd.reviewedEffect}:{})}}:{}),
    ...(intent.kind==='companion-upgrade'?{upgrade:{companion:s.actors[cmd.actor].name,name:cmd.edits[0].name,description:cmd.edits[0].description,automatedEffects:false}}:{}),
    ...(intent.kind==='attack'||intent.kind==='help-attack'||intent.kind==='begin'?{target:projected.combat?.targets.find(t=>t.id===cmd.target)?.name??projected.encounters.find(t=>t.id===intent.target)?.name}:{}),
    ...(cmd.type==='guidedSkillCheck'&&cmd.help?{helper:projected.party.find(p=>p.id===cmd.help.helper)?.name}:{}),
    ...(intent.kind==='give-item'?{handoff:e.chatTransferReady(s,cmd)}:{}),
    ...(intent.kind==='change-gear'?{gear:e.chatGearReady(s,cmd)}:{}),
    ...(cmd.type==='chatLoot'?{loot:e.chatLootReady(s,cmd)}:{}),
    ...(cmd.type==='chatProgress'?{progression:e.chatProgressReady(s,cmd)}:{}),
    ...(cmd.type==='chatLevel'?{levelUp:e.chatLevelReady(s,cmd)}:{}),
    ...(cmd.type==='magicalCunning'?{cunning:e.magicalCunningReady(s,cmd)}:{}),
    ...(['move','athlete-move'].includes(intent.kind)?{destination:cmd.destination}:{}),
    ...(intent.kind==='wait'?{wait:e.explorationWaitReady(s,cmd)}:{}),
    ...(intent.kind==='long-rest'?{rest:{minutes:480}}:{}),
    ...(intent.kind==='short-rest'?{rest:{minutes:60,hitDice:cmd.dice,hitDie:s.actors[cmd.actor].hitDie}}:{}),
    ...(intent.kind==='travel'?{destination:projected.destinations.find(t=>t.id===intent.destination)?.label}:{}),
    ...(intent.kind==='checkpoint'?{summary:cmd.summary,nextStep:cmd.nextStep}:{}),
    ...(cmd.type==='cast'&&cmd.rollMode==='player'?{target:projected.combat.targets.find(t=>t.id===cmd.targets[0])?.name}:{}),
    ...(cmd.type==='playerHealingWord'?{target:projected.party.find(t=>t.id===cmd.target)?.name}:{}),
    ...(rollRequest?{rollRequest}:{})};
   writeSave(pendingPath,{requestId,revision:s.revision,fingerprint:digest(s),cmd,needsApproval,commandFingerprint:digest(cmd),...(expertiseCheckAffected(s.actors[cmd.actor],cmd)?{expertiseRule:'rogue-srd-v1',expertiseRequest:digest(rollRequest??null)}:{})});
   return preview;
  }),
  pendingRoll:()=>withSaveLock(path,()=>{
   const {rollRequest}=verifiedPendingRoll(load());
   return {rollRequest};
  }),
  // Emergency pause with an outstanding roll: no new checkpoint command,
  // no reroll, and no modification to either authoritative private file.
  pendingHandoff:()=>withSaveLock(path,()=>{
   const s=load(),{staged}=verifiedPendingRoll(s);
   return pendingReceipt(s,staged);
  }),
  resumePending:(expected)=>withSaveLock(path,()=>{
   const s=load(),{staged,rollRequest}=verifiedPendingRoll(s);
   const exact=pendingReceipt(s,staged);
   requireThat(expected&&Object.keys(exact).every(k=>expected[k]===exact[k]),
    'This save and pending roll do not match the exact private handoff. Do not advance play.');
   return {view:view(s),rollRequest};
  }),
  commit:(requestId,authorization,playerDice,requirePlayerRoll=false)=>withSaveLock(path,()=>{
   const s=load();
   requireThat(requestId!==undefined,'This turn has already been applied or the receipt is invalid.');
   const staged=verifiedStage(s,requestId);
   requireThat(authorization===(staged.needsApproval?'approved':'player-intent'),staged.needsApproval?'The player must explicitly approve this ruling or change.':'Clear player intent is required.');
   const playerRoll=staged.cmd.rollMode==='player'&&(['influence','guidedSkillCheck','tacticalMind','firstAid','hide','attack','cast','shortRest','playerHealingWord','playerDeathSave','playerConcentrationSave'].includes(staged.cmd.type)||staged.cmd.type==='savingThrow'&&!e.playerSavingRequest(s,staged.cmd).automaticFailure);
   if(requirePlayerRoll)requireThat(playerRoll||(staged.cmd.type==='savingThrow'&&staged.cmd.rollMode==='player'&&e.playerSavingRequest(s,staged.cmd).automaticFailure),'This receipt is not for a staged player roll.');
   requireThat(playerRoll?playerDice!==undefined:playerDice===undefined,playerRoll?'Waiting for the player to submit this exact roll.':'Unexpected dice for this action.');
   const applied=e.resolve(s,playerRoll?{...staged.cmd,playerDice}:staged.cmd);
   // A concentration interrupt on a normal enemy weapon or spell attack (including a resolved Deflect decision) resumes that same spent
   // turn. An opportunity interrupt resumes only its suspended movement.
   // A reviewed independent saving-throw effect does not advance time.
   const enemyInterrupt=staged.cmd.type==='playerConcentrationSave'&&['attack','cast','deflectAttack','opportunity','shieldMagicMissile','shieldWeaponAttack','shieldSpellAttack'].includes(s.events.at(-1)?.command?.type);
   const next=['savingThrow','playerDeathSave','playerConcentrationSave'].includes(staged.cmd.type)&&!enemyInterrupt?applied.state:settle(applied.state);
   writeSave(path,next);
   const verified=load();
   requireThat(digest(verified)===digest(next),'The saved turn could not be verified.');
   try{rmSync(pendingPath,{force:true});}catch{ /* replay still rejected by committed event ID */ }
   const d=applied.details;
   // Never return raw details, enemy rolls, AC/DC, source text, event logs, or hidden descriptions.
   const outcome=staged.cmd.type==='attack'?(d.pending?{reactionPending:true,...(d.actionSurge?{actionSurge:true}:{})}:{hit:!!d.hit,...(d.actionSurge?{actionSurge:true}:{}),...(d.hit?{damage:d.damage,critical:!!d.critical}:{}),...(d.roller==='player'?{roller:d.roller,d20:d.dice,kept:d.value,total:d.total,damageDice:d.submittedDamage}:{})}):
    staged.cmd.type==='tacticalMind'?{action:'tactical-mind',skill:d.skill,checkRevision:d.checkRevision,originalTotal:d.originalTotal,d10:d.d10,total:d.total,success:d.success,spent:d.spent,secondWind:d.secondWind}:
    staged.cmd.type==='influence'?{action:'influence',success:d.success,...(d.dice?{skill:d.skill,dice:d.dice,d20:d.d20,modifier:d.modifier,total:d.total,roller:d.roller}:{})}:
    staged.cmd.type==='guidedSkillCheck'?{...(d.combatAction?{action:d.combatAction}:{}),skill:d.skill,d20:d.d20,modifier:d.modifier,guidance:d.guidance,total:d.total,success:d.success,...(d.helpedBy?{helpedBy:d.helpedBy}:{}),...(d.dice?{dice:d.dice,roller:d.roller}:{})}:
    ['shieldMagicMissile','shieldWeaponAttack','shieldSpellAttack'].includes(staged.cmd.type)?{spell:'shield',used:d.shield===true}:
    staged.cmd.type==='playerConcentrationSave'?{roller:d.roller,d20:d.dice,kept:d.value,modifier:d.modifier,bless:d.extra,total:d.total,dc:d.dc,maintained:d.maintained}:
    staged.cmd.type==='playerDeathSave'?{roller:d.roller,d20:d.dice,kept:d.value,bless:d.extra,total:d.total,status:d.status,hp:d.hp,successes:d.successes,failures:d.failures,stable:d.stable,dead:d.dead}:
    staged.cmd.type==='savingThrow'?{ability:staged.cmd.ability,success:d.success,automaticFailure:d.automaticFailure===true,...(d.effect?{effect:d.effect,damage:d.damage,hp:d.hp,tempHp:d.tempHp,concentrationPending:d.concentrationPending===true}:{}),...(d.roller==='player'?{roller:d.roller,d20:d.dice,kept:d.value,modifier:d.modifier,bless:d.extra,total:d.total}:{})}:
    staged.cmd.type==='playerHealingWord'?{spell:d.spell,source:d.source,roller:d.roller,level:d.level,healingDice:d.dice,modifier:d.modifier,healing:d.healing,hp:d.hp,target:d.target}:
    staged.cmd.type==='cast'&&d.spell==='magic-missile'&&d.roller==='player'?{spell:d.spell,level:d.level,roller:d.roller,damageDice:[d.die],hits:d.hits.map(h=>({target:h.id,damage:h.damage}))}:
    staged.cmd.type==='cast'?{spell:d.spell,...(d.hit===undefined?{}:{hit:d.hit}),...(d.damage===undefined?{}:{damage:d.damage}),...(d.level===undefined?{}:{level:d.level}),...(d.roller==='player'?{roller:d.roller,d20:d.attackDice,kept:d.value,total:d.total,critical:d.critical,damageDice:d.submittedDamage}:{})}:
    staged.cmd.type==='administerPotion'?{action:'administer-potion',item:d.item,target:d.target,dice:d.dice,healing:d.healing,hp:d.hp,remaining:d.remaining}:
    staged.cmd.type==='chatLoot'?{action:'claim-loot',gold:d.gold,totalGold:d.totalGold,items:d.items}:
    staged.cmd.type==='chatProgress'?{action:'progression',mode:d.mode,xp:d.xp,pendingLevel:d.pendingLevel}:
    staged.cmd.type==='magicalCunning'?{action:'magical-cunning',minutes:d.minutes,recovered:d.recovered,pactMagic:d.pactMagic,magicalCunning:d.magicalCunning}:
    staged.cmd.type==='chatLevel'?{action:'level-up',level:d.level,...(d.subclass?{subclass:d.subclass}:{}),maxHp:d.maxHp,hp:d.hp,hpIncrease:d.hpIncrease,hitDice:d.hitDice,...(d.actionSurge?{actionSurge:d.actionSurge}:{invocations:d.invocations,preparedSpell:d.preparedSpell,pactMagic:d.pactMagic,magicalCunning:d.magicalCunning}),pendingLevel:d.pendingLevel,manualFeatures:d.manualFeatures}:
    staged.cmd.type==='chatGear'?{action:'change-gear',equipment:d.equipment,ac:d.ac,speed:d.speed,attack:d.attack}:
    staged.cmd.type==='chatTransferItem'?{action:'give-item',item:d.item,quantity:d.quantity,target:d.target,giverRemaining:d.giverRemaining,recipientQuantity:d.recipientQuantity}:
    staged.cmd.type==='firstAid'?{action:'first-aid',target:d.target,stable:d.stable,d20:d.d20,dice:d.dice,modifier:d.modifier,total:d.total}:
    staged.cmd.type==='hide'?{action:'hide',hidden:d.hidden,d20:d.d20,dice:d.dice,modifier:d.modifier,total:d.total}:
    staged.cmd.type==='withdrawHide'?{action:'withdraw-hide',hidden:false}:
    staged.cmd.type==='helpAttack'?{action:'help-attack',actor:staged.cmd.actor,target:staged.cmd.target}:
    staged.cmd.type==='dodge'?{action:'dodge',actor:staged.cmd.actor,dodging:e.dodgeActive(applied.state,applied.state.actors[staged.cmd.actor])}:
    ['dash','disengage','stand'].includes(staged.cmd.type)?{action:staged.cmd.type,movementRemaining:applied.state.combat.economy.move,...(staged.cmd.type==='stand'?{movementCost:d.cost}:staged.cmd.type==='dash'?{movementAdded:applied.state.combat.economy.move-s.combat.economy.move}:{})}:
    staged.cmd.type==='athleteMove'?{action:'athlete-move',position:d.position,moved:d.moved,movementRemaining:d.movementRemaining}:
    staged.cmd.type==='explorationWait'?{action:'wait',minutes:d.minutes,from:d.from,until:d.until}:
    staged.cmd.type==='dropConcentration'?{action:'drop-concentration',spell:d.spell}:
    staged.cmd.type==='secondWind'?{dice:d.dice,modifier:s.actors[staged.cmd.actor].level,healing:d.hp-s.actors[staged.cmd.actor].hp,hp:d.hp,remaining:d.remaining}:
    staged.cmd.type==='longRest'?{minutes:d.minutes,healing:d.healing,hp:d.hp,hitDiceRemaining:d.hitDiceRemaining}:
    staged.cmd.type==='shortRest'?{minutes:d.minutes,hitDice:d.dice,healing:d.healing,hp:d.hp,hitDiceRemaining:d.hitDiceRemaining,...(d.roller==='player'?{roller:d.roller}:{})}:
    staged.cmd.type==='reportWaypost'?{returnedLantern:d.returnedLantern,peaceful:d.peaceful,xp:d.xp,gold:d.gold,totalXP:d.totalXP,totalGold:d.totalGold}:
    staged.cmd.type==='ruling'?{recorded:true,decision:d.decision,noMechanicalChange:true,...(staged.cmd.reviewedEffect?{rulingId:d.rulingId}:{})}:
    staged.cmd.type==='adjudicate'?{recorded:true,companion:verified.actors[staged.cmd.actor].name,upgrade:staged.cmd.edits[0].name,automatedEffects:false}:{applied:true};
   return {saved:true,revision:verified.revision,outcome,view:view(verified)};
  })
 };
}
