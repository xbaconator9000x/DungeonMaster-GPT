const shoveLabel=r=>r.outcome==='moved'?'target pushed 5 ft':r.outcome==='blocked'?'no room to push':r.shoved?'target prone':'target resisted';
const $=id=>document.getElementById(id);
let token='', view=null, busy=false, polling=false, writeEpoch=0, generation=0, roster='';
const put=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text;};
const message=text=>put('status',text);
const svgNS='http://www.w3.org/2000/svg';
function shape(parent,tag,attrs){
 const node=document.createElementNS(svgNS,tag);
 for(const [name,value] of Object.entries(attrs))node.setAttribute(name,value);
 parent.append(node);return node;
}
const directions={north:[0,-1,0],east:[1,0,90],south:[0,1,180],west:[-1,0,270]};
function drawBoard(board,choices=[],actor,gmMap){
 const terrain=$('map-terrain');terrain.replaceChildren();terrain.hidden=true;
 const map=$('grid'),legend=$('map-tokens');
 map.replaceChildren();legend.replaceChildren();
 map.hidden=!board;
 if(!board)return;
 const {width:w,height:h,tokens}=board;
 const svg=shape(map,'svg',{viewBox:'0 0 '+w+' '+h,'aria-hidden':'true'});
 const defs=shape(svg,'defs',{});
 const pattern=shape(defs,'pattern',{id:'square',width:1,height:1,patternUnits:'userSpaceOnUse'});
 shape(pattern,'path',{d:'M 1 0 L 0 0 0 1',class:'grid-line'});
 shape(svg,'rect',{width:w,height:h,fill:'url(#square)'});
 if(gmMap){
  const note=text=>{const li=document.createElement('li');li.textContent=text;terrain.append(li);};
  const cell=({x,y})=>'column '+(x+1)+', row '+(y+1);
  for(const [key,style,label] of [['difficult','rough','Difficult ground'],['walls','wall','Solid wall']]){
   for(const p of gmMap[key]??[]){
    shape(svg,'rect',{x:p.x+.08,y:p.y+.08,width:.84,height:.84,class:'gm-terrain-'+style});
    note(label+' at '+cell(p));
   }
  }
  const opening=gmMap.movementOpening;
  for(const edge of gmMap.movementEdges??[]){
   const {x,y,axis}=edge,east=axis==='east';
   const open=opening?.x===x&&opening?.y===y&&opening?.axis===axis;
   shape(svg,'line',{x1:x+Number(east),y1:y+Number(!east),x2:x+1,y2:y+1,class:'gm-edge '+(open?'is-open':'is-closed')});
   note((open?'Open passage':'Closed wall')+' at '+cell(edge)+', '+(east?'right':'bottom')+' edge');
  }
  terrain.hidden=!terrain.childElementCount;
 }
 const self=tokens.find(t=>t.kind==='self');
 if(self&&actor)for(const direction of choices){
  if(!Object.hasOwn(directions,direction))continue;
  const [dx,dy,angle]=directions[direction],x=self.x+dx,y=self.y+dy;
  const group=shape(svg,'g',{'data-step':direction,class:'map-step'});
  shape(group,'rect',{x:x+.07,y:y+.07,width:.86,height:.86,rx:.1});
  shape(group,'path',{d:'M -.21 .05 L 0 -.17 L .21 .05 M 0 -.17 V .24',transform:'translate('+(x+.5)+' '+(y+.5)+') rotate('+angle+')'});
  group.addEventListener('click',()=>operate({type:'step',actor,direction}));
 }
 for(const [i,t] of tokens.entries()){
  shape(svg,'circle',{class:'token '+t.kind,cx:t.x+.5,cy:t.y+.5,r:.36});
  shape(svg,'text',{x:t.x+.5,y:t.y+.5,class:'marker'}).textContent=i+1;
  const label=document.createElement('li');label.textContent=t.name+(t.kind==='self'?' (you)':'')+' · Column '+(t.x+1)+', row '+(t.y+1);legend.append(label);
 }
}
const saveLabel=d=>d.automaticFailure?'Automatic failure (no roll).':(d.success?'Success.':'Failure.')+' Rolls '+d.dice.join(', ')+'; total '+d.total+' / DC '+d.dc+'.';
function clear(){
 generation++;token='';view=null;busy=false;polling=false;roster='';
 $('table').hidden=true;$('join').hidden=false;
 $('credential').value='';$('reveal').checked=false;
 for(const id of ['seat','role','scene','turn','position','map-scope','economy','controls','revision'])put(id,'');
 $('participants').replaceChildren($('participants').firstElementChild);
 $('encounter').hidden=true;$('board').hidden=true;$('gm-size-form').hidden=true;$('gm-size-current').textContent='';$('gm-size-reason').value='';$('gm-size-choice').value='unknown';delete $('gm-size-choice').dataset.current;$('gm-condition-form').hidden=true;$('gm-condition-choice').replaceChildren();$('gm-condition-reason').value='';$('gm-save-form').hidden=true;$('gm-save-target').replaceChildren();$('gm-save-reason').value='';$('gm-save-ability').value='str';$('gm-save-dc').value='15';$('gm-save-mode').value='0';put('gm-save-result','');$('gm-check-form').hidden=true;$('gm-check-target').replaceChildren();$('gm-check-reason').value='';$('gm-check-kind').value='roll';$('gm-check-ability').value='str';$('gm-check-dc').value='15';$('gm-check-mode').value='0';$('gm-check-proficiency').value='0';$('gm-check-sense').value='none';syncCheckKind();put('gm-check-result','');put('shared-check-result','');put('requested-save-result','');drawBoard(null);
}
async function call(path,action){
 const res=await fetch(path,{method:action?'POST':'GET',cache:'no-store',credentials:'omit',
  headers:{Authorization:'Bearer '+token,...(action?{'Content-Type':'application/json'}:{})},
  ...(action?{body:JSON.stringify(action)}:{})});
 const payload=await res.json();
 if(!res.ok)throw Object.assign(new Error(payload.error),{status:res.status});
 return payload;
}
function control(label,type,actor,extra={}){
 const button=document.createElement('button');button.textContent=label;button.dataset.control=type+':'+(extra.target??extra.targets?.join('+')??extra.direction??extra.ability??extra.kind??extra.dice??'')+(extra.attackId?':'+extra.attackId:'')+(extra.spell?':'+extra.spell+':'+extra.level:'');
 button.onclick=()=>operate({type,actor,...extra});$('controls').append(button);
}
function stepControls(actor,steps,prone=false){
 for(const direction of steps??[])control((prone?'Crawl ':'Move ')+direction,'step',actor,{direction});
}
function render(v){
 if(view?.revision===v.revision)return; // Leave focus and the GM's selections alone on idle polls.
 const previousFocus=$('controls').contains(document.activeElement)?document.activeElement.dataset.control:null;
 view=v;$('table').hidden=false;$('join').hidden=true;
 const gm=v.role==='gm',s=v.state,c=gm?s.combat:v.combat;
 const available=gm||v.sceneAvailable,a=v.self;
 put('role',gm?'GM seat':'Player seat');
 put('map-scope',gm?'GM view · Active scene tokens':'Player view · Only your token and revealed opponents');
 put('economy',!c?'No combat in progress.':gm?c.pending?(c.pending.type==='shove'?'Shove: choose the defender’s saving throw.':'Reaction pending.'):`Action: ${c.economy.action?'ready':'spent'} · Bonus action: ${c.economy.bonus?'ready':'spent'}`:!c.ownTurn?(c.shovePending?'Waiting for the defender’s shove saving throw.':'Actions unlock on your turn.'):c.reaction?'Resolve your reaction before play continues.':`Action: ${c.action?'ready':'spent'} · Bonus action: ${c.bonus?'ready':'spent'} · Move: ${c.movement} ft${c.disengaged?' · Disengaged':''}`);
 if($('table-notice').textContent!==(v.notice??''))put('table-notice',v.notice??'');
 const mapSteps=!gm&&!v.reviewedSavePending&&c?.ownTurn&&!c.reaction?c.steps??[]:[];
 drawBoard(v.board,mapSteps,a?.id,gm?(s.maps?.[s.activeMap]??s.map):undefined);
 if(mapSteps.length)put('map-scope',$('map-scope').textContent+' · Arrows mark available steps. Tap an arrow or use the Move buttons.');
 put('seat',gm?'Game Master':a?.name??'Player');
 const loc=gm?s.location:v.location;
 put('scene',available?(typeof loc==='string'?loc:loc?.name??'Current scene'):'Your actor is not in this scene.');
 put('revision','Campaign revision '+v.revision);
 $('board').hidden=!a;
 put('position',a?'Column '+(a.position.x+1)+', row '+(a.position.y+1):'');
 $('controls').replaceChildren();
 $('reveal-label').hidden=!gm||s.localPlayerSeats!=='two-reviewed-pcs-v1';
 $('encounter').hidden=!gm||!!c||!!v.restWindow;
 const size=gm?v.gmOpponentSize:null;
 $('gm-size-form').hidden=!size;
 if(size){put('gm-size-current',size.name+' · Current: '+size.size);if($('gm-size-choice').dataset.current!==size.size){$('gm-size-choice').value=size.size;$('gm-size-choice').dataset.current=size.size;}}
 else if(!gm){$('gm-size-reason').value='';$('gm-size-current').textContent='';}
 const conditionChoices=gm?v.gmConditions??[]:[],conditionSelect=$('gm-condition-choice'),previousChoice=conditionSelect.value;
 $('gm-condition-form').hidden=!conditionChoices.length;
 conditionSelect.replaceChildren();
 for(const q of conditionChoices){
  const option=document.createElement('option');option.value=JSON.stringify([q.actor,q.condition,q.change]);option.textContent=(q.change==='apply'?'Apply ':'Remove ')+q.condition+(q.sourceName?' (source: '+q.sourceName+')':'')+' → '+q.actorName;conditionSelect.append(option);
 }
 if([...conditionSelect.options].some(o=>o.value===previousChoice))conditionSelect.value=previousChoice;
 if(!gm)$('gm-condition-reason').value='';
 const saveTargets=gm?v.gmSavingThrowTargets??[]:[],saveSelect=$('gm-save-target'),previousSave=saveSelect.value;
 $('gm-save-form').hidden=!saveTargets.length;saveSelect.replaceChildren();
 for(const q of saveTargets){const option=document.createElement('option');option.value=q.actor;option.textContent=q.actorName;saveSelect.append(option);}
 if([...saveSelect.options].some(o=>o.value===previousSave))saveSelect.value=previousSave;
 syncSaveRequest();
 if(!gm){$('gm-save-reason').value='';put('gm-save-result','');}
 else if(c){const start=s.events.findLastIndex(e=>e.command?.type==='start'),last=start<0?null:s.events.slice(start+1).findLast(e=>['localGmSavingThrow','localPlayerRollRequestedSave'].includes(e.command?.type));
  put('gm-save-result',last?(s.actors[last.command.actor]?.name??'Creature')+' · '+last.details.ability.toUpperCase()+' save · '+saveLabel(last.details):'');}
 else put('gm-save-result','');

 const checkTargets=gm?v.gmAbilityCheckTargets??[]:[],checkSelect=$('gm-check-target'),previousCheck=checkSelect.value;
 $('gm-check-form').hidden=!checkTargets.length;checkSelect.replaceChildren();
 for(const q of checkTargets){const option=document.createElement('option');option.value=q.actor;option.textContent=q.actorName;checkSelect.append(option);}
 if([...checkSelect.options].some(o=>o.value===previousCheck))checkSelect.value=previousCheck;
 if(!gm){$('gm-check-reason').value='';$('gm-check-kind').value='roll';syncCheckKind();put('gm-check-result','');}
 else {const last=s.events.findLast(e=>e.command?.type==='localGmAbilityCheck');
  put('gm-check-result',last?(s.actors[last.command.actor]?.name??'Creature')+' · '+(last.command.passive?'Passive Perception · '+(last.details.automaticFailure?saveLabel(last.details):(last.details.success?'Success.':'Failure.')+' Score '+last.details.total+' / DC '+last.details.dc+'. No roll.'):last.command.ability.toUpperCase()+' check · '+saveLabel(last.details)):'');}

 const shared=!gm?a?.sharedCheck:null;
 put('shared-check-result',shared?'GM shared your '+shared.ability.toUpperCase()+' check: '+(shared.success?'Success.':'Failure.'):'');
 const publish=gm?v.gmCheckShare:null;
 if(publish)control('Share last check outcome with '+publish.actorName,'gm-share-check',publish.actor,{checkRevision:publish.checkRevision});
 if(gm&&!c){
  const actors=Object.values(s.actors).filter(a=>a.hp>0&&(!s.maps||a.mapId===s.activeMap));
  const key=JSON.stringify(actors.map(a=>[a.id,a.name]));
  if(key!==roster){
   roster=key;$('participants').replaceChildren($('participants').firstElementChild);
   for(const a of actors){
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';input.value=a.id;label.append(input,' '+a.name);$('participants').append(label);
   }
  }
 }
 if(gm){
  const id=c?.pending?.reactors[0]??c?.order[c.index],a=id?s.actors[id]:null;
  put('turn',a?'Round '+c.round+' · '+a.name:'No active encounter');
  const active=s.maps?.[s.activeMap],opening=active?.movementOpening;
  if(!v.restWindow&&!c?.pending&&s.localPlayerSeats==='two-reviewed-pcs-v1'){
   for(const {x,y,axis} of opening?[opening]:(active?.movementEdges??[])){
    const side=axis==='east'?'right':'bottom';
    const key=[x,y,axis].join(',');
    control((opening?'Close':'Open')+' wall at column '+(x+1)+', row '+(y+1)+', '+side+' edge','set-movement-opening',undefined,{x,y,axis,open:!opening,direction:key});
   }
  }
  if(v.restWindow){put('turn',(v.restWindow.kind==='short'?'Short':'Long')+' rest open · '+v.restWindow.done.length+' accepted');control('Close rest','close-rest');}
  else if(v.canOpenRest){control('Open safe short rest','open-rest',undefined,{kind:'short'});control('Open safe long rest','open-rest',undefined,{kind:'long'});}
  if(v.partyHealing){control(v.partyHealing.shared?'Stop sharing party healing targets':'Share party healing targets','set-party-healing',undefined,{shared:!v.partyHealing.shared});}
  if(v.canRevealSentinel)control('Reveal '+s.actors.sentinel.name+' to players','reveal-sentinel');
  if(v.waypostAction&&!v.restWindow){const names={finish:'Record victory',travel:v.sceneLabels?.travel??'Return to the warden',report:v.sceneLabels?.report??'Hand over the lantern',checkpoint:'Save completed session'};control(names[v.waypostAction],v.waypostAction);}
  if(a&&a.control!=='player'&&!a.pet){
   if(c.pending){if(c.pending.type==='shove'){control('Strength save (DC '+c.pending.dc+')','shove-save',id,{ability:'str'});control('Dexterity save (DC '+c.pending.dc+')','shove-save',id,{ability:'dex'});}else{if(c.pending.type==='opportunity')control('Opportunity attack','opportunity-attack',id);control('Decline reaction','decline-reaction',id);}}
   else {if(v.gmPosture?.dropProne)control('Drop prone','drop-prone',id);if(Object.hasOwn(v.gmPosture??{},'standCost'))control('Stand ('+v.gmPosture.standCost+' ft)','stand',id);if(v.gmDodge)control('Dodge','dodge',id);for(const t of v.gmAttacks??[])control(t.attackName+' → '+t.targetName,'attack',id,{target:t.target,...(t.attackId?{attackId:t.attackId}:{})});control('End turn','end-turn',id);stepControls(id,v.steps,a.conditions.includes('prone'));}
  }
 } else if(a){
  put('scene', $('scene').textContent+' · HP '+a.hp+'/'+a.maxHp+(a.conditions.length?' · '+a.conditions.join(', '):'')+(a.downed?(a.downed.dead?' · Dead':a.downed.stable?' · Stable at 0 HP':' · Downed · Death saves: '+a.downed.success+' successes, '+a.downed.failure+' failures'):'')+(a.healerKitUses!==undefined?' · Healer kit: '+a.healerKitUses+' uses left':'')+(a.lastDeathSave!==undefined?' · Last death save: '+a.lastDeathSave:'')+(a.dodging?' · Dodging until your next turn':'')+(a.helping?' · Helping an ally attack':'')+(a.blessed?' · Blessed':'')+(a.concentration?' · Concentrating on Bless (until round '+a.concentration.expiresRound+')':'')+(a.concentrationCheck?' · Last concentration check: '+a.concentrationCheck.total+' / DC '+a.concentrationCheck.dc+' ('+(a.concentrationCheck.maintained?'maintained':'lost')+')':'')+(c?.lastShove?' · Last shove: '+(shoveLabel(c.lastShove)):'')+(v.outcome?' · '+v.outcome:''));
  put('turn',!c?'No active encounter':'Round '+c.round+(c.ownTurn?(c.reaction?' · Your reaction':' · Your turn'):' · Waiting for your turn'));
  if(v.rest){const r=v.rest;put('turn',(r.kind==='short'?'Short':'Long')+' rest '+(r.done?'completed':'approved by GM'));
   if(!r.done){if(r.kind==='short'){for(let n=0;n<=r.hitDice;n++)control(n===0?'Short rest · spend no Hit Dice':'Short rest · spend '+n+' d'+r.hitDie,'take-rest',a.id,{dice:n});}else control('Take long rest','take-rest',a.id);}
  }
  if(c?.ownTurn){
   if(c.reaction){if(c.opportunityAttack)control('Opportunity attack','opportunity-attack',a.id);control('Decline reaction','decline-reaction',a.id);}
   else if(a.downed){control('End turn','end-turn',a.id);}
   else {if(c.dodge){control('Dodge','dodge',a.id);}for(const t of c.help??[])control('Help against '+t.targetName,'help',a.id,{target:t.target});for(const t of c.firstAid??[])control('First Aid → '+t.targetName,'first-aid',a.id,{target:t.target});for(const t of c.healerKit??[])control('Healer kit ('+t.remaining+' left) → '+t.targetName,'healer-kit',a.id,{target:t.target});for(const t of c.allyPotions??[])control('Give healing potion ('+t.remaining+' left) → '+t.targetName,'administer-potion',a.id,{target:t.target});for(const t of c.shove??[])control('Shove prone → '+t.targetName,'shove-prone',a.id,{target:t.target});for(const t of c.push??[])control('Shove away → '+t.targetName,'shove-push',a.id,{target:t.target});for(const t of c.unarmed??[])control('Unarmed Strike → '+t.targetName,'unarmed-strike',a.id,{target:t.target});for(const t of c.attacks??[])control(t.attackId||(c.attacks??[]).length>1?t.attackName+' → '+t.targetName:'Attack '+t.targetName,'attack',a.id,{target:t.target,...(t.attackId?{attackId:t.attackId}:{})});if(a.concentration)control('End concentration','end-concentration',a.id);for(const t of c.spells??[])control(t.name+(t.level?' (L'+t.level+', '+t.remaining+(t.remaining===1?' slot)':' slots)'):' (cantrip)')+' → '+t.targetName,'cast',a.id,{spell:t.spell,level:t.level,...(t.targets?{targets:t.targets}:{target:t.target})});control('End turn','end-turn',a.id);stepControls(a.id,c.steps,a.conditions.includes('prone'));if(c.action){control('Dash','dash',a.id);control('Disengage','disengage',a.id);}const recovery=c.recovery??{};if(c.dropProne)control('Drop prone','drop-prone',a.id);if(Object.hasOwn(recovery,'standCost'))control('Stand ('+recovery.standCost+' ft)','stand',a.id);if(recovery.secondWind)control('Second Wind ('+recovery.secondWind+' left)','second-wind',a.id);if(recovery.healingPotions)control('Drink healing potion ('+recovery.healingPotions+' left)','healing-potion',a.id);}
  }
 } else put('turn','Waiting for your actor.');
 const ownResult=!gm?a?.requestedSaveResult:null;
 put('requested-save-result',ownResult?'Your '+ownResult.ability.toUpperCase()+' saving throw: '+(ownResult.total===null?'No dice rolled.':'Rolls '+ownResult.dice.join(', ')+'; total '+ownResult.total+'.'):'');
 if(gm?v.gmReviewedSave:v.reviewedSavePending){
  $('controls').replaceChildren();for(const id of ['gm-size-form','gm-condition-form','gm-save-form','gm-check-form','encounter'])$(id).hidden=true;
  const request=gm?v.gmReviewedSave:v.reviewedSaveRequest;
  put('turn',gm?'Waiting for '+request.actorName+' to roll.':request?'GM requested your '+request.ability.toUpperCase()+' saving throw.':'Waiting for a reviewed saving throw.');
  put('economy','Resolve the reviewed saving throw before continuing.');
  if(gm)control('Cancel requested saving throw','cancel-requested-save',undefined,{requestRevision:request.requestRevision});
  else if(request)control('Roll '+request.ability.toUpperCase()+' saving throw','roll-requested-save',a.id,{requestRevision:request.requestRevision});
 }
 if(previousFocus)([...$('controls').children].find(b=>b.dataset.control===previousFocus)??$('action-title')).focus({preventScroll:true});
}
async function operate(action){
 if(!token||busy||(action?!view:polling))return;
 // Keep writes single-flight, but do not let a read-only refresh eat a click.
 // A poll begun before this write cannot repaint or report an error afterward.
 const start=generation, epoch=action?++writeEpoch:writeEpoch;
 if(action)busy=true;else polling=true;
 const current=()=>start===generation&&epoch===writeEpoch;
 const joining=!view,priorHp=view?.self?.hp;
 try{
  const r=await call(action?'/act':'/view',action&&{...action,expectedRevision:view.revision,id:crypto.randomUUID()});
  if(!current())return;
  render(r);
  if(joining)$('seat').focus();
  if(action||joining){
   const last=action?.type==='opportunity-attack'?r.reactionResult:r.role==='gm'&&action?.type==='attack'?r.state?.events?.at(-1)?.details:['attack','unarmed-strike'].includes(action?.type)?r.attackResult:null;
   const feedback=last?.pending?'Attack awaiting reaction.':typeof last?.hit==='boolean'?last.attackName+': '+(last.hit?(last.critical?'Critical hit, ':'Hit, ')+last.damage+' damage.':'Miss.')+' Roll total '+last.total+'.':null;
   const movementFeedback=action?.type==='dash'?'Dash saved. Remaining movement: '+r.combat.movement+' ft.':action?.type==='disengage'?'Disengage saved. Movement does not provoke opportunity attacks this turn.':null;
   const recoveryFeedback=action?.type==='drop-prone'?'Dropped prone. No action or movement spent.':action?.type==='stand'?'Stood up. Remaining movement: '+(r.role==='gm'?r.state.combat.economy.move:r.combat.movement)+' ft.':['second-wind','healing-potion','take-rest'].includes(action?.type)?'Recovered '+(r.self.hp-priorHp)+' HP. HP: '+r.self.hp+'/'+r.self.maxHp+'.':null;
   const spell=r.spellResult;
   const spellName={'cure-wounds':'Cure Wounds','healing-word':'Healing Word','fire-bolt':'Fire Bolt','magic-missile':'Magic Missile','bless':'Bless'}[spell?.spell];
   const spellFeedback=spell?spellName+': '+(spell.concentrating?(spell.replaced?'Replaced concentration. ':'Concentrating. ')+(spell.targetCount?'Blessed '+spell.targetCount+' characters. ':'')+'Until round '+spell.expiresRound+'.':typeof spell.healed==='number'?(spell.targetName?'Restored '+spell.healed+' HP to '+spell.targetName+'.':'Recovered '+spell.healed+' HP.'):typeof spell.hit==='boolean'?(spell.hit?(spell.critical?'Critical hit, ':'Hit, ')+spell.damage+' damage.':'Miss.')+' Roll total '+spell.total+'.':spell.darts+' darts, '+spell.damage+' damage.'):null;
   const potion=r.potionResult,potionFeedback=potion?"Restored "+potion.healed+" HP to "+potion.targetName+". Potions left: "+potion.remaining+".":null;
   const kit=r.healerKitResult,kitFeedback=kit?kit.targetName+" is stable at 0 HP. Healer kit: "+kit.remaining+" uses left.":null;
   const aid=r.firstAidResult,aidFeedback=aid?'First Aid: '+(aid.success?aid.targetName+' is stable at 0 HP.':'Check failed.')+' Roll total '+aid.total+' / DC '+aid.dc+'.':null;
   if(['gm-saving-throw','gm-request-saving-throw'].includes(action?.type))$('gm-save-reason').value='';
   if(action?.type==='gm-ability-check')$('gm-check-reason').value='';
   if(action?.type==='gm-condition')$('gm-condition-reason').value='';
   if(action?.type==='gm-opponent-size')$('gm-size-reason').value='';
   message(action?(feedback??movementFeedback??recoveryFeedback??spellFeedback??aidFeedback??kitFeedback??potionFeedback??(action?.type==='end-concentration'?'Concentration ended.':action?.type==='gm-saving-throw'?'Saving throw recorded privately.':action?.type==='gm-request-saving-throw'?'Requested saving throw saved.':action?.type==='roll-requested-save'?'Saving throw recorded.':action?.type==='cancel-requested-save'?'Requested saving throw cancelled.':action?.type==='gm-ability-check'?'Ability check recorded privately.':action?.type==='gm-share-check'?'Check outcome shared with that player only.':action?.type==='gm-condition'?'Condition ruling saved.':action?.type==='gm-opponent-size'?'Opponent size saved.':['shove-prone','shove-push'].includes(action?.type)?'Shove saved. Waiting for defender.':action?.type==='shove-save'?('Shove resolved: '+shoveLabel(r.state.events.at(-1).details)+'.'):'Action saved.')):'Connected to the local table.');
  }
 }catch(e){
  if(!current())return;
  if(e.status===401){clear();message('That credential was not accepted.');return;}
  if(action&&e.status===409){
   message('State changed or action unavailable. Review the refreshed turn; nothing was resubmitted.');
   try{const refreshed=await call('/view');if(current())render(refreshed);}catch{/* poll again */}
  } else message(e.status?e.message:'Could not reach the local table.');
 }finally{if(start===generation){if(action)busy=false;else polling=false;}}
}
$('join').onsubmit=e=>{e.preventDefault();if(busy||polling)return;token=$('credential').value.trim();$('credential').value='';operate();};
$('leave').onclick=()=>{clear();message('You left the table.');$('credential').focus();};
$('encounter').onsubmit=e=>{e.preventDefault();const participants=[...$('participants').querySelectorAll('input:checked')].map(i=>i.value);
 if(participants.length<2){message('Choose at least two participants.');return;}operate({type:'start',participants,revealSentinel:!$('reveal-label').hidden&&$('reveal').checked});};
