'use strict';
(()=>{
const a=window.WaymarkSuites;
const stone=['#4d4b43','#898476','#b2a88c'], wood=['#392d22','#906747','#c19765'], metal=['#363939','#726d5e','#b0a68e'], leaf=['#273629','#5f734b','#87955d'];
const path=(c,p)=>{c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();};
function poly(c,p,m,width=.018){path(c,p);c.fillStyle=m[1];c.fill();c.strokeStyle=m[0];c.lineWidth=width;c.stroke();c.strokeStyle=m[2];c.lineWidth=width*.6;c.beginPath();c.moveTo(...p[0]);c.lineTo(...p[1]);c.stroke();}
function ell(c,x,y,w,h,m){c.beginPath();c.ellipse(x,y,w,h,0,0,6.284);c.fillStyle=m[1];c.fill();c.strokeStyle=m[0];c.lineWidth=.017;c.stroke();c.beginPath();c.ellipse(x,y,w*.91,h*.88,0,3.38,5.20);c.strokeStyle=m[2];c.lineWidth=.011;c.stroke();}
function box(c,x,y,w,h,m){poly(c,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],m);}
function line(c,p,color,w=.016){c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}
function shadow(c,x,y,w,h){c.fillStyle='#221c1659';c.beginPath();c.ellipse(x+.044,y+.065,w,h,0,0,6.284);c.fill();}
function grains(c,r,n,x,y,w,h,col){for(let i=0;i<n;i++){const X=x+r()*w,Y=y+r()*h;c.globalAlpha=.16+r()*.25;line(c,[[X,Y],[X+r()*.09,Y+r()*.025]],col,.006);}c.globalAlpha=1;}
function irregular(c,r,x,y,s,m,n=6){const p=Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2,v=s*(.68+r()*.35);return[x+Math.cos(a)*v,y+Math.sin(a)*v*.72];});poly(c,p,m,.010);}
function plant(c,r,x,y,s,m=leaf,size=13){shadow(c,x,y,s*.75,s*.65);for(let k=0;k<size;k++){const t=r()*6.284,d=Math.sqrt(r())*s*.67,lo=(.20+r()*.29)*s;
 const X=x+Math.cos(t)*d,Y=y+Math.sin(t)*d;
 ell(c,X,Y,lo,lo*(.64+r()*.32),[m[0],k%4===0?m[2]:m[1],m[2]]);if(k%3===0)line(c,[[X-lo*.33,Y],[X+lo*.24,Y+.018]],m[0],.008);
}}
function hardware(c,x,y){ell(c,x,y,.027,.020,metal);}
a.register('misc','containers',1.05,(c,i,r)=>{
 if(i<2){
  const w=i===0?.20:.31,h=i===0?.22:.35,m=i===0?['#543322','#ab6646','#ce9a6e']:['#4f4338','#b79873','#dfbd92'];
  shadow(c,0,0,w,h);ell(c,0,.035,w,h,m);ell(c,0,-h*.47,w*.59,h*.32,m);ell(c,0,-h*.49,w*.40,h*.20,[m[0],'#513628',m[2]]);
  for(let j=0;j<3;j++)line(c,[[-w*.65,j*.037],[-w*.25,j*.037+.022],[w*.36,j*.037+.021],[w*.64,j*.037]],m[j===1?2:0],.011);
  if(i===1)for(const z of [-1,1])ell(c,w*z*.93,-.065,.068,.11,[m[0],m[2],m[2]]);
 }else if(i===2){
  shadow(c,0,0,.34,.24);ell(c,0,0,.34,.24,wood);ell(c,0,0,.305,.208,['#453221','#ad8554','#c7a476']);
  c.save();c.beginPath();c.ellipse(0,0,.29,.18,0,0,6.284);c.clip();for(let j=-9;j<=9;j++){line(c,[[-.35,j*.025],[.35,j*.025]],'#d5a875',.011);line(c,[[j*.038,-.24],[j*.038,.24]],'#66482f',.012);}c.restore();
  c.beginPath();c.ellipse(0,-.02,.24,.174,0,3.28,6.01);c.strokeStyle='#6d4a2d';c.lineWidth=.036;c.stroke();
 }else{
  const strong=i===4,m=strong?metal:wood,w=strong?.78:.65,h=strong?.55:.45;
  shadow(c,0,0,w*.52,h*.56);box(c,-w/2,-h/2,w,h,m);
  if(!strong){for(let j=1;j<6;j++)line(c,[[-w*.46,-h/2+j*h/6],[w*.46,-h/2+j*h/6]],wood[0],.012);grains(c,r,23,-w*.45,-h*.45,w*.84,h*.85,wood[2]);}
  for(const x of [-w*.33,w*.26]){box(c,x,-h/2,.058,h,metal);hardware(c,x+.03,-h*.39);hardware(c,x+.03,h*.40);}
  if(strong)for(const x of [-.30,.29])for(const y of [-.19,.19])box(c,x-.045,y-.045,.09,.09,['#383632','#53524e','#af9f76']);
  box(c,-.047,h*.30,.094,.075,['#473619','#b49a60','#e2c68b']);
 }
});
a.register('misc','vegetation',1.18,(c,i,r)=>{
 if(i===0){shadow(c,0,0,.48,.25);box(c,-.48,-.235,.96,.47,wood);box(c,-.43,-.181,.86,.36,['#503c28','#584630','#998258']);for(let j=-2;j<=2;j++){plant(c,r,j*.16,.01,.16);ell(c,j*.16,-.036,.022,.025,['#622c39','#d58283','#ecc1a5']);}}
 if(i===1||i===2){const p=i===1?[[-.46,0],[-.23,0],[0,0],[.23,0],[.46,0]]:[[-.44,-.44],[-.44,-.22],[-.44,0],[-.44,.22],[-.44,.44],[-.22,.44],[0,.44],[.22,.44],[.44,.44]];p.forEach(([x,y])=>plant(c,r,x,y,.205));}
 if(i===3)for(const [x,y,s] of [[-.21,.13,.14],[.12,.16,.18],[.22,-.13,.10],[-.04,-.13,.12],[-.29,-.10,.08]]){shadow(c,x,y,s,s*.65);ell(c,x,y,s,s*.76,['#51332c','#a26353','#d9aa81']);for(let j=0;j<5;j++)ell(c,x+(r()-.5)*s,y+(r()-.5)*s,.012,.009,['#7b5345','#d4b799','#e5c3a2']);}
 if(i===4)for(let j=0;j<22;j++){const ang=r()*6.284,d=.37*Math.sqrt(r()),x=d*Math.cos(ang),y=d*Math.sin(ang);poly(c,[[x-.014,y+.07],[x+(r()-.5)*.23,y-.14*r()-.07],[x+.028,y+.071]],[leaf[0],j%3===0?leaf[2]:leaf[1],leaf[2]],.005);}
});
a.register('misc','scatter',1.06,(c,i,r)=>{
 for(let j=0;j<[12,7,19,23,10][i];j++){const x=(r()-.5)*.83,y=(r()-.5)*.62,s=.031+r()*.11;c.save();c.translate(x,y);c.rotate(r()*6.284);
 if(i===0)irregular(c,r,0,0,s,stone);
 if(i===1){box(c,-s/2,-s*.7,s,s*1.4,['#6f5841','#c4ad7f','#e9d3a5']);for(let k=0;k<3;k++)line(c,[[-s*.31,-s*.33+k*s*.31],[s*.25,-s*.33+k*s*.31]],'#80674c',.005);}
 if(i===2){ell(c,0,0,s*.65,s*.30,[leaf[0],j%2?'#a46e42':'#9c874c','#c3a362']);line(c,[[-s*.62,0],[s*.49,0]],'#60482d',.006);}
 if(i===3){ell(c,0,0,s*.50,s*.39,['#7b652f','#bd9b53','#edd08d']);ell(c,0,0,s*.23,s*.16,['#94743e','#bc9b56','#e4cf80']);}
 if(i===4){poly(c,[[-s*.7,s*.22],[s*.11,-s*.94],[s*.58,s*.20],[s*.27,s*.40]],['#4e6865','#8ca8a19c','#d3ded2'],.009);}
 c.restore();}
});
a.register('misc','markers',.98,(c,i,r)=>{
 const parch=['#493b2d','#b4996b','#dbc599'];shadow(c,0,0,.40,.32);
 if(i===0){box(c,-.35,-.34,.08,.67,wood);poly(c,[[-.28,-.28],[.36,-.27],[.25,-.06],[.33,.14],[-.29,.14]],['#4d3030','#935253','#c89484']);for(let j=0;j<4;j++)line(c,[[-.21,j*.063-.20],[.24,j*.066-.20]],'#a76558',.012);}
 if(i===1||i===2){box(c,-.038,-.38,.076,.73,wood);if(i===1){ell(c,0,-.015,.26,.25,parch);line(c,[[-.09,-.11],[0,-.18],[0,.13],[-.10,.13],[.10,.13]],'#5d4933',.038);}else{poly(c,[[-.42,-.21],[.25,-.21],[.43,-.02],[.25,.15],[-.42,.15]],wood);grains(c,r,24,-.35,-.17,.54,.27,wood[2]);line(c,[[-.26,-.055],[.25,-.055]],'#c9ae80',.026);}}
 if(i===3){irregular(c,r,0,0,.43,stone,8);ell(c,0,0,.24,.22,stone);line(c,[[-.14,.12],[0,-.16],[.14,.12],[-.14,.12],[.08,-.006],[-.08,-.006]],'#46413a',.023);}
 if(i===4){ell(c,0,0,.33,.33,['#472e21','#805e37','#c6aa68']);ell(c,0,0,.28,.28,parch);line(c,[[-.10,-.12],[-.055,-.17],[.09,-.16],[.13,-.087],[.08,-.025],[.008,.018],[0,.079]],'#5b4831',.043);ell(c,0,.15,.023,.024,wood);}
});
a.register('misc','effects',1.25,(c,i,r)=>{
 if(i===0){for(let k=0;k<29;k++){const x=(r()-.5)*.74,y=(r()-.5)*.58,rad=.008+r()*.023;ell(c,x,y,rad,rad*.78,[ '#855235',k%5===0?'#e6c188':'#c27a42','#f2c37c']);}}
 if(i===1||i===2){for(let j=0;j<22;j++){const x=(r()-.5)*(i===1?.52:.90),y=(r()-.5)*(i===1?.81:.55),s=.07+r()*.14,g=c.createRadialGradient(x,y,0,x,y,s);g.addColorStop(0,i===1?'#716c63b2':'#d0d2b78a');g.addColorStop(1,'#bdb4a000');c.fillStyle=g;c.fillRect(x-s,y-s,s*2,s*2);}}
 if(i===3){for(let k=0;k<35;k++)irregular(c,r,(r()-.5)*.78,(r()-.5)*.52,.013+r()*.10,['#742e2a91','#8e383483','#ab544a86'],5);}
 if(i===4){for(let j=0;j<3;j++){const x=(j-1)*.20;line(c,[[x-.056,.18],[x+.052,-.15]],'#e4d5b3ae',.019);line(c,[[x-.014,.09],[x+.10,.12]],'#ddd2b599',.014);}line(c,[[-.32,.13],[-.21,.29],[.20,.28],[.34,.17]],'#dccfa9ab',.015);}
});
a.register('misc','barrier',1.22,(c,i,r)=>{
 if(i===0){for(let j=0;j<10;j++){const x=-.47+j*.104,y=.061*Math.sin(j/9*3.14);c.save();c.translate(x,y);c.rotate(j%2?.78:-.18);ell(c,0,0,.065,.032,['#302f29','#716d61','#b0a58b']);ell(c,0,0,.029,.014,['#37362d','#302e25','#6c6353']);c.restore();}}
 if(i===1){const p=[[-.54,-.07],[-.32,.018],[0,.047],[.32,.018],[.54,-.07]];line(c,p,wood[0],.073);line(c,p,'#b79964',.052);for(let j=0;j<27;j++){const x=-.49+j*.037,y=.047-Math.pow(x/.54,2)*.085;line(c,[[x-.011,y-.023],[x+.013,y+.022]],'#7d674a',.009);}}
 if(i===2){shadow(c,0,0,.55,.19);for(const y of [-.11,.055])box(c,-.56,y,1.12,.117,wood);for(const x of [-.43,.39]){box(c,x-.045,-.21,.09,.42,wood);hardware(c,x,-.053);hardware(c,x,.113);}grains(c,r,38,-.49,-.100,.93,.28,wood[2]);}
 if(i===3){shadow(c,0,0,.55,.18);for(let k=0;k<6;k++)for(let j=0;j<2;j++)box(c,-.56+k*.185,-.14+j*.14,.18,.132,[stone[0],k%2?'#777567':stone[1],stone[2]]);grains(c,r,35,-.54,-.116,1.05,.24,stone[2]);}
 if(i===4){for(const y of [-.10,.10])line(c,[[-.56,y],[.56,y]],metal[0],.052);for(let j=0;j<11;j++){const x=-.53+j*.105;box(c,x-.012,-.145,.024,.29,metal);}for(const x of [-.55,.55])box(c,x-.035,-.17,.070,.34,metal);}
});
})();
