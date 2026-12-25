// Original top-down furnishing artwork for Waymark.
(() => {
'use strict';
const register=window.WaymarkSuites.register;
const wood=['#392b22','#93704e','#d2a97a','#61452f'];
const oak=['#302821','#74543b','#bd9265','#423225'];
const stone=['#353d3c','#777d72','#bdc1aa','#4b524d'];
const marble=['#4a5151','#a7afa5','#d8d4bd','#68756f'];
const iron=['#343b3b','#64716b','#b0b4a0','#414b49'];
const gold=['#604224','#aa7943','#e1b86a','#805f34'];
const red=['#522d2b','#a45546','#d98b6d','#703931'];
const blue=['#2e3e4e','#536a83','#92a7b0','#384e68'];
const green=['#35442e','#647c4d','#a1b287','#445b3e'];
const cream=['#5d5244','#baa986','#e9d5aa','#8f795f'];
const purple=['#45364b','#8e627c','#c392ac','#653e60'];
const clay=['#4f3326','#a36444','#da9b69','#7b4a3a'];
const glass=['#364f4b','#719b91','#b2d1b3','#48675f'];
const ink='#292720';
const pi=Math.PI;
function path(c,points) {
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
}
function fill(c,pts,paint,edge=ink,lw=.018) {
 path(c,pts);c.fillStyle=paint;c.fill();
 if(edge){c.strokeStyle=edge;c.lineWidth=lw;c.lineJoin='round';c.stroke();}
}
function line(c,pts,color,w=.018) {
 c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
 c.strokeStyle=color;c.lineJoin='round';c.lineCap='round';c.lineWidth=w;c.stroke();
}
function box(c,x,y,w,h,p,r,tex='wood') {
 if(w<=.025||h<=.025)return;
 c.fillStyle='#15161250'; c.fillRect(x+.026,y+.04,w+.006,h+.006);
 c.fillStyle=p[0];c.fillRect(x,y,w,h);
 const g=c.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,p[2]);g.addColorStop(.28,p[1]);g.addColorStop(1,p[3]);
 c.fillStyle=g;c.fillRect(x+.014,y+.014,w-.028,h-.028);
 line(c,[[x+.018,y+h-.015],[x+.018,y+.018],[x+w-.021,y+.018]],p[2],.016);
 line(c,[[x+w-.014,y+.031],[x+w-.014,y+h-.014],[x+.026,y+h-.014]],p[0],.017);
 if(!r)return;
 const count=Math.min(38,Math.ceil(w*h*100));
 for(let i=0;i<count;i++){
  const a=x+.024+(w-.047)*r(),b=y+.025+(h-.05)*r();
  c.globalAlpha=.32;
  line(c,[[a,b],[Math.min(x+w-.022,a+(tex==='wood'?.03+r()*.12:.009+r()*.035)),Math.min(y+h-.02,b+(tex==='cloth'?.017:.004))]],r()>.55?p[2]:p[0],tex==='stone'?.008:.006);
 }
 c.globalAlpha=1;
 if(tex==='stone'&&w>.22&&h>.15){
  for(let j=1;j<Math.ceil(h/.14);j++){
   const v=y+.044+j*(h-.075)/Math.ceil(h/.14);
   line(c,[[x+.02,v],[x+w-.02,v]],p[0],.008);
   for(let k=1;k<Math.ceil(w/.25);k++){const a=x+(k+(j%2?.20:-.16))*w/Math.ceil(w/.25);line(c,[[a,v-.045],[a,v]],p[0],.009);}
  }
 }
}
function oval(c,x,y,rx,ry,p,r) {
 c.beginPath();c.ellipse(x+.023,y+.036,rx,ry,0,0,pi*2);c.fillStyle='#17181255';c.fill();
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,pi*2);
 const g=c.createLinearGradient(x-rx,y-ry,x+rx,y+ry);g.addColorStop(0,p[2]);g.addColorStop(.34,p[1]);g.addColorStop(1,p[3]);
 c.fillStyle=g;c.fill();c.strokeStyle=p[0];c.lineWidth=.016;c.stroke();
 if(r){c.save();c.clip();for(let i=0;i<Math.min(35,Math.ceil(rx*ry*400));i++){const a=x+(r()-.5)*rx*2,b=y+(r()-.5)*ry*2;line(c,[[a,b],[a+.022,b+.004]],i%2?p[2]:p[3],.006);} c.restore();}
}
function tack(c,x,y,p=gold){oval(c,x,y,.021,.024,p);}
function pot(c,x,y,s,p=clay,r){oval(c,x,y,s,s*.86,p,r);oval(c,x,y,s*.56,s*.40,[p[0],p[3],p[1],p[0]]);}
function dish(c,x,y,s,p=cream){oval(c,x,y,s,s*.89,p);oval(c,x,y,s*.63,s*.56,[p[3],p[1],p[2],p[1]]);}
function book(c,x,y,p=red,r){box(c,x,y,.1,.126,p,r,'cloth');line(c,[[x+.02,y+.018],[x+.02,y+.102]],p[0],.009);line(c,[[x+.086,y+.03],[x+.086,y+.107]],'#dbcaa1',.007);}
function bottle(c,x,y,p=glass,r,s=1){
 c.save();c.translate(x,y);c.scale(s,s);
 oval(c,0,.016,.038,.054,p,r);box(c,-.016,-.058,.032,.039,p);box(c,-.019,-.074,.038,.025,oak);
 line(c,[[-.021,.006],[-.022,.035]],p[2],.008);c.restore();
}
function axe(c,x,y,rot=0) {
 c.save();c.translate(x,y);c.rotate(rot);
 line(c,[[0,-.09],[0,.115]],wood[2],.016);
 fill(c,[[0,-.1],[.084,-.123],[.103,-.027],[0,-.045]],iron[1],iron[0],.009);
 line(c,[[.085,-.106],[.095,-.045]],iron[2],.01);
 c.restore();
}
function blade(c,x,y,s=1,angle=0){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);
 fill(c,[[0,-.14],[-.024,-.096],[-.022,.045],[.021,.045],[.023,-.096]],iron[2],iron[0],.01);
 line(c,[[0,-.106],[0,.033]],iron[1],.009);line(c,[[-.042,.051],[.043,.051]],gold[2],.016);
 line(c,[[0,.058],[0,.11]],oak[1],.019);tack(c,0,.116);
 c.restore();
}
function shield(c,x,y,p=red,s=1){
 c.save();c.translate(x,y);c.scale(s,s);
 fill(c,[[-.078,-.075],[0,-.105],[.078,-.075],[.064,.031],[0,.102],[-.064,.031]],p[1],iron[0],.018);
 line(c,[[-.053,-.063],[0,-.082],[.055,-.055]],p[2],.014);
 line(c,[[0,-.075],[0,.07]],gold[1],.011);tack(c,0,-.01);c.restore();
}
function flame(c,x,y,s){
 c.save();c.translate(x,y);c.scale(s,s);
 const g=c.createRadialGradient(0,0,.01,0,0,.145);g.addColorStop(0,'#ffd775ab');g.addColorStop(1,'#f27b3900');
 c.fillStyle=g;c.fillRect(-.15,-.15,.30,.30);
 fill(c,[[-.062,.038],[-.062,-.011],[-.034,-.043],[-.02,-.087],[.003,-.046],[.027,-.095],[.05,-.042],[.06,.019],[.028,.06],[-.013,.07]],'#c46a34','#873e29',.009);
 fill(c,[[-.031,.044],[-.028,.004],[.008,-.041],[.014,.005],[.035,-.015],[.034,.036],[.008,.057]],'#f5c272',null);
 c.restore();
}
function panel(c,x,y,w,h,p,r,n=3) {
 box(c,x,y,w,h,p,r);
 for(let i=1;i<n;i++){const q=x+w*i/n;line(c,[[q,y+.022],[q,y+h-.027]],p[0],.009);line(c,[[q+.012,y+.024],[q+.012,y+h-.029]],p[2],.006);}
}
function upholstery(c,x,y,w,h,p,r){
 box(c,x,y,w,h,p,r,'cloth');
 line(c,[[x+.032,y+h-.034],[x+.032,y+.032],[x+w-.032,y+.032],[x+w-.032,y+h-.034]],p[3],.009);
 if(w>.2&&h>.13)for(let j=0;j<3;j++){const a=x+w*(.22+j*.28);oval(c,a,y+h*.51,.011,.009,[p[3],p[0],p[1],p[3]]);}
}

