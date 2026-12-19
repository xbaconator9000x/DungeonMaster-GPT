/* Waymark: Dungeons and Traps. Original overhead canvas art. */
(function () {
 'use strict';
 const {register}=window.WaymarkSuites;
 const PI=Math.PI,S='#22232a',K='#35373a',G='#696c68',H='#a7a696',B='#958a70',C='#524638',W='#89674b',M='#728285',I='#b6c8be';
 function path(c,p,close=true){c.beginPath();for(let i=0;i<p.length;i++) i?c.lineTo(...p[i]):c.moveTo(...p[i]);if(close)c.closePath();}
 function poly(c,p,f,s=S,w=.018){path(c,p);if(f){c.fillStyle=f;c.fill();}if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke();}}
 function line(c,p,s,w=.018){path(c,p,false);c.strokeStyle=s;c.lineWidth=w;c.stroke();}
 function arc(c,x,y,r,a,b,s,w=.02){c.beginPath();c.arc(x,y,r,a,b);c.strokeStyle=s;c.lineWidth=w;c.stroke();}
 function circ(c,x,y,r,f,s=S,w=.018){c.beginPath();c.arc(x,y,r,0,2*PI);if(f){c.fillStyle=f;c.fill();}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke();}}
 function ell(c,x,y,a,b,f,s=S,w=.018){c.beginPath();c.ellipse(x,y,a,b,0,0,2*PI);if(f){c.fillStyle=f;c.fill();}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke();}}
 function cham(x,y,w,h,k=.03){return[[x+k,y],[x+w-k,y],[x+w,y+k],[x+w,y+h-k],[x+w-k,y+h],[x+k,y+h],[x,y+h-k],[x,y+k]];}
 function shadow(c,p){c.save();c.translate(.034,.046);poly(c,p,'#21191c70',null);c.restore();}
 function granular(c,r,num=0,dark='#242827',light='#c4be9e',extent=.5){c.save();for(let i=0;i<num;i++){c.fillStyle=r()<.5?dark:light;c.globalAlpha=r()*.3+.08;const x=(r()*2-1)*extent,y=(r()*2-1)*extent;c.fillRect(x,y,.01+r()*.05,.007+r()*.017);}c.restore();}
 function mat(c,r,p,base,lit=H,murk=K,n=88,edge=S){shadow(c,p);poly(c,p,base,edge);c.save();path(c,p);c.clip();granular(c,r,n,murk,lit,.6);c.restore();line(c,p.slice(0,2),lit,.016);line(c,p.slice(-2),murk,.015);}
 function metal(c,r,p,b=M){mat(c,r,p,b,I,'#3d5053',64);}
 function wood(c,r,x,y,w,h,t=W){
  const p=cham(x,y,w,h);mat(c,r,p,t,'#b79160',C,50);
  const n=Math.max(2,Math.ceil(w*8));for(let j=1;j<n;j++){const a=x+w*j/n;line(c,[[a,y+.02],[a,y+h-.02]],'#493b32',.014);line(c,[[a+.012,y+.035],[a+.012,y+h-.035]],'#b08b5d',.009);}
  c.save();path(c,p);c.clip();for(let i=0;i<24;i++){const a=x+r()*w,b=y+r()*h;line(c,[[a,b],[a+(r()-.5)*.015,b+.03+r()*.07]],i%2?'#75553e':'#a98357',.008);}c.restore();
 }
 function stud(c,x,y,r=.019){circ(c,x,y,r,'#383c40','#b1b5a8',.008);}
 function brick(c,r,x,y,w,h,rough=false){
  const b=rough?['#66645e','#777068','#867b6d','#5a5852']:['#777873','#84847b','#6c706e','#76776a'];
  const p=rough?[[x+.02,y],[x+w-.025,y+.013],[x+w,y+h-.025],[x+w-.03,y+h],[x+.015,y+h],[x,y+.025]]:cham(x,y,w,h,.015);
  mat(c,r,p,b[Math.floor(r()*b.length)],rough?'#a89b81':'#adb0a0',K,28);
 }
 const gems=['#b6d8db','#c9a776','#a38bce','#b3c5a1'];
 function glow(c,x,y,r,col){const grad=c.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,col);grad.addColorStop(1,col.slice(0,7)+'00');circ(c,x,y,r,grad,null);}
 function ring(c,x,y,r,fill){circ(c,x,y,r,fill,S);arc(c,x,y,r-.025,PI*.95,PI*1.54,H,.015);}
 function bolt(c,x,y,col='#c4c7af'){circ(c,x,y,.025,col,S,.01);line(c,[[x-.012,y],[x+.012,y]],K,.008);}
 function rock(c,r,x,y,s=.18,b=G){
  c.save();c.translate(x,y);c.scale(s,s);
  const p=[[-.45,-.14],[-.21,-.44],[.28,-.36],[.47,-.12],[.32,.38],[-.14,.45],[-.47,.18]];
  mat(c,r,p,b,H,K,70);poly(c,[[.06,-.34],[.28,-.36],[.47,-.12],[.32,.38],[.09,.2]],'#50514c',null);line(c,[[-.43,-.12],[-.16,-.31],[.07,-.19]],H,.025);granular(c,r,42,S,H,.32);c.restore();
 }
 function flame(c,x,y,b=false,s=1){c.save();c.translate(x,y);c.scale(s,s);glow(c,0,0,.37,b?'#7baafa75':'#f9ae4c70');poly(c,[[0,-.24],[.035,-.154],[.119,-.066],[.103,.069],[.036,.129],[-.084,.107],[-.13,.043],[-.08,-.092],[-.053,-.04]],b?'#768ee4':'#ce612b',null);
 poly(c,[[.007,-.14],[.071,.014],[.049,.079],[-.053,.083],[-.076,.023],[-.025,.005]],b?'#a9e6f7':'#ffb355',null);
 poly(c,[[.01,-.065],[.047,.047],[-.004,.08],[-.034,.05]],b?'#e9fcfa':'#fff0a4',null);c.restore();}
 register('dungeon','wall',.67,(c,i,r)=>{
  if(i===5){for(let j=0;j<12;j++)rock(c,r,(r()-.5)*.85,(r()-.5)*.35,.13+r()*.18,j%3===0?'#84766b':G);for(let j=0;j<3;j++)brick(c,r,-.49+j*.13,-.1,.12,.18,true);return;}
  // Corners share the same section thickness and clean modular endpoints.
  if(i===2||i===3){c.save();if(i===3)c.scale(1,-1);poly(c,[[-.5,-.13],[.13,-.13],[.13,.5],[-.13,.5],[-.13,.13],[-.5,.13]],K);for(let j=0;j<2;j++)brick(c,r,-.5+j*.185,-.126,.181,.252,i===3);brick(c,r,-.126,-.126,.252,.252,i===3);for(let j=0;j<2;j++)brick(c,r,-.126,.127+j*.185,.252,.18,i===3);c.restore();return;}
  poly(c,[[-.5,-.14],[.5,-.14],[.5,.14],[-.5,.14]],K);
  for(let j=0;j<5;j++)brick(c,r,-.5+j*.2,-.125+(i===1?r()*.023:0),.198,.25,i===1);
  if(i===4){const p=[[-.11,-.122],[-.03,-.033],[-.04,.011],[.068,.023],[.12,.122]];line(c,p,'#221f24',.031);line(c,p.map(([x,y])=>[x-.014,y+.022]),'#a2a194',.009);line(c,[[-.04,.011],[-.158,.076],[-.2,.11]],K,.018);}
 });
 register('dungeon','door',.58,(c,i,r)=>{
  if(i===0){wood(c,r,-.36,-.35,.72,.7);poly(c,cham(-.34,-.33,.68,.66),null,'#453a32',.04);for(let j=0;j<2;j++)metal(c,r,cham(-.32,-.2+.34*j,.64,.065), '#555d5d');ell(c,.19,.04,.075,.104,null,'#cbb895',.032);return;}
  if(i===2){const p=cham(-.46,-.152,.92,.304,.06);mat(c,r,p,'#8e8a79');mat(c,r,cham(-.35,-.09,.7,.18,.045),'#67675e');line(c,[[-.25,0],[-.1,0],[0,.06],[.11,0],[.23,0]],'#c0b397',.02);return;}
  if(i===1){metal(c,r,cham(-.48,-.14,.96,.28,.035),'#474c4d');poly(c,cham(-.444,-.094,.888,.188),S,null);for(let j=0;j<8;j++){const x=-.391+j*.111;line(c,[[x,-.101],[x,.107]],M,.035);line(c,[[x-.012,-.11],[x-.012,.075]],I,.011);}line(c,[[-.44,0],[.44,0]],'#9ba8a6',.023);return;}
  wood(c,r,-.49,-.15,.477,.3,'#694c3e');wood(c,r,.012,-.15,.478,.3,'#694c3e');
  for(const x of [-.44,-.19,.12,.37]){metal(c,r,cham(x,-.143,.066,.28),'#545c60');for(const y of [-.09,.09])stud(c,x+.032,y);}
  circ(c,-.054,0,.032,null,'#d4b286',.017);circ(c,.054,0,.032,null,'#d4b286',.017);
 });
 register('dungeon','stairs',.68,(c,i,r)=>{
  if(i===3){shadow(c,cham(-.21,-.48,.42,.96));wood(c,r,-.24,-.47,.083,.94);wood(c,r,.165,-.47,.083,.94);for(let j=0;j<7;j++)wood(c,r,-.195,-.43+j*.132,.4,.049);return;}
  mat(c,r,cham(-.43,-.43,.86,.86,.055),'#505154',H,S,95);
  if(i===2){poly(c,[[.42,-.4],[.42,.05],[.02,.05],[.02,.4],[-.4,.4],[-.4,-.4]],'#26272d');for(let j=0;j<5;j++){const y=.305-j*.142;brick(c,r,-.36,y,.34,.132);}for(let j=0;j<3;j++)brick(c,r,-.005+j*.132,-.36,.129,.39);line(c,[[-.36,-.32],[-.18,-.27],[-.08,-.37]],H,.017);return;}
  for(let j=0;j<7;j++){const y=-.38+j*.11,t=i===0?j:6-j;const shade=['#414248','#4b4e52','#585b5b','#666964','#71756d','#808077','#909385'][t];
   mat(c,r,cham(-.34,y,.68,.107,.015),shade,t<3?'#77766e':'#aaac99',S,52);}
  metal(c,r,cham(-.397,-.397,.039,.783),'#616661');metal(c,r,cham(.357,-.397,.039,.783),'#616661');
 });
 register('dungeon','cell',.62,(c,i,r)=>{
  if(i<2){const bars=(sx,ex,y)=>{metal(c,r,cham(sx,y-.104,ex-sx,.208),'#424748');for(let j=0;j<=Math.round((ex-sx)/.105);j++){const x=Math.min(ex-.025,sx+.029+j*.105);line(c,[[x,y-.07],[x,y+.078]],M,.028);line(c,[[x-.005,y-.065],[x-.005,y+.068]],I,.008);}line(c,[[sx,y],[ex,y]],'#a2aaa3',.018);};bars(-.488,.488,i===0?0:-.29);if(i===1){c.save();c.rotate(PI/2);bars(-.29,.49,.385);c.restore();}return;}
  if(i===2){wood(c,r,-.43,-.24,.86,.48,'#654a35');for(const x of [-.23,0,.23])circ(c,x,0,x===0?.11:.069,S,'#ac8a5c',.024);for(const x of [-.39,.39])metal(c,r,cham(x-.03,-.234,.06,.468),'#4a5150');return;}
  for(let j=0;j<2;j++){c.save();c.translate(j?.2:-.22,j?-.09:.12);circ(c,0,0,.104,null,'#3e4849',.056);arc(c,0,0,.109,PI*.92,PI*1.69,I,.021);for(let k=0;k<3;k++)ell(c,.078+k*.063,-.072-k*.041,.051,.032,null,k%2?'#7a8988':'#595f61',.025);c.restore();}
 });
 register('dungeon','altar',.62,(c,i,r)=>{
  if(i===2){ring(c,0,0,.3,'#7a664b');circ(c,0,0,.227,'#2d292b',B,.02);for(let j=0;j<14;j++){const a=r()*2*PI,d=r()*.2;circ(c,Math.cos(a)*d,Math.sin(a)*d,.012+r()*.025,j%2?'#bca47a':'#655640',null);}return;}
  const p=i===0?[[-.25,-.41],[.25,-.41],[.35,-.25],[.27,.39],[-.27,.39],[-.35,-.25]]:cham(-.4,-.32,.8,.64,.061);
  mat(c,r,p,i===1?'#73727f':'#7d7b6c');if(i===0){poly(c,[[-.17,-.34],[.18,-.34],[.26,-.24],[.21,.31],[-.21,.31],[-.26,-.23]],'#696557',H,.012);circ(c,0,-.186,.1,'#948974',K);poly(c,[[-.12,-.082],[.115,-.082],[.15,.24],[-.15,.24]],'#948974',K);line(c,[[-.08,-.028],[.064,.105],[.111,.11]],C,.027);line(c,[[.084,-.028],[-.047,.104],[-.115,.11]],C,.027);}
  if(i===1){circ(c,0,0,.186,null,'#b8a783',.025);poly(c,[[0,-.14],[.124,.082],[-.124,.082]],null,'#b8a783',.02);for(const x of [-.296,.296]){ring(c,x,-.192,.055,'#953b36');circ(c,x,-.193,.018,'#e3c878',null);}}
  if(i===3){poly(c,cham(-.322,-.256,.644,.512),null,'#aaa693',.011);line(c,[[-.11,-.19],[.11,-.19]],'#464941',.031);for(let j=0;j<4;j++)line(c,[[-.23,.01+j*.047],[.13+r()*.06,.01+j*.047]],'#474b45',.015);}
 });
 register('dungeon','light',.48,(c,i,r)=>{
  if(i===0){metal(c,r,cham(-.14,-.13,.28,.26),'#505056');wood(c,r,-.039,-.18,.078,.49,'#70503c');flame(c,0,-.13,false,.8);return;}
  for(let j=0;j<3;j++){const a=j*PI*2/3,cx=Math.cos(a)*.263,cy=Math.sin(a)*.263;ell(c,cx,cy,.067,.051,'#666665',K);}
  ring(c,0,0,.265,'#635c53');circ(c,0,0,.202,'#2c292c','#a29676');
  for(let j=0;j<10;j++)rock(c,r,(r()-.5)*.29,(r()-.5)*.26,.1,j%2?'#494247':'#66534e');
  if(i!==2)flame(c,0,0,i===3,.94);
 });
 register('dungeon','debris',.56,(c,i,r)=>{
  if(i===0){for(let j=0;j<15;j++)rock(c,r,(r()-.5)*.75,(r()-.5)*.68,.09+r()*.26,j%5?'#716a62':'#9b7461');return;}
  if(i===1){for(let j=0;j<8;j++){const a=r()*2*PI,l=.1+r()*.23,x=(r()-.5)*.65,y=(r()-.5)*.52,dx=Math.cos(a)*l,dy=Math.sin(a)*l;line(c,[[x+.018,y+.02],[x+dx+.018,y+dy+.02]],K,.055);line(c,[[x,y],[x+dx,y+dy]],'#b5ad94',.035);circ(c,x,y,.026,'#b5ad94',null);circ(c,x+dx,y+dy,.024,'#ac9a83',null);}
   ell(c,-.096,-.096,.133,.109,'#cabfa6',K);poly(c,cham(-.167,-.057,.14,.087),'#b8a890',K);for(const x of [-.151,-.064])circ(c,x,-.09,.027,'#4e4744',null);return;}
  if(i===2){for(let j=0;j<7;j++){let a=j*PI*.28;const x=Math.cos(a)*.197,y=Math.sin(a)*.156; c.save();c.translate(x,y);c.rotate(a);wood(c,r,-.064,-.084,.128,.214);c.restore();}arc(c,.028,.02,.231,-.2,PI*1.2,M,.035);return;}
  const a=[-.38,-.32];for(let j=0;j<8;j++){const t=j*PI*.5/7;line(c,[a,[a[0]+Math.cos(t)*.78,a[1]+Math.sin(t)*.78]],'#c6c9baab',.015);}for(let z=.13;z<.69;z+=.105){const p=[];for(let j=0;j<8;j++){let t=j*PI*.5/7;p.push([a[0]+Math.cos(t)*z,a[1]+Math.sin(t)*z]);}line(c,p,'#d2d2c7a0',.012);}
 });
 register('traps','plate',.59,(c,i,r)=>{
  if(i===0||i===2){brick(c,r,-.33,-.32,.66,.64,i===2);const p=cham(-.255,-.252,.51,.504,.051);mat(c,r,p,i===0?'#8d887f':'#797a6f');if(i===0){poly(c,[[-.111,.03],[0,-.081],[.111,.03],[0,.133]],null,'#b3ad98',.02);for(const x of [-.205,.205])for(const y of [-.202,.199])stud(c,x,y,.016);}else{line(c,[[-.18,-.12],[.08,-.092],[.198,-.19]],'#66665a',.013);line(c,[[-.218,.132],[.02,.19],[.135,.15]],'#888977',.01);}return;}
  metal(c,r,cham(-.40,-.34,.8,.68,.058),'#454c53');const up=i===1;
  metal(c,r,cham(-.325,(up?-.298:-.227),.65,.494,.049),up?'#818e8c':'#576260');const y=up?-.05:.015;
  for(const dx of [-.2,-.1,0,.1,.2])line(c,[[dx,y-.135],[dx-.025,y+.07]],up?'#bac4b3':'#7f9185',.012);
  for(const x of [-.358,.358]) for(const y of [-.27,.255])bolt(c,x,y,up?'#c0b7a0':'#bc6750');
 });
 register('traps','pit',.65,(c,i,r)=>{
  if(i===2){wood(c,r,-.383,-.37,.766,.74,'#676348');for(let j=0;j<26;j++){const a=r()*2*PI,d=Math.sqrt(r())*.42;let x=Math.cos(a)*d,y=Math.sin(a)*d;poly(c,[[x,y],[x+.045,y-.027],[x+.064,y],[x+.013,y+.024]],j%4?'#898463':'#62654d',null);}line(c,[[-.33,-.31],[.27,-.31],[.34,.25]],'#99927a',.012);return;}
  const sq=i!==1,d=i===3?.39:.37;
  if(sq){mat(c,r,cham(-d,-d,2*d,2*d,.07),'#817a70');mat(c,r,cham(-d+.075,-d+.073,2*d-.15,2*d-.146,.04),'#514c4c');poly(c,cham(-d+.13,-d+.12,2*d-.26,2*d-.23,.022),'#1e1c24',null);for(let j=0;j<7;j++)line(c,[[-.31+j*.102,-.32],[-.275+j*.092,-.257]],'#494645',.013);}
  else{ring(c,0,0,.391,'#847e72');ring(c,0,0,.326,'#545156');circ(c,0,0,.262,'#1e1c24',null);for(let j=0;j<12;j++)arc(c,0,0,.35,j*PI/6+.015,j*PI/6+.275,'#9a9384',.017);}
  if(i===3){for(let j=0;j<3;j++)for(let k=0;k<3;k++){const x=-.17+.17*j,y=-.11+.175*k;poly(c,[[x-.046,y+.043],[x+.044,y+.043],[x+.006,y-.095]],'#8e9996',S,.01);line(c,[[x-.025,y+.032],[x+.005,y-.068]],'#ced2b8',.013);}}
 });
 function rope(c,pts,w=.055){line(c,pts,'#433428',w+.019);line(c,pts,'#b59a69',w);line(c,pts.map(([x,y])=>[x-.011,y-.011]),'#d0b17f',.012);}
 register('traps','snare',.56,(c,i,r)=>{
  if(i===0){const pts=[];for(let j=0;j<=38;j++){const a=j*2*PI/38;pts.push([-.039+.273*Math.cos(a),.045+.209*Math.sin(a)]);}rope(c,pts);rope(c,[[.228,.05],[.302,.02],[.277,-.118],[.11,-.218],[-.13,-.27]]);circ(c,.233,.051,.051,'#ae905d',C);return;}
  if(i===1){const p=[[-.4,-.21],[.23,-.345],[.4,.249],[-.27,.36]];poly(c,p,'#a28c6335',C);c.save();path(c,p);c.clip();for(let j=-5;j<6;j++){rope(c,[[-.52,.103*j],[.52,.103*j-.215]],.023);rope(c,[[.076*j-.08,-.47],[.076*j+.18,.46]],.023);}c.restore();poly(c,p,null,'#c8b289',.044);for(const [x,y] of p)circ(c,x,y,.031,'#957b54',C);return;}
  if(i===2){metal(c,r,cham(-.24,-.212,.48,.424),'#4a5152');circ(c,0,0,.142,'#77817e',I);for(const sign of [-1,1]){arc(c,0,0,.3,sign>0?PI*.03:PI*1.03,sign>0?PI*.97:PI*1.97,'#7f8b8b',.064);for(let j=1;j<=6;j++){const a=PI*(j/7+(sign<0?1:0)),x=Math.cos(a)*.28,y=Math.sin(a)*.28;poly(c,[[x-.03,y],[x*.73,y*.73],[x+.028,y+.01]],'#bdc6ba',K,.009);}}for(const x of [-.316,.316])bolt(c,x,0);return;}
  line(c,[[-.434,.216],[.444,-.22]],'#d6cba1b8',.015);for(const [x,y] of [[-.38,.186],[.38,-.186]]){metal(c,r,cham(x-.065,y-.075,.13,.15),'#656a64');ring(c,x,y,.046,'#323731');}
 });
 register('traps','launch',.56,(c,i,r)=>{
  if(i===0){brick(c,r,-.465,-.158,.93,.316,true);for(let j=0;j<4;j++){const x=-.3+j*.2;ell(c,x,0,.064,.078,S,'#b3a68b',.011);poly(c,[[x-.021,-.033],[x+.021,-.033],[x,.07]],'#c4c1a7',null);}return;}
  if(i===1){metal(c,r,cham(-.38,-.36,.76,.72),'#4c5559');for(let j=0;j<3;j++)for(let k=0;k<3;k++){const x=-.224+j*.224,y=-.174+k*.217;circ(c,x,y,.079,'#30343a',M,.012);poly(c,[[x-.043,y+.032],[x+.049,y+.033],[x+.012,y-.123]],'#8e9d9a',S,.01);line(c,[[x-.039,y+.023],[x+.009,y-.105]],I,.015);}return;}
  if(i===2){ring(c,0,0,.165,'#586467');for(let j=0;j<4;j++){c.save();c.rotate(j*PI/2);metal(c,r,[[.09,-.029],[.31,-.156],[.442,-.121],[.406,-.013],[.279,.143],[.093,.085]],'#879697');c.restore();}bolt(c,0,0);return;}
  rock(c,r,0,0,.89,'#78766d');line(c,[[-.39,.281],[-.47,.41]],'#9291838f',.033);line(c,[[.224,.367],[.221,.481]],'#9291838f',.027);for(let j=0;j<5;j++)rock(c,r,-.34+r()*.67,.32+r()*.12,.085,'#80776c');
 });
 register('traps','magic',.56,(c,i,r)=>{
  const col=gems[i],d=i===3?.42:.34;glow(c,0,0,.49,col+'58');
  if(i===2){metal(c,r,cham(-.26,-.24,.52,.48,.075),'#67636d');poly(c,[[0,-.277],[.12,-.04],[.05,.195],[-.103,.088],[-.125,-.08]],'#9082ba','#d1bdf2');line(c,[[0,-.268],[-.023,-.023],[.05,.187]],'#d9cff6',.02);for(let j=0;j<5;j++){const a=j*1.256;circ(c,Math.cos(a)*.305,Math.sin(a)*.305,.023,col,null);}return;}
  if(i!==0){circ(c,0,0,d,null,col,.024);circ(c,0,0,d-.06,null,col+'a5',.013);}
  if(i===0){poly(c,[[0,-.34],[.25,0],[0,.34],[-.25,0]],null,col,.033);line(c,[[-.29,-.09],[.18,-.09],[.04,.04],[.29,.07]],col,.023);circ(c,0,0,.043,'#eff8e5',null);return;}
  if(i===1){poly(c,Array.from({length:6},(_,j)=>[Math.cos(j*2*PI/6)*.21,Math.sin(j*2*PI/6)*.21]),null,col,.022);for(let j=0;j<6;j++){const a=j*PI/3;c.save();c.rotate(a);line(c,[[.27,-.047],[.3,0],[.268,.046]],col,.015);c.restore();}return;}
  for(let j=0;j<7;j++){c.save();c.rotate(j*2*PI/7);line(c,[[.04,0],[.139,.061],[.239,-.035],[.36,0]],col,.024);c.restore();}circ(c,0,0,.055,'#edf2cf',null);
 });
 register('traps','warning',.52,(c,i,r)=>{
  if(i===0){for(let j=0;j<4;j++){const x=-.3+j*.144,b=.17+r()*.12,t=-.21-r()*.091;line(c,[[x,b],[x+.082,.053],[x+.194,t+.07],[x+.251,t]],'#30292b',.022);line(c,[[x+.018,b],[x+.096,.055],[x+.208,t+.07]],'#b6a48b80',.01);}return;}
  if(i===1){mat(c,r,cham(-.27,-.24,.54,.48,.051),'#665e50');c.save();c.rotate(-.16);mat(c,r,cham(-.219,-.202,.438,.404,.048),'#9a917e');line(c,[[-.18,-.16],[-.129,-.028],[-.015,.05],[.127,.073],[.16,.153]],'#514e43',.02);c.restore();return;}
  if(i===2){for(const [x,y,a] of [[-.178,.086,.39],[.12,-.16,-.34],[.18,.196,1.04]]){c.save();c.translate(x,y);c.rotate(a);line(c,[[-.237,0],[.158,0]],'#8c7855',.028);poly(c,[[.097,-.04],[.21,0],[.098,.041]],'#8e9995',K,.009);poly(c,[[-.15,0],[-.246,.049],[-.205,.01],[-.244,-.041]],'#b2a38a',K,.008);c.restore();}return;}
  const p=[[-.4,.13],[-.246,-.1],[-.208,-.276],[-.058,-.207],[.2,-.24],[.277,-.104],[.394,-.053],[.261,.139],[.142,.15],[-.089,.24],[-.129,.161]];
  poly(c,p,'#64793dbe','#45592d82');c.save();path(c,p);c.clip();granular(c,r,120,'#344727','#afbd6d',.42);c.restore();for(let j=0;j<8;j++){const s=r()*.023+.013;ell(c,(r()-.5)*.82,(r()-.5)*.59,s*1.8,s,'#697d49b8',null);}line(c,[[-.255,.051],[-.14,-.075],[.086,-.113],[.194,-.049]],'#a8b866',.018);
 });
})();
