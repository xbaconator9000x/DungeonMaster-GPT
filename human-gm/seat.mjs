const $=id=>document.getElementById(id);
let token='', view=null, busy=false, generation=0, roster='';
const put=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text;};
const message=text=>put('status',text);
function clear(){
 generation++;token='';view=null;busy=false;roster='';
 $('table').hidden=true;$('join').hidden=false;
 $('credential').value='';$('reveal').checked=false;
 for(const id of ['seat','scene','turn','position','controls','revision'])put(id,'');
 $('participants').replaceChildren($('participants').firstElementChild);
 $('encounter').hidden=true;$('board').hidden=true;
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
 const button=document.createElement('button');button.textContent=label;
 button.onclick=()=>operate({type,actor,...extra});$('controls').append(button);
}
function render(v){
 if(view?.revision===v.revision)return; // Leave focus and the GM's selections alone on idle polls.
 view=v;$('table').hidden=false;$('join').hidden=true;
 const gm=v.role==='gm',s=v.state,c=gm?s.combat:v.combat;
 const available=gm||v.sceneAvailable,a=v.self;
 put('seat',gm?'Game Master':a?.name??'Player');
 const loc=gm?s.location:v.location;
 put('scene',available?(typeof loc==='string'?loc:loc?.name??'Current scene'):'Your actor is not in this scene.');
 put('revision','Campaign revision '+v.revision);
 $('board').hidden=!a;
 put('position',a?'Column '+(a.position.x+1)+', row '+(a.position.y+1):'');
 $('controls').replaceChildren();
 $('reveal-label').hidden=!gm||s.localPlayerSeats!=='two-reviewed-pcs-v1';
 $('encounter').hidden=!gm||!!c;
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
  if(v.waypostAction){const names={finish:'Record victory',travel:'Return to the warden',report:'Hand over the lantern',checkpoint:'Save completed session'};control(names[v.waypostAction],v.waypostAction);}
  if(a&&a.control!=='player'&&!a.pet){
   if(c.pending)control('Decline reaction','decline-reaction',id);
   else {if(c.economy.action)control('Dodge','dodge',id);control('End turn','end-turn',id);}
  }
 } else if(a){
  put('scene', $('scene').textContent+' · HP '+a.hp+'/'+a.maxHp+(a.conditions.length?' · '+a.conditions.join(', '):'')+(v.outcome?' · '+v.outcome:''));
  put('turn',!c?'No active encounter':'Round '+c.round+(c.ownTurn?(c.reaction?' · Your reaction':' · Your turn'):' · Waiting for your turn'));
  if(c?.ownTurn){
   if(c.reaction)control('Decline reaction','decline-reaction',a.id);
   else {if(c.action){control('Dodge','dodge',a.id);for(const t of c.targets??[])control('Attack '+t.name,'attack',a.id,{target:t.id});}control('End turn','end-turn',a.id);}
  }
 } else put('turn','Waiting for your actor.');
}
async function operate(action){
 if(!token||busy||action&&!view)return;
 const start=generation;busy=true;
 const joining=!view;
 try{
  const r=await call(action?'/act':'/view',action&&{...action,expectedRevision:view.revision,id:crypto.randomUUID()});
  if(start!==generation)return;
  render(r);
  if(action||joining)message(action?'Action saved.':'Connected to the local table.');
 }catch(e){
  if(start!==generation)return;
  if(e.status===401){clear();message('That credential was not accepted.');return;}
  if(action&&e.status===409){
   message('State changed or action unavailable. Review the refreshed turn; nothing was resubmitted.');
   try{const refreshed=await call('/view');if(start===generation)render(refreshed);}catch{/* poll again */}
  } else message(e.status?e.message:'Could not reach the local table.');
 }finally{if(start===generation)busy=false;}
}
$('join').onsubmit=e=>{e.preventDefault();if(busy)return;token=$('credential').value.trim();$('credential').value='';operate();};
$('leave').onclick=()=>{clear();message('You left the table.');$('credential').focus();};
$('encounter').onsubmit=e=>{e.preventDefault();const participants=[...$('participants').querySelectorAll('input:checked')].map(i=>i.value);
 if(participants.length<2){message('Choose at least two participants.');return;}operate({type:'start',participants,revealSentinel:!$('reveal-label').hidden&&$('reveal').checked});};
setInterval(()=>{if(view)operate();},700);
