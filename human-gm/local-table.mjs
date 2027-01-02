import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { engine } from '../engine.mjs';
import { authoredRoutes, waypostCanReport, quarryScenario } from '../web/waypost-demo.mjs';
import { readSave, withSaveLock, writeSave } from '../save-store.mjs';
import { checkBoundTable } from './private-paths.mjs';

const assets=new Map([
 ['/', ['text/html', 'seat.html']],
 ['/seat.css', ['text/css','seat.css']],
 ['/seat.mjs', ['text/javascript','seat.mjs']],
].map(([route,[mime,file]])=>[route,[mime,readFileSync(new URL(file,import.meta.url))]]));
const security={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer',
 'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
const tokenPattern=/^[0-9a-f]{64}$/;
const actorId=/^[a-z][a-z0-9-]{0,63}$/;
const receiptId=/^[a-z0-9][a-z0-9-]{0,63}$/;
const same=(a,b)=>timingSafeEqual(Buffer.from(a),Buffer.from(b));
function denied(status,message){throw Object.assign(Error(message),{status});}
const current=s=>s.combat?.pending?.reactors[0]??s.combat?.order[s.combat.index];
const sameScene=(s,a)=>!s.maps||a.mapId===s.activeMap;
import { localEncounter } from '../web/local-encounter.mjs';
const scenario=s=>s.campaign?.id===quarryScenario.id?quarryScenario:s.campaign?.id==='local-encounter-v1'?localEncounter(s.localEncounter):null;
const hostedWaypost=s=>s.localPlayerSeats==='two-reviewed-pcs-v1'&&['waypost-mini',quarryScenario.id,'local-encounter-v1'].includes(s.campaign?.id);
const liveSentinel=s=>hostedWaypost(s)&&s.activeMap==='waypost'&&s.combat?.order.includes('sentinel')&&s.actors.sentinel?.hp>0;
const revealedSentinel=s=>{
 if(!liveSentinel(s))return false;
 const start=s.events.findLastIndex(event=>event.command?.type==='start');
 return start>=0&&(s.events[start].command.revealSentinel===true||
  s.events.slice(start+1).some(event=>event.command?.type==='revealWaypostSentinel'));
};
// Sharing is encounter-local, explicitly approved by the human GM, and
// revocable. It discloses only legal ally spell/First Aid targets, not party sheets,
// position, inventory, HP totals or other private actor information.
const partyHealingActors=s=>hostedWaypost(s)?(s.combat?.order??[]).filter(id=>s.actors[id]?.control==='player'&&sameScene(s,s.actors[id])):[];
const partyHealingShared=s=>{
 if(partyHealingActors(s).length!==2)return false;
 const start=s.events.findLastIndex(event=>event.command?.type==='start');
 return start>=0&&s.events.slice(start+1).findLast(event=>event.command?.type==='setLocalPartyHealing')?.command.shared===true;
};
const sharedAllies=(s,actor)=>partyHealingShared(s)?partyHealingActors(s).filter(id=>id!==actor):[];
const atCheckpoint=s=>s.events.some(event=>event.command?.type==='sessionCheckpoint');
const waypostAction=s=>{
 if(!hostedWaypost(s))return null;
 if(s.combat?.order.includes('sentinel')&&s.actors.sentinel?.hp===0)return 'finish';
 if(authoredRoutes(s).some(route=>route.id==='warden'))return 'travel';
 if(waypostCanReport(s))return 'report';
 if(!s.combat&&s.activeMap==='warden'&&s.quests.lantern?.status==='completed'&&!atCheckpoint(s))return 'checkpoint';
 return null;
};
// A coordinate grid, not a dungeon reveal: never send terrain, walls, links, hidden features,
// other player seats, or an unrevealed opponent in this projection.
function seatBoard(s,actors){
 const m=s.maps?.[s.activeMap]??s.map;
 if(!m||![m.width,m.height].every(n=>Number.isInteger(n)&&n>0&&n<=200))return null;
 return {width:m.width,height:m.height,tokens:actors
  .filter(([,a])=>a?.pos&&Number.isInteger(a.pos.x)&&Number.isInteger(a.pos.y)&&a.pos.x>=0&&a.pos.y>=0&&a.pos.x<m.width&&a.pos.y<m.height)
  .map(([kind,a])=>({kind,name:a.name,x:a.pos.x,y:a.pos.y}))};
}
const steps={north:[0,-1],east:[1,0],south:[0,1],west:[-1,0]};
function stepCommand(s,a,dir,base){
 if(!Object.hasOwn(steps,dir))return null;
 const [dx,dy]=steps[dir],p={x:a.pos.x+dx,y:a.pos.y+dy};
 return {...base,type:'move',actor:a.id,path:[p]};
}
function seatSteps(e,s,a,gm){
 const c=s.combat;
 if(!c||c.pending||c.economy.move<5||current(s)!==a?.id||a.hp<=0)return [];
 // Player previews are limited to the explicitly shared encounter and discovered cells.
 if(!gm&&!revealedSentinel(s))return [];
 const known=gm||s.config?.fogOfWar===false?null:s.maps?.[s.activeMap]?.discovered??[];
 return Object.keys(steps).filter(dir=>{
  const cmd=stepCommand(s,a,dir,{id:'table-movement-preview',expectedRevision:s.revision,playerApproved:!gm});
  const [p]=cmd.path;
  if(known&&!known.some(q=>q.x===p.x&&q.y===p.y))return false;
  // A discarded resolution uses the same terrain, budget and reaction rules as a real step.
  try{e.resolve(s,cmd);return true;}catch{return false;}
 });
}
// Pure capability summary: never resolve a healing action while producing a view
// because it would consume RNG. The engine still validates the submitted action.
function recoveryChoices(e,s,a){
 const c=s.combat;
 if(!c||c.pending||current(s)!==a.id||a.hp<=0||a.death.dead||
   a.conditions.some(x=>['paralyzed','unconscious'].includes(x)))return {};
 if(a.conditions.some(x=>['stunned','incapacitated'].includes(x))){const posture=e.localPostureState(s,a.id);return Object.hasOwn(posture,'standCost')?{standCost:posture.standCost}:{};}
 const speed=a.conditions.includes("restrained")?0:a.speed,posture=s.localPlayerSeats==="two-reviewed-pcs-v1"?e.localPostureState(s,a.id):{...(a.conditions.includes("prone")&&speed>0&&c.economy.move>=Math.floor(speed/2)?{standCost:Math.floor(speed/2)}:{})},potions=e.healingPotionCount(a);
 return {
  ...(Object.hasOwn(posture,"standCost")?{standCost:posture.standCost}:{}),
  ...(c.economy.bonus&&a.class==='fighter'&&a.resources?.secondWind?.current>0?{secondWind:a.resources.secondWind.current}:{}),
  ...(c.economy.bonus&&potions>0?{healingPotions:potions}:{})
 };
}
const revealedAttacks=(e,s,actor)=>revealedSentinel(s)?e.localPlayerAttacks(s,actor).filter(t=>t.target==='sentinel'):[];
const seatShove=(e,s,actor,effect)=>revealedSentinel(s)?e.localShoveTargets(s,actor,effect).filter(t=>t.target==='sentinel'):[];
const seatUnarmed=(e,s,actor)=>revealedSentinel(s)?e.localUnarmedTargets(s,actor).filter(t=>t.target==='sentinel'):[];
const seatHelp=(e,s,actor)=>revealedSentinel(s)?e.localHelpTargets(s,actor).filter(t=>t.target==="sentinel"):[];
const seatFirstAid=(e,s,actor)=>e.localFirstAidTargets(s,actor).filter(t=>sharedAllies(s,actor).includes(t.target));
const seatHealerKit=(e,s,actor)=>e.localHealerKitTargets(s,actor).filter(t=>sharedAllies(s,actor).includes(t.target));
const seatPotions=(e,s,actor)=>e.localPotionTargets(s,actor).filter(t=>sharedAllies(s,actor).includes(t.target));
const seatSpells=(e,s,actor)=>e.localPlayerSpells(s,actor,revealedSentinel(s)?["sentinel"]:[],sharedAllies(s,actor));
// Only the recipient sees their own last direct-attack concentration check.
// Never include the event, attacker identity, other target data or hidden actors.
function concentrationStatus(s,a){
 const start=s.events.findLastIndex(event=>event.command?.type==='start');
 const check=s.combat&&start>=0?s.events.slice(start+1).findLast(event=>event.command?.type==='attack'&&event.command.target===a.id&&event.details?.concentration)?.details.concentration:null;
 return {
  ...(a.concentration?.spell==='bless'?{concentration:{spell:'bless',expiresRound:a.concentration.expiresRound}}:{}),
  ...(Object.values(s.actors).some(p=>p.concentration?.spell==='bless'&&p.concentration.targets.includes(a.id))?{blessed:true}:{}),
  ...(check?{concentrationCheck:{dc:check.dc,die:check.die,extra:check.extra,total:check.total,maintained:check.maintained}}:{})
 };
}
// The authoritative endTurn transaction rolls the next actor's death save.
 // Only that actor's seat receives the die and own counters, never the event,
 // previous actor, enemy identity, or another player's death state.
function deathStatus(s,a){
 const start=s.events.findLastIndex(event=>event.command?.type==='start');
 const turn=s.combat&&start>=0?s.events.slice(start+1).findLast(event=>event.command?.type==='endTurn'&&event.details?.nextActor===a.id):null;
 const last=Number.isInteger(turn?.details?.deathSave)?turn.details.deathSave:null;
 return {...(a.hp===0?{downed:{success:a.death.success,failure:a.death.failure,stable:!!a.death.stable,dead:!!a.death.dead}}:{}),...(last!==null?{lastDeathSave:last}:{})};
}
// The published receipt contains two fields only. The underlying check and its
// private reason, DC, dice, modifiers and all other actor details remain GM-only.
function sharedCheck(s,actor){
 const boundary=s.events.findLastIndex(x=>["enterMap","start","endCombat"].includes(x.command?.type));
 const last=s.events.slice(boundary+1).findLast(x=>x.command?.type==="localGmShareCheck"&&x.command.actor===actor);
 return last&&["str","dex","con","int","wis","cha"].includes(last.details?.ability)&&typeof last.details?.success==="boolean"?
  {sharedCheck:{ability:last.details.ability,success:last.details.success}}:{};
}
// A player's own dice/total are visible, never the secret DC, adjudication,
// modifiers, reason, target of another player's request or a raw receipt.
function requestedSaveRoll(s,actor){
 const boundary=s.events.findLastIndex(x=>["start","endCombat","enterMap"].includes(x.command?.type));
 const last=s.events.slice(boundary+1).findLast(x=>x.command?.type==="localPlayerRollRequestedSave"&&x.command.actor===actor);
 const d=last?.details;
 return d&&["str","dex","con","int","wis","cha"].includes(d.ability)?
  {requestedSaveResult:{ability:d.ability,dice:Array.isArray(d.dice)?d.dice:[],total:Number.isFinite(d.total)?d.total:null}}:{};
}
const viewFor=(e,s,actor)=>{
 const a=s.actors[actor],c=s.combat,active=current(s),ownTurn=active===actor,canAct=a?.hp>0&&!a.death.dead&&!a.conditions.some(x=>['incapacitated','stunned','paralyzed','unconscious'].includes(x));
 if(!a||!sameScene(s,a))return {revision:s.revision,sceneAvailable:false};
 // Do not use the global DM projection: this seat gets only its own token and turn data.
 const request=e.localGmRequestedSave(s);
 return {revision:s.revision,sceneAvailable:true,location:s.location,
   ...(request?{reviewedSavePending:true,...(request.command.actor===actor?{reviewedSaveRequest:{ability:request.command.ability,requestRevision:request.revision}}:{})}:{}),
  ...(revealedSentinel(s)?{notice:'The GM revealed '+s.actors.sentinel.name+' on the map.'}:{}),
  board:seatBoard(s,[['self',a],...(revealedSentinel(s)?[['opponent',s.actors.sentinel]]:[])]),
  ...(hostedWaypost(s)&&s.quests.lantern?.status==='completed'?{outcome:(scenario(s)?.outcome??'Lantern returned')+(atCheckpoint(s)?' · Session saved':'')}:{}),
  self:{id:a.id,name:a.name,hp:a.hp,maxHp:a.maxHp,
  position:{x:a.pos.x,y:a.pos.y},conditions:[...a.conditions],...(e.localDodgeState(s,a.id).active?{dodging:true}:{}),...(a.helpAgainst==="sentinel"&&revealedSentinel(s)?{helping:true}:{}),...concentrationStatus(s,a),...deathStatus(s,a),...sharedCheck(s,actor),...requestedSaveRoll(s,actor),...(a.inventory.some(i=>i.id==="healers-kit")?{healerKitUses:e.localKitUses(s,a.id)}:{})},
  ...(e.localRestChoice(s,actor)?{rest:e.localRestChoice(s,actor)}:{}),
  combat:c?{round:c.round,ownTurn,
   ...(c.pending?.type==='shove'&&c.pending.attacker===a.id?{shovePending:true}:{}),
   ...((()=>{const start=s.events.findLastIndex(e=>e.command?.type==='start'),last=start<0?null:s.events.slice(start+1).findLast(e=>e.details?.attacker===a.id&&e.command?.type==='localShoveSave');return last?{lastShove:{shoved:last.details.shoved,...(last.details.outcome?{outcome:last.details.outcome}:{})}}:{}})()),
   ...(ownTurn&&c.pending?{reaction:c.pending.type==='deflect'?'deflect':'opportunity',...(c.pending.type==='opportunity'&&c.pending.mover==='sentinel'&&revealedSentinel(s)?{opportunityAttack:true}:{})}:{}),
   ...(ownTurn&&!c.pending?{movement:a.hp>0?c.economy.move:0,...(c.economy.disengaged&&a.hp>0?{disengaged:true}:{}),steps:seatSteps(e,s,a,false),action:canAct&&c.economy.action,bonus:canAct&&c.economy.bonus,dodge:e.localDodgeState(s,a.id).available,dropProne:e.localPostureState(s,a.id).dropProne,help:seatHelp(e,s,actor),firstAid:seatFirstAid(e,s,actor),healerKit:seatHealerKit(e,s,actor),allyPotions:seatPotions(e,s,actor),recovery:recoveryChoices(e,s,a),attacks:revealedAttacks(e,s,actor),unarmed:seatUnarmed(e,s,actor),shove:seatShove(e,s,actor),push:seatShove(e,s,actor,'push'),spells:seatSpells(e,s,actor)}:{}),
  }:null};
};
async function body(req){
 if((req.headers['content-type']??'').split(';')[0]!=='application/json')denied(415,'Use application/json.');
 let n=0;const parts=[];
 for await(const chunk of req){n+=chunk.length;if(n>6000)denied(413,'Request is too large.');parts.push(chunk);}
 let input;try{input=JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{denied(400,'Invalid request body.');}
 if(!input||typeof input!=='object'||Array.isArray(input))denied(400,'Invalid request body.');
 return input;
}
const send=(res,status,data)=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8',...security});res.end(JSON.stringify(data));};

function validateTable({path,gmToken,seats,tableId,e=engine(Math.random,{localPlayerSeats:true})}, reviewedOnly=false){
 if(!Array.isArray(seats)||seats.length!==2)
  denied(400,'The private credentials file needs exactly two entries in seats, one for each player.');
 const invalidId=seats.findIndex(x=>!x||typeof x.actor!=='string'||!actorId.test(x.actor));
 if(invalidId!==-1)
  denied(400,'Seat '+(invalidId+1)+' needs a valid actor ID. Use the ID from the private save, not the display name.');
 if(seats[0].actor===seats[1].actor)
  denied(400,'The two seats use the same actor ID. Assign a different player character to each seat.');
 if(typeof gmToken!=='string'||!tokenPattern.test(gmToken))
  denied(400,'gmToken must be 64 lowercase hexadecimal characters. Generate it privately before retrying.');
 const invalidToken=seats.findIndex(x=>typeof x.token!=='string'||!tokenPattern.test(x.token));
 if(invalidToken!==-1)
  denied(400,'Seat '+(invalidToken+1)+' needs a token of 64 lowercase hexadecimal characters. Generate it privately before retrying.');
 if(new Set([gmToken,...seats.map(x=>x.token)]).size!==3)
  denied(400,'The GM and both seats must have different tokens. Replace the duplicate in the private credentials file.');
 let boundPath=tableId===undefined?null:checkBoundTable(path,{backup:true});
 const load=()=>readSave(boundPath?checkBoundTable(boundPath,{backup:true}):path,e.validate);
 const opted=seats.map(s=>({token:s.token,actor:s.actor}));
 let expectedTableId=tableId;
 function validateSeats(s,startup=false){
  if(s.localTableId!==expectedTableId)denied(409,"The credentials belong to a different private table. Check the save and seat-file pairing.");
  const out=opted.flatMap((seat,i)=>Object.hasOwn(s.actors,seat.actor)&&e.playerControlled(s.actors[seat.actor])&&
    (!s.localPlayerSeats||s.actors[seat.actor].control==='player')?[]:[i+1]);
  if(out.length)denied(409,startup?
    (out.length===2?'Seats 1 and 2 do not match':'Seat '+out[0]+' does not match')+
    ' eligible player actors in this save. Check that you paired the right files and copied the actor IDs, not display names.':
    'This save does not match the configured player seats.');
 }
 let saved;
 try{saved=load();}
 catch{denied(422,'The private save is missing, unreadable or invalid. Check the save argument or retry with a known-good copy.');}
 if(reviewedOnly&&saved.localPlayerSeats!=='two-reviewed-pcs-v1')
  denied(409,'Create a private table from two independently reviewed characters before generating seat credentials.');
 if(reviewedOnly){expectedTableId=saved.localTableId;if(expectedTableId!==undefined)boundPath=checkBoundTable(path,{backup:true});}
 validateSeats(saved,true);
 return {path:boundPath??path,e,gmToken,opted,load,validateSeats,tableId:expectedTableId};
}

export function checkLocalHumanTable(options,{reviewedOnly=false}={}){const {tableId}=validateTable(options,reviewedOnly);return reviewedOnly?{tableId}:undefined;}

/** Trusted local operator passes one DM secret and distinct explicit one-actor seat assignments. */
export function createLocalHumanTable(options){
 const {path,e,gmToken,opted,load,validateSeats}=validateTable(options);
 function auth(req){
  const header=req.headers.authorization??'';
  if(!header.startsWith('Bearer '))denied(401,'A local table credential is required.');
  const token=header.slice(7);
  if(!tokenPattern.test(token))denied(401,'Invalid table credential.');
  if(same(token,gmToken))return {gm:true};
  const seat=opted.find(s=>same(token,s.token));
  if(!seat)denied(401,'Invalid table credential.');
  return {gm:false,actor:seat.actor};
 }
 function command(s,actor,input){
  if(!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision!==s.revision)denied(409,'The shared campaign changed. Load the latest view.');
  if(typeof input.id!=='string'||!receiptId.test(input.id))denied(400,'A valid action ID is required.');
  const id='table-'+(actor.gm?'gm':actor.actor)+'-'+input.id;
  if(s.events.some(event=>event.id===id))denied(409,'That action has already been applied.');
  const base={id,expectedRevision:s.revision};
  const pending=e.localGmRequestedSave(s);
  if(input.type==='roll-requested-save'||input.type==='cancel-requested-save'){
   const rolling=input.type==='roll-requested-save';
   if(rolling?(actor.gm||input.actor!==actor.actor):!actor.gm)denied(403,'That reviewed saving throw is not assigned to this seat.');
   if(!pending)denied(409,'No reviewed saving throw is pending.');
   if(rolling&&pending.command.actor!==actor.actor)denied(403,'That reviewed saving throw is not assigned to this seat.');
   if(Object.keys(input).some(k=>!['type','id','expectedRevision','requestRevision',...(rolling?['actor']:[])].includes(k))||!Number.isSafeInteger(input.requestRevision))denied(400,'Use the reviewed saving throw receipt; the engine determines the roll.');
   if(input.requestRevision!==pending.revision)denied(409,'That reviewed saving throw has changed.');
   return {...base,type:rolling?'localPlayerRollRequestedSave':'localGmCancelRequestedSave',actor:pending.command.actor,requestRevision:pending.revision,...(rolling?{playerApproved:true}:{dmApproved:true})};
  }
  if(pending)denied(409,'Resolve or cancel the reviewed saving throw first.');
  const rest=e.localRestState(s);
  if(input.type==='open-rest'||input.type==='close-rest'){
   if(!actor.gm)denied(403,'Only the GM may open or close a reviewed rest.');
   const opening=input.type==='open-rest';
   if(Object.keys(input).some(k=>!['type','id','expectedRevision',...(opening?['kind']:[])].includes(k)))denied(400,'Rest has no client recipient or recovery amount.');
   if(opening&&!['short','long'].includes(input.kind))denied(400,'Choose short or long rest.');
   if(opening?!e.localRestCanOpen(s):!rest)denied(409,'That rest window is unavailable.');
   return {...base,type:opening?'openLocalRest':'closeLocalRest',...(opening?{kind:input.kind}:{}),dmApproved:true};
  }
  if(input.type==='take-rest'){
   if(actor.gm||input.actor!==actor.actor)denied(403,'Only the assigned player may accept their rest.');
   const choice=e.localRestChoice(s,actor.actor);
   if(!choice||choice.done)denied(409,'You have no reviewed rest available.');
   const short=choice.kind==='short';
   if(Object.keys(input).some(k=>!['type','id','expectedRevision','actor',...(short?['dice']:[])].includes(k)))denied(400,'Rest recovery is determined by the engine.');
   if(short&&(!Number.isInteger(input.dice)||input.dice<0||input.dice>choice.hitDice))denied(400,'Choose an available number of Hit Dice.');
   return {...base,actor:actor.actor,type:short?'shortRest':'longRest',...(short?{dice:input.dice}:{dmApproved:true}),playerApproved:true};
  }
  if(rest)denied(409,'The GM must close the reviewed rest before continuing.');
  if(input.type==='start'){
   if(!actor.gm)denied(403,'Only the GM may start an encounter.');
   if(s.combat)denied(409,'An encounter is already active.');
   if(!Array.isArray(input.participants)||input.participants.length<2||input.participants.length>20||
     !input.participants.every(id=>typeof id==='string'&&Object.hasOwn(s.actors,id)))denied(400,'Choose encounter participants.');
   if(input.revealSentinel===true&&(!hostedWaypost(s)||!input.participants.includes('sentinel')))denied(400,'Include the sentinel before revealing it.');
   return {...base,type:'start',participants:input.participants,...(input.revealSentinel===true?{revealSentinel:true}:{})};
  }
  if(input.type==='set-movement-opening'){
   if(!actor.gm)denied(403,'Only the GM may open or close a wall edge.');
   const {x,y,axis,open}=input;
   if(!Number.isInteger(x)||!Number.isInteger(y)||!['east','south'].includes(axis)||typeof open!=='boolean')denied(400,'Choose a wall edge and its intended opening state.');
   return {...base,type:'setLocalMovementOpening',edge:{x,y,axis},open,dmApproved:true};
  }
  if(input.type==='gm-opponent-size'){
   if(!actor.gm)denied(403,'Only the GM may review opponent size.');
   if(Object.keys(input).some(k=>!['type','id','expectedRevision','actor','size','reason'].includes(k))||!['unknown','tiny','small','medium','large','huge','gargantuan'].includes(input.size)||typeof input.reason!=='string'||!input.reason.trim()||input.reason.length>200)denied(400,'Choose the size and enter a reason.');
   const choice=e.localOpponentSize(s);
   if(!choice||choice.actor!==input.actor||choice.size===input.size)denied(409,'That size change is unavailable.');
   return {...base,type:'localOpponentSize',actor:choice.actor,size:input.size,reason:input.reason.trim(),dmApproved:true};
  }
  if(input.type==='gm-saving-throw'||input.type==='gm-request-saving-throw'){
   if(!actor.gm)denied(403,'Only the GM may request a reviewed saving throw.');
   if(Object.keys(input).some(k=>!['type','id','expectedRevision','actor','ability','dc','mode','reason'].includes(k))||!['str','dex','con','int','wis','cha'].includes(input.ability)||!Number.isInteger(input.dc)||input.dc<1||input.dc>40||![-1,0,1].includes(input.mode)||typeof input.reason!=='string'||!input.reason.trim()||input.reason.length>200)denied(400,'Choose a saving throw, DC, roll mode and private reason.');
   if(!e.localGmSavingThrowTargets(s).some(q=>q.actor===input.actor))denied(409,'That saving throw is unavailable.');
   const request=input.type==='gm-request-saving-throw';
   if(request&&s.actors[input.actor]?.control!=='player')denied(409,'Choose a living player for a requested roll.');
   return {...base,type:request?'localGmRequestSave':'localGmSavingThrow',actor:input.actor,ability:input.ability,dc:input.dc,mode:input.mode,reason:input.reason.trim(),dmApproved:true};
  }
  if(input.type==='gm-ability-check'){
   if(!actor.gm)denied(403,'Only the GM may request a reviewed ability check.');
   if(Object.keys(input).some(k=>!['type','id','expectedRevision','actor','ability','dc','mode','proficiency','sense','reason','passive'].includes(k))||(Object.hasOwn(input,'passive')&&typeof input.passive!=='boolean')||(input.passive&&input.ability!=='wis')||!['str','dex','con','int','wis','cha'].includes(input.ability)||!Number.isInteger(input.dc)||input.dc<1||input.dc>40||![-1,0,1].includes(input.mode)||![0,1,2].includes(input.proficiency)||!['none','hearing','sight'].includes(input.sense)||typeof input.reason!=='string'||!input.reason.trim()||input.reason.length>200)denied(400,'Choose an ability, DC, proficiency, sense, roll mode and private reason.');
   if(!e.localGmAbilityCheckTargets(s).some(q=>q.actor===input.actor))denied(409,'That ability check is unavailable.');
   return {...base,type:'localGmAbilityCheck',actor:input.actor,ability:input.ability,dc:input.dc,mode:input.mode,proficiency:input.proficiency,sense:input.sense,...(input.passive?{passive:true}:{}),reason:input.reason.trim(),dmApproved:true};
  }
  if(input.type==='gm-share-check'){
   if(!actor.gm)denied(403,'Only the GM may share a reviewed check outcome.');
   if(Object.keys(input).some(k=>!['type','id','expectedRevision','actor','checkRevision'].includes(k))||!Number.isSafeInteger(input.checkRevision))denied(400,'Select the reviewed check receipt.');
   const q=e.localGmCheckShare(s);
   if(!q||q.actor!==input.actor||q.checkRevision!==input.checkRevision)denied(409,'That check outcome cannot be shared.');
   return {...base,type:'localGmShareCheck',actor:q.actor,checkRevision:q.checkRevision,dmApproved:true};
  }
  if(input.type==='gm-condition'){
   if(!actor.gm)denied(403,'Only the GM may adjudicate a condition.');
   if(Object.keys(input).some(key=>!['type','id','expectedRevision','actor','condition','change','reason'].includes(key))||typeof input.reason!=='string'||!input.reason.trim()||input.reason.length>200||!['poisoned','prone','blinded','restrained','paralyzed','stunned','incapacitated','deafened','frightened'].includes(input.condition)||!['apply','remove'].includes(input.change))denied(400,'Choose a reviewed condition and enter its reason.');
   if(!e.localConditionChoices(s).some(q=>q.actor===input.actor&&q.condition===input.condition&&q.change===input.change))denied(409,'That condition change is unavailable.');
   return {...base,type:'localCondition',actor:input.actor,condition:input.condition,change:input.change,reason:input.reason.trim(),dmApproved:true};
  }
  if(input.type==='set-party-healing'){
   if(!actor.gm)denied(403,'Only the GM may share party healing targets.');
   if(Object.keys(input).some(key=>!['type','id','expectedRevision','shared'].includes(key))||typeof input.shared!=='boolean')denied(400,'Choose whether to share party healing targets.');
   if(partyHealingActors(s).length!==2||s.combat.pending||partyHealingShared(s)===input.shared)denied(409,'That party healing share is unavailable.');
   return {...base,type:'setLocalPartyHealing',shared:input.shared,dmApproved:true};
  }
  if(input.type==='reveal-sentinel'){
   if(!actor.gm)denied(403,'Only the GM may reveal the opponent.');
   if(!liveSentinel(s)||revealedSentinel(s))denied(409,'That reveal is not available.');
   return {...base,type:'revealWaypostSentinel',dmApproved:true};
  }
  if(['finish','travel','report','checkpoint'].includes(input.type)){
   if(!actor.gm)denied(403,'Only the GM may advance this scene.');
   if(waypostAction(s)!==input.type)denied(409,'That Waypost step is not available.');
   if(input.type==='finish')return {...base,type:'endCombat'};
   if(input.type==='travel'){
    const route=authoredRoutes(s).find(r=>r.id==='warden');
    return {...base,type:'enterMap',mapId:route.id,minutes:route.minutes,positions:route.positions,dmApproved:true};
   }
   if(input.type==='report')return {...base,type:'quest',quest:'lantern',status:'completed',progress:1};
   return {...base,type:'sessionCheckpoint',summary:scenario(s)?.summary??'Both adventurers returned the lantern to the road warden.',nextStep:scenario(s)?.end??'The Waypost adventure is complete.',dmApproved:true};
  }
  if(typeof input.actor!=='string'||!Object.hasOwn(s.actors,input.actor))denied(403,'That actor is not assigned to this seat.');
  const a=s.actors[input.actor];
  if(actor.gm?e.playerControlled(a):input.actor!==actor.actor)denied(403,'That actor is not assigned to this seat.');
  if(!s.combat||current(s)!==a.id)denied(409,'Wait for this actor’s turn or reaction.');
  const turn={...base,actor:a.id,playerApproved:!actor.gm};
  if(s.combat.pending){
   if(s.combat.pending.type==='shove'){
    if(!actor.gm)denied(403,'Only the GM-controlled defender chooses this saving throw.');
    if(input.type!=='shove-save')denied(409,'Resolve the pending shove save first.');
    if(Object.keys(input).some(k=>!['type','actor','id','expectedRevision','ability'].includes(k))||!['str','dex'].includes(input.ability))denied(400,'Choose Strength or Dexterity; the engine determines the save.');
    return {...base,type:'localShoveSave',actor:a.id,ability:input.ability,dmApproved:true};
   }
   if(input.type==='opportunity-attack'){
    if(s.combat.pending.type!=='opportunity')denied(409,'No opportunity attack is pending.');
    if(!actor.gm&&(s.combat.pending.mover!=='sentinel'||!revealedSentinel(s)))denied(403,'That target has not been shared with your seat.');
    // The authoritative pending movement selects the target and the engine
    // selects the legal melee weapon; never accept a client target or roll.
    if(Object.hasOwn(input,'target')||Object.hasOwn(input,'attackId')||Object.hasOwn(input,'mode')||Object.hasOwn(input,'cover'))denied(400,'The pending reaction determines the attack.');
    return {...turn,type:'opportunity',choice:'attack'};
   }
   if(input.type!=='decline-reaction')denied(409,'Resolve the reaction decision first.');
   return {...turn,type:s.combat.pending.type==='deflect'?'deflectAttack':'opportunity',choice:'decline'};
  }
  if(input.type==='end-turn'&&Object.keys(input).some(k=>!['type','actor','id','expectedRevision'].includes(k)))denied(400,'The engine determines the next turn and death save.');
  if(a.hp===0&&input.type!=='end-turn')denied(409,'That actor cannot act while downed.');
  if(!actor.gm&&(input.type==='dash'||input.type==='disengage'))return {...turn,type:input.type};
  if(input.type==='drop-prone'||(actor.gm&&input.type==='stand')){
   if(Object.keys(input).some(k=>!['type','actor','id','expectedRevision'].includes(k)))denied(400,'The engine determines posture and movement cost.');
   const posture=e.localPostureState(s,a.id);
   if(input.type==='drop-prone'?!posture.dropProne:!Object.hasOwn(posture,'standCost'))denied(409,'That posture change is unavailable.');
   return {...turn,type:input.type==='drop-prone'?'localDropProne':'stand',...(actor.gm?{dmApproved:true}:{})};
  }
  if(!actor.gm&&['stand','second-wind','healing-potion'].includes(input.type)){
   if(Object.keys(input).some(key=>!['type','actor','id','expectedRevision'].includes(key)))denied(400,'The engine determines the recovery action.');
   const choices=recoveryChoices(e,s,a);
   const [key,type]=({stand:['standCost','stand'],'second-wind':['secondWind','secondWind'],'healing-potion':['healingPotions','potion']})[input.type];
   if(!Object.hasOwn(choices,key))denied(409,'That recovery action is unavailable.');
   return {...turn,type};
  }
  if(input.type==='dodge'){
   if(Object.keys(input).some(key=>!['type','actor','id','expectedRevision'].includes(key)))denied(400,'Dodge has no client roll, duration or target.');
   if(!e.localDodgeState(s,a.id).available)denied(409,'Dodge is not available.');
   return {...turn,type:'dodge'};
  }
  if(input.type==='administer-potion'){
   if(actor.gm)denied(403,'Only the assigned player may administer their potion.');
   if(Object.keys(input).some(key=>!['type','actor','id','expectedRevision','target'].includes(key)))denied(400,'The engine determines the potion and healing.');
   if(!sharedAllies(s,a.id).includes(input.target))denied(403,'That target has not been shared with your seat.');
   if(!seatPotions(e,s,a.id).some(t=>t.target===input.target))denied(409,'Allied potion is unavailable.');
   return {...turn,type:'localAdministerPotion',target:input.target};
  }
  if(input.type==='healer-kit'){
   if(actor.gm)denied(403,'The healer kit is for the assigned player.');
   if(Object.keys(input).some(key=>!['type','actor','id','expectedRevision','target'].includes(key)))denied(400,'The engine determines the kit charge and stabilization.');
   if(!sharedAllies(s,a.id).includes(input.target))denied(403,'That target has not been shared with your seat.');
   if(!seatHealerKit(e,s,a.id).some(t=>t.target===input.target))denied(409,'Healer kit is unavailable.');
   return {...turn,type:'localHealerKit',target:input.target};
  }
  if(input.type==='first-aid'){
   if(actor.gm)denied(403,'First Aid is for the assigned player.');
   if(Object.keys(input).some(key=>!['type','actor','id','expectedRevision','target'].includes(key)))denied(400,'The engine determines the First Aid check.');
   if(!sharedAllies(s,a.id).includes(input.target))denied(403,'That target has not been shared with your seat.');
   if(!seatFirstAid(e,s,a.id).some(t=>t.target===input.target))denied(409,'First Aid is unavailable.');
   return {...turn,type:'localFirstAid',target:input.target};
  }
  if(input.type==='help'){
   if(actor.gm)denied(403,'This reviewed Help choice is for the assigned player.');
   if(Object.keys(input).some(key=>!['type','actor','id','expectedRevision','target'].includes(key)))denied(400,'Help has no client recipient, roll or duration.');
   if(input.target!=='sentinel'||!revealedSentinel(s))denied(403,'That target has not been shared with your seat.');
   if(!seatHelp(e,s,a.id).some(t=>t.target===input.target))denied(409,'Help is unavailable.');
   return {...turn,type:'localHelp',target:input.target};
  }
  if(input.type==='end-turn')return {...turn,type:'endTurn'};
  if(input.type==='step'){
   if(typeof input.direction!=='string'||!seatSteps(e,s,a,actor.gm).includes(input.direction))denied(409,'That step is unavailable.');
   return stepCommand(s,a,input.direction,turn);
  }
  if(input.type==='move'&&actor.gm&&Number.isInteger(input.x)&&Number.isInteger(input.y))return {...turn,type:'moveTo',destination:{x:input.x,y:input.y}};
  // Accept only the deliberately revealed opponent, never a guessed hidden identifier.
  if(input.type==='end-concentration'&&!actor.gm){
   if(!a.concentration||Object.keys(input).some(key=>!['type','actor','id','expectedRevision'].includes(key)))denied(409,'Concentration is not available to end.');
   return {...turn,type:'endLocalConcentration'};
  }
  if(input.type==='cast'&&!actor.gm){
   const multi=Object.hasOwn(input,'targets');
   const allowed=['type','actor','id','expectedRevision','spell','level',multi?'targets':'target'];
   if(Object.keys(input).some(key=>!allowed.includes(key)))denied(400,'Spell effects and modifiers are determined by the engine.');
   if(multi){
    if(input.spell!=='bless'||!Array.isArray(input.targets)||input.targets.length!==2||input.targets.some(id=>typeof id!=='string')||new Set(input.targets).size!==2)denied(400,'Choose one available paired Bless option.');
    const shared=sharedAllies(s,a.id);
    if(input.targets.some(id=>id!==a.id&&!shared.includes(id)))denied(403,'That spell target has not been shared with your seat.');
    const choice=seatSpells(e,s,a.id).find(x=>x.spell===input.spell&&x.level===input.level&&x.targets?.length===2&&x.targets.every(id=>input.targets.includes(id)));
    if(!choice)denied(409,'That spell is unavailable.');
    return {...turn,type:'cast',spell:choice.spell,level:choice.level,targets:choice.targets};
   }
   if(input.target!==a.id&&(input.target!=='sentinel'||!revealedSentinel(s))&&!sharedAllies(s,a.id).includes(input.target))denied(403,'That spell target has not been shared with your seat.');
   const choice=seatSpells(e,s,a.id).find(x=>!x.targets&&x.spell===input.spell&&x.level===input.level&&x.target===input.target);
   if(!choice)denied(409,'That spell is unavailable.');
   return {...turn,type:'cast',spell:choice.spell,level:choice.level,...(choice.spell==='magic-missile'?{targets:Array(choice.level+2).fill(choice.target)}:{target:choice.target})};
  }
  if(input.type==='shove-prone'||input.type==='shove-push'){
   const effect=input.type==='shove-push'?'push':undefined;
   if(actor.gm)denied(403,'Only the assigned player can choose this reviewed shove.');
   if(Object.keys(input).some(k=>!['type','actor','target','id','expectedRevision'].includes(k)))denied(400,'The engine and defender determine the save.');
   if(input.target!=='sentinel'||!revealedSentinel(s))denied(403,'That target has not been shared with your seat.');
   if(!seatShove(e,s,a.id,effect).some(t=>t.target===input.target))denied(409,'That shove is unavailable.');
   return {...turn,type:'localShove',target:input.target,...(effect?{effect}:{})};
  }
  if(input.type==='unarmed-strike'){
   if(actor.gm)denied(403,'Only the assigned player may choose an unarmed strike.');
   if(Object.keys(input).some(k=>!['type','actor','target','id','expectedRevision'].includes(k)))denied(400,'The engine determines unarmed attack modifiers and damage.');
   if(input.target!=='sentinel'||!revealedSentinel(s))denied(403,'That target has not been shared with your seat.');
   if(!seatUnarmed(e,s,a.id).some(t=>t.target===input.target))denied(409,'That unarmed strike is unavailable.');
   return {...turn,type:'localUnarmedStrike',target:input.target};
  }
  if(input.type==='attack'&&!actor.gm){
   if(input.target!=='sentinel'||!revealedSentinel(s))denied(403,'That target has not been shared with your seat.');
   if(['mode','cover','roll','bonus','damage'].some(key=>Object.hasOwn(input,key)))denied(400,'Attack modifiers and rolls are determined by the engine.');
   if(!revealedAttacks(e,s,a.id).some(x=>x.attackId===input.attackId))denied(409,'That attack is unavailable.');
   return {...turn,type:'attack',target:'sentinel',...(input.attackId===undefined?{}:{attackId:input.attackId})};
  }
  if(input.type==='attack'&&actor.gm&&typeof input.target==='string'&&Object.hasOwn(s.actors,input.target)){
   if(input.attackId!==undefined&&(typeof input.attackId!=='string'||!e.localGmAttacks(s,a.id).some(x=>x.target===input.target&&x.attackId===input.attackId)))denied(409,'That attack is unavailable.');
   return {...turn,type:'attack',target:input.target,...(input.attackId===undefined?{}:{attackId:input.attackId})};
  }
  denied(400,'That action is not available in this local prototype.');
 }
 const server=createServer(async(req,res)=>{
  try{
   // Only the exact bound loopback origin may use this interface. Never grant CORS.
   const host='127.0.0.1:'+server.address().port;
   if(req.headers.host!==host||(req.headers.origin&&req.headers.origin!=='http://'+host)||
      ![undefined,'none','same-origin'].includes(req.headers['sec-fetch-site']))denied(403,'Only this local table origin is accepted.');
   const asset=assets.get(req.url);
   if(req.method==='GET'&&asset){
    res.writeHead(200,{'content-type':asset[0]+'; charset=utf-8',...security});return res.end(asset[1]);
   }
   const actor=auth(req);
   const project=s=>actor.gm?{role:'gm',revision:s.revision,state:s,restWindow:e.localRestState(s),canOpenRest:e.localRestCanOpen(s),canRevealSentinel:!!liveSentinel(s)&&!revealedSentinel(s),partyHealing:partyHealingActors(s).length===2&&!s.combat.pending?{shared:partyHealingShared(s)}:null,waypostAction:waypostAction(s),sceneLabels:scenario(s)?{travel:scenario(s).travel,report:scenario(s).report}:null,steps:(a=>a&&!e.playerControlled(a)?seatSteps(e,s,a,true):[])(s.actors[current(s)]),gmAttacks:e.localGmAttacks(s,current(s)),gmConditions:e.localConditionChoices(s),gmSavingThrowTargets:e.localGmSavingThrowTargets(s),gmReviewedSave:e.localGmRequestedSave(s)?{actorName:s.actors[e.localGmRequestedSave(s).command.actor].name,ability:e.localGmRequestedSave(s).command.ability,requestRevision:e.localGmRequestedSave(s).revision}:null,gmAbilityCheckTargets:e.localGmAbilityCheckTargets(s),gmCheckShare:e.localGmCheckShare(s),gmOpponentSize:e.localOpponentSize(s),gmPosture:!!s.actors[current(s)]&&!e.playerControlled(s.actors[current(s)])?e.localPostureState(s,current(s)):null,gmDodge:!!s.actors[current(s)]&&!e.playerControlled(s.actors[current(s)])&&e.localDodgeState(s,current(s)).available,board:seatBoard(s,Object.values(s.actors).filter(a=>a.hp>0&&sameScene(s,a)).map(a=>[e.playerControlled(a)?'party':'opponent',a]))}:{role:'player',...viewFor(e,s,actor.actor)};
   if(req.method==='GET'&&req.url==='/view'){
    const s=load();validateSeats(s);return send(res,200,project(s));
   }
   if(req.method==='POST'&&req.url==='/act'){
    const input=await body(req);
    const result=withSaveLock(path,()=>{
     const s=load();validateSeats(s);const cmd=command(s,actor,input);
     let next;try{next=e.resolve(s,cmd).state;}catch{denied(409,'The engine rejected this action. Refresh and choose a legal action.');}
     if(s.localTableId!==undefined)checkBoundTable(path,{backup:true});
     writeSave(path,next);
     const checked=load();validateSeats(checked);
     if(checked.revision!==next.revision||checked.events.at(-1)?.id!==cmd.id)denied(500,'Saved action could not be verified.');
     const reaction=cmd.type==='opportunity'&&cmd.choice==='attack'?checked.events.at(-1).details.attack:null;
     const attack=['attack','localUnarmedStrike'].includes(cmd.type)&&!actor.gm?checked.events.at(-1).details:null;
     const spell=cmd.type==='cast'&&!actor.gm?checked.events.at(-1).details:null;
     const spellResult=spell?{spell:spell.spell,level:spell.level,...(['cure-wounds','healing-word'].includes(spell.spell)?{healed:checked.actors[spell.target].hp-s.actors[spell.target].hp,...(spell.target===cmd.actor?{hp:spell.hp}:{targetName:checked.actors[spell.target].name})}:spell.spell==='fire-bolt'?{hit:spell.hit,critical:spell.critical,damage:spell.damage,total:spell.total}:spell.spell==='bless'?{concentrating:true,replaced:!!s.actors[cmd.actor].concentration,expiresRound:checked.actors[cmd.actor].concentration.expiresRound,...(spell.targets.length>1?{targetCount:spell.targets.length}:{})}:{damage:spell.hits.reduce((n,h)=>n+h.damage,0),darts:cmd.level+2})}:null;
     const potion=cmd.type==='localAdministerPotion'&&!actor.gm?checked.events.at(-1).details:null;
     const kit=cmd.type==='localHealerKit'&&!actor.gm?checked.events.at(-1).details:null;
     const aid=cmd.type==='localFirstAid'&&!actor.gm?checked.events.at(-1).details:null;
     return {saved:true,...project(checked),...(potion?{potionResult:{dice:potion.dice,healed:potion.healed,remaining:potion.remaining,targetName:checked.actors[potion.target].name}}:{}),...(kit?{healerKitResult:{remaining:kit.remaining,stable:kit.stable,targetName:checked.actors[kit.target].name}}:{}),...(aid?{firstAidResult:{die:aid.value,total:aid.total,dc:aid.dc,success:aid.success,targetName:checked.actors[aid.target].name}}:{}),...(spellResult?{spellResult}:{}),...(attack?{attackResult:attack.pending?{pending:true}:{attackName:attack.attackName,hit:attack.hit,critical:attack.critical,damage:attack.damage,total:attack.total}}:{}),...(reaction?{reactionResult:{attackName:reaction.attackName,hit:reaction.hit,critical:reaction.critical,damage:reaction.damage,total:reaction.total}}:{})};
    });
    return send(res,200,result);
   }
   denied(404,'Unknown local table operation.');
  }catch(error){
   if(!res.headersSent)send(res,error.status??500,{error:error.status?error.message:'The local table could not complete this request.'});
  }
 });
 return {server,listen:(port=0,onReady)=>server.listen(port,'127.0.0.1',onReady)};
}
