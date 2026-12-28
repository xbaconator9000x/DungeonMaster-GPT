// A compact player-facing tracker. Accept only chatGateway.resume()/commit().view, never the raw save.
function text(value) {
 return String(value??'').replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/[<>]/g,c=>c==='<'?'‹':'›').replace(/[\\*_~`\[\]#]/g,c=>'\\'+c).trim();
}
const yes=v=>v?'ready':'used';
export function formatCharacterSheet(sheet) {
 if(!sheet)return 'No guided character has been finalized.';
 const list=items=>items?.map(text).join(', ')||'None';
 const attack=sheet.attack;
 return [
  '**'+text(sheet.name)+'** · Level '+sheet.level+' '+text(sheet.class)+' · '+text(sheet.species)+' / '+text(sheet.background)+(Number.isInteger(sheet.xp)?' · '+sheet.xp+' XP':''),
  'HP '+sheet.hp+'/'+sheet.maxHp+' · AC '+sheet.ac+' · Speed '+sheet.speed+' ft · Proficiency +'+sheet.proficiency,
  ['str','dex','con','int','wis','cha'].map(k=>k.toUpperCase()+' '+sheet.scores[k]).join(' · '),
  '**Saves:** '+list(sheet.saves)+' · **Skills:** '+list(sheet.skills),
  ...(sheet.expertise?.length?['**Expertise:** '+list(sheet.expertise)]:[]),
  '**Languages:** '+list(sheet.languages)+' · **Training:** '+list(sheet.toolProficiencies)+' · **Feats / style:** '+list(sheet.feats),
  '**Equipped:** '+[sheet.equipment?.armor,sheet.equipment?.shield?'shield':null,sheet.equipment?.weapon].filter(Boolean).map(i=>text(i.replace(/-/g,' '))).join(', '),
  '**Weapon:** '+text(attack.name)+' · +'+attack.bonus+' to hit · '+(attack.fixedDamage===undefined?attack.dice+'d'+attack.sides:attack.fixedDamage)+(attack.modifier<0?' − ':' + ')+Math.abs(attack.modifier),
  '**Pack:** '+(sheet.inventory?.map(i=>text(i.id.replace(/-/g,' '))+' ×'+i.quantity).join(', ')||'None')+' · '+(sheet.copper===undefined?sheet.gold+' gp':Math.floor(sheet.copper/100)+' gp '+sheet.copper%100+' cp'),
  ...(sheet.hitDice?['**Hit dice:** '+sheet.hitDice.remaining+'/'+sheet.hitDice.max+' (d'+sheet.hitDice.sides+')']:[]),
  ...(Object.keys(sheet.spellSlots??{}).length?['**Spell slots:** '+Object.entries(sheet.spellSlots).map(([k,v])=>'L'+k+' '+v.remaining+'/'+v.max).join(' · ')]:[]),
  ...(sheet.pactMagic?['**Pact Magic:** L'+sheet.pactMagic.slotLevel+' '+sheet.pactMagic.current+'/'+sheet.pactMagic.max+' (short/long rest)']:sheet.classPlan?.pactSlots?['**Pact slots:** '+sheet.classPlan.pactSlots+' planned (reviewed manual tracking)']:[]),
  ...(sheet.magicInitiateHealingWord?['**Magic Initiate Healing Word (free):** '+sheet.magicInitiateHealingWord.current+'/1']:[]),
  ...(sheet.secondWind?['**Second Wind:** '+sheet.secondWind.current+'/'+sheet.secondWind.max]:[]),
  ...(sheet.actionSurge?['**Action Surge:** '+sheet.actionSurge.current+'/'+sheet.actionSurge.max]:[]),
  ...(sheet.magicalCunning?['**Magical Cunning:** '+sheet.magicalCunning.current+'/'+sheet.magicalCunning.max]:[]),
  ...(sheet.classPlan?.features?.length?['**Class and origin:** '+list(sheet.classPlan.features)]:[]),
  ...(sheet.classPlan?.casting?.prepared.length?['**Prepared:** '+list(sheet.classPlan.casting.prepared)+' · **Cantrips:** '+list(sheet.classPlan.casting.cantrips)]:[]),
  '**Manual:** '+list(sheet.manualFeatures)
 ].join('\n');
}
export function formatChatHud(view) {
 if(view.creation){
  const c=view.creation;
  return ['**Character creation** · Save '+view.revision,text(c.prompt),
    ...(c.sheet?[formatCharacterSheet(c.sheet)]:c.identity?[text(c.identity.name)+' · '+text(c.identity.class)+' · '+text(c.identity.species)+' / '+text(c.identity.background)]:[]),
    text(c.limits)].join('\n');
 }
 const lines=[], people=(view.party??[]).slice(0,6);
 const time=view.clock?(' · Day '+view.clock.day+', '+String(Math.floor(view.clock.minute/60)).padStart(2,'0')+':'+String(view.clock.minute%60).padStart(2,'0')):'';
 lines.push('**'+(text(view.location)||'Current scene')+'**'+time+' · Save '+view.revision);
 if(view.combat){const c=view.combat;lines.push('**Round '+c.round+'** · '+(text(c.turn)||'Turn resolving'));
  if(view.concentrationSave)lines.push('**Your roll:** Constitution saving throw to maintain concentration.');
  else if(c.deathSave)lines.push('**Your roll:** Death saving throw.');
  else if(c.reaction)lines.push('**Your decision:** '+(c.reaction==='shield'?(view.shieldReaction?.trigger==='weapon-attack'?'Shield against the incoming hit':view.shieldReaction?.trigger==='spell-attack'?'Shield against the incoming spell hit':'Shield against Magic Missile'):c.reaction==='deflect'?'Deflect Attack':'Opportunity attack')+' or decline.');
  else if(c.waitingForPlayer)lines.push('Movement '+c.movement+' ft · Action '+yes(c.action)+' · Bonus '+yes(c.bonus));
  if(c.sharedChoices?.length)lines.push('Shared turn: '+c.sharedChoices.slice(0,4).map(a=>text(a.name)).join(', '));
  if(c.attackHelp?.length)lines.push('Attack Help: '+c.attackHelp.map(g=>text(g.helperName)+' distracted '+text(g.targetName)).join(', '));
  if(c.targets?.length)lines.push('Visible: '+c.targets.slice(0,6).map(t=>text(t.name)).join(', '));
 }
 if(view.shield)lines.push('Shield: +5 AC until the start of your next turn; immune to Magic Missile.');
 if(!view.combat&&view.concentrationSave)lines.push('**Your roll:** Constitution saving throw to maintain concentration.');
 for(const p of people){lines.push('• '+text(p.name)+': '+p.hp+'/'+p.maxHp+' HP'+(p.dodging?' · Dodging':'')+(p.hidden?' · Hidden':'')+(p.manualUpgrades?.length?' · Manual upgrades: '+p.manualUpgrades.slice(-2).map(u=>text(u.name)).join(', '):''));}
 if(view.sheet&&Number.isInteger(view.sheet.xp))lines.push('**Progress:** Level '+view.sheet.level+' · '+view.sheet.xp+' XP · '+view.sheet.gold+' gp');
 if(view.progression?.pendingLevel)lines.push('**Pending advancement:** Level '+view.progression.pendingLevel+' (reviewed choices required)');
 if(view.objective)lines.push('**Goal:** '+text(view.objective.title)+(view.objective.complete?' · Complete':''));
 if(!view.combat&&view.checkpoint?.nextStep)lines.push('**Pick up here:** '+text(view.checkpoint.nextStep));
 return lines.join('\n');
}
