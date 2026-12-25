'use strict';
window.WaymarkArt=(()=>{
const terrain={grass:['Meadow','#65794a','#a1a962','#293e2a'],forest:['Forest floor','#405334','#758249','#1b2e22'],sand:['Sand','#af925c','#d9bc81','#6e5239'],dirt:['Dirt','#856245','#b09063','#563b2c'],rock:['Rock','#74766c','#aaa994','#3e4842'],water:['Water','#3d6871','#81a9a1','#253e55'],pave:['Cobblestone','#777365','#aba58d','#3e413b'],plank:['Timber','#966e48','#cda479','#523629'],snow:['Snow','#b9c4bc','#e9eee0','#7c8c89'],mud:['Marsh','#58614a','#8c9071','#393b2b']};
const assets=Object.fromEntries([
 ['oak','Oak','Nature',1.2],['pine','Pine','Nature',1],['willow','Willow','Nature',1.3],['bush','Shrub','Nature',.75],['rock','Boulder','Nature',.78],['rocks','Rock cluster','Nature',1.15],['log','Fallen log','Nature',1.2],['stump','Stump','Nature',.7],['flowers','Flowers','Nature',.8],['reeds','Reeds','Nature',.85],
 ['wall','Stone wall','Structure',1],['fence','Timber fence','Structure',1],['door','Door','Structure',1],['pillar','Column','Structure',.75],['stairs','Stairs','Structure',1],['bridge','Bridge','Structure',1.45],['arch','Archway','Structure',1.12],['roof','Roof','Structure',1.45],
 ['table','Table','Props',1.1],['bed','Bed','Props',1.1],['barrel','Barrel','Props',.65],['crate','Crate','Props',.75],['rug','Rug','Props',1.2],['campfire','Campfire','Props',.9],['well','Well','Props',1],['torch','Torch','Props',.6],['chest','Chest','Props',.75],['bench','Bench','Props',1.03],['books','Bookshelf','Props',1],['tent','Tent','Props',1.25],
].map(([key,name,category,radius])=>[key,{name,category,radius}]));
function seed(n){return()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296;};}
const tiles=new Map();
function texture(key){
 if(tiles.has(key))return tiles.get(key);
 const [,base,light,dark]=terrain[key],c=document.createElement('canvas');c.width=c.height=96;
 const x=c.getContext('2d'),r=seed(4321+Object.keys(terrain).indexOf(key));
 x.fillStyle=base;x.fillRect(0,0,96,96);
 function stroke(col,w,p){x.strokeStyle=col;x.lineWidth=w;x.beginPath();x.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)x.lineTo(p[i],p[i+1]);x.stroke();}
 if(key==='pave')for(let y=-12;y<96;y+=16){const shift=(y/16&1)*12;for(let a=-24;a<96;a+=24){const b=a+shift;x.fillStyle=dark;x.fillRect(b,y,23,15);x.fillStyle=base;x.fillRect(b+1,y+1,21,13);stroke(light,1,[b+2,y+2,b+20,y+2]);}}
 if(key==='plank')for(let y=0;y<96;y+=12){stroke(dark,1,[0,y,96,y]);stroke(light,.7,[0,y+2,96,y+2]);for(let a=(y%24)*2;a<96;a+=48)stroke(dark,1,[a,y,a,y+12]);}
 for(let i=0;i<420;i++){
  const a=r()*96,b=r()*96,w=.5+r()*3,h=.35+r()*1.5;x.globalAlpha=(key==='water'?.1:.18)+r()*.3;x.fillStyle=r()<.55?light:dark;x.fillRect(a,b,w,h);
  if(i<90&&(key==='grass'||key==='forest'||key==='mud'))stroke(i%2?light:dark,.65,[a,b,a+(r()-.5)*2,b-1-r()*3]);
  if(i<55&&key==='water'){stroke(i%2?light:dark,.55,[a,b,a+3,b-1,a+6+r()*6,b]);}
  if(i<62&&key==='plank')stroke(dark,.5,[a,b,a+7,b+.5,a+11,b]);
  if(i<23&&key==='rock')stroke(dark,.65,[a,b,a+6,b-3,a+11,b-1]);
 }
 x.globalAlpha=1;tiles.set(key,c);return c;
}
function circle(c,x,y,r,color,outline=null){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();if(outline){c.strokeStyle=outline;c.lineWidth=.025;c.stroke();}}
function piece(c,x,y,w,h,col,edge='#32271e',bevel='#c09b71'){c.fillStyle=edge;c.fillRect(x,y,w,h);c.fillStyle=col;c.fillRect(x+.025,y+.025,w-.05,h-.05);c.fillStyle=bevel;c.fillRect(x+.037,y+.038,w-.074,.018);}
function lines(c,n,r,ax,ay,w,h,col){c.strokeStyle=col;c.globalAlpha=.42;c.lineWidth=.008;for(let i=0;i<n;i++){const x=ax+r()*w,y=ay+r()*h;c.beginPath();c.moveTo(x,y);c.lineTo(Math.min(ax+w,x+r()*.09),y+.01);c.stroke();}c.globalAlpha=1;}
function foliage(c,key,r){
 const cols=key==='pine'?['#233f36','#355744','#446f54','#6e8660']:key==='willow'?['#4d572e','#5f7040','#8da55b','#afbb73']:['#334b2e','#475f38','#637b46','#859e55'];
 const scl=key==='bush'?.67:1;
 c.scale(scl,scl);c.fillStyle='#332b20';c.fillRect(-.055,-.28,.11,.67);
 for(let i=0;i<45;i++){
  const a=r()*6.28,d=Math.sqrt(r())*(key==='pine'?.40:.47),x=Math.cos(a)*d,y=Math.sin(a)*d;
  circle(c,x,y,.11+r()*.12,cols[i%4],i<19?'#2a3f28':null);
  for(let j=0;j<5;j++){c.fillStyle=cols[(i+1)%4];c.fillRect(x+(r()-.5)*.16,y+(r()-.5)*.16,.028,.013);}
 }
}
function boulder(c,r,x=0,y=0,s=1){c.save();c.translate(x,y);c.scale(s,s);const p=[[-.43,.12],[-.32,-.21],[-.1,-.36],[.29,-.28],[.43,-.03],[.27,.27],[-.16,.36]];c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle='#626a65';c.fill();c.strokeStyle='#384743';c.lineWidth=.04;c.stroke();c.clip();c.fillStyle='#a0a597';c.beginPath();c.moveTo(-.45,-.24);c.lineTo(.35,-.45);c.lineTo(.13,.07);c.lineTo(-.35,.27);c.fill();lines(c,42,r,-.42,-.35,.82,.66,'#d0c7b2');c.restore();}
function asset(c,key){
 const r=seed(16711+Object.keys(assets).indexOf(key)),m=assets[key];if(!m)return;
 c.save();c.fillStyle='#15191275';c.beginPath();c.ellipse(.11,.16,key==='bridge'?.24:m.radius*.44,key==='bridge'?.53:m.radius*.33,key==='bridge'?0:-.1,0,Math.PI*2);c.fill();
 if(['oak','pine','willow','bush'].includes(key)){foliage(c,key,r);c.restore();return;}
 if(key==='rock'||key==='rocks'){if(key==='rock')boulder(c,r);else{boulder(c,r,-.28,.04,.72);boulder(c,r,.23,.12,.6);boulder(c,r,.05,-.22,.8);}c.restore();return;}
 if(key==='flowers'||key==='reeds'){
  for(let i=0;i<24;i++){const x=(r()-.5)*.7,y=(r()-.5)*.54;piece(c,x,y,.03,.13,'#7d995d','#3a5034','#a2ae6a');if(key==='flowers')circle(c,x,y,.035,['#e2bd70','#dbabb0','#ceb5e5'][i%3]);else piece(c,x,y-.03,.04,.07,'#c3955c','#544834');}c.restore();return;
 }
 if(key==='log'){piece(c,-.55,-.12,1.1,.24,'#765439');circle(c,-.52,0,.118,'#c49866','#4c3828');circle(c,.52,0,.118,'#b78b5c','#4c3828');lines(c,32,r,-.44,-.105,.90,.20,'#332920');}
 else if(key==='stump'||key==='barrel'||key==='well'||key==='pillar'){
  const well=key==='well',wide=well?.42:key==='pillar'?.29:.31;
  circle(c,0,0,wide,well||key==='pillar'?'#85877b':'#805838','#302b23');
  circle(c,-.025,-.045,wide*.79,well?'#304e54':key==='pillar'?'#b4b4a5':'#b78b5b','#594b3e');
  for(let i=0;i<5;i++){c.beginPath();c.arc(-.025,-.04,wide*(.2+i*.13),.4*i,5.7);c.lineWidth=.013;c.strokeStyle=well?'#6e9a98':key==='pillar'?'#777768':'#725238';c.stroke();}
 }
 else if(key==='campfire'||key==='torch'){
  const t=key==='torch'?.52:1;c.scale(t,t);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;circle(c,Math.cos(a)*.34,Math.sin(a)*.34,.085,'#8b8e7b','#393b32');}
  for(let i=0;i<5;i++){c.rotate(Math.PI/5);piece(c,-.2,-.025,.4,.05,'#694931');}
  for(let i=0;i<15;i++)circle(c,(r()-.5)*.34,(r()-.5)*.34,.035+r()*.06,['#dd753f','#eabb57','#f4da88'][i%3]);
 }
 else if(key==='rug'){piece(c,-.55,-.34,1.1,.68,'#8d493a','#412c29','#ca9b69');piece(c,-.44,-.25,.88,.5,'#714042','#bc8d57','#d1a96e');for(let i=0;i<4;i++){c.save();c.translate(-.31+i*.21,0);c.rotate(Math.PI/4);piece(c,-.07,-.07,.14,.14,'#d39c61','#422b29');c.restore();}lines(c,85,r,-.51,-.31,1.02,.62,'#e4c291');}
 else if(key==='bed'){piece(c,-.36,-.54,.72,1.08,'#86634a');piece(c,-.31,-.44,.62,.86,'#758c83','#4a5147','#adbd97');piece(c,-.27,-.39,.54,.21,'#dbd0ad','#90876d','#f2e9c6');lines(c,80,r,-.29,-.12,.58,.49,'#d5d5b0');}
 else if(key==='tent'||key==='roof'){
  c.fillStyle=key==='tent'?'#ad8c56':'#89544b';c.strokeStyle='#49382d';c.lineWidth=.035;c.beginPath();c.moveTo(-.53,-.38);c.lineTo(.53,-.38);c.lineTo(.59,.48);c.lineTo(-.59,.48);c.closePath();c.fill();c.stroke();c.clip();c.fillStyle=key==='tent'?'#d0ad6c':'#a76f5c';c.fillRect(-.55,-.38,.55,.86);lines(c,100,r,-.54,-.35,1.10,.8,'#f0c38a');c.strokeStyle='#564335';c.lineWidth=.04;c.beginPath();c.moveTo(0,-.38);c.lineTo(0,.48);c.stroke();
 }
 else if(key==='wall'||key==='fence'||key==='door'||key==='arch'||key==='bench'){
  const stone=key==='wall'||key==='arch';piece(c,-.51,-.105,1.02,.21,stone?'#81857a':'#8f6541');
  for(let i=0;i<(key==='door'?7:4);i++)piece(c,-.47+i*(key==='door'?.14:.26),-.086,.12,.17,stone?'#9e9e8b':'#ad8459','#493c2e');
  if(key==='door')circle(c,.33,0,.042,'#dbc687');
  if(key==='arch'||key==='fence'||key==='bench')for(const x of [-.48,.36])piece(c,x,-.15,.12,.30,stone?'#929587':'#825b42');
 }
 else if(key==='stairs'||key==='bridge'){
  if(key==='bridge')c.scale(.53,1.04);
  piece(c,-.45,-.55,.9,1.1,key==='stairs'?'#827f72':'#9e744c');
  for(let i=0;i<8;i++)piece(c,-.42,-.53+i*.135,.84,.134,key==='stairs'?'#959186':'#a77c55','#534436','#d6b78f');
  if(key==='bridge'){piece(c,-.48,-.57,.075,1.14,'#684932');piece(c,.40,-.57,.075,1.14,'#684932');}
 }
 else if(key==='books'){
  piece(c,-.48,-.23,.96,.46,'#805e41');for(let i=0;i<10;i++)piece(c,-.43+i*.081,-.16,.07,.27,['#8e4e3d','#527668','#95763d','#65546d'][i%4],'#392e28','#bca070');
 }
 else{
  const w=key==='table'?.92:.62,h=key==='table'?.62:.53;piece(c,-w/2,-h/2,w,h,'#9c744d');
  for(let i=1;i<5;i++)piece(c,-w/2+i*w/5,-h/2+.024,.026,h-.05,'#755234','#73553b','#a28059');
  lines(c,52,r,-w/2+.035,-h/2+.035,w-.07,h-.07,'#dfad78');
  if(key==='chest')for(const a of [-.22,.17])piece(c,a,-h/2,.058,h,'#74766d','#424940','#aaa598');
  if(key==='crate'){c.strokeStyle='#6c4d34';c.lineWidth=.06;c.beginPath();c.moveTo(-w/2+.04,-h/2+.04);c.lineTo(w/2-.04,h/2-.04);c.stroke();}
 }
 c.restore();
}
return {terrain,assets,texture,asset};
})();
