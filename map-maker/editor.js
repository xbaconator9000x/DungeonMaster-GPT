'use strict';
(()=>{
const {terrain,assets,texture,asset:stockAsset}=window.WaymarkArt,$=id=>document.getElementById(id),
 canvas=$('map'),ctx=canvas.getContext('2d'),scroll=$('scroll'),storageKey='waymark-map-v1';
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v)),copy=v=>JSON.parse(JSON.stringify(v));
const fresh=()=>({version:1,title:'Woodland crossing',width:24,height:16,lighting:'day',tone:50,tiles:Array(384).fill('grass'),paths:[],rooms:[],walls:[],assets:[]});
function sample(){
 const m={...fresh(),title:'The Willow Ford',width:22,height:15,tiles:[],lighting:'dusk',tone:63};
 const bank=[9,9,10,10,11,11,11,12,12,11,10,10,9,9,8];
 for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){
  const d=x-bank[y];m.tiles.push(d===0||d===1?'water':d===-1||d===2?'sand':x<3||y<2||x>19?'forest':'grass');
 }
 m.paths=[{material:'dirt',width:1,points:[[0,10.4],[3.4,10],[6.6,8.6],[9.1,8.5],[13.2,8.5],[15.8,8.8],[18.7,11.7],[22,12]]},
  {material:'dirt',width:.55,points:[[17,9.5],[17,7],[17.1,6.2]]}];
 m.rooms=[{x:14,y:2,w:6,h:4,shape:'rect',floor:'plank',wall:'stone',entrance:false},
 {x:3,y:3,w:4,h:4,shape:'oval',floor:'pave',wall:'stone',entrance:false}];
 const entries=[
  ['oak',1.2,1.9,1.9],['pine',2.1,4.1,1.65],['oak',6.9,1.4,1.7],['pine',3.6,1.2,1.5],['willow',7.7,4.5,2.1],['rock',7.9,6.7,.95],
  ['rocks',1.6,6.6,1.6],['bush',3.3,7.9,1.2],['flowers',5.3,7.4,1.1],['log',1.8,12.3,1.6,90],['oak',3.4,13.9,2.1],['pine',5.3,12.6,1.6],
  ['campfire',5.1,4.8,1],['bench',4.3,5.5,.85,90],['reeds',9.2,4.8,1.15],['reeds',13.8,7,1.2],['bridge',12.9,8.5,3.65,90],
  ['door',17.5,5.88,1],['door',5,6.88,1],['barrel',14.7,3.1,.95],['table',16.9,4.1,1.4],['bench',17,3,.9],['books',18.6,2.6,1,90],['bed',18.7,4.6,1.0],['torch',16.2,5.6,.95],['torch',17.8,5.6,.95],
  ['well',15.2,10.1,1.25],['fence',17.5,10.5,1.45],['fence',18.9,10.5,1.35],['bush',20.5,6.9,1.2],['pine',20.6,3.2,1.5],['oak',20.8,9,1.5],['willow',14.1,13.6,2],['tent',18.8,13.2,1.25],
 ];
 m.assets=entries.map(([type,x,y,scale,rotation=0])=>({type,x,y,scale,rotation}));return m;
}
const max={paths:128,rooms:128,walls:512,assets:512,points:1024};
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const finite=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
const lighting=['day','dusk','night','fog'],pathMaterials=['dirt','pave','plank'],rotations=[0,90,180,270],tools=['terrain','path','room','walls','asset','select','erase','pan'];
const propMaker=window.WaymarkPropMaker;
const custom=(m,id)=>m.customProps?.find(p=>p.id===id);
const customMeta=p=>({name:p.name,category:'Custom',radius:Math.max(p.w,p.h)/12});
const metadata=id=>assets[id]??(custom(map,id)?customMeta(custom(map,id)):null);
function asset(c,id){const p=custom(map,id);if(p)propMaker.draw(c,p);else if(!inkOn()||!window.WaymarkInkAssets?.draw(c,id))stockAsset(c,id);}
function assetFits(a,w,h){return isDoor(a.type)?a.x<=w&&a.y<=h:a.x<w&&a.y<h;}
function valid(m){
 if(m?.version!==1||typeof m.title!=='string'||!m.title.trim()||m.title.length>70||!integer(m.width,6,80)||!integer(m.height,6,80)||!lighting.includes(m.lighting)||!integer(m.tone,0,100))throw Error('Invalid map settings.');
 if(m.walls===undefined)m.walls=[]; // Older version-one maps have no standalone walls.
 const lists=['tiles','paths','rooms','walls','assets'];if(lists.some(k=>!Array.isArray(m[k]))||m.tiles.length!==m.width*m.height||m.tiles.some(k=>!Object.hasOwn(terrain,k))||['paths','rooms','walls','assets'].some(k=>m[k].length>max[k]))throw Error('This file has too many elements or contains invalid terrain.');
 const point=p=>Array.isArray(p)&&p.length===2&&finite(p[0],0,m.width)&&finite(p[1],0,m.height);
 if(m.paths.some(p=>!p||!pathMaterials.includes(p.material)||![.55,1,2,3].includes(p.width)||!Array.isArray(p.points)||!p.points.length||p.points.length>max.points||p.points.some(x=>!point(x))||p.tiled!==undefined&&(typeof p.tiled!=='boolean'||p.tiled&&(p.points.some(([x,y])=>x%1!==.5||y%1!==.5||x>=m.width||y>=m.height)||p.points.some(([x,y],i)=>i&&Math.abs(x-p.points[i-1][0])+Math.abs(y-p.points[i-1][1])!==1)))))throw Error('Invalid path data.');
 if(m.rooms.some(r=>!r||!['rect','oval'].includes(r.shape)||!pathMaterials.includes(r.floor)||!['wood','stone'].includes(r.wall)||typeof r.entrance!=='boolean'||!integer(r.x,0,m.width-1)||!integer(r.y,0,m.height-1)||!integer(r.w,1,m.width-r.x)||!integer(r.h,1,m.height-r.y)))throw Error('Invalid room data.');
 if(m.walls.some(w=>!w||!['stone','wood'].includes(w.material)||!point(w.a)||!point(w.b)||((w.a[0]===w.b[0])===(w.a[1]===w.b[1]))))throw Error('Invalid wall data.');
 if(m.customProps!==undefined&&(!Array.isArray(m.customProps)||m.customProps.length>32||m.customProps.some(p=>!propMaker.valid(p))||new Set(m.customProps.map(p=>p.id)).size!==m.customProps.length))throw Error('Invalid custom prop definitions.');
 if(m.assets.some(a=>!a||typeof a.type!=='string'||(!Object.hasOwn(assets,a.type)&&!custom(m,a.type))||!point([a.x,a.y])||!assetFits(a,m.width,m.height)||!finite(a.scale,.5,4)||!rotations.includes(a.rotation)))throw Error('Invalid asset data.');
 return m;
}
let map=fresh(),tool='terrain',terrainType='grass',assetType='oak',past=[],future=[],pending=null,selection=-1,gesture=null,cellPixels=40,cssCell=40,keyboard=[.5,.5],keyboardStart=null,frame=0,customZoom=0,pinch=null;
const touches=new Map();
function say(message){$('status').textContent=message;}
try{const saved=localStorage.getItem(storageKey);if(saved)map=valid(JSON.parse(saved));}catch{say('The previous local save could not be opened. Started with a blank map.');}
const selectVal=(id,v)=>{$(id).value=v;};
try{$('snapGrid').checked=localStorage.getItem(storageKey+'-snap')==='1';}catch{}
try{$('smoothEdges').checked=localStorage.getItem(storageKey+'-smooth')==='1';}catch{}
try{
 const choice=localStorage.getItem(storageKey+'-map-style')??localStorage.getItem(storageKey+'-water-style');
 $('mapStyle').value=choice==='ink'?'ink':'classic';
}catch{}
function inkOn(){return $('mapStyle').value==='ink';}
function snapOn(){return $('snapGrid').checked;}
function isDoor(type){return type==='door'||assets[type]?.doorway===true;}
function pathTiles(p){
 const set=new Set(),wide=Math.max(1,Math.round(p.width)),offset=Math.floor(wide/2);
 for(const [x,y] of p.points)for(let j=0;j<wide;j++)for(let i=0;i<wide;i++){
  const u=Math.floor(x)+i-offset,v=Math.floor(y)+j-offset;
  if(u>=0&&v>=0&&u<map.width&&v<map.height)set.add(v*map.width+u);
 }
 return set;
}
function readSettings(){for(const [id,key] of [['title','title'],['columns','width'],['rows','height'],['lighting','lighting'],['tone','tone']])selectVal(id,map[key]);}
function persist(message){
 try{localStorage.setItem(storageKey,JSON.stringify(map));say(message+' · Saved on this device');}
 catch{say(message+' · Local save failed. Export an editable JSON backup.');}
}
function remember(before,msg){
 if(before===JSON.stringify(map)){queue();return;}
 past.push(before);if(past.length>20)past.shift();future=[];persist(msg);refresh();
}
function restore(src,dst,label){if(!src.length)return;dst.push(JSON.stringify(map));map=JSON.parse(src.pop());selection=-1;readSettings();syncProps();persist(label);refresh(true);}
const tilePattern=(c,key)=>{const p=c.createPattern(texture(key),'repeat');p.setTransform(new DOMMatrix().scaleSelf(1/96));return p;};
// Four-square seamless ink textures, drawn from original pigments and marks.
const inks={
 grass:['#bed0a6','#edf2d4','#6d865a'],forest:['#99b38c','#c9d9b9','#556b4e'],
 sand:['#e9d6aa','#f9efcc','#977554'],dirt:['#d5b090','#f8dec3','#906950'],
 rock:['#b8b2aa','#f0e9de','#736962'],water:['#9ed7cf','#e3f5df','#4c9fac'],
 pave:['#cbc6ba','#ebe5d7','#7a6f66'],plank:['#d5ab87','#f4d7b1','#8c6650'],
 snow:['#e0e7df','#fcfff7','#879b9d'],mud:['#b1b092','#d8cfad','#6c775d']
};
const inkTextures=new Map();
function inkTexture(key){
 if(inkTextures.has(key))return inkTextures.get(key);
 const out=document.createElement('canvas');out.width=out.height=256;
 const c=out.getContext('2d'),[base,light,dark]=inks[key];c.setTransform(64,0,0,64,0,0);
 let seed=Array.from(key).reduce((a,b)=>Math.imul(31,a)+b.charCodeAt(0),493)>>>0;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/0x100000000);
 c.fillStyle=base;c.fillRect(0,0,4,4);
 for(let i=0;i<35;i++){
  const x=random()*4,y=random()*4,r=.21+random()*.85,g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,random()<.71?light+'8c':dark+'35');g.addColorStop(1,base+'00');
  for(const a of [-4,0,4])for(const b of [-4,0,4]){
   if(x+a+r<=0||x+a-r>=4||y+b+r<=0||y+b-r>=4)continue;
   c.save();c.translate(a,b);c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
  }
 }
 c.lineCap='round';c.strokeStyle=dark+'75';c.fillStyle=dark+'62';c.lineWidth=.013;
 const line=(x,y,u,v)=>{c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();};
 if(key==='pave'){
  for(let j=0;j<8;j++)for(let i=-1;i<8;i++){
   const y=j/2,x=i/2+(j%2)*.25;
   c.beginPath();c.roundRect(x+.023,y+.022,.454,.454,.076);c.stroke();
  }
 }else if(key==='plank'){
  for(let j=0;j<16;j++){
   const y=j/4;
   line(0,y,4,y);const x=(j%4)*.5;
   for(let p=x;p<4;p+=2)line(p,y,p,y+.25);
  }
 }
 for(let i=0;i<(key==='snow'?37:77);i++){
  const x=.17+random()*3.66,y=.15+random()*3.7,r=.025+random()*.107;
  if(i%4===0){c.beginPath();c.ellipse(x,y,r*.32,r*.18,-.25,0,Math.PI*2);c.fill();continue;}
  if(key==='grass'||key==='forest'){
   c.beginPath();c.moveTo(x-r*.52,y-r*.8);c.quadraticCurveTo(x,y-r*.29,x,y);
   c.quadraticCurveTo(x+r*.14,y-r*.58,x+r*.51,y-r*.86);c.stroke();
  }else if(key==='sand'||key==='dirt'||key==='mud'||key==='water'){
   c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+r*.37,y-r*.45,x+r,y-r*.12);c.stroke();
  }else if(key==='plank')line(x,y,x+r,y+.004);
  else line(x,y,x+r*.82,y-r*.53);
 }
 inkTextures.set(key,out);return out;
}
function draw(c,s,opt={}){
 c.setTransform(s,0,0,s,0,0);
 const ink=inkOn(),patterns={};
 const pattern=k=>patterns[k]??=ink?(()=>{const p=c.createPattern(inkTexture(k),'repeat');p.setTransform(new DOMMatrix().scaleSelf(1/64));return p;})():tilePattern(c,k);
 if(ink){
  for(const key of new Set(map.tiles)){
   c.beginPath();
   for(let n=0;n<map.tiles.length;n++)if(map.tiles[n]===key)c.rect(n%map.width,Math.floor(n/map.width),1,1);
   c.fillStyle=pattern(key);c.fill();
  }
 }else for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
  const key=map.tiles[y*map.width+x],img=texture(key),shift=((x*13+y*31)%4)*24;
  c.drawImage(img,shift,((y*11+x*17)%4)*24,24,24,x,y,1.003,1.003);
 }
 // A vertex sees four cells. Exactly one differing cell is a convex corner
 // for that cell's material and a concave corner for its neighbours.
 const cornerCells=[[-1,-1],[0,-1],[0,0],[-1,0]];
 const smooth=$('smoothEdges').checked,radius=smooth?.5:.32;
 const cornerAt=(x,y,at)=>{
  const values=cornerCells.map(([dx,dy])=>at(x+dx,y+dy));
  const odd=values.findIndex(value=>values.filter(other=>other===value).length===1);
  if(new Set(values).size!==2)return [];
  const piece=i=>{
   const [dx,dy]=cornerCells[i];
   return {isolated:values[i],surrounding:values[(i+1)%4],ax:x+(dx===0?radius:-radius),ay:y,bx:x,by:y+(dy===0?radius:-radius)};
  };
  if(odd>=0)return [piece(odd)];
  if(values[0]===values[2]&&values[1]===values[3]){
   // Never bridge a diagonal-only path/water contact.
   const a=values[0]===true||values[0]==='water'?0:values[1]===true||values[1]==='water'?1:0;
   return [piece(a),piece(a+2)];
  }
  return [];
 };
 const vertexStride=map.width+1;
 const vertices=(at,occupied)=>{
  const out=new Map(),add=(x,y)=>{const k=cornerAt(x,y,at);if(k.length)out.set(y*vertexStride+x,k);};
  if(!occupied){
   for(let y=0;y<=map.height;y++)for(let x=0;x<=map.width;x++)add(x,y);
  }else{
   const ids=new Set();
   for(const n of occupied){
    const x=n%map.width,y=Math.floor(n/map.width),id=y*vertexStride+x;
    ids.add(id);ids.add(id+1);ids.add(id+vertexStride);ids.add(id+vertexStride+1);
   }
   for(const id of ids)add(id%vertexStride,Math.floor(id/vertexStride));
  }
  return out;
 };
 const getCorner=(corners,x,y)=>corners.get(y*(map.width+1)+x);
 function bend(k,x,y,corners){
  if(!smooth){c.quadraticCurveTo(x,y,k.bx,k.by);return;}
  // At successive opposite turns, the two endpoints meet on the shared
  // tile edge's midpoint. Align the tangents to make an actual diagonal.
  const opposite=(u,v)=>{
   const here=getCorner(corners,x,y),there=getCorner(corners,u,v);
   return here?.length===1&&there?.length===1&&there[0].isolated===k.surrounding&&there[0].surrounding===k.isolated;
  };
  const a=opposite(2*k.ax-x,y),b=opposite(x,2*k.by-y);
  if(a&&b){c.lineTo(k.bx,k.by);return;}
  const dx=k.bx-k.ax,dy=k.by-k.ay;
  c.bezierCurveTo(a?k.ax+dx/3:(k.ax+x)/2,a?k.ay+dy/3:y,b?k.bx-dx/3:x,b?k.by-dy/3:(k.by+y)/2,k.bx,k.by);
 }
 function cornerPatch(k,x,y,corners){
  c.moveTo(k.ax,k.ay);bend(k,x,y,corners);c.lineTo(x,y);c.closePath();
 }
 function outline(set,corners,frame=false){
  c.beginPath();
  const line=(x,y,u,v)=>{
   const dx=u-x,dy=v-y,a=getCorner(corners,x,y)?radius:0,b=getCorner(corners,u,v)?radius:0;
   c.moveTo(x+dx*a,y+dy*a);c.lineTo(u-dx*b,v-dy*b);
  };
  for(const n of set){
   const x=n%map.width,y=Math.floor(n/map.width);
   if(y===0?frame:!set.has(n-map.width))line(x,y,x+1,y);
   if(y===map.height-1?frame:!set.has(n+map.width))line(x,y+1,x+1,y+1);
   if(x===0?frame:!set.has(n-1))line(x,y,x,y+1);
   if(x===map.width-1?frame:!set.has(n+1))line(x+1,y,x+1,y+1);
  }
  for(const [id,ks] of corners)for(const k of ks){const x=id%(map.width+1),y=Math.floor(id/(map.width+1));c.moveTo(k.ax,k.ay);bend(k,x,y,corners);}
 }
 const terrainAt=(x,y)=>map.tiles[clamp(y,0,map.height-1)*map.width+clamp(x,0,map.width-1)];
 const terrainCorners=vertices(terrainAt),banks=new Set();
 for(const [id,ks] of terrainCorners)for(const k of ks){
  const x=id%(map.width+1),y=Math.floor(id/(map.width+1));
  c.beginPath();cornerPatch(k,x,y,terrainCorners);c.fillStyle=pattern(k.surrounding);c.fill();
 }
 for(let n=0;n<map.tiles.length;n++)if(map.tiles[n]==='water')banks.add(n);
 if(banks.size){
  // At a mixed three-material vertex retain the straight bank, matching the
  // original square textures rather than guessing which material goes where.
  const coast=new Map([...terrainCorners].filter(([,ks])=>ks.some(k=>k.isolated==='water'||k.surrounding==='water')));
  if(ink)paintInkRiver(banks,coast);
  else{
   c.save();c.lineCap='round';outline(banks,coast);c.lineWidth=.17;c.strokeStyle='#e0ba7c65';c.stroke();
   c.lineWidth=.075;c.strokeStyle='#a5d8c8aa';c.stroke();c.restore();
  }
 }
 function paintInkRiver(set,coast){
  const shape=(outside=false)=>{
   c.beginPath();if(outside)c.rect(0,0,map.width,map.height);
   for(const n of set)c.rect(n%map.width,Math.floor(n/map.width),1,1);
   for(const [id,ks] of coast)for(const k of ks)cornerPatch(k,id%vertexStride,Math.floor(id/vertexStride),coast);
  };
  // Reuse the exact bank path as the clip. Sand cannot spill into the river,
  // and ripples cannot show through onto the dry side, even at island tips.
  c.save();shape();c.clip('evenodd');c.fillStyle='#9ed7cf';c.fillRect(0,0,map.width,map.height);
  const rand=(n,i)=>((Math.imul(n+1,0x45d9f3b)^Math.imul(i+71,0x27d4eb2d))>>>9)%1021/1021;
  for(const n of set){
   const x=n%map.width,y=Math.floor(n/map.width);
   const bx=x+rand(n,0),by=y+rand(n,1);
   if(rand(n,3)>.54){
    c.save();c.translate(bx,by);c.rotate((rand(n,2)-.5)*1.15);c.scale(.85+rand(n,5)*.7,.43+rand(n,6)*.35);
    const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,rand(n,4)<.58?'#e3f5dfbc':'#4c9fac65');g.addColorStop(1,'#9ed7cf00');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
   }
  }
  // Point the current along the local channel; patches do not repeat at a
  // fixed tile interval. Keep the tide marks thin compared with the shoreline.
  c.lineCap='round';
  for(const n of set){
   if(rand(n,7)<.39)continue;
   const x=n%map.width,y=Math.floor(n/map.width),h=(x>0&&set.has(n-1)?1:0)+(x+1<map.width&&set.has(n+1)?1:0),v=(set.has(n-map.width)?1:0)+(set.has(n+map.width)?1:0);
   const dx=rand(n,8)*.56-.28,dy=rand(n,9)*.66-.33,len=.29+rand(n,10)*.6;
   c.save();c.translate(x+.5+dx,y+.5+dy);c.rotate((v>h?Math.PI/2:0)+(rand(n,11)-.5)*.54);
   c.beginPath();c.moveTo(-len/2,0);c.quadraticCurveTo(-len*.08,-.09-rand(n,12)*.12,len/2,.014);
   c.strokeStyle=rand(n,13)<.59?'#347f966d':'#ecfff0b6';c.lineWidth=.015+rand(n,14)*.017;c.stroke();c.restore();
  }
  c.restore();
  c.save();shape(true);c.clip('evenodd');c.lineCap='round';c.lineJoin='round';
  outline(set,coast);c.strokeStyle='#dfca9f';c.lineWidth=.25;c.stroke();
  c.setLineDash([.023,.13,.041,.19,.013,.087]);c.strokeStyle='#66534794';c.lineWidth=.17;c.lineCap='butt';c.stroke();
  // Paint the pale inner sliver over the pattern, leaving tiny ink marks on
  // the dry side in place of the previous light double border.
  c.setLineDash([]);c.strokeStyle='#e5d2b1';c.lineWidth=.119;c.stroke();c.restore();
  c.save();outline(set,coast);c.lineCap='round';c.strokeStyle='#334548';c.lineWidth=.036;c.stroke();c.restore();
 }
 function tiledBatch(batch){
  const cells=new Map();for(const p of batch)for(const n of pathTiles(p))cells.set(n,p.material);
  for(const material of pathMaterials){
   const set=new Set([...cells].filter(([,m])=>m===material).map(([n])=>n));if(!set.size)continue;
   const at=(x,y)=>x>=0&&x<map.width&&y>=0&&y<map.height&&set.has(y*map.width+x);
   const corners=vertices(at,set);
   c.save();c.beginPath();for(const n of set)c.rect(n%map.width,Math.floor(n/map.width),1,1);
   for(const [id,ks] of corners)for(const k of ks)cornerPatch(k,id%(map.width+1),Math.floor(id/(map.width+1)),corners);
   c.fillStyle=pattern(material);c.fill('evenodd');outline(set,corners,true);
   c.strokeStyle=ink?'#82604ba8':'#2e2a216e';c.lineWidth=ink?.032:.055;c.lineCap='round';c.stroke();c.restore();
  }
 }
 function path(p){
  const [first]=p.points,last=p.points.at(-1);
  c.lineCap='round';c.lineJoin='round';
  const trace=()=>{c.beginPath();c.moveTo(...first);for(const a of p.points.slice(1))c.lineTo(...a);if(p.points.length===1)c.lineTo(first[0]+.001,first[1]);};
  trace();c.strokeStyle=ink?'#82604ba8':'#292a2166';c.lineWidth=p.width+(ink?.064:.14);c.stroke();
  trace();c.strokeStyle=pattern(p.material);c.lineWidth=p.width;c.stroke();
  if(p.material==='plank'){for(const a of [first,last]){c.fillStyle='#60462e';c.fillRect(a[0]-.09,a[1]-.10,.18,.20);}}
 }
 const paths=opt.pending?.type==='path'?[...map.paths,opt.pending.value]:map.paths;
 let batch=[];
 for(const p of paths){if(p.tiled)batch.push(p);else{if(batch.length)tiledBatch(batch);batch=[];path(p);}}
 if(batch.length)tiledBatch(batch);
 const doors=map.assets.filter(a=>isDoor(a.type));
 function room(r){
  const {x,y,w,h}=r,a=x+w/2,b=y+h/2,rx=w/2-.12,ry=h/2-.12;
  c.save();c.shadowColor=ink?'#4f443a55':'#211c18bb';c.shadowBlur=ink?2:4;c.shadowOffsetX=ink?1:3;c.shadowOffsetY=ink?2:5;
  c.beginPath();if(r.shape==='rect')c.rect(x+.12,y+.12,w-.24,h-.24);else c.ellipse(a,b,rx,ry,0,0,Math.PI*2);
  c.fillStyle=pattern(r.floor);c.fill();c.restore();
  function boundary(){
   c.beginPath();
   function segments(start,end,gaps,draw){
    let at=start;for(const [from,to] of gaps.sort((a,b)=>a[0]-b[0])){
     if(from>at)draw(at,Math.min(end,from));at=Math.max(at,to);if(at>=end)return;
    }
    if(at<end)draw(at,end);
   }
   if(r.shape==='rect'){
    for(const [horizontal,fixed,lo,hi,bottom] of [[true,y+.12,x+.12,x+w-.12,false],[true,y+h-.12,x+.12,x+w-.12,true],[false,x+.12,y+.12,y+h-.12,false],[false,x+w-.12,y+.12,y+h-.12,false]]){
     const gaps=[];
     if(bottom&&r.entrance){const d=Math.min(.43,w*.30);gaps.push([a-d,a+d]);}
     for(const door of doors){
      const fixedPos=horizontal?door.y:door.x,pos=horizontal?door.x:door.y;
      if(Math.abs(fixedPos-fixed)>.15||pos<lo+.14||pos>hi-.14||horizontal!==!(door.rotation%180))continue;
      const d=Math.min(1.1,.42*door.scale);gaps.push([Math.max(lo,pos-d),Math.min(hi,pos+d)]);
     }
     segments(lo,hi,gaps,(l,u)=>{
      c.moveTo(horizontal?l:fixed,horizontal?fixed:l);c.lineTo(horizontal?u:fixed,horizontal?fixed:u);
     });
    }
   }else{
    const tau=Math.PI*2,gaps=[],add=(ang,d)=>{
     const f=ang-d,t=ang+d;
     if(f<0)gaps.push([0,t],[f+tau,tau]);else if(t>tau)gaps.push([f,tau],[0,t-tau]);else gaps.push([f,t]);
    };
    if(r.entrance)add(Math.PI/2,Math.asin(Math.min(.78,.39/rx)));
    for(const door of doors){
     const dx=(door.x-a)/rx,dy=(door.y-b)/ry,ang=(Math.atan2(dy,dx)+tau)%tau,card=Math.round(ang/(Math.PI/2))%4;
     if(Math.abs(Math.hypot(dx,dy)-1)*Math.max(rx,ry)>.16||Math.abs(Math.sin(ang-card*Math.PI/2))>.19||(card%2===1)!==!(door.rotation%180))continue;
     add(ang,Math.asin(Math.min(.79,.42*door.scale/(card%2?rx:ry))));
    }
    segments(0,tau,gaps,(l,u)=>{c.moveTo(a+Math.cos(l)*rx,b+Math.sin(l)*ry);c.ellipse(a,b,rx,ry,0,l,u);});
   }
  }
  c.lineCap='butt';c.lineJoin='round';boundary();c.lineWidth=.26;c.strokeStyle=ink?'#51463e':'#332e27';c.stroke();
  boundary();c.lineWidth=.18;c.strokeStyle=pattern(r.wall==='stone'?'pave':'plank');c.stroke();
  boundary();c.lineWidth=.045;c.strokeStyle=ink?(r.wall==='stone'?'#f3ead8':'#edceac'):(r.wall==='stone'?'#b0ab91':'#c38e66');c.stroke();
 }
 map.rooms.forEach(room);if(opt.pending?.type==='room')room(opt.pending.value);
 function wallSpans(w,add){
  const horizontal=w.a[1]===w.b[1],perp=horizontal?1:0,axis=1-perp,fixed=w.a[perp],
   lo=Math.min(w.a[axis],w.b[axis]),hi=Math.max(w.a[axis],w.b[axis]);
  const gaps=doors.filter(d=>horizontal===!(d.rotation%180)).map(d=>{
   const [v,f]=horizontal?[d.x,d.y]:[d.y,d.x],half=Math.min(1.1,.42*d.scale);
   return Math.abs(f-fixed)<=.10&&v>=lo&&v<=hi?[Math.max(lo,v-half),Math.min(hi,v+half)]:null;
  }).filter(Boolean).sort((a,b)=>a[0]-b[0]);
  let from=lo;
  for(const [g0,g1] of gaps){if(g0>from)add(horizontal,fixed,from,g0);from=Math.max(from,g1);}
  if(hi>from)add(horizontal,fixed,from,hi);
 }
 function drawWalls(){
  const visible=opt.pending?.type==='walls'&&opt.pending.value?[...map.walls,opt.pending.value]:map.walls;
  for(const material of ['stone','wood']){
   const segments=[];for(const w of visible)if(w.material===material)wallSpans(w,(...p)=>segments.push(p));
   if(!segments.length)continue;c.save();c.lineCap='butt';
   for(const [width,colour] of [[.30,ink?'#51463e':'#312b23'],[.22,pattern(material==='stone'?'pave':'plank')],[.034,ink?(material==='stone'?'#f3ead8':'#edceac'):(material==='stone'?'#b0ab91':'#c38e66')]]){
    c.beginPath();for(const [horizontal,fixed,lo,hi] of segments){
     // Extend ends by half the stroke so touching runs meet cleanly, but
     // keep the doorway centre cut out underneath the separate door art.
     const l=lo-width/2,h=hi+width/2;
     c.moveTo(horizontal?l:fixed,horizontal?fixed:l);c.lineTo(horizontal?h:fixed,horizontal?fixed:h);
    }c.lineWidth=width;c.strokeStyle=colour;c.stroke();
   }c.restore();
  }
 }
 drawWalls();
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
  for(const a of map.assets.filter(a=>['torch','campfire'].includes(a.type)||assets[a.type]?.light)){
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
 cssCell=zoom==='fit'?Math.max(3,Math.floor(Math.min(availW/map.width,availH/map.height))):zoom==='pinch'?customZoom:+zoom;
 cellPixels=Math.min(cssCell*Math.min(2,devicePixelRatio||1),Math.floor(4096/Math.max(map.width,map.height)));
 canvas.width=Math.ceil(map.width*cellPixels);canvas.height=Math.ceil(map.height*cellPixels);
 canvas.style.width=map.width*cssCell+'px';canvas.style.height=map.height*cssCell+'px';
}
const messages={terrain:'Drag to paint terrain. Use 3- or 5-square brushes for bigger areas.',path:'Drag to draw a continuous path. Turn Snap on to lay connected orthogonal tiles.',room:'Drag across squares to build a room. For a round room, drag a square.',walls:'Drag to draw a horizontal or vertical wall. Snap aligns it with square edges.',asset:'Tap to place. With Snap on, props sit in tile centres and doors sit on edges. Use Select to adjust the size or orientation.',select:'Tap an asset to select it, or drag to move it.',erase:'Tap to erase the top object, wall, room or path.',pan:'Drag to pan. Select a drawing tool to edit again.'};
function refresh(resize=false){
 if(resize)size();$('mapInfo').textContent=map.width+' × '+map.height+' squares';
 $('undo').disabled=!past.length;$('redo').disabled=!future.length;$('help').textContent=messages[tool];
 const a=map.assets[selection];$('selectionControls').hidden=!a;$('selectionName').textContent=a?metadata(a.type).name:'Select an asset';
 if(a){selectVal('selectedScale',a.scale);selectVal('selectedRotate',a.rotation);$('selectedScaleValue').textContent=a.scale+'×';}
 queue();
}
function chooseTool(kind){tool=kind;pending=null;keyboardStart=null;if(kind!=='select')selection=-1;for(const z of tools){$('tools').querySelector('[data-tool="'+z+'"]').setAttribute('aria-pressed',String(kind===z));$(z+'Pane').hidden=kind!==z;}refresh();}
function swatches(){
 $('terrains').replaceChildren();
 for(const [type,data] of Object.entries(terrain)){
  const b=document.createElement('button'),p=document.createElement('canvas');p.width=p.height=50;
  if(inkOn())p.getContext('2d').drawImage(inkTexture(type),0,0,128,128,0,0,50,50);else p.getContext('2d').drawImage(texture(type),0,0,50,50);b.append(p,data[0]);b.dataset.terrain=type;
  b.setAttribute('aria-pressed',String(type===terrainType));b.onclick=()=>{terrainType=type;for(const q of $('terrains').children)q.setAttribute('aria-pressed',String(q===b));};$('terrains').append(b);
 }
}
const thumbnailCache=new Map();
let assetPage=0;
function selectedAssetLabel(){const a=metadata(assetType);$('assetChoice').textContent=a?'Selected: '+a.name+' · '+a.category:'';}
function assetButtons(){
 const el=$('assets'),category=$('category'),search=$('assetSearch').value.trim().toLowerCase();
 if(category.options.length===1){
  for(const label of new Set(['Custom','Nature','Structure','Props',...window.WaymarkSuites.catalogue.map(pack=>pack.name),...Object.values(assets).map(a=>a.category)]))category.append(new Option(label,label));
 }
 const rows=[...Object.entries(assets),...(map.customProps??[]).map(p=>[p.id,customMeta(p)])].filter(([key,a])=>(category.value==='All'||category.value===a.category)&&
  (!search||[a.name,a.family,a.category,a.searchTags,key].some(value=>value?.toLowerCase().includes(search))));
 const size=30,last=Math.max(0,Math.ceil(rows.length/size)-1);assetPage=Math.max(0,Math.min(assetPage,last));el.replaceChildren();
 for(const [key,a] of rows.slice(assetPage*size,(assetPage+1)*size)){
  if(!thumbnailCache.has(key)){
   const c=document.createElement('canvas');c.width=64;c.height=64;
   const p=c.getContext('2d');p.translate(32,31);const scale=52/Math.max(1,a.radius);
   p.scale(scale,scale);asset(p,key);thumbnailCache.set(key,c.toDataURL('image/png'));
  }
  const b=document.createElement('button'),img=document.createElement('img'),name=document.createElement('span');
  b.type='button';img.src=thumbnailCache.get(key);img.alt='';img.width=42;img.height=42;
  name.textContent=a.name;b.append(img,name);b.title=[a.category,a.family,a.name].filter(Boolean).join(' · ');
  b.dataset.asset=key;b.setAttribute('aria-pressed',String(key===assetType));
  b.onclick=()=>{assetType=key;for(const q of el.children)q.setAttribute('aria-pressed',String(q===b));selectedAssetLabel();};el.append(b);
 }
 if(!rows.length){const empty=document.createElement('p');empty.textContent='No assets found. Try another pack or search.';el.append(empty);}
 $('assetCount').textContent=rows.length?(assetPage*size+1)+'–'+Math.min(rows.length,(assetPage+1)*size)+' of '+rows.length:'0 assets';
 $('assetPrev').disabled=assetPage===0;$('assetNext').disabled=assetPage>=last;selectedAssetLabel();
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
 for(let i=map.assets.length-1;i>=0;i--){const a=map.assets[i];if(Math.hypot(a.x-p[0],a.y-p[1])<metadata(a.type).radius*a.scale*.58)return i;}return -1;
}
function roomAt(p){return map.rooms.findLastIndex(r=>r.shape==='oval'?((p[0]-r.x-r.w/2)/(r.w/2))**2+((p[1]-r.y-r.h/2)/(r.h/2))**2<=1:p[0]>=r.x&&p[0]<r.x+r.w&&p[1]>=r.y&&p[1]<r.y+r.h);}
function nearSegment(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y,t=l?clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/l,0,1):0;return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);}
function erase(p){
 const a=assetAt(p),w=map.walls.findLastIndex(s=>nearSegment(p,s.a,s.b)<.25),r=roomAt(p),i=map.paths.findLastIndex(x=>x.tiled?pathTiles(x).has(Math.floor(p[1])*map.width+Math.floor(p[0])):x.points.some((h,i)=>nearSegment(p,h,x.points[i+1]||h)<x.width/2));
 if(a>=0)map.assets.splice(a,1);else if(w>=0)map.walls.splice(w,1);else if(r>=0)map.rooms.splice(r,1);else if(i>=0)map.paths.splice(i,1);else map.tiles[Math.floor(p[1])*map.width+Math.floor(p[0])]='grass';
}
function mountedDoor(p){
 let best=null;
 for(const r of map.rooms){
  const l=r.x+.12,t=r.y+.12,rr=r.x+r.w-.12,b=r.y+r.h-.12,mx=(l+rr)/2,my=(t+b)/2;
  const pick=(x,y,rotation)=>{const d=Math.hypot(p[0]-x,p[1]-y);if(d<.55&&(!best||d<best.d))best={x,y,rotation,d};};
  if(r.shape==='oval'){pick(mx,t,0);pick(mx,b,0);pick(l,my,90);pick(rr,my,90);}
  else{
   const x=clamp(snapOn()?Math.floor(p[0])+.5:p[0],l+.20,rr-.20),y=clamp(snapOn()?Math.floor(p[1])+.5:p[1],t+.20,b-.20);
   pick(x,t,0);pick(x,b,0);pick(l,y,90);pick(rr,y,90);
  }
 }
 for(const {a,b} of map.walls){
  const horizontal=a[1]===b[1],f=horizontal?1:0,v=1-f,lo=Math.min(a[v],b[v]),hi=Math.max(a[v],b[v]);
  const raw=p[v],mid=(lo+hi)/2,min=Math.min(lo+.40,mid),max=Math.max(hi-.40,mid);
  let along=clamp(raw,min,max);
  if(snapOn()&&Math.ceil(min-.5)<=Math.floor(max-.5))along=clamp(Math.floor(raw)+.5,Math.ceil(min-.5)+.5,Math.floor(max-.5)+.5);
  const x=horizontal?along:a[f],y=horizontal?a[f]:along,d=Math.hypot(p[0]-x,p[1]-y);
  if(d<.55&&(!best||d<best.d))best={x,y,rotation:horizontal?0:90,d};
 }
 return best;
}
// Standalone doors use edge midpoints, not the prop centre of a tile.
function tileDoor(p,rotation=0,lockedAxis=false){
 const [x,y]=p, cx=clamp(Math.floor(x)+.5,.5,map.width-.5),cy=clamp(Math.floor(y)+.5,.5,map.height-.5),
  h={x:cx,y:clamp(Math.round(y),0,map.height),axis:0},v={x:clamp(Math.round(x),0,map.width),y:cy,axis:90};
 const dh=(h.x-x)**2+(h.y-y)**2,dv=(v.x-x)**2+(v.y-y)**2, preferred=rotation%180;
 const edge=lockedAxis||Math.abs(dh-dv)<.000001?(preferred===0?h:v):dh<dv?h:v;
 return {x:edge.x,y:edge.y,rotation:preferred===edge.axis?rotation:edge.axis};
}
function assetPosition(p,type,rotation=0){
 if(isDoor(type)){
  const door=mountedDoor(p);
  if(door)return {x:door.x,y:door.y,rotation:rotation%180===door.rotation?rotation:door.rotation};
  if(snapOn())return tileDoor(p,rotation);
 }
 const q=snapOn()?p.map(x=>Math.floor(x)+.5):p.map(x=>Math.round(x*20)/20);
 return {x:clamp(q[0],.05,map.width-.05),y:clamp(q[1],.05,map.height-.05)};
}
function addAsset(p){if(map.assets.length>=max.assets)throw Error('This map is full. Remove an asset before adding more.');
 map.assets.push({type:assetType,scale:+$('assetScale').value,rotation:+$('assetRotate').value,...assetPosition(p,assetType,+$('assetRotate').value)});
}
const centre=p=>p.map(v=>Math.floor(v)+.5);
function startPath(p){const tiled=snapOn();return {material:$('pathMaterial').value,width:+$('pathWidth').value,tiled,points:[tiled?centre(p):p]};}
function extendPath(path,p){
 const arr=path.points,k=arr.at(-1);if(!path.tiled){
  if(Math.hypot(p[0]-k[0],p[1]-k[1])>=.10&&arr.length<max.points)arr.push(p);return;
 }
 const [tx,ty]=centre(p),nx=Math.abs(tx-k[0]),ny=Math.abs(ty-k[1]),sx=Math.sign(tx-k[0]),sy=Math.sign(ty-k[1]);
 let [x,y]=k,i=0,j=0;
 while((i<nx||j<ny)&&arr.length<max.points){
  if(i<nx&&(j>=ny||(i+.5)/nx<=(j+.5)/ny)){x+=sx;i++;}else{y+=sy;j++;}
  arr.push([x,y]);
 }
}
function makeRoom(a,b){
 const [ax,ay]=a.map(Math.floor),[bx,by]=b.map(Math.floor);
 return {x:Math.min(ax,bx),y:Math.min(ay,by),w:Math.abs(ax-bx)+1,h:Math.abs(ay-by)+1,shape:$('roomShape').value,floor:$('floor').value,wall:$('wall').value,entrance:false};
}
function makeWall(a,b){
 const ax=Math.abs(b[0]-a[0])>=Math.abs(b[1]-a[1])?0:1,other=1-ax;
 const snap=snapOn()?Math.round:x=>Math.round(x*20)/20;
 const from=a.map(snap),to=[...from];to[ax]=snap(b[ax]);to[other]=from[other];
 if(from[ax]===to[ax])return null;
 return {a:from,b:to,material:$('wallMaterial').value};
}
function requireSpace(key){if(map[key].length>=max[key])throw Error('Remove a '+({paths:'path',rooms:'room',walls:'wall'}[key])+' before adding another.');}
canvas.onpointerdown=e=>{
 if(e.button!==0)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);
 if(e.pointerType==='touch'){
  touches.set(e.pointerId,[e.clientX,e.clientY]);
  if(touches.size===2){
   cancelGesture();
   const g=touchGeometry(),r=canvas.getBoundingClientRect();
   pinch={ids:[...touches.keys()],start:g.distance||1,zoom:cssCell,x:(g.x-r.x)/r.width,y:(g.y-r.y)/r.height};
   return;
  }
  if(pinch||touches.size>1)return;
 }
 if(gesture)return;
 const p=pointer(e);gesture={id:e.pointerId,before:tool==='pan'?null:JSON.stringify(map),selection,start:p,last:p,screen:[e.clientX,e.clientY],scroll:[scroll.scrollLeft,scroll.scrollTop]};
 try{
  if(tool==='terrain')paint(p);
  if(tool==='path'){requireSpace('paths');pending={type:'path',value:startPath(p)};}
  if(tool==='room'){requireSpace('rooms');pending={type:'room',value:makeRoom(p,p)};}
  if(tool==='walls'){requireSpace('walls');pending={type:'walls',value:null};}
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
 if(tool==='path'&&pending)extendPath(pending.value,p);
 if(tool==='room'&&pending)pending.value=makeRoom(gesture.start,p);
 if(tool==='walls'&&pending)pending.value=makeWall(gesture.start,p);
 if(tool==='select'&&gesture.offset&&d>.001){const a=map.assets[selection];Object.assign(a,assetPosition([p[0]+gesture.offset[0],p[1]+gesture.offset[1]],a.type,a.rotation));}
 queue();
}
function touchGeometry(ids=[...touches.keys()]){
 const [a,b]=ids.map(id=>touches.get(id));if(!a||!b)return null;
 return {x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,distance:Math.hypot(a[0]-b[0],a[1]-b[1])};
}
function cancelGesture(){
 if(gesture?.before){map=JSON.parse(gesture.before);selection=gesture.selection;}
 gesture=null;pending=null;refresh();
}
canvas.onpointermove=e=>{
 if(touches.has(e.pointerId))touches.set(e.pointerId,[e.clientX,e.clientY]);
 if(!pinch){move(e);return;}
 const g=touchGeometry(pinch.ids);if(!g)return;
 customZoom=clamp(pinch.zoom*g.distance/pinch.start,4,128);
 const option=$('zoom').querySelector('[value=pinch]');option.disabled=false;option.textContent=Math.round(customZoom)+' px';$('zoom').value='pinch';
 size();const r=canvas.getBoundingClientRect();
 scroll.scrollLeft+=r.left+pinch.x*r.width-g.x;scroll.scrollTop+=r.top+pinch.y*r.height-g.y;queue();
};
function releaseTouch(e){
 if(!touches.delete(e.pointerId)||!pinch)return false;
 if(!touches.size)pinch=null;return true;
}
canvas.onpointerup=e=>{
 if(releaseTouch(e))return;
 if(!gesture||gesture.id!==e.pointerId)return;move(e);const before=gesture.before;gesture=null;
 if(pending?.type==='room')map.rooms.push(pending.value);
 if(pending?.type==='path')map.paths.push(pending.value);
 if(pending?.type==='walls'&&pending.value)map.walls.push(pending.value);
 pending=null;
 if(before)remember(before,tool==='room'?'Room built':tool==='path'?'Path drawn':tool==='walls'?'Wall drawn':'Map updated');
};
canvas.onpointercancel=e=>{if(!releaseTouch(e)&&gesture?.id===e.pointerId)cancelGesture();};
canvas.onlostpointercapture=e=>{if(touches.has(e.pointerId)||gesture?.id===e.pointerId)canvas.onpointercancel(e);};
canvas.onfocus=queue;canvas.onblur=queue;
canvas.onkeydown=e=>{
 const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
 if(d){e.preventDefault();keyboard=[clamp(keyboard[0]+d[0],.5,map.width-.5),clamp(keyboard[1]+d[1],.5,map.height-.5)];queue();return;}
 if(e.key==='Escape'){keyboardStart=null;return;}
 if(e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();
 const before=JSON.stringify(map);
 try{
  if(tool==='terrain')paint(keyboard);if(tool==='asset')addAsset(keyboard);if(tool==='erase')erase(keyboard);if(tool==='select')selection=assetAt(keyboard);
  if(tool==='room'||tool==='path'||tool==='walls'){
   if(!keyboardStart){keyboardStart=keyboard;say('Move the cursor to the endpoint, then press Enter. Escape cancels.');return;}
   if(tool==='room'){requireSpace('rooms');map.rooms.push(makeRoom(keyboardStart,keyboard));}
   else if(tool==='walls'){requireSpace('walls');const wall=makeWall(keyboardStart,keyboard);if(wall)map.walls.push(wall);}
   else{requireSpace('paths');const p=startPath(keyboardStart);extendPath(p,keyboard);map.paths.push(p);}keyboardStart=null;
  }
  remember(before,'Map updated');refresh();
 }catch(error){say(error.message);}
};
function changeSelection(fn){const a=map.assets[selection];if(!a)return;const before=JSON.stringify(map);fn(a);remember(before,'Asset updated');}
$('selectedScale').oninput=()=>{$('selectedScaleValue').textContent=$('selectedScale').value+'×';};
$('selectedScale').onchange=()=>changeSelection(a=>{a.scale=+$('selectedScale').value;});
$('selectedRotate').onchange=()=>{
 const a=map.assets[selection];if(!a)return;
 const rotation=+$('selectedRotate').value,room=isDoor(a.type)&&mountedDoor([a.x,a.y]);
 if(room&&room.d<.015&&rotation%180!==room.rotation){
  $('selectedRotate').value=String(a.rotation);say('Drag the door to another wall to change its axis.');return;
 }
 changeSelection(a=>{
  if(isDoor(a.type)&&snapOn()&&!(room&&room.d<.015))Object.assign(a,tileDoor([a.x,a.y],rotation,true));
  else a.rotation=rotation;
 });
};
$('removeAsset').onclick=()=>changeSelection(()=>{map.assets.splice(selection,1);selection=-1;});
$('assetScale').oninput=()=>{$('assetScaleValue').textContent=$('assetScale').value+'×';};
$('findStairs').onclick=()=>{$('category').value='All';$('assetSearch').value='stairs';assetPage=0;assetButtons();};
$('category').onchange=$('assetSearch').oninput=()=>{assetPage=0;assetButtons();};
$('assetPrev').onclick=()=>{assetPage--;assetButtons();};$('assetNext').onclick=()=>{assetPage++;assetButtons();};
$('settings').onsubmit=e=>{
 e.preventDefault();const w=+$('columns').value,h=+$('rows').value,title=$('title').value.trim()||'Untitled map',before=JSON.stringify(map);
 if(!integer(w,6,80)||!integer(h,6,80)){say('Set both map dimensions between 6 and 80 squares.');return;}
 if((w<map.width||h<map.height)&&!confirm('Crop to the new map size? Anything outside is removed. You can undo it.')){readSettings();return;}
 const tiles=Array(w*h).fill('grass');
 for(let i=0;i<Math.min(map.height,h);i++)for(let j=0;j<Math.min(map.width,w);j++)tiles[i*w+j]=map.tiles[i*map.width+j];
 map={...map,title,width:w,height:h,tiles,lighting:$('lighting').value,tone:+$('tone').value,
  paths:map.paths.flatMap(p=>{
   if(!p.tiled)return p.points.some(([x,y])=>x<w&&y<h)?[{...p,points:p.points.map(([x,y])=>[Math.min(x,w),Math.min(y,h)])}]:[];
   const runs=[];let run=[];
   for(const q of p.points){if(q[0]<w&&q[1]<h)run.push(q);else if(run.length){runs.push({...p,points:run});run=[];}}
   if(run.length)runs.push({...p,points:run});return runs;
  }).slice(0,max.paths),
  rooms:map.rooms.filter(r=>r.x<w&&r.y<h).map(r=>({...r,w:Math.min(r.w,w-r.x),h:Math.min(r.h,h-r.y)})),
  walls:map.walls.flatMap(s=>{
   if((s.a[0]===s.b[0]&&s.a[0]>w)||(s.a[1]===s.b[1]&&s.a[1]>h))return [];
   const cut=([x,y])=>[Math.min(x,w),Math.min(y,h)],a=cut(s.a),b=cut(s.b);
   return a[0]===b[0]&&a[1]===b[1]?[]:[{...s,a,b}];
  }),
  assets:map.assets.filter(a=>assetFits(a,w,h))};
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
const makerIds=['makerName','makerShape','makerMaterial','makerColour','makerWidth','makerDepth'];
const makerDefaults={name:'Custom prop',shape:'rectangle',material:'wood',colour:'#876044',w:10,h:8};
let propPaint=new Map(),paintUndo=[],paintGesture=null;
function propDraft(id='custom-000000000000'){
 const [name,shape,material,colour,w,h]=makerIds.map(i=>$(i).value);
 return {id,name:name.trim(),shape,material,colour,w:+w,h:+h,...(propPaint.size?{paint:[...propPaint].sort((a,b)=>a[0]-b[0])}:{})};
}
function paintProp(canvas,p,alpha=true){
 const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);c.save();
 if(!alpha)for(let y=0;y<8;y++)for(let x=0;x<8;x++){c.fillStyle=(x+y)%2?'#403d36':'#514d43';c.fillRect(x*16,y*16,16,16);}
 c.translate(canvas.width/2,canvas.height/2);c.scale(canvas.width*.80,canvas.height*.80);propMaker.draw(c,p);c.restore();
}
function syncProps(chosen=''){
 const el=$('makerExisting');
 el.replaceChildren(new Option('New prop',''),...(map.customProps??[]).map(p=>new Option(p.name,p.id)));
 el.value=chosen;el.onchange();
 if(!metadata(assetType))assetType='oak';
 for(const id of thumbnailCache.keys())if(id.startsWith('custom-'))thumbnailCache.delete(id);
 assetButtons();
}
$('makerExisting').onchange=()=>{
 const p=custom(map,$('makerExisting').value)??makerDefaults;
 propPaint=new Map(p.paint);paintUndo=[];paintGesture=null;$('makerPaintUndo').disabled=true;
 makerIds.forEach((id,i)=>selectVal(id,p[['name','shape','material','colour','w','h'][i]]));
 $('makerDelete').hidden=p===makerDefaults;
 $('makerSave').textContent=p===makerDefaults?'Save to this map':'Update this prop';
 paintProp($('makerPreview'),propDraft(),false);
};
$('makerForm').oninput=()=>paintProp($('makerPreview'),propDraft(),false);
const preview=$('makerPreview'),paintGrid=propMaker.grid;
const redrawPaint=()=>paintProp(preview,propDraft(),false);
function paintPosition(event){
 const r=preview.getBoundingClientRect(),p=propDraft();
 const point=(a,off,span,n)=>clamp(Math.floor(((a-off)/span-.5)/(.8*n/12)*paintGrid+paintGrid/2),0,paintGrid-1);
 // The preview has a 1 CSS pixel border, excluded from the drawing surface.
 return [point(event.clientX,r.left+1,r.width-2,p.w),point(event.clientY,r.top+1,r.height-2,p.h)];
}
function applyPaint(to){
 const from=paintGesture.last??to,dx=to[0]-from[0],dy=to[1]-from[1],steps=Math.max(1,Math.abs(dx),Math.abs(dy));
 for(let i=0;i<=steps;i++){
  const index=Math.round(from[0]+dx*i/steps)+paintGrid*Math.round(from[1]+dy*i/steps);
  if(paintGesture.tool==='erase')propPaint.delete(index);else propPaint.set(index,paintGesture.ink);
 }
 paintGesture.last=to;redrawPaint();
}
preview.onpointerdown=e=>{
 if(paintGesture||e.button!==0)return;
 const r=preview.getBoundingClientRect(),p=propDraft();
 if(Math.abs((e.clientX-r.left-1)/(r.width-2)-.5)>.4*p.w/12||
    Math.abs((e.clientY-r.top-1)/(r.height-2)-.5)>.4*p.h/12)return;
 preview.setPointerCapture(e.pointerId);
 paintGesture={id:e.pointerId,before:new Map(propPaint),tool:$('makerBrush').value,ink:$('makerInk').value};
 applyPaint(paintPosition(e));
};
preview.onpointermove=e=>{if(paintGesture?.id===e.pointerId)applyPaint(paintPosition(e));};
function endPaint(e,cancel=false){
 if(paintGesture?.id!==e.pointerId)return;
 const before=paintGesture.before;paintGesture=null;
 if(cancel){propPaint=before;redrawPaint();return;}
 if(before.size===propPaint.size&&[...before].every(([i,v])=>propPaint.get(i)===v))return;
 paintUndo.push(before);if(paintUndo.length>20)paintUndo.shift();$('makerPaintUndo').disabled=false;
}
preview.onpointerup=e=>endPaint(e);preview.onpointercancel=e=>endPaint(e,true);
preview.onlostpointercapture=e=>endPaint(e,true);
$('makerPaintUndo').onclick=()=>{
 if(!paintUndo.length||paintGesture)return;
 propPaint=paintUndo.pop();$('makerPaintUndo').disabled=!paintUndo.length;redrawPaint();
};
$('makerForm').onsubmit=e=>{
 e.preventDefault();const old=$('makerExisting').value, before=JSON.stringify(map), list=map.customProps??[];
 if(!old&&list.length>=32){say('This map already has 32 custom props.');return;}
 let id=old;
 while(!id||!old&&list.some(p=>p.id===id)){
  const bits=crypto.getRandomValues(new Uint8Array(6));
  id='custom-'+Array.from(bits,n=>n.toString(16).padStart(2,'0')).join('');
 }
 const p=propDraft(id);
 if(!propMaker.valid(p)){say('Give your prop a name between 1 and 36 characters.');return;}
 map.customProps=old?list.map(q=>q.id===id?p:q):[...list,p];
 assetType=id;$('category').value='Custom';$('assetSearch').value='';assetPage=Math.floor(map.customProps.findIndex(q=>q.id===id)/30);
 syncProps(id);remember(before,old?'Custom prop updated':'Custom prop saved. Tap the map to place it');
};
$('makerDelete').onclick=()=>{
 const id=$('makerExisting').value;if(!id)return;
 if(map.assets.some(a=>a.type===id)){say('Remove all placements of this prop before removing its design.');return;}
 const before=JSON.stringify(map);map.customProps=map.customProps.filter(p=>p.id!==id);if(!map.customProps.length)delete map.customProps;
 syncProps();remember(before,'Custom prop removed');
};
$('makerPng').onclick=()=>{
 const p=propDraft();if(!propMaker.valid(p)){say('Name the prop before exporting.');return;}
 const out=document.createElement('canvas');out.width=out.height=256;paintProp(out,p);
 out.toBlob(b=>{if(b)download(b,(p.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'waymark-prop')+'.png');},'image/png');
};
$('save').onclick=()=>download(new Blob([JSON.stringify(map,null,2)],{type:'application/json'}),filename()+'.waymark.json');
$('gmLayout').onclick=()=>{
 const {customProps,...layout}=map;
 layout.assets=layout.assets.filter(a=>!custom(map,a.type));
 download(new Blob([JSON.stringify(layout,null,2)],{type:'application/json'}),filename()+'-gm-layout.waymark.json');
 say('GM layout exported without custom prop art. Use editable JSON to keep everything.');
};
$('load').onclick=()=>$('file').click();
$('file').onchange=async()=>{
 const file=$('file').files[0];$('file').value='';if(!file)return;
 try{if(file.size>5*1024*1024)throw Error('Choose a Waymark JSON file under 5 MB.');const next=valid(JSON.parse(await file.text())),before=JSON.stringify(map);
  if(!confirm('Open this map instead of the current one? You can undo it.'))return;map=next;selection=-1;keyboard=[.5,.5];readSettings();syncProps();remember(before,'Map opened');refresh(true);
 }catch(error){say('Could not open map: '+error.message);}
};
$('sample').onclick=()=>{if(confirm('Open The Willow Ford sample instead of the current map? You can undo it.')){const before=JSON.stringify(map);map=sample();selection=-1;keyboard=[.5,.5];readSettings();syncProps();remember(before,'Sample opened');refresh(true);}};
$('reset').onclick=()=>{if(confirm('Start a new blank map? You can undo it.')){const before=JSON.stringify(map);map=fresh();map.title='Untitled map';selection=-1;keyboard=[.5,.5];readSettings();syncProps();remember(before,'New map');refresh(true);}};
$('undo').onclick=()=>restore(past,future,'Undid edit');$('redo').onclick=()=>restore(future,past,'Redid edit');
$('zoom').onchange=()=>refresh(true);$('previewGrid').onchange=queue;
$('mapStyle').onchange=()=>{try{localStorage.setItem(storageKey+'-map-style',$('mapStyle').value);}catch{}thumbnailCache.clear();swatches();assetButtons();queue();};
$('smoothEdges').onchange=()=>{try{localStorage.setItem(storageKey+'-smooth',$('smoothEdges').checked?'1':'0');}catch{}queue();};
$('snapGrid').onchange=()=>{try{localStorage.setItem(storageKey+'-snap',snapOn()?'1':'0');}catch{}say(snapOn()?'Grid snapping on · paths use connected tiles':'Grid snapping off · free placement and freehand paths');};
for(const b of $('tools').children)b.onclick=()=>chooseTool(b.dataset.tool);
readSettings();swatches();syncProps();chooseTool('terrain');refresh(true);
window.addEventListener('resize',()=>refresh(true));
if(!globalThis.MapMakerAndroid&&'serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