register('interior','bed',.78,(c,i,r)=>{
 const w=[.37,.57,.37,.59][i],h=[.87,.79,.83,.84][i],x=-w/2,y=-h/2;
 if(i===2){box(c,x+.131,y+.055,w,h,oak,r);box(c,x+.156,y+.091,w-.052,h-.079,cream,r,'cloth');box(c,x+.157,y+.22,w-.05,h-.226,green,r,'cloth');for(let j=0;j<4;j++)box(c,x+w+.006,y+.228+j*.111,.099,.033,wood,r);}
 box(c,x-.026,y-.02,w+.052,h+.044,oak,r);
 box(c,x,y+.035,w,h-.084,cream,r,'cloth');
 const cushions=i===1||i===3?2:1;
 for(let j=0;j<cushions;j++)upholstery(c,x+.038+j*(w-.06)/cushions,y+.086,(w-.076)/cushions,.147,cream,r);
 const p=[blue,red,green,purple][i];
 upholstery(c,x+.011,y+.25,w-.022,h-.31,p,r);
 if(i===1){
  for(let a=x+.058;a<x+w-.035;a+=.079)line(c,[[a,y+.28],[a,y+h-.065]],p[2],.011);
  for(let b=y+.31;b<y+h-.05;b+=.084)line(c,[[x+.021,b],[x+w-.021,b]],p[0],.012);
 } else if(i===2) {
  for(let k=0;k<5;k++)box(c,x+w-.016,y+.29+k*.093,.102,.034,wood);
 } else {
  line(c,[[x+.035,y+.27],[x+w-.033,y+.27]],p[2],.035);
  line(c,[[x+.035,y+h-.092],[x+w-.035,y+h-.092]],p[2],.022);
 }
 box(c,x-.027,y-.024,w+.054,.071,wood,r);
 if(i===3){
  for(const a of [x-.018,x+w+.017])for(const b of [y+.012,y+h]){oval(c,a,b,.068,.066,gold,r);oval(c,a,b,.034,.034,oak);}
  line(c,[[x-.005,y+.04],[x+.17,y+.09],[x+w-.16,y+.09],[x+w+.001,y+.04]],p[2],.03);
  line(c,[[x-.01,y+.043],[x-.01,y+h-.05]],p[3],.025);line(c,[[x+w+.014,y+.043],[x+w+.014,y+h-.05]],p[3],.025);
 }
});
register('interior','table',.88,(c,i,r)=>{
 if(i===1){
  oval(c,0,0,.405,.40,wood,r);
  c.save();c.beginPath();c.arc(0,0,.371,0,pi*2);c.clip();
  for(let n=-2;n<=2;n++)line(c,[[n*.124,-.43],[n*.124,.43]],wood[0],.009);
  c.restore();oval(c,0,0,.05,.04,gold,r);return;
 }
 const w=[.74,.75,1.26,.35][i],h=[.65,.75,.42,.37][i],x=-w/2,y=-h/2;
 for(const a of [x+.03,x+w-.102])for(const b of [y+.015,y+h-.047])box(c,a,b,.078,.086,oak,r);
 panel(c,x,y,w,h,i===3?oak:wood,r,i===2?6:4);
 if(i===2){box(c,x-.014,y+.026,w+.028,.045,oak,r);box(c,x-.014,y+h-.073,w+.028,.045,oak,r);}
 if(i===3){dish(c,.036,-.038,.082,blue);oval(c,-.081,.075,.042,.034,gold);}
});
register('interior','seat',.63,(c,i,r)=>{
 if(i===0){for(const a of [-.14,.14])box(c,a-.025,.105,.05,.071,oak);oval(c,0,0,.178,.162,wood,r);oval(c,0,0,.121,.105,oak,r);return;}
 if(i===3){panel(c,-.43,-.119,.86,.238,wood,r,6);for(const a of [-.32,.28])box(c,a,.099,.059,.094,oak);return;}
 const w=i===2?.51:.375,x=-w/2;
 box(c,x,-.18,w,.43,oak,r);
 upholstery(c,x+.042,-.104,w-.084,.304,i===2?red:green,r);
 box(c,x-.016,-.235,w+.032,.139,wood,r);
 if(i===2){box(c,x-.029,-.113,.096,.34,red,r,'cloth');box(c,w/2-.064,-.113,.094,.34,red,r,'cloth');}
});
register('interior','storage',.72,(c,i,r)=>{
 const w=[.72,.73,.82,.64][i],h=[.52,.40,.29,.49][i],x=-w/2,y=-h/2;
 box(c,x-.025,y-.022,w+.05,h+.047,i===3?oak:wood,r);
 if(i===0){for(const k of [-1,1]){panel(c,k<0?x+.022:.012,y+.06,w/2-.034,h-.11,oak,r,2);tack(c,k*.048,.10);}}
 else if(i===1){for(let n=0;n<3;n++){box(c,x+.046,y+.034+n*.107,w-.092,.096,oak,r);tack(c,0,y+.084+n*.107);}}
 else if(i===2){panel(c,x+.045,y+.04,w-.09,h-.08,oak,r,3);for(const a of [-.24,0,.24])tack(c,a,.057);}
 else {
  box(c,x+.041,y+.048,w-.082,h-.09,[oak[0],oak[3],oak[1],ink],r);
  for(const v of [-.105,.059]){for(let a=-.22;a<.24;a+=.11)pot(c,a,v,.042,a>.04?blue:clay,r);line(c,[[x+.022,v+.047],[x+w-.021,v+.047]],wood[2],.025);}
 }
});
register('interior','hearth',.76,(c,i,r)=>{
 if(i===0){
  box(c,-.444,-.26,.888,.54,stone,r,'stone');
  box(c,-.30,-.148,.60,.338,[iron[0],ink,stone[0],'#211f20'],r,'stone');box(c,-.488,-.294,.976,.114,stone,r,'stone');
  box(c,-.338,.177,.676,.098,marble,r,'stone');
  for(const a of [-.135,.116])line(c,[[a-.08,.08],[a+.08,-.023]],wood[1],.045);
  flame(c,-.075,.034,1.24);flame(c,.085,.055,.94);
 } else if(i===1){
  box(c,-.245,-.263,.49,.46,iron,r,'stone');oval(c,0,-.128,.129,.094,iron,r);
  oval(c,.166,-.228,.069,.058,iron,r);box(c,-.218,.036,.435,.184,[iron[0],iron[3],iron[1],ink],r);
  tack(c,.109,.123,gold);line(c,[[-.086,.143],[.081,.143]],red[1],.02);
 } else {
  oval(c,0,.022,.234,.211,iron,r);oval(c,0,.001,.192,.167,oak,r);
  for(let a=-1;a<=1;a++){line(c,[[a*.074-.041,.073],[a*.063+.034,-.04]],clay[0],.052);flame(c,a*.081,.021,.78);}
  for(const x of [-.17,.17])line(c,[[x,.123],[x*1.26,.211]],iron[2],.025);
 }
});
register('interior','rug',.88,(c,i,r)=>{
 const p=[red,cream,purple,clay][i];
 if(i===1){
  oval(c,0,0,.398,.385,cream,r);
  for(let j=0;j<8;j++){
   const d=.379-j*.048;if(d<.030)break;
   c.beginPath();c.ellipse(0,0,d,d*.964,0,0,pi*2);c.strokeStyle=j%2?cream[3]:wood[1];c.lineWidth=.026;c.stroke();
   for(let a=0;a<pi*2;a+=.043/d){
    const x=Math.cos(a)*d,y=Math.sin(a)*d*.964;
    line(c,[[x+Math.cos(a)*.009,y+Math.sin(a)*.008],[x+Math.cos(a+.96)*.016,y+Math.sin(a+.96)*.014]],cream[2],.009);
   }
  }return;
 }
 if(i===3){
  const pts=[[-.54,-.16],[-.46,-.38],[-.2,-.24],[-.07,-.42],[.17,-.34],[.24,-.23],[.46,-.34],[.53,-.21],[.36,.00],[.42,.33],[.17,.26],[.01,.37],[-.19,.27],[-.41,.37],[-.42,.19],[-.3,.00]];
  fill(c,pts,clay[2],clay[0]);c.save();path(c,pts);c.clip();
  for(let n=0;n<145;n++){const a=r()-.5,b=(r()-.5)*.85;line(c,[[a,b],[a+.02,b+.013]],r()>.6?clay[3]:cream[2],.006);}
  for(const [x,y] of [[-.17,.03],[.29,-.11],[-.29,-.15]])oval(c,x,y,.073,.052,clay,r);
  c.restore();return;
 }
 const w=i===2?.46:.96,h=i===2?1.28:.68,x=-w/2,y=-h/2;
 box(c,x,y,w,h,p,r,'cloth');box(c,x+.046,y+.043,w-.092,h-.086,cream,r,'cloth');
 box(c,x+.075,y+.066,w-.15,h-.132,p,r,'cloth');
 for(let a=x+.02;a<x+w;a+=.034){line(c,[[a,y-.065],[a,y+.012]],p[2],.009);line(c,[[a,y+h-.008],[a,y+h+.062]],p[2],.009);}
 for(let b=y+.17;b<y+h-.13;b+=.194){fill(c,[[0,b-.075],[w*.2,b],[0,b+.073],[-w*.2,b]],gold[2],gold[0],.009);oval(c,0,b,.019,.019,cream);}
});
register('interior','kitchen',.71,(c,i,r)=>{
 if(i===0){panel(c,-.44,-.18,.88,.36,wood,r,5);box(c,-.27,-.11,.24,.21,cream,r);line(c,[[-.21,.039],[-.02,-.089]],iron[2],.036);oval(c,.22,-.02,.106,.094,green,r);dish(c,.32,.102,.061);}
 if(i===1){box(c,-.37,-.21,.74,.42,oak,r);box(c,-.26,-.154,.52,.307,stone,r,'stone');oval(c,0,.011,.204,.121,glass,r);line(c,[[.028,-.182],[.028,-.089],[0,-.062]],iron[2],.024);box(c,.218,.02,.09,.062,cream,r);}
 if(i===2){
  box(c,-.43,-.119,.86,.106,oak,r);for(let n=0;n<4;n++){const x=-.29+n*.2;line(c,[[x,-.095],[x,.027]],iron[1],.02);pot(c,x,.111,.078,n%2?iron:clay,r);line(c,[[x,.176],[x+.024,.233]],wood[2],.016);}
 }
 if(i===3){dish(c,-.16,.075,.151);dish(c,-.18,.06,.151);dish(c,-.20,.041,.151);dish(c,.14,-.12,.107,blue);dish(c,.148,-.138,.107,blue);pot(c,.151,.121,.076,clay,r);}
});
register('interior','wash',.76,(c,i,r)=>{
 if(i===0){
  oval(c,0,0,.457,.272,oak,r);oval(c,0,-.006,.405,.222,wood,r);oval(c,0,-.003,.336,.166,glass,r);oval(c,-.269,.087,.066,.037,cream,r);
  for(const a of [-.29,.28])line(c,[[a,-.166],[a,-.12]],iron[2],.031);
 }else if(i===1){
  fill(c,[[-.46,.11],[-.42,-.066],[-.135,-.199],[.102,-.072],[.398,-.214],[.459,-.04],[.139,.111],[-.155,-.026]],cream[1],wood[0]);
  line(c,[[-.44,.091],[-.15,-.045],[.137,.092],[.441,-.048]],wood[2],.018);
  line(c,[[-.143,-.183],[-.156,-.046]],wood[0],.028);line(c,[[.108,-.063],[.138,.105]],wood[0],.029);
  for(const x of [-.41,-.144,.135,.417])tack(c,x,x<-.19?.093:x<0?-.04:x<.2?.099:-.056);
 }else{
  panel(c,-.319,-.219,.638,.438,wood,r,3);
  dish(c,-.046,.018,.157,cream);oval(c,-.045,.018,.105,.090,glass,r);pot(c,.174,-.101,.078,blue,r);box(c,.154,.068,.111,.083,cream,r,'cloth');
 }
});
function throne(c,x,y,s,p,l,r){
 c.save();c.translate(x,y);c.scale(s,s);
 const a=[[-.265,-.283],[.262,-.283],[.314,.268],[-.311,.268]];
 fill(c,a,l[3],l[0]);
 for(let i=0;i<3;i++)box(c,-.235-i*.026,.124+i*.062,.47+i*.052,.079,l,r,i===1?'wood':'stone');
 box(c,-.20,-.217,.4,.365,l,r);
 upholstery(c,-.138,-.112,.276,.225,p,r);
 box(c,-.215,-.254,.43,.134,l,r);
 for(const x of [-.172,.172]){box(c,x-.046,-.163,.093,.233,l,r);oval(c,x,.061,.044,.043,gold,r);}
 fill(c,[[0,-.257],[-.068,-.29],[0,-.355],[.068,-.29]],l[2],l[0],.009);
 c.restore();
}
register('castle','throne',.92,(c,i,r)=>{
 if(i===3){box(c,-.63,-.40,1.26,.76,marble,r,'stone');box(c,-.676,.31,1.352,.112,stone,r,'stone');throne(c,-.291,-.014,.79,blue,stone,r);throne(c,.291,-.014,.79,red,gold,r);}
 else throne(c,0,0,1.08,[blue,green,red][i],[stone,wood,gold][i],r);
});
register('castle','banner',.74,(c,i,r)=>{
 const p=[red,blue,green,['#232729','#485057','#96918c','#313638']][i];
 const pts=[[-.278,-.34],[.278,-.34],[.278,.291],i===3?[0,.416]:[0,.287],[-.278,.293]];
 fill(c,pts,p[1],p[0]);c.save();path(c,pts);c.clip();
 if(i===3){c.fillStyle=cream[1];c.fillRect(-.28,-.34,.28,.345);c.fillRect(0,0,.28,.42);}
 for(let a=-.244;a<.27;a+=.031)line(c,[[a,-.332],[a+.007,.353]],a>0?p[0]:p[2],.008);
 c.restore();
 box(c,-.384,-.385,.768,.071,wood,r);tack(c,-.362,-.351);tack(c,.363,-.351);
 line(c,[[-.247,-.294],[-.247,.251]],gold[2],.017);line(c,[[.247,-.29],[.247,.252]],gold[2],.017);
 if(i===0){
  fill(c,[[-.042,.09],[-.096,.041],[-.079,-.063],[-.121,-.098],[-.105,-.143],[-.066,-.115],[-.025,-.135],[.019,-.093],[.098,-.124],[.11,-.09],[.046,-.033],[.103,.037],[.124,-.004],[.137,.03],[.088,.097],[.029,.05],[.024,.115],[-.004,.132],[-.026,.043]],gold[2],gold[0],.008);
 }else if(i===1){oval(c,-.036,-.007,.102,.123,cream);oval(c,.019,-.036,.078,.098,p);for(const [x,y] of [[.095,-.082],[.118,.016]])fill(c,[[x-.021,y],[x,y-.025],[x+.021,y],[x,y+.024]],gold[2],gold[0],.006);}
 else if(i===2){line(c,[[0,.105],[0,-.094]],gold[2],.026);for(const d of [-1,1])for(let n=0;n<3;n++){const y=-.097+n*.067;fill(c,[[0,y+.032],[d*.033,y-.012],[d*.127,y-.02],[d*.101,y+.018],[d*.05,y+.038]],gold[2],gold[0],.007);}}
 else {line(c,[[0,-.247],[0,.317]],gold[2],.021);line(c,[[-.243,0],[.243,0]],gold[2],.017);fill(c,[[0,-.066],[.058,0],[0,.066],[-.059,0]],gold[1],gold[0],.009);}
});
register('castle','armor',.78,(c,i,r)=>{
 if(i===0){
  oval(c,0,.105,.323,.173,stone,r);box(c,-.076,-.23,.152,.445,oak,r);
  oval(c,0,-.175,.23,.108,iron,r);ovaler();
  function ovaler(){oval(c,0,-.227,.129,.118,iron,r);line(c,[[-.054,-.219],[.046,-.22]],iron[0],.022);
   fill(c,[[-.156,-.12],[.156,-.123],[.091,.087],[-.088,.086]],iron[1],iron[0]);line(c,[[0,-.109],[0,.068]],iron[2],.012);
   for(const x of [-.19,.19]){oval(c,x,-.074,.063,.052,iron,r);line(c,[[x,-.058],[x*1.15,.078]],iron[1],.061);}
   blade(c,.283,0,1.5,.23);}
 }else {
  box(c,-.40,-.125,.80,.264,oak,r);line(c,[[-.384,.11],[.372,.11]],wood[2],.019);
  if(i===1){for(let n=0;n<4;n++){const x=-.24+n*.158;line(c,[[x,.37],[x+.029,-.273]],wood[2],.025);fill(c,[[x-.011,-.23],[x+.033,-.416],[x+.073,-.248],[x+.025,-.176]],iron[2],iron[0],.01);}}
  else for(let n=0;n<3;n++)shield(c,-.254+n*.255,0,[red,blue,green][n],1.23);
 }
});
register('castle','pillar',.68,(c,i,r)=>{
 if(i===1||i===3){
  box(c,-.323,-.295,.646,.59,i===1?stone:marble,r,'stone');
  box(c,-.247,-.224,.494,.448,i===1?marble:stone,r,'stone');
  if(i===3){fill(c,[[0,-.168],[.173,0],[0,.168],[-.173,0]],gold[1],gold[0]);oval(c,0,0,.067,.059,marble,r);for(const a of [-.201,.201])for(const b of [-.18,.18])tack(c,a,b);}
  return;
 }
 oval(c,0,0,.365,.353,stone,r);oval(c,-.022,-.024,.295,.284,marble,r);oval(c,-.038,-.045,.213,.205,i===0?marble:stone,r);
 if(i===2){line(c,[[-.223,-.019],[-.122,-.047],[-.061,.068],[.044,.019],[.139,.102]],ink,.025);fill(c,[[.215,.186],[.34,.156],[.398,.244],[.285,.307]],stone[2],stone[0]);fill(c,[[-.346,.087],[-.277,.104],[-.304,.191]],stone[1]);}
 else line(c,[[-.185,.019],[-.069,-.063],[-.113,-.129],[.026,-.203]],'#dadbc1',.019);
});
register('castle','banquet',.88,(c,i,r)=>{
 if(i===3){box(c,-.642,-.121,1.284,.242,wood,r);for(const a of [-.478,.43])box(c,a,.08,.08,.12,oak,r);line(c,[[-.605,-.062],[.613,-.062]],wood[2],.02);return;}
 if(i===2){
  for(const x of [-.273,.273]){oval(c,x,.138,.116,.116,oak,r);line(c,[[x-.085,.138],[x+.084,.138]],iron[1],.02);line(c,[[x,.052],[x,.223]],iron[1],.02);}
  panel(c,-.259,-.285,.52,.548,wood,r,4);line(c,[[-.238,.269],[-.238,.369],[.239,.369],[.239,.269]],oak[1],.029);dish(c,-.095,-.045,.121);pot(c,.142,.132,.07,gold,r);return;
 }
 const w=i===0?1.36:1.16,h=i===0?.57:.46;
 panel(c,-w/2,-h/2,w,h,wood,r,7);box(c,-w/2+.041,-.078,w-.082,.161,i===0?red:blue,r,'cloth');
 for(let x=-w/2+.155;x<w/2-.10;x+=.219){dish(c,x,-.13,.074);tack(c,x+.069,-.193);if(i===0)dish(c,x,.146,.073,cream);}
 if(i===0){oval(c,0,0,.165,.079,cream);oval(c,0,0,.117,.051,clay,r);line(c,[[-.1,0],[.07,.018]],clay[2],.014);}else for(const x of [-.447,0,.447])flame(c,x,.08,.45);
});
register('castle','crypt',.74,(c,i,r)=>{
 if(i===0){
  box(c,-.285,-.452,.57,.904,stone,r,'stone');fill(c,[[-.196,-.38],[.19,-.38],[.217,-.185],[.145,.386],[-.142,.386],[-.214,-.186]],marble[1],stone[0]);
  oval(c,0,-.225,.093,.125,marble,r);line(c,[[0,-.115],[0,.232]],stone[0],.024);line(c,[[-.086,.022],[.083,.023]],stone[0],.024);
  for(const a of [-.111,.111])tack(c,a,.313);
 }else if(i===1){
  box(c,-.341,-.225,.682,.45,stone,r,'stone');box(c,-.246,-.169,.492,.334,gold,r);
  for(let i=0;i<5;i++)line(c,[[-.196+(i%2)*.02,-.105+i*.048],[.175-(i%3)*.019,-.105+i*.048]],gold[0],.01);
 }else{
  oval(c,0,.113,.28,.208,stone,r);oval(c,0,0,.207,.154,marble,r);
  for(const [a,b] of [[-.107,-.021],[.069,-.05],[.034,.076],[-.067,.074]]){oval(c,a,b,.025,.025,cream);flame(c,a,b,.47);}
 }
});
register('castle','door',.68,(c,i,r)=>{
 const w=[.91,1.10,1.02,.96][i],h=[.265,.281,.257,.29][i],x=-w/2,y=-h/2;
 if(i===2){
  box(c,x,y,w,h,iron,r);
  for(let j=0;j<9;j++){const a=x+.057+j*(w-.132)/8;line(c,[[a,y+.012],[a,y+h+.071]],iron[0],.046);line(c,[[a-.012,y+.021],[a-.012,y+h+.03]],iron[2],.011);fill(c,[[a-.02,y+h+.032],[a+.024,y+h+.032],[a,y+h+.078]],iron[1],iron[0],.008);}
  for(const a of [-.09,.061])line(c,[[x+.035,a],[x+w-.035,a]],iron[1],.021);
 }else if(i===3){
  box(c,x,y,w,h,stone,r,'stone');box(c,x+.133,y+.027,w-.266,h-.038,marble,r,'stone');
  fill(c,[[0,y+.035],[.093,0],[0,-y-.026],[-.093,0]],stone[3],stone[0]);oval(c,0,0,.026,.021,gold);
 }else{
  panel(c,x,y,w,h,wood,r,i===1?8:6);
  for(const a of (i===1?[-.38,0,.38]:[-.295,.295])){box(c,a-.023,y+.006,.051,h-.013,iron,r);tack(c,a,.04);tack(c,a,-.048);}
  for(const a of (i===1?[-.083,.083]:[.11]))oval(c,a,.023,.043,.043,gold);
 }
 for(const a of [x,x+w-.092])box(c,a,y-.032,.092,h+.065,stone,r,'stone');
});
register('shop','counter',.86,(c,i,r)=>{
 if(i===2){panel(c,-.52,-.30,.97,.254,wood,r,6);panel(c,-.52,-.05,.265,.58,oak,r,3);box(c,-.507,-.269,.23,.193,wood,r);book(c,-.168,-.255,red,r);tack(c,.28,-.198);return;}
 if(i===3){
  box(c,-.49,-.225,.98,.45,oak,r);box(c,-.42,-.165,.84,.33,glass,r);
  for(let a=-.31;a<.32;a+=.154){oval(c,a,-.022,.042,.043,i%2?cream:red);oval(c,a,-.028,.021,.020,iron);tack(c,a,-.05,gold);}
  line(c,[[-.36,.133],[-.078,-.149]],'#d4e0c7b9',.014);line(c,[[-.193,.132],[.094,-.147]],'#d4e0c77f',.013);
  line(c,[[-.384,-.123],[.383,-.123]],glass[2],.014);return;
 }
 const w=i===1?1.31:.76;
 panel(c,-w/2,-.166,w,.332,wood,r,i===1?8:5);box(c,-w/2-.022,-.195,w+.044,.067,oak,r);
 if(i===1)for(const x of [-.49,.485])box(c,x-.046,.088,.095,.16,oak,r);
 else {dish(c,-.161,.019,.068,gold);book(c,.096,-.078,green,r);}
});
register('shop','shelf',.76,(c,i,r)=>{
 box(c,-.459,-.295,.918,.59,oak,r);box(c,-.411,-.249,.822,.495,[oak[0],oak[3],oak[1],ink],r);
 for(let n=0;n<2;n++){
  const y=-.133+n*.245;
  if(i<4)for(let j=0;j<(i===0?6:5);j++){
   const x=-.318+j*(i===0?.12:.157),p=[blue,red,green,cream,purple][(n+j)%5];
   if(i===0)book(c,x-.049,y-.06,p,r);
   if(i===1)bottle(c,x,y-.008,p,r,1.24);
   if(i===2){upholstery(c,x-.061,y-.064,.124,.136,p,r);line(c,[[x-.053,y],[x+.053,y]],p[0],.017);}
   if(i===3){if((n+j)%2)axe(c,x,y,.27);else blade(c,x,y,.67,-.38);}
  }
  line(c,[[-.408,y+.085],[.409,y+.085]],wood[2],.027);
 }
 for(const x of [-.43,.43])box(c,x-.027,-.278,.056,.555,wood,r);
});
register('shop','workbench',.78,(c,i,r)=>{
 panel(c,-.47,-.26,.94,.52,wood,r,6);for(const a of [-.40,.34])box(c,a,.15,.075,.171,oak,r);
 if(i===0){
  fill(c,[[-.352,-.052],[-.236,-.156],[.012,-.15],[.058,-.077],[.197,-.065],[.028,.033],[.013,.126],[-.248,.123],[-.248,.044]],iron[1],iron[0]);
  line(c,[[-.243,-.127],[-.014,-.127],[.025,-.075]],iron[2],.018);axe(c,.312,.073,-.20);
 }else if(i===1){
  for(const [x,p] of [[-.33,red],[-.226,green],[-.111,blue]])bottle(c,x,-.117,p,r,1.19);
  dish(c,.128,.038,.143,stone);line(c,[[.092,.035],[.207,-.099]],wood[2],.037);pot(c,.314,.135,.059,clay,r);
 }else if(i===2){
  box(c,-.39,-.088,.49,.13,cream,r);
  fill(c,[[.008,-.127],[.363,-.132],[.359,-.031],[.095,-.016],[.073,-.032],[.038,-.015],[.008,-.033]],iron[2],iron[0],.009);
  oval(c,.343,-.094,.073,.05,oak);axe(c,.256,.111,1.16);
 }else {
  upholstery(c,-.353,-.152,.307,.28,purple,r);box(c,.016,-.111,.157,.216,green,r,'cloth');
  oval(c,.308,.063,.047,.043,iron);oval(c,.329,.131,.047,.041,iron);line(c,[[.311,.091],[.278,-.078]],iron[2],.016);line(c,[[.301,.108],[.377,-.071]],iron[2],.016);
 }
});
register('shop','display',.77,(c,i,r)=>{
 if(i===3){box(c,-.4,-.258,.80,.516,wood,r);upholstery(c,-.351,-.213,.702,.426,purple,r);
  for(const a of [-.225,0,.225])for(const b of [-.094,.081]){oval(c,a,b,.05,.051,gold);oval(c,a,b,.024,.025,purple);fill(c,[[a-.016,b-.037],[a,b-.061],[a+.019,b-.037],[a,b-.017]],a<0?blue[2]:a>0?green[2]:red[2],gold[0],.008);}
  line(c,[[-.291,.186],[.022,-.204]],'#d7dac57a',.018);return;}
 box(c,-.446,-.169,.892,.338,oak,r);
 if(i===0){for(let j=0;j<4;j++)blade(c,-.279+j*.181,.009,1.53,j%2?.25:-.27);}
 if(i===1){for(let j=0;j<3;j++)shield(c,-.26+j*.257,0,[red,blue,green][j],1.40);}
 if(i===2){for(let j=0;j<4;j++){const a=-.291+j*.194;upholstery(c,a-.08,-.081,.164,.375,[red,blue,green,cream][j],r);line(c,[[a-.059,.232],[a+.061,.231]],gold[1],.019);}
  line(c,[[-.394,-.102],[.408,-.102]],gold[2],.031);}
});
register('shop','containers',.73,(c,i,r)=>{
 const positions=[[-.236,.12,.136],[.14,.13,.16],[-.06,-.172,.158],[.275,-.128,.112]];
 for(const [n,[x,y,s]] of positions.entries()){
  if(i===0){oval(c,x,y,s,s*.87,cream,r);line(c,[[x-.079,y+.024],[x-.044,y-.023],[x+.043,y-.053]],cream[3],.017);oval(c,x+.071,y-.106,s*.21,s*.20,oak);line(c,[[x+.046,y-.143],[x+.09,y-.113],[x+.071,y-.15]],gold[2],.013);}
  if(i===1){panel(c,x-s,y-s,s*2,s*2,n%2?oak:wood,r,4);line(c,[[x-s+.02,y+s-.026],[x+s-.027,y-s+.022]],wood[2],.035);}
  if(i===2){box(c,x-s,y-s,s*2,s*2,wood,r);box(c,x-s+.035,y-s+.034,2*s-.069,2*s-.068,[oak[0],oak[3],oak[1],ink],r);for(let a=-1;a<=1;a++){dish(c,x+a*s*.40,y+(a%2)*.04,s*.28,a%2?blue:cream);}}
  if(i===3){pot(c,x,y,s,[clay,blue,clay,green][n],r);line(c,[[x-s*.69,y-.02],[x-s*.75,y+.049]],cream[2],.014);}
 }
});
register('shop','till',.73,(c,i,r)=>{
 if(i===0){box(c,-.301,-.212,.602,.424,oak,r);box(c,-.26,-.17,.524,.343,red,r,'cloth');
  for(let n=0;n<22;n++){const a=(r()-.5)*.445,b=(r()-.5)*.253;oval(c,a,b,.028,.021,n%4?gold:iron);}
 }else if(i===1){
  box(c,-.115,-.12,.23,.24,oak,r);line(c,[[-.302,-.031],[0,-.105],[.302,-.031]],gold[1],.033);tack(c,0,-.103);
  for(const a of [-.275,.275]){line(c,[[a,-.028],[a-.057,.099],[a+.058,.099],[a,-.028]],iron[1],.012);dish(c,a,.1,.105,gold);}
 }else if(i===2){
  box(c,-.328,-.233,.656,.466,oak,r);
  box(c,-.29,-.198,.287,.406,cream,r,'cloth');box(c,.006,-.198,.282,.406,cream,r,'cloth');
  for(const a of [-.255,.032])for(let n=0;n<7;n++)line(c,[[a,-.152+n*.044],[a+.17+r()*.045,-.152+n*.044]],n===0?red[0]:cream[3],n===0?.014:.007);
  line(c,[[0,-.197],[0,.202]],wood[0],.014);line(c,[[.292,.11],[.435,-.133]],iron[1],.021);
 }else{
  box(c,-.328,-.258,.656,.447,wood,r);box(c,-.289,-.225,.578,.376,[wood[0],'#353932','#606852','#313430'],r);
  for(let n=0;n<4;n++){const b=-.164+n*.067;line(c,[[-.239,b],[-.074+n*.019,b],[.066,b]],cream[2],.012);line(c,[[.164,b],[.224,b]],gold[2],.015);}
  for(const a of [-.236,.238])box(c,a-.031,.148,.062,.107,oak,r);
 }
});
})();