$('gm-size-form').onsubmit=e=>{
 e.preventDefault();const size=$('gm-size-choice').value,reason=$('gm-size-reason').value.trim(),actor=view?.gmOpponentSize?.actor;
 if(!actor||!reason)return;operate({type:'gm-opponent-size',actor,size,reason});
};
$('gm-condition-form').onsubmit=e=>{
 e.preventDefault();const value=$('gm-condition-choice').value,reason=$('gm-condition-reason').value.trim();
 if(!value||!reason)return;
 const [actor,condition,change]=JSON.parse(value);operate({type:'gm-condition',actor,condition,change,reason});
};
function syncSaveRequest(){const actor=$('gm-save-target').value;$('gm-save-request').disabled=view?.role!=='gm'||view?.state?.actors[actor]?.control!=='player';}
$('gm-save-target').onchange=syncSaveRequest;
$('gm-save-form').onsubmit=e=>{
 e.preventDefault();const actor=$('gm-save-target').value,ability=$('gm-save-ability').value,dc=Number($('gm-save-dc').value),mode=Number($('gm-save-mode').value),reason=$('gm-save-reason').value.trim();
 if(!actor||!reason)return;operate({type:e.submitter?.id==='gm-save-request'?'gm-request-saving-throw':'gm-saving-throw',actor,ability,dc,mode,reason});
};
function syncCheckKind(){const passive=$('gm-check-kind').value==='passive';$('gm-check-ability').disabled=passive;if(passive)$('gm-check-ability').value='wis';$('gm-check-submit').textContent=passive?'Evaluate Passive Perception':'Roll ability check';}
$('gm-check-kind').onchange=syncCheckKind;
$('gm-check-form').onsubmit=e=>{
 e.preventDefault();const passive=$('gm-check-kind').value==='passive',actor=$('gm-check-target').value,ability=passive?'wis':$('gm-check-ability').value,dc=Number($('gm-check-dc').value),mode=Number($('gm-check-mode').value),proficiency=Number($('gm-check-proficiency').value),sense=$('gm-check-sense').value,reason=$('gm-check-reason').value.trim();
 if(!actor||!reason)return;operate({type:'gm-ability-check',actor,ability,dc,mode,proficiency,sense,reason,...(passive?{passive:true}:{})});
};
setInterval(()=>{if(view)operate();},700);
