import {engine} from '../engine.mjs';
import {campaignKey,readCampaign,writeCampaign,restoreCampaign} from './campaign-store.mjs';
import {waypostDemo,waypostCanReport,authoredRoutes} from './waypost-demo.mjs';
import {createBoard} from './board-gl.mjs';
const e=engine(),$=id=>document.getElementById(id),canvas=$('canvas'),catalog=e.assetCatalog();let board;
try{board=createBoard(canvas)}catch(err){$('status').textContent=err.message;throw err}
const initial=await fetch('../campaign/modular-demo.json').then(r=>{if(!r.ok)throw Error('Demo unavailable');return r.json()});
const petExample=await fetch('../campaign/companion-demo.json').then(r=>{if(!r.ok)throw Error('Companion demo unavailable');return r.json()});
const validate=s=>e.validate(s);
function boardCampaign(s) {
 const next=validate(s),map=next.maps[next.activeMap];
 if(!map || !Object.values(next.actors).some(a=>e.playerControlled(a)&&a.mapId===next.activeMap))
  throw Error('This save needs a mapped scene with a player-controlled actor on it.');
 return next;
}
let shared=null,startError=null;
try { shared=readCampaign(localStorage,boardCampaign); } catch {startError='The local save could not be opened. It is unchanged. Restore a private JSON copy to continue, or try the fictional demo below.';}
let sharedRevision=shared?.revision??null;let state=shared??e.validate(structuredClone(initial)),mode='player',selection=null,selected=null,drag=null,serial=0,points=new Map(),pinch=null,actorId='pc';
const map=()=>e.hud(state).map,pc=()=>state.actors[actorId],owned=()=>Object.values(state.actors).filter(a=>e.playerControlled(a)&&a.mapId===state.activeMap),current=()=>state.combat?.pending?.reactors[0]??state.combat?.order[state.combat.index];
function msg(t){$('status').textContent=t}
function act(type,extra={}){const r=e.resolve(state,{type,id:'board-'+state.revision+'-'+(++serial),expectedRevision:state.revision,...extra});if(sharedRevision!==null)sharedRevision=writeCampaign(localStorage,r.state,v=>e.validate(v),sharedRevision);state=r.state;selection=null;return r.details}
function edit(edits){if(mode!=='dm')throw Error('Switch to local DM mode');return act('editScene',{edits,dmApproved:true,reason:'Local modular scene editor'})}
function run(fn){try{fn();render()}catch(err){msg(err.message);render()}}
function render(){const m=map(),c=state.combat,checkpoint=state.events.findLast(e=>e.command?.type==='sessionCheckpoint')?.details?.checkpoint;
$('boardtitle').textContent=(state.campaign?.title??'DungeonMaster GPT')+' · '+(m.name??state.location);
$('sessionfinish').disabled=!!c;
const routes=authoredRoutes(state);
$('routes').replaceChildren(...routes.map(r=>new Option(r.label,r.id)));
$('travelarea').hidden=routes.length===0;
$('waypostreport').hidden=!waypostCanReport(state);
$('waypostgoal').hidden=state.campaign?.id!=='waypost-mini';
$('waypostgoal').textContent=state.quests.lantern?.status==='completed'
 ? 'Adventure complete: the warden has the lantern.'
 : state.scene.summary;
$('sessionlatest').textContent=checkpoint?'Checkpoint at revision '+checkpoint.revision+(checkpoint.encounter==='victory'?' · Encounter won':checkpoint.encounter?' · Encounter ended':'')+'\n'+checkpoint.summary+'\nNext: '+checkpoint.nextStep:'No checkpoint yet.';
const active=c?.order[c.index],pending=c?.pending;const roster=owned();if(!roster.some(a=>a.id===actorId))actorId=roster[0]?.id??'pc';$('actor').replaceChildren(...roster.map(a=>new Option(a.name,a.id)));$('actor').value=actorId;const a=pc(),canAct=!pending&&active===a.id&&a.hp>0&&!a.death.dead,canFocus=c?.group?.ids.includes(a.id)&&!c.group.done.includes(a.id)&&!pending;const targetId=$('target').value;$('target').replaceChildren(...(m.tokens??[]).filter(t=>t.control==='enemy'&&state.actors[t.id].hp>0).map(t=>new Option(t.name,t.id)));if([...$('target').options].some(o=>o.value===targetId))$('target').value=targetId;const petId=$('pet').value;$('pet').replaceChildren(...roster.filter(p=>p.pet?.owner===a.id&&p.hp>0).map(p=>new Option(p.name,p.id)));if([...$('pet').options].some(o=>o.value===petId))$('pet').value=petId;const pet=state.actors[$('pet').value],allowed=!a.pet||a.pet.actionPolicy!=='owner-bonus'||!!c?.petCommands?.[a.id]||state.actors[a.pet.owner].hp===0||state.actors[a.pet.owner].conditions.some(x=>['incapacitated','stunned','paralyzed','unconscious'].includes(x));$('focus').disabled=!canFocus||active===a.id;$('commandpet').disabled=!(canAct&&pet&&c.economy.bonus&&!c.petCommands?.[pet.id]&&!c.group?.done.includes(pet.id));$('rendpet').disabled=!(canAct&&pet?.pet.kind==='steel-defender'&&a.classes?.some(x=>x.name==='artificer'&&x.level>=5&&x.subclass?.toLowerCase().replace(/-/g,' ')==='battle smith')&&(c.economy.action||c.economy.attacksRemaining>0)&&!c.petCommands?.[pet.id]&&!c.group?.done.includes(pet.id));$('repairpet').disabled=!(canAct&&a.pet?.kind==='steel-defender'&&c.economy.action&&a.resources.repair.current>0&&allowed&&c.petCommands?.[a.id]!=='rend');$('dodgepet').disabled=!(canAct&&c.economy.action);board.setScene(m,catalog,{path:selection?.path,destination:selection?.destination});$('stats').textContent='Save '+state.revision+' | '+(state.combat?'Round '+state.combat.round+' · '+current():'Exploration')+' | '+a.name+' '+pc().hp+'/'+pc().maxHp+' HP | Height '+e.elevation(state,pc().pos)+' ft';$('confirm').disabled=mode!=='player'||!selection?.reachable||!selection.path.length||selection.revision!==state.revision;$('editor').hidden=mode!=='dm';$('start').disabled=mode!=='player'||!!state.combat||!Object.values(state.actors).some(t=>t.control==='enemy'&&t.hp>0&&t.mapId===state.activeMap);$('end').disabled=mode!=='player'||!state.combat||active!==a.id||!!state.combat.pending;$('attack').disabled=!(canAct&&allowed&&a.pet?.actionPolicy!=='no-attack'&&(c.economy.action||c.economy.attacksRemaining>0)&&$('target').options.length);$('reaction').hidden=mode!=='player'||!pending||!e.playerControlled(state.actors[pending.reactors[0]]);$('reaction').textContent=pending?.type==='deflect'?'Deflect Attack':'Opportunity attack';$('decline').hidden=$('reaction').hidden;$('door').disabled=mode!=='player';$('apply').disabled=!selected||!!state.combat;$('remove').disabled=$('apply').disabled;$('duplicate').disabled=$('apply').disabled;$('place').disabled=!!state.combat;$('editorstatus').textContent=state.combat?'Scene editing is disabled during combat.':selected?'Selected '+selected:'Select an asset or choose a kit piece.'}
function setSelected(id){const a=state.maps[state.activeMap].assets.find(a=>a.id===id);if(!a)return;selected=id;$('kit').value=a.asset;for(const k of ['x','y','width','depth','height','rotation'])$(k).value=a[k]}
function preview(hit){if(!hit||mode!=='player')return;if(state.combat&&(current()!==actorId||state.combat.pending))return;try{selection={...e.planPath(state,actorId,{x:hit.x,y:hit.y}),destination:{x:hit.x,y:hit.y}};msg(selection.reachable?'Path '+selection.cost+' ft. Confirm movement.':'Destination unreachable.');render()}catch(err){msg(err.message)}}
function settle(){for(let i=0;i<100&&state.combat;i++){if(!state.combat.pending&&!Object.values(state.actors).some(t=>t.control==='enemy'&&t.hp>0&&state.combat.order.includes(t.id))){act('endCombat');break}if(e.playerControlled(state.actors[current()]))break;const {type,id,expectedRevision,...rest}=e.propose(state,current());act(type,rest)}}
canvas.addEventListener('pointerdown',ev=>{canvas.setPointerCapture(ev.pointerId);points.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});if(points.size===2){const [a,b]=[...points.values()];pinch={distance:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2};drag=null;return}const hit=board.pick(ev.clientX,ev.clientY);if(mode==='player'&&hit?.kind==='token'&&owned().some(a=>a.id===hit.id)){actorId=hit.id;selection=null;render()}drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,startX:ev.clientX,startY:ev.clientY,hit,kind:mode==='player'&&hit?.kind==='token'&&owned().some(a=>a.id===hit.id)?'token':mode==='dm'&&hit?.kind==='asset'?'asset':ev.shiftKey||ev.button===2?'pan':'orbit'};ev.preventDefault()});
canvas.addEventListener('pointermove',ev=>{if(!points.has(ev.pointerId))return;points.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});if(points.size===2&&pinch){const [a,b]=[...points.values()],d=Math.hypot(a.x-b.x,a.y-b.y),x=(a.x+b.x)/2,y=(a.y+b.y)/2;board.camera.zoom=Math.max(.045,Math.min(.4,board.camera.zoom*d/Math.max(1,pinch.distance)));board.camera.panX+=(x-pinch.x)*.018;board.camera.panY-=(y-pinch.y)*.018;pinch={distance:d,x,y};board.draw();return}if(!drag||drag.id!==ev.pointerId)return;const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;drag.x=ev.clientX;drag.y=ev.clientY;if(drag.kind==='orbit'){board.camera.azimuth+=dx*.009;board.camera.pitch=Math.max(.2,Math.min(1.5,board.camera.pitch+dy*.009));board.draw()}else if(drag.kind==='pan'){board.camera.panX+=dx*.018;board.camera.panY-=dy*.018;board.draw()}else if(drag.kind==='token'){const hit=board.pick(ev.clientX,ev.clientY);if(hit)preview(hit)}});
canvas.addEventListener('pointerup',ev=>{points.delete(ev.pointerId);if(pinch){if(!points.size)pinch=null;return}if(!drag||drag.id!==ev.pointerId)return;const d=drag;drag=null;const hit=board.pick(ev.clientX,ev.clientY),moved=Math.hypot(ev.clientX-d.startX,ev.clientY-d.startY)>7;if(d.kind==='asset'&&d.hit){setSelected(d.hit.id);if(moved&&hit){const a=state.maps[state.activeMap].assets.find(a=>a.id===selected);if($('editgesture').value==='resize'){const w=hit.x-a.x+1,d=hit.y-a.y+1;if(w<1||d<1){msg('Resize from the anchor toward positive grid coordinates.');render();return} $('width').value=a.rotation%180?d:w;$('depth').value=a.rotation%180?w:d;msg('New size preview; Apply transform to commit.')}else{$('x').value=hit.x;$('y').value=hit.y;msg('New placement preview; Apply transform to commit.')}}render()}else if(d.kind==='token'||!moved){if(mode==='dm'&&hit){if(hit.kind==='asset')setSelected(hit.id);else{$('x').value=hit.x;$('y').value=hit.y}render()}else preview(hit)}});
canvas.addEventListener('pointercancel',ev=>{points.delete(ev.pointerId);drag=null;pinch=null});
canvas.addEventListener('contextmenu',ev=>ev.preventDefault());canvas.addEventListener('wheel',ev=>{ev.preventDefault();board.camera.zoom=Math.max(.045,Math.min(.4,board.camera.zoom*Math.exp(-ev.deltaY*.001)));board.draw()},{passive:false});
$('mode').onchange=()=>{if(state.combat&&$('mode').value==='dm'){$('mode').value='player';msg('DM editing is disabled during combat.')}mode=$('mode').value;selection=null;render()};
for(const [id,d] of Object.entries(catalog)){$('kit').add(new Option(d.label,id))}
$('kit').onchange=()=>{const d=catalog[$('kit').value];$('width').value=d.width;$('depth').value=d.depth;$('height').value=d.height};
const transform=()=>Object.fromEntries(['x','y','width','depth','height','rotation'].map(k=>[k,Number($(k).value)]));
$('place').onclick=()=>run(()=>{const asset=$('kit').value,id='asset-'+state.revision+'-'+(++serial);edit([{op:'place',id,placement:{id,asset,...transform(),hidden:false,...(catalog[asset].kind==='door'?{open:false,locked:false}:{})}}]);setSelected(id);msg('Placed '+asset)});
$('apply').onclick=()=>run(()=>{edit([{op:'transform',id:selected,transform:transform()}]);msg('Transform committed.')});
$('duplicate').onclick=()=>run(()=>{const id='asset-'+state.revision+'-'+(++serial);edit([{op:'duplicate',id:selected,newId:id,x:Number($('x').value),y:Number($('y').value)}]);setSelected(id);msg('Duplicated.')});
$('remove').onclick=()=>run(()=>{edit([{op:'remove',id:selected}]);selected=null;msg('Removed.')});
$('confirm').onclick=()=>run(()=>{if(!selection?.reachable||selection.revision!==state.revision)return;const destination=selection.destination;act(state.combat?'moveTo':'exploreTo',{actor:actorId,destination,playerApproved:true});settle();msg('Movement resolved.')});
$('door').onclick=()=>run(()=>{const m=state.maps[state.activeMap],o=(m.obstacles??[]).find(o=>o.kind==='door'&&e.distance3(state,pc().pos,o)<=5);if(!o)throw Error('Move adjacent to a door');act('door',{actor:actorId,obstacle:o.id,choice:o.open?'close':'open',playerApproved:true});msg('Door state changed.')});
$('start').onclick=()=>run(()=>{act('start',{participants:Object.values(state.actors).filter(a=>a.mapId===state.activeMap&&a.hp>0&&!a.death.dead&&!a.pet).map(a=>a.id)});settle();msg('Combat started.')});
$('end').onclick=()=>run(()=>{act('endTurn',{actor:actorId,playerApproved:true});settle();msg('Turn advanced.')});
$('attack').onclick=()=>run(()=>{const r=act('attack',{actor:actorId,target:$('target').value,playerApproved:true});settle();msg(r.pending?'Reaction decision required.':r.hit?'Hit for '+r.damage:'Miss.')});
for(const [id,choice] of [['reaction','attack'],['decline','decline']])$(id).onclick=()=>run(()=>{const pending=state.combat.pending;act(pending.type==='deflect'?'deflectAttack':'opportunity',{actor:pending.reactors[0],choice:pending.type==='deflect'&&choice==='attack'?'deflect':choice,playerApproved:true});settle();msg('Reaction resolved.')});
$('actor').onchange=()=>{actorId=$('actor').value;selection=null;render()};$('focus').onclick=()=>run(()=>act('focusCompanion',{actor:actorId,playerApproved:true}));$('commandpet').onclick=()=>run(()=>act('commandPet',{actor:actorId,target:$('pet').value,playerApproved:true}));$('rendpet').onclick=()=>run(()=>act('commandRend',{actor:actorId,target:$('pet').value,playerApproved:true}));$('repairpet').onclick=()=>run(()=>act('petRepair',{actor:actorId,playerApproved:true}));$('dodgepet').onclick=()=>run(()=>act('dodge',{actor:actorId,playerApproved:true}));$('petdemo').onclick=()=>run(()=>{if(state.combat)throw Error('Finish combat first');state=e.validate(structuredClone(petExample));sharedRevision=null;actorId='pc';selection=null;selected=null;board.reset(map());msg('Loaded fictional companion demo.')});$('resetcamera').onclick=()=>board.reset(map());$('save').onclick=()=>run(()=>{sharedRevision=writeCampaign(localStorage,state,v=>e.validate(v),sharedRevision);msg('Saved shared campaign on this browser.')});$('load').onclick=()=>run(()=>{const saved=readCampaign(localStorage,boardCampaign);if(!saved)throw Error('No shared campaign');state=saved;sharedRevision=saved.revision;selection=null;selected=null;actorId='pc';board.reset(map());msg('Loaded shared campaign.')});$('reset').onclick=()=>run(()=>{state=e.validate(structuredClone(initial));sharedRevision=null;actorId='pc';selection=null;selected=null;board.reset(map());msg('Reset.')});
$('waypostdemo').onclick=()=>run(()=>{
 if(state.combat)throw Error('Finish combat first');
 if(!confirm('Open the fictional waypost demo? Unsaved board changes will be lost. The active local save is not replaced.'))return;
 state=waypostDemo(e);sharedRevision=null;actorId='pc';selection=null;selected=null;board.reset(map());
 msg('Loaded A Light at the Waypost.');
});
$('travel').onclick=()=>run(()=>{
 const route=authoredRoutes(state).find(r=>r.id===$('routes').value);
 if(!route)throw Error('That route is unavailable.');
 act('enterMap',{mapId:route.id,minutes:route.minutes,positions:route.positions,playerApproved:true});
 selected=null;board.reset(map());msg(state.scene.summary+'.');
});
$('waypostreport').onclick=()=>run(()=>{
 if(!waypostCanReport(state))throw Error('The objective is not ready to complete.');
 act('quest',{quest:'lantern',status:'completed',progress:1});
 msg('The road warden hangs the lantern again. Adventure complete.');
});
$('sessionfinish').onclick=()=>run(()=>{
 const r=e.resolve(state,{type:'sessionCheckpoint',id:'board-session-'+state.revision+'-'+(++serial),expectedRevision:state.revision,playerApproved:true,summary:$('sessionsummary').value,nextStep:$('sessionnext').value});
 sharedRevision=writeCampaign(localStorage,r.state,validate,sharedRevision);
 state=r.state;selection=null;
 $('sessionsummary').value='';$('sessionnext').value='';
 msg('Saved session checkpoint at revision '+state.revision+'.');
});
$('download').onclick=()=>run(()=>{
 const blob=new Blob([JSON.stringify(state,null,2)+'\n'],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='dmgpt-campaign-r'+state.revision+'.json';
 document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
 msg('Downloaded a private copy of revision '+state.revision+'. Keep it somewhere safe.');
});
$('restore').onchange=async ev=>{
 const file=ev.target.files?.[0];ev.target.value='';
 if(!file)return;
 try{
  if(file.size>10_000_000)throw Error('Select a campaign JSON backup under 10 MB.');
  const next=boardCampaign(JSON.parse(await file.text()));
  const hasExisting=localStorage.getItem(campaignKey)!==null;
  if(!confirm('Open private backup at revision '+next.revision+'? '+(hasExisting?'This replaces the active local campaign. ':'')+'Unsaved board changes will be lost.')){msg('Backup not opened. Nothing changed.');return;}
  sharedRevision=restoreCampaign(localStorage,next,validate,true);
  state=next;selection=null;selected=null;actorId='pc';board.reset(map());
  msg('Restored private backup at revision '+next.revision+'.');
  render();
 }catch(err){msg('Backup not opened: '+err.message);}
};
$('kit').onchange();board.reset(map());render();if(startError)msg(startError);

window.addEventListener('storage',ev=>{if(ev.key===campaignKey&&sharedRevision!==null)msg('Shared campaign changed in another tab. Load it before making more moves.')});
