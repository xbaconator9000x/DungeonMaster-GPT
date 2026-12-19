'use strict';
(()=>{
const {terrain,assets,texture,asset}=window.WaymarkArt,$=id=>document.getElementById(id),
 canvas=$('map'),ctx=canvas.getContext('2d'),scroll=$('scroll'),storageKey='waymark-map-v1';
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v)),copy=v=>JSON.parse(JSON.stringify(v));
const fresh=()=>({version:1,title:'Woodland crossing',width:24,height:16,lighting:'day',tone:50,tiles:Array(384).fill('grass'),paths:[],rooms:[],assets:[]});
function sample(){
 const m={...fresh(),title:'The Willow Ford',width:22,height:15,tiles:[],lighting:'dusk',tone:63};
 const bank=[9,9,10,10,11,11,11,12,12,11,10,10,9,9,8];
 for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){
  const d=x-bank[y];m.tiles.push(d===0||d===1?'water':d===-1||d===2?'sand':x<3||y<2||x>19?'forest':'grass');
 }
 m.paths=[{material:'dirt',width:1,points:[[0,10.4],[3.4,10],[6.6,8.6],[9.1,8.5],[13.2,8.5],[15.8,8.8],[18.7,11.7],[22,12]]},
  {material:'dirt',width:.55,points:[[17,9.5],[17,7],[17.1,6.2]]}];
 m.rooms=[{x:14,y:2,w:6,h:4,shape:'rect',floor:'plank',wall:'stone',entrance:true},
 {x:3,y:3,w:4,h:4,shape:'oval',floor:'pave',wall:'stone',entrance:true}];
 const entries=[
  ['oak',1.2,1.9,1.9],['pine',2.1,4.1,1.65],['oak',6.9,1.4,1.7],['pine',3.6,1.2,1.5],['willow',7.7,4.5,2.1],['rock',7.9,6.7,.95],
  ['rocks',1.6,6.6,1.6],['bush',3.3,7.9,1.2],['flowers',5.3,7.4,1.1],['log',1.8,12.3,1.6,90],['oak',3.4,13.9,2.1],['pine',5.3,12.6,1.6],
  ['campfire',5.1,4.8,1],['bench',4.3,5.5,.85,90],['reeds',9.2,4.8,1.15],['reeds',13.8,7,1.2],['bridge',12.9,8.5,3.65,90],
  ['barrel',14.7,3.1,.95],['table',16.9,4.1,1.4],['bench',17,3,.9],['books',18.6,2.6,1,90],['bed',18.7,4.6,1.0],['torch',16.2,5.6,.95],['torch',17.8,5.6,.95],
  ['well',15.2,10.1,1.25],['fence',17.5,10.5,1.45],['fence',18.9,10.5,1.35],['bush',20.5,6.9,1.2],['pine',20.6,3.2,1.5],['oak',20.8,9,1.5],['willow',14.1,13.6,2],['tent',18.8,13.2,1.25],
 ];
 m.assets=entries.map(([type,x,y,scale,rotation=0])=>({type,x,y,scale,rotation}));return m;
}
const max={paths:128,rooms:128,assets:512,points:1024};
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const finite=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
const lighting=['day','dusk','night','fog'],pathMaterials=['dirt','pave','plank'],rotations=[0,90,180,270],tools=['terrain','path','room','asset','select','erase','pan'];
function valid(m){
 if(m?.version!==1||typeof m.title!=='string'||!m.title.trim()||m.title.length>70||!integer(m.width,6,80)||!integer(m.height,6,80)||!lighting.includes(m.lighting)||!integer(m.tone,0,100))throw Error('Invalid map settings.');
 const lists=['tiles','paths','rooms','assets'];if(lists.some(k=>!Array.isArray(m[k]))||m.tiles.length!==m.width*m.height||m.tiles.some(k=>!Object.hasOwn(terrain,k))||['paths','rooms','assets'].some(k=>m[k].length>max[k]))throw Error('This file has too many elements or contains invalid terrain.');
 const point=p=>Array.isArray(p)&&p.length===2&&finite(p[0],0,m.width)&&finite(p[1],0,m.height);
 if(m.paths.some(p=>!p||!pathMaterials.includes(p.material)||![.55,1,2,3].includes(p.width)||!Array.isArray(p.points)||!p.points.length||p.points.length>max.points||p.points.some(x=>!point(x))))throw Error('Invalid path data.');
 if(m.rooms.some(r=>!r||!['rect','oval'].includes(r.shape)||!pathMaterials.includes(r.floor)||!['wood','stone'].includes(r.wall)||typeof r.entrance!=='boolean'||!integer(r.x,0,m.width-1)||!integer(r.y,0,m.height-1)||!integer(r.w,1,m.width-r.x)||!integer(r.h,1,m.height-r.y)))throw Error('Invalid room data.');
 if(m.assets.some(a=>!a||!Object.hasOwn(assets,a.type)||!point([a.x,a.y])||a.x>=m.width||a.y>=m.height||!finite(a.scale,.5,4)||!rotations.includes(a.rotation)))throw Error('Invalid asset data.');
 return m;
}
let map=fresh(),tool='terrain',terrainType='grass',assetType='oak',past=[],future=[],pending=null,selection=-1,gesture=null,cellPixels=40,cssCell=40,keyboard=[.5,.5],keyboardStart=null,frame=0;
function say(message){$('status').textContent=message;}
try{const saved=localStorage.getItem(storageKey);if(saved)map=valid(JSON.parse(saved));}catch{say('The previous local save could not be opened. Started with a blank map.');}
const selectVal=(id,v)=>{$(id).value=v;};
function readSettings(){for(const [id,key] of [['title','title'],['columns','width'],['rows','height'],['lighting','lighting'],['tone','tone']])selectVal(id,map[key]);}
function persist(message){
 try{localStorage.setItem(storageKey,JSON.stringify(map));say(message+' · Saved on this device');}
 catch{say(message+' · Local save failed. Export an editable JSON backup.');}
}
function remember(before,msg){
 if(before===JSON.stringify(map)){queue();return;}
 past.push(before);if(past.length>20)past.shift();future=[];persist(msg);refresh();
}
function restore(src,dst,label){if(!src.length)return;dst.push(JSON.stringify(map));map=JSON.parse(src.pop());selection=-1;readSettings();persist(label);refresh(true);}
const tilePattern=(c,key)=>{const p=c.createPattern(texture(key),'repeat');p.setTransform(new DOMMatrix().scaleSelf(1/96));return p;};
function draw(c,s,opt={}){
 c.setTransform(s,0,0,s,0,0);
 for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
  const key=map.tiles[y*map.width+x],img=texture(key),shift=((x*13+y*31)%4)*24;
  c.drawImage(img,shift,((y*11+x*17)%4)*24,24,24,x,y,1.003,1.003);
 }
 const patterns={};
 const pattern=k=>patterns[k]??=(tilePattern(c,k));
 function path(p){
  const [first]=p.points,last=p.points.at(-1);
  c.lineCap='round';c.lineJoin='round';
  const trace=()=>{c.beginPath();c.moveTo(...first);for(const a of p.points.slice(1))c.lineTo(...a);if(p.points.length===1)c.lineTo(first[0]+.001,first[1]);};
  trace();c.strokeStyle='#292a2166';c.lineWidth=p.width+.14;c.stroke();
  trace();c.strokeStyle=pattern(p.material);c.lineWidth=p.width;c.stroke();
  if(p.material==='plank'){for(const a of [first,last]){c.fillStyle='#60462e';c.fillRect(a[0]-.09,a[1]-.10,.18,.20);}}
 }
 map.paths.forEach(path);if(opt.pending?.type==='path')path(opt.pending.value);
 function room(r){
  const {x,y,w,h}=r,a=x+w/2,b=y+h/2,rx=w/2-.12,ry=h/2-.12;
  c.save();c.shadowColor='#211c18bb';c.shadowBlur=4;c.shadowOffsetX=3;c.shadowOffsetY=5;
  c.beginPath();if(r.shape==='rect')c.rect(x+.12,y+.12,w-.24,h-.24);else c.ellipse(a,b,rx,ry,0,0,Math.PI*2);
  c.fillStyle=pattern(r.floor);c.fill();c.restore();
  function boundary(){
   c.beginPath();
   if(!r.entrance){if(r.shape==='rect')c.rect(x+.12,y+.12,w-.24,h-.24);else c.ellipse(a,b,rx,ry,0,0,Math.PI*2);return;}
   if(r.shape==='rect'){
    const d=Math.min(.43,w*.30);
    c.moveTo(a+d,y+h-.12);c.lineTo(x+w-.12,y+h-.12);c.lineTo(x+w-.12,y+.12);c.lineTo(x+.12,y+.12);c.lineTo(x+.12,y+h-.12);c.lineTo(a-d,y+h-.12);
   }else{
    const ang=Math.asin(Math.min(.78,.39/rx));c.ellipse(a,b,rx,ry,0,Math.PI/2+ang,Math.PI*2.5-ang);
   }
  }
  c.lineCap='butt';c.lineJoin='round';boundary();c.lineWidth=.26;c.strokeStyle='#332e27';c.stroke();
  boundary();c.lineWidth=.18;c.strokeStyle=pattern(r.wall==='stone'?'pave':'plank');c.stroke();
  boundary();c.lineWidth=.045;c.strokeStyle=r.wall==='stone'?'#b0ab91':'#c38e66';c.stroke();
 }
 map.rooms.forEach(room);if(opt.pending?.type==='room')room(opt.pending.value);
 function drawAsset(a){
  c.save();c.translate(a.x,a.y);c.rotate(a.rotation*Math.PI/180);c.scale(a.scale,a.scale);asset(c,a.type);c.restore();
 }
 map.assets.forEach(drawAsset);
 const tone=(map.tone-50)/50;const overlay=(colour,opacity)=>{c.save();c.globalAlpha=opacity;c.fillStyle=colour;c.fillRect(0,0,map.width,map.height);c.restore();};
 if(map.lighting==='dusk')overlay('#503546',.24);
 if(map.lighting==='night')overlay('#142747',.52);
 if(map.lighting==='fog')overlay('#d1d6cc',.32);
 if(tone!==0)overlay(tone<0?'#211d24':'#f6e6b8',Math.abs(tone)*.27);
 if(map.lighting==='dusk'||map.lighting==='night'){
  for(const a of map.assets.filter(a=>['torch','campfire'].includes(a.type))){
   const g=c.createRadialGradient(a.x,a.y,0,a.x,a.y,2.1*a.scale);g.addColorStop(0,'#ffe29ab8');g.addColorStop(1,'#ffd68200');
   c.save();c.globalCompositeOperation='screen';c.fillStyle=g;c.fillRect(a.x-2.1*a.scale,a.y-2.1*a.scale,4.2*a.scale,4.2*a.scale);c.restore();
  }
 }
 if(opt.grid){
  c.strokeStyle='#231f1b75';c.lineWidth=1/s;c.beginPath();
  for(let x=1;x<map.width;x++){const px=x+.5/s;c.moveTo(px,0);c.lineTo(px,map.height);}
  for(let y=1;y<map.height;y++){const py=y+.5/s;c.moveTo(0,py);c.lineTo(map.width,py);}c.stroke();
 }
 if(opt.ui&&selection>=0&&map.assets[selection]){
  const a=map.assets[selection];c.strokeStyle='#ffe29a';c.lineWidth=.04;c.setLineDash([.08,.045]);c.strokeRect(a.x-a.scale*.56,a.y-a.scale*.56,a.scale*1.12,a.scale*1.12);c.setLineDash([]);
 }
 if(opt.ui&&document.activeElement===canvas){const [x,y]=keyboard;c.strokeStyle='#ffe29a';c.lineWidth=.05;c.strokeRect(Math.floor(x)+.025,Math.floor(y)+.025,.95,.95);}
}
function queue(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw(ctx,cellPixels,{grid:$('previewGrid').checked,pending,ui:true});});}
function size(){
 const zoom=$('zoom').value,availW=scroll.clientWidth-2*(innerWidth<=620?6:12),availH=scroll.clientHeight-2*(innerWidth<=620?6:12);
 cssCell=zoom==='fit'?Math.max(3,Math.floor(Math.min(availW/map.width,availH/map.height))):+zoom;
 cellPixels=Math.min(cssCell*Math.min(2,devicePixelRatio||1),Math.floor(4096/Math.max(map.width,map.height)));
 canvas.width=Math.ceil(map.width*cellPixels);canvas.height=Math.ceil(map.height*cellPixels);
 canvas.style.width=map.width*cssCell+'px';canvas.style.height=map.height*cssCell+'px';
}
const messages={terrain:'Drag to paint terrain. Use 3- or 5-square brushes for bigger areas.',path:'Drag to draw a continuous path over the terrain.',room:'Drag across squares to build a room. For a round room, drag a square.',asset:'Tap to place. Set the size and rotation beforehand, or adjust them with Select.',select:'Tap an asset to select it, or drag to move it.',erase:'Tap to erase the top object, room or path.',pan:'Drag to pan. Select a drawing tool to edit again.'};
function refresh(resize=false){
 if(resize)size();$('mapInfo').textContent=map.width+' × '+map.height+' squares';
 $('undo').disabled=!past.length;$('redo').disabled=!future.length;$('help').textContent=messages[tool];
 const a=map.assets[selection];$('selectionControls').hidden=!a;$('selectionName').textContent=a?assets[a.type].name:'Select an asset';
 if(a){selectVal('selectedScale',a.scale);selectVal('selectedRotate',a.rotation);$('selectedScaleValue').textContent=a.scale+'×';}
 queue();
}
function chooseTool(kind){tool=kind;pending=null;keyboardStart=null;if(kind!=='select')selection=-1;for(const z of tools){$('tools').querySelector('[data-tool="'+z+'"]').setAttribute('aria-pressed',String(kind===z));$(z+'Pane').hidden=kind!==z;}refresh();}
function swatches(){
 for(const [type,data] of Object.entries(terrain)){
  const b=document.createElement('button'),p=document.createElement('canvas');p.width=p.height=50;
  p.getContext('2d').drawImage(texture(type),0,0,50,50);b.append(p,data[0]);b.dataset.terrain=type;
  b.setAttribute('aria-pressed',String(type===terrainType));b.onclick=()=>{terrainType=type;for(const q of $('terrains').children)q.setAttribute('aria-pressed',String(q===b));};$('terrains').append(b);
 }
}
function assetButtons(){
 const el=$('assets');el.replaceChildren();
 for(const [key,a] of Object.entries(assets)){
  if($('category').value!=='All'&&$('category').value!==a.category)continue;
  const b=document.createElement('button'),c=document.createElement('canvas');c.width=50;c.height=44;
  const p=c.getContext('2d');p.translate(25,20);p.scale(30,30);asset(p,key);
  b.append(c,a.name);b.dataset.asset=key;b.setAttribute('aria-pressed',String(key===assetType));b.onclick=()=>{assetType=key;for(const q of el.children)q.setAttribute('aria-pressed',String(q===b));};el.append(b);
 }
}
function pointer(event){
 const r=canvas.getBoundingClientRect();return [clamp((event.clientX-r.left)/r.width*map.width,0,map.width-.001),clamp((event.clientY-r.top)/r.height*map.height,0,map.height-.001)];
}
function paint([x,y]){
 const r=(+$('brush').value-1)/2;
 x=Math.floor(x);y=Math.floor(y);
 for(let j=Math.max(0,y-r);j<=Math.min(map.height-1,y+r);j++)for(let i=Math.max(0,x-r);i<=Math.min(map.width-1,x+r);i++)map.tiles[j*map.width+i]=terrainType;
}
function assetAt(p){
 for(let i=map.assets.length-1;i>=0;i--){const a=map.assets[i];if(Math.hypot(a.x-p[0],a.y-p[1])<assets[a.type].radius*a.scale*.58)return i;}return -1;
}
function roomAt(p){return map.rooms.findLastIndex(r=>r.shape==='oval'?((p[0]-r.x-r.w/2)/(r.w/2))**2+((p[1]-r.y-r.h/2)/(r.h/2))**2<=1:p[0]>=r.x&&p[0]<r.x+r.w&&p[1]>=r.y&&p[1]<r.y+r.h);}
function nearSegment(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y,t=l?clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/l,0,1):0;return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);}
function erase(p){
 const a=assetAt(p),r=roomAt(p),i=map.paths.findLastIndex(x=>x.points.some((h,i)=>nearSegment(p,h,x.points[i+1]||h)<x.width/2));
 if(a>=0)map.assets.splice(a,1);else if(r>=0)map.rooms.splice(r,1);else if(i>=0)map.paths.splice(i,1);else map.tiles[Math.floor(p[1])*map.width+Math.floor(p[0])]='grass';
}
function addAsset(p){if(map.assets.length>=max.assets)throw Error('This map is full. Remove an asset before adding more.');
 map.assets.push({type:assetType,x:Math.round(Math.min(map.width-.1,p[0])*20)/20,y:Math.round(Math.min(map.height-.1,p[1])*20)/20,scale:+$('assetScale').value,rotation:+$('assetRotate').value});
}
function startPath(p){return {material:$('pathMaterial').value,width:+$('pathWidth').value,points:[p]};}
function makeRoom(a,b){
 const [ax,ay]=a.map(Math.floor),[bx,by]=b.map(Math.floor);
 return {x:Math.min(ax,bx),y:Math.min(ay,by),w:Math.abs(ax-bx)+1,h:Math.abs(ay-by)+1,shape:$('roomShape').value,floor:$('floor').value,wall:$('wall').value,entrance:$('entrance').checked};
}
function requireSpace(key){if(map[key].length>=max[key])throw Error('Remove a '+(key==='paths'?'path':'room')+' before adding another.');}
canvas.onpointerdown=e=>{
 if(gesture||e.button!==0)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);
 const p=pointer(e);gesture={id:e.pointerId,before:tool==='pan'?null:JSON.stringify(map),start:p,last:p,screen:[e.clientX,e.clientY],scroll:[scroll.scrollLeft,scroll.scrollTop]};
 try{
  if(tool==='terrain')paint(p);
  if(tool==='path'){requireSpace('paths');pending={type:'path',value:startPath(p)};}
  if(tool==='room'){requireSpace('rooms');pending={type:'room',value:makeRoom(p,p)};}
  if(tool==='asset')addAsset(p);
  if(tool==='erase')erase(p);
  if(tool==='select'){selection=assetAt(p);const a=map.assets[selection];if(a)gesture.offset=[a.x-p[0],a.y-p[1]];refresh();}
  queue();
 }catch(error){gesture=null;pending=null;say(error.message);}
};
function move(e){
 if(!gesture||gesture.id!==e.pointerId)return;
 if(tool==='pan'){scroll.scrollLeft=gesture.scroll[0]+gesture.screen[0]-e.clientX;scroll.scrollTop=gesture.scroll[1]+gesture.screen[1]-e.clientY;return;}
 const p=pointer(e),last=gesture.last,d=Math.hypot(p[0]-last[0],p[1]-last[1]);gesture.last=p;
 if(tool==='terrain'){const steps=Math.max(1,Math.ceil(d*3));for(let i=1;i<=steps;i++)paint([last[0]+(p[0]-last[0])*i/steps,last[1]+(p[1]-last[1])*i/steps]);}
 if(tool==='path'&&pending){const arr=pending.value.points,k=arr.at(-1);if(Math.hypot(p[0]-k[0],p[1]-k[1])>=.10&&arr.length<max.points)arr.push(p);}
 if(tool==='room'&&pending)pending.value=makeRoom(gesture.start,p);
 if(tool==='select'&&gesture.offset&&d>.001){const a=map.assets[selection];a.x=clamp(p[0]+gesture.offset[0],.05,map.width-.05);a.y=clamp(p[1]+gesture.offset[1],.05,map.height-.05);}
 queue();
}
canvas.onpointermove=move;
canvas.onpointerup=e=>{
 if(!gesture||gesture.id!==e.pointerId)return;move(e);const before=gesture.before;gesture=null;
 if(pending?.type==='room')map.rooms.push(pending.value);
 if(pending?.type==='path')map.paths.push(pending.value);
 pending=null;
 if(before)remember(before,tool==='room'?'Room built':tool==='path'?'Path drawn':'Map updated');
};
canvas.onpointercancel=e=>{if(gesture?.id===e.pointerId){if(gesture.before)map=JSON.parse(gesture.before);gesture=null;pending=null;refresh();}};
canvas.onfocus=queue;canvas.onblur=queue;
canvas.onkeydown=e=>{
 const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
 if(d){e.preventDefault();keyboard=[clamp(keyboard[0]+d[0],.5,map.width-.5),clamp(keyboard[1]+d[1],.5,map.height-.5)];queue();return;}
 if(e.key==='Escape'){keyboardStart=null;return;}
 if(e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();
 const before=JSON.stringify(map);
 try{
  if(tool==='terrain')paint(keyboard);if(tool==='asset')addAsset(keyboard);if(tool==='erase')erase(keyboard);if(tool==='select')selection=assetAt(keyboard);
  if(tool==='room'||tool==='path'){
   if(!keyboardStart){keyboardStart=keyboard;say('Move the cursor to the endpoint, then press Enter. Escape cancels.');return;}
   if(tool==='room'){requireSpace('rooms');map.rooms.push(makeRoom(keyboardStart,keyboard));}
   else{requireSpace('paths');const p=startPath(keyboardStart);p.points.push(keyboard);map.paths.push(p);}keyboardStart=null;
  }
  remember(before,'Map updated');refresh();
 }catch(error){say(error.message);}
};
function changeSelection(fn){const a=map.assets[selection];if(!a)return;const before=JSON.stringify(map);fn(a);remember(before,'Asset updated');}
$('selectedScale').oninput=()=>{$('selectedScaleValue').textContent=$('selectedScale').value+'×';};
$('selectedScale').onchange=()=>changeSelection(a=>{a.scale=+$('selectedScale').value;});
$('selectedRotate').onchange=()=>changeSelection(a=>{a.rotation=+$('selectedRotate').value;});
$('removeAsset').onclick=()=>changeSelection(()=>{map.assets.splice(selection,1);selection=-1;});
$('assetScale').oninput=()=>{$('assetScaleValue').textContent=$('assetScale').value+'×';};
$('category').onchange=assetButtons;
$('settings').onsubmit=e=>{
 e.preventDefault();const w=+$('columns').value,h=+$('rows').value,title=$('title').value.trim()||'Untitled map',before=JSON.stringify(map);
 if(!integer(w,6,80)||!integer(h,6,80)){say('Set both map dimensions between 6 and 80 squares.');return;}
 if((w<map.width||h<map.height)&&!confirm('Crop to the new map size? Anything outside is removed. You can undo it.')){readSettings();return;}
 const tiles=Array(w*h).fill('grass');
 for(let i=0;i<Math.min(map.height,h);i++)for(let j=0;j<Math.min(map.width,w);j++)tiles[i*w+j]=map.tiles[i*map.width+j];
 map={...map,title,width:w,height:h,tiles,lighting:$('lighting').value,tone:+$('tone').value,
  paths:map.paths.map(p=>({...p,points:p.points.map(([x,y])=>[Math.min(x,w),Math.min(y,h)])})).filter((p,i)=>map.paths[i].points.some(([x,y])=>x<w&&y<h)),
  rooms:map.rooms.filter(r=>r.x<w&&r.y<h).map(r=>({...r,w:Math.min(r.w,w-r.x),h:Math.min(r.h,h-r.y)})),
  assets:map.assets.filter(a=>a.x<w&&a.y<h)};
 selection=-1;keyboard=[.5,.5];remember(before,'Settings applied');refresh(true);
};
function download(blob,filename){
 if(globalThis.MapMakerAndroid?.saveFile){const reader=new FileReader();reader.onerror=()=>say('Cannot read the export.');reader.onload=()=>MapMakerAndroid.saveFile(filename,blob.type,String(reader.result).split(',')[1]);reader.readAsDataURL(blob);return;}
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
const filename=()=>map.title.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'battle-map';
$('png').onclick=()=>{
 const n=+$('resolution').value,res=Math.min(n,Math.floor(4096/Math.max(map.width,map.height))),out=document.createElement('canvas');
 out.width=map.width*res;out.height=map.height*res;draw(out.getContext('2d'),res,{grid:$('exportGrid').checked});
 out.toBlob(b=>{if(!b){say('PNG export failed. Try a lower resolution.');return;}
 download(b,filename()+'.png');say('PNG: '+out.width+' × '+out.height+' px · '+map.width+' × '+map.height+' squares · '+res+' px/square'+(res<n?' (capped to 4096 px)':''));},'image/png');
};
$('save').onclick=()=>download(new Blob([JSON.stringify(map,null,2)],{type:'application/json'}),filename()+'.waymark.json');
$('load').onclick=()=>$('file').click();
$('file').onchange=async()=>{
 const file=$('file').files[0];$('file').value='';if(!file)return;
 try{if(file.size>5*1024*1024)throw Error('Choose a Waymark JSON file under 5 MB.');const next=valid(JSON.parse(await file.text())),before=JSON.stringify(map);
  if(!confirm('Open this map instead of the current one? You can undo it.'))return;map=next;selection=-1;keyboard=[.5,.5];readSettings();remember(before,'Map opened');refresh(true);
 }catch(error){say('Could not open map: '+error.message);}
};
$('sample').onclick=()=>{if(confirm('Open The Willow Ford sample instead of the current map? You can undo it.')){const before=JSON.stringify(map);map=sample();selection=-1;keyboard=[.5,.5];readSettings();remember(before,'Sample opened');refresh(true);}};
$('reset').onclick=()=>{if(confirm('Start a new blank map? You can undo it.')){const before=JSON.stringify(map);map=fresh();map.title='Untitled map';selection=-1;keyboard=[.5,.5];readSettings();remember(before,'New map');refresh(true);}};
$('undo').onclick=()=>restore(past,future,'Undid edit');$('redo').onclick=()=>restore(future,past,'Redid edit');
$('zoom').onchange=()=>refresh(true);$('previewGrid').onchange=queue;
for(const b of $('tools').children)b.onclick=()=>chooseTool(b.dataset.tool);
readSettings();swatches();assetButtons();chooseTool('terrain');refresh(true);
window.addEventListener('resize',()=>refresh(true));
if(!globalThis.MapMakerAndroid&&'serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
