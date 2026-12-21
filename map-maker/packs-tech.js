'use strict';
(()=>{
const {register}=window.WaymarkSuites;
const alloy=['#253239','#526975','#a9bbc2'], glass=['#175460','#65bbbf','#c8efe2'], brass=['#4b3826','#bd9b61','#ead09b'], iron=['#352c28','#736158','#b7a08b'], wood=['#49362b','#8e674a','#c49a72'];
function shape(c,points,p){
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
 c.fillStyle=p[1];c.fill();c.lineWidth=.018;c.strokeStyle=p[0];c.stroke();
 line(c,points.slice(0,2),p[2],.013);
}
function line(c,points,color,width=.015){
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.lineWidth=width;c.strokeStyle=color;c.lineCap='round';c.lineJoin='round';c.stroke();
}
function oval(c,x,y,w,h,p){
 c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=p[1];c.fill();c.strokeStyle=p[0];c.lineWidth=.018;c.stroke();
 c.beginPath();c.ellipse(x,y,w*.89,h*.86,0,3.35,5.2);c.strokeStyle=p[2];c.lineWidth=.01;c.stroke();
}
function tray(c,w,h,p){
 oval(c,.031,.062,w,h,['#281f2029','#281f2044','#281f2029']);
 shape(c,[[-w,-h*.72],[-w*.82,-h],[w*.82,-h],[w,-h*.72],[w,h*.71],[w*.82,h],[-w*.82,h],[-w,h*.71]],p);
 for(const x of [-w*.81,w*.81])for(const y of [-h*.67,h*.67])oval(c,x,y,.017,.017,p);
}
function wear(c,r,w,h,p){
 for(let i=0;i<20;i++){const x=(r()-.5)*w,y=(r()-.5)*h;c.globalAlpha=.12+r()*.18;line(c,[[x,y],[x+.03+r()*.03,y-.018]],i%2?p[0]:p[2],.009);}
 c.globalAlpha=1;
}
register('future-tech','lab',1,(c,i,r)=>{
 if(i===0){
  tray(c,.33,.45,alloy);oval(c,0,-.05,.24,.32,glass);
  line(c,[[-.13,-.26],[-.18,-.08],[-.16,.09]],glass[2],.022);
  shape(c,[[-.14,.19],[.14,.19],[.16,.32],[-.16,.32]],alloy);
  for(const x of [-.075,0,.075])oval(c,x,.26,.02,.015,glass);
 }else{
  tray(c,.47,.31,alloy);
  shape(c,[[-.34,-.21],[.32,-.21],[.31,.02],[-.34,.02]],glass);
  for(let y=-.17;y<.02;y+=.05)line(c,[[-.27,y],[.09,y],[.19,y-.025]],glass[2],.011);
  for(let x=-.29;x<.34;x+=.072)oval(c,x,.13,.022,.02,x>.18?glass:alloy);
 }
 wear(c,r,.55,.34,alloy);
});
register('future-tech','infrastructure',1,(c,i,r)=>{
 if(i===0){
  tray(c,.43,.37,alloy);oval(c,0,0,.28,.25,glass);oval(c,0,0,.21,.18,alloy);
  for(let k=0;k<4;k++){const a=k*Math.PI/2;line(c,[[Math.cos(a)*.16,Math.sin(a)*.14],[Math.cos(a)*.26,Math.sin(a)*.23]],glass[2],.021);}
 }else{
  tray(c,.39,.38,alloy);
  for(const y of [-.23,-.07,.09,.25]){
   line(c,[[-.27,y],[.26,y]],alloy[2],.044);
   line(c,[[-.24,y+.043],[.18,y+.043]],alloy[0],.012);
   oval(c,.27,y,.024,.016,glass);
  }
 }
 wear(c,r,.56,.48,alloy);
});
register('artificer','workshop',1,(c,i,r)=>{
 if(i===0){
  tray(c,.48,.30,wood);
  for(const y of [-.1,.1])line(c,[[-.43,y],[.43,y]],wood[0],.01);
  shape(c,[[-.27,-.22],[-.04,-.22],[-.04,.01],[-.27,.01]],brass);
  for(const y of [-.17,-.13,-.09])line(c,[[-.22,y],[-.105,y]],iron[0],.01);
  oval(c,.15,.03,.12,.085,iron);oval(c,.15,.03,.053,.036,brass);
  line(c,[[.04,.16],[.34,.16],[.36,.09]],brass[2],.03);
 }else{
  tray(c,.37,.35,iron);oval(c,0,-.04,.25,.22,brass);oval(c,0,-.04,.12,.10,iron);
  for(const x of [-.14,.14])line(c,[[x,-.05],[x,.24]],brass[2],.03);
  shape(c,[[-.22,.20],[.22,.20],[.15,.28],[-.15,.28]],iron);
 }
 wear(c,r,.59,.38,wood);
});
register('artificer','power',1,(c,i,r)=>{
 if(i===0){
  tray(c,.41,.31,iron);oval(c,-.08,0,.23,.22,brass);oval(c,-.08,0,.17,.16,iron);
  for(let j=0;j<8;j++){const a=j*Math.PI/4;line(c,[[-.08+Math.cos(a)*.15,Math.sin(a)*.15],[-.08+Math.cos(a)*.22,Math.sin(a)*.20]],brass[2],.026);}
  oval(c,.25,.05,.065,.064,brass);line(c,[[.25,.05],[.28,.013]],iron[0]);
 }else{
  tray(c,.32,.42,iron);oval(c,0,-.025,.22,.30,brass);
  for(const y of [-.15,.02,.16])line(c,[[-.18,y],[-.09,y+.035],[.1,y+.035],[.18,y]],iron[0],.022);
  line(c,[[.11,-.23],[.23,-.25],[.24,-.34]],brass[2],.045);oval(c,0,.28,.06,.058,iron);
 }
 wear(c,r,.44,.37,brass);
});
})();
