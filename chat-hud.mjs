// A compact player-facing tracker. Accept only chatGateway.resume()/commit().view, never the raw save.
function text(value) {
 return String(value??'').replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/[<>]/g,c=>c==='<'?'‹':'›').replace(/[\\*_~`\[\]#]/g,c=>'\\'+c).trim();
}
const yes=v=>v?'ready':'used';
export function formatChatHud(view) {
 const lines=[], people=(view.party??[]).slice(0,6);
 const time=view.clock?(' · Day '+view.clock.day+', '+String(Math.floor(view.clock.minute/60)).padStart(2,'0')+':'+String(view.clock.minute%60).padStart(2,'0')):'';
 lines.push('**'+(text(view.location)||'Current scene')+'**'+time+' · Save '+view.revision);
 if(view.combat){const c=view.combat;lines.push('**Round '+c.round+'** · '+(text(c.turn)||'Turn resolving'));
  if(c.reaction)lines.push('**Your decision:** '+(c.reaction==='deflect'?'Deflect Attack':'Opportunity attack')+' or decline.');
  else if(c.waitingForPlayer)lines.push('Movement '+c.movement+' ft · Action '+yes(c.action)+' · Bonus '+yes(c.bonus));
  if(c.targets?.length)lines.push('Visible: '+c.targets.slice(0,6).map(t=>text(t.name)).join(', '));
 }
 for(const p of people){lines.push('• '+text(p.name)+': '+p.hp+'/'+p.maxHp+' HP'+(p.manualUpgrades?.length?' · Manual upgrades: '+p.manualUpgrades.slice(-2).map(u=>text(u.name)).join(', '):''));}
 if(view.objective)lines.push('**Goal:** '+text(view.objective.title)+(view.objective.complete?' · Complete':''));
 if(!view.combat&&view.checkpoint?.nextStep)lines.push('**Pick up here:** '+text(view.checkpoint.nextStep));
 return lines.join('\n');
}
