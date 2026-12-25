// Waymark original overhead art: Town, Market, Boat and Port.
(()=>{
'use strict';
const R=window.WaymarkSuites.register, TAU=2*Math.PI;
const P={ink:'#342b26',wood:'#976945',wood2:'#b78354',wood3:'#68462e',wood4:'#d5a777',iron:'#565b58',steel:'#a5aeaa',rock:'#8a8576',rock2:'#b5ac96',rock3:'#555447',tile:'#a76a53',cream:'#daceaa',cloth:'#ad554c',olive:'#6f8161',blue:'#536e79',silt:'#9b8c65',rope:'#b4a477',fat:'#cfbc8b',water:'#547f7d'};
const rngDefault=()=>.5;
function poly(c,a,f,s=P.ink,w=.025){c.beginPath();for(let i=0;i<a.length;i++)i?c.lineTo(...a[i]):c.moveTo(...a[i]);c.closePath();if(f){c.fillStyle=f;c.fill();}if(s){c.strokeStyle=s;c.lineWidth=w;c.lineJoin='round';c.stroke();}}
function line(c,a,f=P.ink,w=.025){c.beginPath();for(let i=0;i<a.length;i++)i?c.lineTo(...a[i]):c.moveTo(...a[i]);c.strokeStyle=f;c.lineWidth=w;c.lineJoin='round';c.lineCap='round';c.stroke();}
function disk(c,x,y,rx,ry,f,s=P.ink,w=.024){c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);if(f){c.fillStyle=f;c.fill();}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke();}}
function rect(c,x,y,w,h,f,s=P.ink){poly(c,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],f,s);}
function shadow(c,x,y,w,h){disk(c,x+.045,y+.054,w,h,'#271e184c',null);}
function pos(c,x,y,scale,fn,angle=0){c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);fn();c.restore();}
function speck(c,r,x,y,w,h,colour='#ecd8ad',n=42){c.save();c.fillStyle=colour;for(let i=0;i<n;i++){c.globalAlpha=.045+r()*.17;c.fillRect(x+r()*w,y+r()*h,.009+r()*.025,.008+r()*.013);}c.restore();}
function wood(c,x,y,w,h,r,{t=P.wood,vertical=false,n=4}={}){rect(c,x,y,w,h,t);for(let i=1;i<n;i++){const u=i/n;if(vertical)line(c,[[x+w*u,y],[x+w*u,y+h]],P.wood3,.018);else line(c,[[x,y+h*u],[x+w,y+h*u]],P.wood3,.018);}line(c,[[x+.012,y+h-.014],[x+.012,y+.014],[x+w-.02,y+.014]],P.wood4,.018);
 for(let i=0;i<14;i++){let a=r(),b=r(),l=.04+r()*.15;if(vertical)line(c,[[x+w*a,y+h*b],[x+w*a,y+Math.min(.98,b+l)*h]],'#53392565',.008);else line(c,[[x+w*a,y+h*b],[x+Math.min(.98,a+l)*w,y+h*b]],'#53392565',.008);}speck(c,r,x,y,w,h,P.wood4,22);}
function masonry(c,x,y,w,h,r,{t=P.rock,rows=3,n=5}={}){c.save();c.beginPath();c.rect(x,y,w,h);c.clip();rect(c,x,y,w,h,P.rock3,null);for(let j=0;j<rows;j++)for(let i=-1;i<n;i++){const a=x+(i+(j%2)*.5)*w/n,b=y+j*h/rows,d=w/n,e=h/rows;rect(c,a+.012,b+.012,d-.021,e-.020,r()<.3?P.rock2:t,null);line(c,[[a+.019,b+e-.02],[a+.019,b+.021],[a+d-.017,b+.021]],'#ddd1b38a',.011);}speck(c,r,x,y,w,h,'#2f3129',40);c.restore();line(c,[[x,y+h],[x,y],[x+w,y]],P.rock2,.025);line(c,[[x,y+h],[x+w,y+h],[x+w,y]],P.ink,.024);}
function post(c,x,y,d=.08,f=P.wood3){shadow(c,x,y,d*.68,d*.6);rect(c,x-d/2,y-d/2,d,d,f);line(c,[[x-d*.33,y+d*.29],[x-d*.33,y-d*.33],[x+d*.27,y-d*.33]],P.wood4,.020);}
function barrel(c,x,y,s,r,open=false){pos(c,x,y,s,()=>{shadow(c,0,0,.22,.21);disk(c,0,0,.22,.22,P.wood3);disk(c,-.012,-.014,.175,.175,open?'#524135':P.wood2,P.wood4,.027);if(open){for(let i=0;i<3;i++)fish(c,-.08+i*.071,.025*Math.sin(i*2),.22,-.3+i*.42);}else{for(let i=-2;i<3;i++){const x=i*.06,y=Math.sqrt(.169**2-x*x);line(c,[[x,-y],[x,y]],P.wood3,.014);}speck(c,r,-.11,-.11,.22,.22);}line(c,[[-.149,.091],[-.18,.02],[-.169,-.072]],'#e1b888',.016);});}
function crate(c,x,y,s,r,open=false){pos(c,x,y,s,()=>{shadow(c,0,0,.24,.2);wood(c,-.23,-.20,.46,.4,r,{t:open?P.wood3:P.wood2});if(open){rect(c,-.166,-.128,.332,.259,P.ink);for(let i=0;i<4;i++)disk(c,-.106+i*.07,.008,.03,.038,P.fat,P.wood3);}else line(c,[[-.206,.16],[.208,-.16]],P.wood4,.043);for(const xx of [-.199,.19])for(const yy of [-.165,.161])disk(c,xx,yy,.017,.017,P.iron,null);});}
function sack(c,x,y,s,r,a=0){pos(c,x,y,s,()=>{shadow(c,0,0,.18,.20);poly(c,[[-.11,-.22],[.09,-.22],[.08,-.14],[.16,-.02],[.15,.14],[.09,.22],[-.09,.20],[-.16,.12],[-.17,-.015],[-.08,-.14]],P.fat);line(c,[[-.076,-.145],[.087,-.145]],P.wood3,.03);line(c,[[-.1,-.092],[-.126,.045],[-.088,.143]],P.cream,.033);speck(c,r,-.09,-.08,.18,.22,'#6e5840',35);},a);}
function rope(c,a){line(c,a,P.ink,.052);line(c,a,P.rope,.033);for(let i=1;i<a.length;i++){const [x,y]=a[i],p=a[i-1],m=Math.hypot(x-p[0],y-p[1]);for(let d=.035;d<m;d+=.048){const q=d/m,u=p[0]+q*(x-p[0]),v=p[1]+q*(y-p[1]);line(c,[[u-.011,v-.009],[u+.011,v+.009]],P.cream,.009);}}}
function coil(c,x,y,s){const a=[];for(let i=0;i<=124;i++){const t=i*.14,u=(.025+i*.0013)*s;a.push([x+u*Math.cos(t),y+u*.84*Math.sin(t)]);}a.push([x+.24*s,y+.105*s]);rope(c,a);}
function fish(c,x,y,s,a){pos(c,x,y,s,()=>{poly(c,[[-.24,0],[-.14,-.067],[.079,-.066],[.17,-.011],[.24,-.078],[.23,.077],[.17,.015],[.075,.063],[-.146,.062]],'#79a0a4',P.blue,.02);line(c,[[-.175,-.036],[-.052,-.044],[.08,-.033]],'#c9d3c2',.015);disk(c,-.143,-.012,.014,.014,P.ink,null);},a);}
function fruit(c,x,y,f){disk(c,x,y,.039,.037,f,P.wood3,.013);disk(c,x-.012,y-.01,.012,.009,'#e5ca958c',null);line(c,[[x,y-.028],[x+.014,y-.049]],P.olive,.013);}
function tufts(c,r,x,y,n,f=P.olive){for(let i=0;i<n;i++){const a=r()*6.28,d=r()*.115,xx=x+Math.cos(a)*d,yy=y+Math.sin(a)*d;disk(c,xx,yy,.038+r()*.03,.033+r()*.02,i%3?f:'#879566','#3c493359',.014);}}
function tileRoof(c,x,y,w,h,r,kind){const th=kind===2,sl=kind===1;rect(c,x,y,w,h,th?'#ae915a':sl?'#686f70':P.tile);const mid=y+h/2,colA=th?'#d5b477':sl?'#879398':'#cb8a68',colB=th?'#8b693e':sl?'#4e575c':'#784638';
 for(let j=0;j<2;j++){const top=j?mid:y,bottom=j?y+h:mid;c.save();c.beginPath();c.rect(x+.014,top+.013,w-.028,bottom-top-.019);c.clip();if(j)rect(c,x,top,w,bottom-top,colB,null);if(th){for(let i=0;i<95;i++){const a=x+r()*w,b=top+r()*(bottom-top);line(c,[[a,b],[a-.06,b+.075]],r()<.54?colA:'#6f502e',.012);}for(let i=1;i<4;i++)line(c,[[x,top+(bottom-top)*i/4],[x+w,top+(bottom-top)*i/4]],'#87623699',.018);}else{for(let a=top+.02,k=0;a<bottom;a+=.071,k++){line(c,[[x,a],[x+w,a]],colA,.016);for(let b=x+(k%2)*.065;b<x+w;b+=sl?.115:.13){if(sl)line(c,[[b,a],[b+.048,a+.061]],P.ink,.012);else{c.beginPath();c.moveTo(b,a+.002);c.quadraticCurveTo(b+.033,a+.035,b+.006,a+.066);c.strokeStyle=colB;c.lineWidth=.017;c.stroke();}}}speck(c,r,x,top,w,bottom-top,colA,45);}c.restore();}
 line(c,[[x,mid],[x+w,mid]],P.ink,.049);line(c,[[x+.008,mid-.015],[x+w-.005,mid-.015]],colA,.028);
 line(c,[[x,y+h],[x,y],[x+w,y]],colA,.022);line(c,[[x,y+h],[x+w,y+h],[x+w,y]],colB,.034);}
R('town','roof',.92,(c,i,r)=>{if(i===4){const outline=[[-.61,-.48],[.61,-.48],[.61,.04],[-.105,.04],[-.105,.57],[-.61,.57]];c.save();c.translate(.04,.049);poly(c,outline,'#271e184c',null);c.restore();poly(c,outline,P.wood3);tileRoof(c,-.61,-.48,1.22,.52,r,0);pos(c,-.358,.29,1,()=>tileRoof(c,-.28,-.252,.556,.505,r,0),Math.PI/2);line(c,[[-.36,.023],[-.36,-.217],[-.105,.04]],P.wood3,.028);return;}shadow(c,0,0,.66,.43);
 if(i===3){masonry(c,-.62,-.42,1.24,.84,r,{t:'#918e82',rows:5,n:6});masonry(c,-.62,-.42,1.24,.11,r,{n:7,rows:1});masonry(c,-.62,.31,1.24,.11,r,{n:7,rows:1});masonry(c,-.62,-.32,.106,.64,r,{n:1,rows:4});masonry(c,.514,-.32,.106,.64,r,{n:1,rows:4});rect(c,.29,-.27,.12,.13,P.rock3);return;}
 tileRoof(c,-.63,-.39,1.26,.78,r,i);if(i===0||i===2){masonry(c,.31,-.24,.126,.16,r,{t:'#9b6f53',n:2,rows:2});rect(c,.341,-.212,.066,.065,P.ink);}});
function wallSeg(c,x,y,w,h,t,r){if(t===2)masonry(c,x,y,w,h,r,{rows:2,n:5});else if(t===1){rect(c,x,y,w,h,'#c7b89b');line(c,[[x+.03,y+h-.026],[x+w-.02,y+h-.026]],'#88765b',.044);speck(c,r,x,y,w,h,'#8e7e64',35);post(c,x+.04,y+h/2,.074);post(c,x+w-.05,y+h/2,.074);}else{wood(c,x,y,w,h,r,{vertical:true,n:10});line(c,[[x,y+h*.72],[x+w,y+h*.72]],P.wood3,.04);}}
R('town','wall',.68,(c,i,r)=>{const t=[0,1,2,0,2,1][i];if(i===3||i===4){wallSeg(c,-.13,-.5,.26,.64,t,r);wallSeg(c,-.13,-.13,.63,.26,t,r);return;}wallSeg(c,-.5,-.115,1,.23,t,r);if(i===5){rect(c,-.215,-.145,.43,.29,P.wood3);rect(c,-.185,-.112,.37,.222,'#415b60');for(const x of [-.186,.073])wood(c,x,-.117,.11,.23,r,{n:4});line(c,[[-.005,-.113],[-.005,.114]],P.cream,.027);}});
function door(c,i,r){const w=i===1?.97:i===0?.60:.86,h=.22;let y=-h/2;shadow(c,0,0,w*.53,.17);post(c,-w/2+.03,0,.12);post(c,w/2-.03,0,.12);
 if(i===3){for(let x=-w/2+.095;x<w/2-.06;x+=.109)line(c,[[x,-.105],[x,.107]],P.steel,.029);for(const z of [-.083,.073])line(c,[[-w/2,z],[w/2,z]],P.iron,.047);return;}
 wood(c,-w/2+.06,y,w-.12,h,r,{vertical:true,t:i===2?'#9c9874':P.wood2,n:i===1?8:5});
 if(i===2)line(c,[[-.35,.067],[.34,-.067]],P.cream,.037);
 if(i===1)line(c,[[0,-.11],[0,.11]],P.ink,.025);
 for(const x of i===1?[-.049,.049]:[w/2-.14])disk(c,x,.025,.022,.027,'#c8aa6b',P.ink,.014);}
R('town','door',.63,door);
function bench(c,x,y,s,r){pos(c,x,y,s,()=>{shadow(c,0,0,.42,.15);wood(c,-.39,-.13,.78,.25,r);line(c,[[-.39,-.13],[.39,-.13]],P.wood4,.035);for(const x of [-.28,.28])post(c,x,.137,.086);});}
function sign(c,x,y,s,r,board=false){pos(c,x,y,s,()=>{shadow(c,0,.018,.30,.18);post(c,0,.03,.105);wood(c,-.30,-.14,.60,.25,r,{n:board?4:2});if(board){for(let i=0;i<3;i++){const xx=-.23+i*.154,yy=-.108+i*.022;rect(c,xx,yy,.145,.147,[P.cream,'#c0ba96','#e4c997'][i],null);line(c,[[xx+.025,yy+.036],[xx+.106,yy+.036]],P.wood3,.008);}}else{poly(c,[[.15,-.145],[.352,-.02],[.15,.109]],P.wood2);line(c,[[-.17,-.012],[.207,-.012]],P.cream,.018);}});}
function lamp(c,x,y,s){pos(c,x,y,s,()=>{shadow(c,.05,.06,.17,.17);disk(c,0,0,.24,.24,'#dcc26a26',null);disk(c,0,0,.155,.155,P.iron);poly(c,[[0,-.109],[.094,0],[0,.094],[-.097,0]],'#e3be6c');line(c,[[-.108,0],[.105,0]],P.ink,.017);line(c,[[0,-.106],[0,.107]],P.ink,.017);disk(c,-.023,-.03,.019,.019,'#fff1b0',null);});}
R('town','street',.6,(c,i,r)=>{if(i===0)lamp(c,0,0,1.15);if(i===1)bench(c,0,0,1,r);if(i===2)sign(c,0,0,1.24,r,true);if(i===3){sign(c,0,-.034,1,r);pos(c,0,0,1,()=>sign(c,.04,-.06,.67,r),Math.PI/2);}});
function basin(c,x,y,rx,ry){shadow(c,x,y,rx*1.08,ry*1.04);disk(c,x,y,rx,ry,P.rock);for(let j=0;j<12;j++){const a=j*TAU/12;line(c,[[x+rx*.84*Math.cos(a),y+ry*.84*Math.sin(a)],[x+rx*Math.cos(a),y+ry*Math.sin(a)]],P.rock3,.015);}disk(c,x-.015,y-.014,rx*.81,ry*.81,'#406463',P.ink,.031);disk(c,x-.035,y-.033,rx*.61,ry*.58,null,'#a0b2a489',.016);}
R('town','water',.63,(c,i,r)=>{
 if(i===3){shadow(c,0,0,.42,.22);wood(c,-.41,-.20,.82,.40,r);rect(c,-.349,-.135,.695,.267,'#4b7778');line(c,[[-.307,-.077],[.274,-.077]],'#8eb5ad',.025);for(const x of [-.29,.29])post(c,x,.223,.09);return;}
 basin(c,0,0,i===2?.40:.32,i===2?.36:.30);if(i===1){for(const x of [-.34,.34])post(c,x,0,.12);tileRoof(c,-.4,-.164,.8,.32,r,0);}else if(i===2){disk(c,0,0,.16,.16,P.rock2);disk(c,-.021,-.026,.079,.079,P.water);for(let k=0;k<4;k++){const a=k*TAU/4;const p=[Math.cos(a)*.2,Math.sin(a)*.2];line(c,[[0,0],p],'#b0d2c4',.025);disk(c,...p,.034,.023,null,'#95b6ad',.015);}}});
function log(c,x,y,s,a=0){pos(c,x,y,s,()=>{shadow(c,0,0,.38,.09);rect(c,-.35,-.083,.67,.166,P.wood3);for(let j=0;j<3;j++)line(c,[[-.33,-.052+j*.041],[.307,-.052+j*.041]],j===0?P.wood4:P.wood2,.013);disk(c,.317,0,.052,.084,P.wood4);disk(c,.318,0,.023,.045,null,P.wood3,.011);},a);}
R('town','yard',.66,(c,i,r)=>{if(i===0){for(let k=0;k<5;k++)log(c,(k%2)*.029,-.25+k*.12,.91,(k-2)*.035);return;}if(i===1){post(c,-.45,0);post(c,.45,0);rope(c,[[-.43,0],[-.17,.047],[.16,.047],[.43,0]]);for(let k=0;k<4;k++){const x=-.32+k*.183,y=k===1||k===2?.04:.019;poly(c,[[x-.073,y],[x+.063,y],[x+.074,y+.16],[x-.087,y+.14]],[P.cream,'#b2b8b5','#b77f72','#afb799'][k]);line(c,[[x-.05,y+.14],[x-.04,y+.033]],'#f7ead681',.014);}return;}if(i===2){wood(c,-.41,-.32,.82,.64,r);rect(c,-.374,-.283,.747,.563,'#664a34');for(let row=0;row<3;row++)for(let j=0;j<4;j++)tufts(c,r,-.278+j*.18,-.19+row*.18,5,row===1?'#899458':'#617d50');return;} shadow(c,0,0,.40,.28);wood(c,-.34,-.213,.68,.426,r);tileRoof(c,-.39,-.235,.78,.415,r,2);rect(c,-.123,.183,.246,.079,P.wood3);});
function wheel(c,x,y,len){shadow(c,x,y,len*.7,.066);rect(c,x-len*.61,y-.064,len*1.22,.128,P.wood3);line(c,[[x-len*.5,y-.031],[x+len*.5,y-.031]],P.wood4,.015);for(let j=-2;j<=2;j++)line(c,[[x+j*len*.2,y-.046],[x+j*len*.2,y+.049]],P.iron,.018);}
function cart(c,i,r){const small=i===0,w=small?.50:.77,h=small?.63:1.04;shadow(c,0,0,w*.59,h*.56);
 for(const x of [-w*.36,w*.36])line(c,[[x,h*.435],[x,h*.77]],P.wood3,.065);
 wood(c,-w/2,-h/2,w,h,r,{vertical:true,t:P.wood3});
 for(const y of small?[.10]:[-.31,.29])for(const x of [-w/2-.061,w/2+.061])pos(c,x,y,1,()=>wheel(c,0,0,.19),Math.PI/2);
 if(i===0){wood(c,-.21,-.271,.42,.531,r,{vertical:true});}
 if(i===1){rect(c,-.33,-.445,.66,.89,'#aa874d');for(let j=0;j<58;j++){const x=-.309+r()*.60,y=-.427+r()*.84;line(c,[[x,y],[x+.023,y-.06]],r()<.5?'#d1aa62':'#725635',.014);}for(const y of [-.16,.18])rope(c,[[-.319,y],[.318,y-.027]]);}
 if(i===2){poly(c,[[-.38,-.48],[-.26,-.56],[.26,-.56],[.38,-.48],[.39,.42],[.27,.52],[-.26,.52],[-.39,.42]],'#cac1a0');for(let j=0;j<5;j++){const y=-.43+j*.214;line(c,[[-.33,y+.025],[-.17,y],[.13,y],[.33,y+.025]],'#8e7d5d',.028);line(c,[[-.285,y+.019],[.28,y+.019]],P.cream,.016);}line(c,[[-.365,-.44],[-.38,.38]],P.cream,.035);speck(c,r,-.30,-.47,.6,.88,'#6b5b45',45);}}
R('town','cart',.86,(c,i,r)=>pos(c,0,i?-.023:0,i?.89:1,()=>cart(c,i,r)));
function counter(c,r){shadow(c,0,.14,.53,.25);wood(c,-.49,-.02,.98,.44,r,{vertical:true,n:7});for(const x of [-.43,.43])post(c,x,.383,.10);}
R('market','stall',.79,(c,i,r)=>{
 counter(c,r);if(i===4){for(const x of [-.30,.03,.28])sack(c,x,.20,.48,r,.12);return;}
 const x=-.49,y=-.39,w=.98,h=i===3?.39:.57,pal=[[P.cloth,P.cream],[P.blue,'#b5c1bd'],['#c5b395','#d2c1a1'],['#6e8c6e','#afbad0']][i];
 for(const u of [-.45,.45])post(c,u,.34,.098);
 shadow(c,0,y+.33,.541,.35);
 poly(c,[[x+.052,y],[x+w-.052,y],[x+w,y+h],[x,y+h]],pal[0]);for(let k=0;k<8;k++){const a=k/8,b=(k+1)/8;
 const u=x+.052+.876*a,v=x+.052+.876*b,z=x+w*b,q=x+w*a;
 if(i<2||k%3===0)poly(c,[[u,y+.018],[v,y+.018],[z-.007,y+h-.015],[q+.002,y+h-.015]],pal[k%2],null);
 if(i<3){disk(c,x+w*(a+b)/2,y+h-.007,.062,.061,pal[k%2],P.wood3,.013);}
 line(c,[[u,y+.026],[q+.013,y+h-.032]],'#49393264',.011);}
 if(i===3){wood(c,-.5,0,1,.045,r,{n:1});for(const x of [-.33,0,.31])crate(c,x,.219,.51,r,true);}
 line(c,[[x+.047,y+.005],[x+w-.046,y+.005]],P.cream,.024);
 speck(c,r,-.39,y+.049,.78,h-.112,'#5b4639',40);
});
function display(c,r,t=P.wood2){shadow(c,0,0,.47,.31);wood(c,-.447,-.283,.894,.566,r,{t,vertical:true,n:6});}
function food(c,i,x,y,r,k){if(i===0){fruit(c,x,y,['#b46a50','#b5a35e','#cf8e52','#a75846'][k%4]);}
 else if(i===1){poly(c,[[x-.027,y+.035],[x+.015,y-.036],[x+.037,y-.021]],'#c3844a',P.wood3,.012);line(c,[[x+.022,y-.024],[x+.046,y-.059]],P.olive,.015);}
 else if(i===2)fish(c,x,y,.46,-.16+k*.08);
 else if(i===3){disk(c,x,y,.064,.057,'#d1b675',P.wood3,.017);speck(c,r,x-.04,y-.034,.08,.068,'#5f5433',14);}
 else{disk(c,x,y,.057,.041,'#c79355',P.wood3,.018);for(let j=0;j<2;j++)line(c,[[x-.021+j*.022,y-.025],[x-.016+j*.022,y+.008]],P.cream,.012);}}
R('market','produce',.61,(c,i,r)=>{display(c,r);if(i===3){for(let k=0;k<3;k++){const x=-.27+k*.263;sack(c,x,.018,.88,r);food(c,i,x,.06,r,k);}return;}
 if(i===2){for(let k=0;k<6;k++)food(c,i,-.246+(k%3)*.24,-.126+Math.floor(k/3)*.235,r,k);for(let k=0;k<3;k++)disk(c,-.26+k*.25,.213,.048,.031,'#c6c6aa',P.wood3,.013);return;}
 for(let k=0;k<3;k++){const x=-.31+k*.305;rect(c,x-.118,-.216,.236,.423,P.wood3);rect(c,x-.092,-.187,.184,.368,i===4?'#896747':'#8c7754',null);const n=i===4?3:7;
 for(let j=0;j<n;j++)food(c,i,x+(i===4?0:(j%2-.5)*.076)+(r()-.5)*.022,-.128+Math.floor(j/(i===4?1:2))*.082,r,j+k);}
});
function jar(c,x,y,s,f=P.tile){pos(c,x,y,s,()=>{shadow(c,0,0,.12,.114);disk(c,0,0,.135,.126,f);disk(c,-.023,-.012,.071,.069,P.wood3,P.cream,.021);disk(c,-.026,-.026,.043,.046,P.ink,null);line(c,[[-.102,.042],[-.12,-.007],[-.09,-.069]],'#e6b48399',.016);});}
function cloth(c,x,y,w,h,f,i,r){rect(c,x,y,w,h,f);rect(c,x+.025,y+.025,w-.05,h-.05,null,P.cream);for(let j=1;j<4;j++)line(c,[[x+.04,y+j*h/4],[x+w-.04,y+j*h/4]],i%2?P.cream:'#4d3d37aa',.016);speck(c,r,x,y,w,h,'#f1d0a6',16);}
R('market','merchant',.63,(c,i,r)=>{display(c,r);if(i===0){for(let j=0;j<4;j++)cloth(c,-.36+j*.178,-.174+(j%2)*.025,.16,.33,[P.cloth,P.blue,P.olive,'#a58275'][j],j,r);return;}
 if(i===1){for(let j=0;j<5;j++)jar(c,-.30+(j%3)*.29,-.126+Math.floor(j/3)*.241,.67+j*.087,[P.tile,'#b9966c','#889c94','#b68063','#c8b788'][j]);return;}
 if(i===2){for(let j=0;j<6;j++){const x=-.277+j%3*.267,y=-.131+Math.floor(j/3)*.23;disk(c,x,y,.082,.075,P.cream);disk(c,x,y,.061,.052,['#995d48','#c19653','#7a8464','#8b6441','#cfa24c','#ad7047'][j]);speck(c,r,x-.036,y-.031,.074,.056,P.cream,11);}return;}
 for(let j=0;j<5;j++){const x=-.31+(j%3)*.309,y=-.13+Math.floor(j/3)*.24;jar(c,x,y,.46,'#9d684b');for(let k=0;k<9;k++){const xx=x+(r()-.5)*.16,yy=y+(r()-.5)*.18;line(c,[[x,y],[xx,yy]],P.olive,.014);disk(c,xx,yy,.019,.015,[P.cream,'#c99791','#a397bb','#dbb86f'][j%4],null);}}
});
function basket(c,x,y,s,r){pos(c,x,y,s,()=>{shadow(c,0,0,.18,.17);disk(c,0,0,.18,.159,'#a28b5c');disk(c,0,0,.142,.119,'#81704a',P.cream,.017);for(let k=0;k<18;k++){const a=k/18*TAU;line(c,[[.128*Math.cos(a),.112*Math.sin(a)],[.165*Math.cos(a),.146*Math.sin(a)]],P.wood3,.014);}speck(c,r,-.094,-.076,.19,.15,P.fat,20);});}
R('market','ground',.64,(c,i,r)=>{
 if(i===0){for(let j=0;j<4;j++)pos(c,-.25+j*.155,-.067*Math.sin(j),1,()=>{const f=[P.cloth,P.blue,P.olive,'#b78b5d'][j];rect(c,-.062,-.286,.124,.569,f);for(let k=1;k<4;k++)line(c,[[-.048,-.27+k*.14],[.047,-.27+k*.14]],P.cream,.018);disk(c,0,-.282,.056,.038,P.cream,P.ink,.017);disk(c,0,-.282,.023,.013,f,null);},-.27+j*.13);return;}
 if(i===1){basket(c,-.209,-.131,1.2,r);basket(c,.21,.023,1.01,r);basket(c,-.038,.23,.72,r);return;}
 if(i===2){for(const [x,y] of [[-.177,-.131],[.199,.135]])pos(c,x,y,.76,()=>{wood(c,-.23,-.275,.46,.12,r);crate(c,0,.071,1,r,true);for(const a of [-.145,.147])line(c,[[a,-.265],[a,-.128]],P.iron,.026);});return;}
 cloth(c,-.374,-.326,.748,.652,'#885d50',3,r);for(let j=0;j<3;j++)jar(c,-.22+j*.225,-.08,.51,P.rock2);
});
R('market','fittings',.67,(c,i,r)=>{
 if(i<2){const pts=i===0?[[-.456,0],[0,.092],[.456,0]]:[[-.37,-.12],[-.12,.147],[.14,.147],[.40,-.12]];
 rope(c,pts);for(const [x,y] of i===0?[pts[0],pts[2]]:pts)post(c,x,y,.104,i===0?P.wood3:P.iron);return;}
 if(i===2){shadow(c,0,0,.41,.19);post(c,-.377,-.005,.107);post(c,.377,-.005,.107);rope(c,[[-.377,-.009],[-.284,-.104],[.284,-.104],[.377,-.009]]);poly(c,[[-.301,-.136],[.301,-.136],[.293,.114],[0,.173],[-.293,.114]],P.cloth);line(c,[[-.266,.084],[-.273,-.105],[.269,-.105]],P.cream,.023);poly(c,[[-.113,-.032],[.111,-.032],[.060,.089],[-.06,.089]],P.rope);line(c,[[-.096,-.040],[-.058,-.089],[.059,-.089],[.097,-.040]],P.cream,.018);return;}
 basin(c,0,0,.31,.28);disk(c,0,0,.247,.225,P.rock2);for(let j=0;j<10;j++){const a=j/10*TAU;line(c,[[.16*Math.cos(a),.145*Math.sin(a)],[.218*Math.cos(a),.198*Math.sin(a)]],P.rock3,.019);}poly(c,[[0,0],[.186,.103],[.015,-.206]],P.iron);line(c,[[.006,-.183],[.006,0]],P.steel,.021);
});
R('market','loads',.78,(c,i,r)=>{
 if(i===0){wood(c,-.252,-.304,.504,.466,r);for(const x of [-.236,.236])line(c,[[x,.101],[x,.493]],P.wood3,.055);pos(c,0,-.364,1,()=>wheel(c,0,0,.134),Math.PI/2);sack(c,-.081,-.08,1.06,r,.34);sack(c,.115,-.091,.8,r,-.27);return;}
 cart(c,0,r);if(i===1){crate(c,-.075,-.17,.74,r);crate(c,.083,.087,.67,r,true);}else{barrel(c,-.116,-.154,.81,r);barrel(c,.112,.091,.88,r);rope(c,[[-.217,-.209],[.217,.116]]);}
});
// Boats are top-down, with walkable deck silhouettes and no baked-in routes.
function hull(c,w,h,i,r){const wide=i===4||i===5,a=wide?[[-w*.52,-h*.42],[-w*.37,-h*.57],[w*.33,-h*.57],[w*.51,-h*.39],[w*.51,h*.44],[w*.32,h*.53],[-w*.38,h*.53],[-w*.52,h*.39]]:i===1?[[-w*.40,-h*.43],[-w*.21,-h*.53],[w*.21,-h*.53],[w*.41,-h*.43],[w*.50,-h*.12],[w*.43,h*.4],[w*.24,h*.49],[-w*.24,h*.49],[-w*.43,h*.4],[-w*.50,-h*.12]]:i===2?[[-w*.12,-h*.54],[.06,-h*.52],[w*.42,-h*.21],[w*.50,.06],[w*.38,h*.44],[-w*.36,h*.47],[-w*.50,.09],[-w*.37,-h*.23]]:[[0,-h*.57],[w*.31,-h*.37],[w*.48,-h*.05],[w*.42,h*.31],[w*.275,h*.49],[-w*.273,h*.49],[-w*.43,h*.31],[-w*.48,-h*.05],[-w*.31,-h*.37]];
 shadow(c,0,0,w*.55,h*.53);poly(c,a,i===1?'#b5c2b0':i===2?'#738b79':P.wood3);
 c.save();c.scale(.86,.91);poly(c,a,P.wood2);
 c.beginPath();for(let j=0;j<a.length;j++)j?c.lineTo(...a[j]):c.moveTo(...a[j]);c.closePath();c.clip();
 wood(c,-w/2,-h*.57,w,h*1.13,r,{vertical:true,n:i===4?7:5,t:i===5?'#a68160':P.wood2});c.restore();
 line(c,a.slice(-3).concat(a.slice(0,2)),P.wood4,.036);
}
function sail(c,i,r){if(i===0){shadow(c,0,0,.13,.45);wood(c,-.071,-.451,.142,.902,r,{vertical:true});for(const y of [-.32,0,.32])rope(c,[[-.084,y],[.084,y]]);return;}
 const a=[[-.35,.32],[-.279,-.06],[.027,-.49],[.134,-.23],[.27,.28],[.021,.327]];poly(c,a,'#dfd1ac');poly(c,[[.026,-.46],[.135,-.222],[.267,.278],[.023,.325]],'#ad9a77',null);line(c,[[-.307,.199],[-.03,.168],[.234,.187]],'#9d8d6d',.021);line(c,[[-.183,-.095],[-.031,-.114],[.159,-.069]],'#9d8d6d',.021);line(c,[[.03,-.47],[.022,.34]],P.wood3,.027);disk(c,.024,.326,.049,.038,P.wood4);speck(c,r,-.095,.057,.19,.155,'#887758',20);}
function net(c,x,y,s,r){pos(c,x,y,s,()=>{const a=[[-.33,-.21],[-.08,-.26],[.298,-.168],[.33,.09],[.16,.251],[-.17,.229],[-.33,.12]];poly(c,a,'#4b4c386a',P.wood3,.04);c.save();c.beginPath();a.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.closePath();c.clip();for(let j=-6;j<7;j++){const d=j*.078;line(c,[[d-.26,-.29],[d+.26,.27]],P.rope,.019);line(c,[[d+.27,-.29],[d-.27,.28]],'#cfbb88',.016);}c.restore();for(const [xx,yy] of a)disk(c,xx,yy,.022,.025,'#c8ab70',P.wood3,.012);});}
function anchor(c,i){shadow(c,0,0,.36,.39);disk(c,0,-.337,.088,.091,null,P.iron,.053);disk(c,-.012,-.351,.081,.078,null,P.steel,.021);line(c,[[0,-.246],[0,.258]],P.ink,.075);line(c,[[-.011,-.235],[-.011,.252]],P.steel,.041);line(c,[[-.209,-.127],[.21,-.127]],P.iron,.064);line(c,[[-.206,-.139],[.189,-.139]],P.steel,.035);line(c,[[-.32,.095],[-.295,.183],[-.163,.265],[0,.279],[.162,.265],[.295,.183],[.32,.095]],P.iron,.062);line(c,[[-.272,.178],[-.167,.242],[-.002,.253],[.165,.244],[.271,.178]],P.steel,.022);poly(c,[[-.348,.029],[-.247,.074],[-.344,.162]],P.iron);poly(c,[[.345,.03],[.247,.074],[.344,.16]],P.iron);}
R('port','vessel',.95,(c,i,r)=>pos(c,0,i===5?-.015:0,i===5?.86:1,()=>{
 const ws=[.49,.61,.62,.69,1.17,1.28],hs=[.95,.82,1.11,1.23,1.05,1.43],w=ws[i],h=hs[i];hull(c,w,h,i,r);
 if(i===0||i===1||i===2){for(const y of i===1?[-.167,.184]:[-.207,.009,.264])wood(c,-w*.34,y,w*.68,.083,r,{n:1});}
 if(i===0){for(const a of [-1,1]){line(c,[[a*.116,-.12],[a*.410,.172]],P.wood4,.043);poly(c,[[a*.35,.112],[a*.463,.177],[a*.444,.234],[a*.39,.217]],P.wood2);}}
 if(i===1){rope(c,[[0,-.43],[-.113,-.573],[-.223,-.601]]);coil(c,-.05,.027,.62);}
 if(i===2){net(c,.04,.078,.52,r);crate(c,-.08,.345,.41,r,true);}
 if(i===3){pos(c,.022,-.056,.75,()=>sail(c,1,r),.21);wood(c,-.17,.332,.34,.107,r,{n:1});}
 if(i===4){for(const x of [-.46,.46])for(const y of [-.44,.44])post(c,x,y,.093);for(const [x,y,j] of [[-.29,-.24,0],[.061,-.24,1],[.29,.149,2],[-.25,.153,3]])j%2?barrel(c,x,y,.72,r):crate(c,x,y,.73,r);}
 if(i===5){for(const x of [-.48,.48])line(c,[[x,-.53],[x,.59]],P.wood4,.04);wood(c,-.254,-.596,.508,.268,r);wood(c,-.239,.31,.478,.386,r);for(const y of [-.482,.486])rect(c,-.123,y,.243,.112,'#5f7064');for(const x of [-.363,.365])for(const y of [-.24,.231])post(c,x,y,.094);coil(c,.035,.078,1.02);}
}));
function dockshape(c,a,r,pontoon=false){
 c.save();c.beginPath();a.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();
 if(pontoon){wood(c,-.5,-.41,1,.82,r,{n:7,t:'#a1885f'});}else wood(c,-.505,-.505,1.01,1.01,r,{n:9});
 c.restore();poly(c,a,null,P.wood3,.032);
}
R('port','dock',.71,(c,i,r)=>{
 if(i===0){dockshape(c,[[-.245,-.5],[.245,-.5],[.245,.5],[-.245,.5]],r);for(const x of [-.26,.26]){line(c,[[x,-.5],[x,.5]],P.wood3,.044);post(c,x,0,.093);}return;}
 if(i===1){dockshape(c,[[-.245,-.5],[.245,-.5],[.245,.247],[.164,.377],[-.164,.377],[-.245,.247]],r);for(const x of [-.254,.254])post(c,x,.248,.097);line(c,[[-.164,.377],[.164,.377]],P.wood4,.051);return;}
 if(i===2){dockshape(c,[[-.245,-.50],[.245,-.50],[.245,-.245],[.50,-.245],[.50,.245],[-.245,.245]],r);post(c,-.247,.245);post(c,.24,-.247);return;}
 if(i===3){dockshape(c,[[-.245,-.5],[.245,-.5],[.245,-.245],[.50,-.245],[.50,.245],[-.50,.245],[-.50,-.245],[-.245,-.245]],r);for(const x of [-.245,.245])post(c,x,.25);return;}
 shadow(c,0,0,.53,.37);dockshape(c,[[-.47,-.37],[.47,-.37],[.47,.37],[-.47,.37]],r,true);for(const y of [-.37,.37]){line(c,[[-.47,y],[.47,y]],P.iron,.077);for(const x of [-.36,.36])disk(c,x,y,.053,.059,P.ink,P.steel,.018);}for(const x of [-.41,.41])post(c,x,0,.098);
});
R('port','rig',.72,(c,i,r)=>{
 if(i===0||i===1)sail(c,i,r);
 if(i===2){shadow(c,0,0,.43,.13);wood(c,-.46,-.066,.92,.132,r);wood(c,-.067,-.423,.134,.846,r,{vertical:true});disk(c,0,0,.095,.095,P.wood3);for(const x of [-.438,.438])rope(c,[[x,0],[0,.383]]);}
 if(i===3){shadow(c,0,0,.25,.211);coil(c,0,0,1.37);}
 if(i===4)anchor(c);
});
R('port','cargo',.65,(c,i,r)=>{
 if(i===0){barrel(c,-.193,-.091,1,r,true);barrel(c,.198,.064,.99,r,true);barrel(c,-.036,.253,.73,r);return;}
 if(i===1){net(c,0,0,1.24,r);coil(c,-.35,.235,.59);return;}
 if(i===2){crate(c,-.199,-.132,.96,r);crate(c,.192,.14,1,r);crate(c,.229,-.22,.61,r);return;}
 if(i===3){sack(c,-.214,.07,1.07,r,-.24);sack(c,.213,.114,.95,r,.16);sack(c,.019,-.217,.83,r,.45);return;}
 for(const [x,y] of [[-.189,-.1],[.196,.168]])pos(c,x,y,.86,()=>{net(c,0,0,.81,r);poly(c,[[-.26,-.15],[-.15,-.233],[.169,-.233],[.257,-.145],[.257,.142],[.16,.211],[-.17,.211],[-.26,.13]],null,P.wood3,.035);disk(c,.016,-.01,.105,.087,null,P.rope,.023);});
});
R('port','port',.68,(c,i,r)=>{
 if(i===0){shadow(c,0,0,.213,.193);disk(c,0,0,.185,.182,P.iron,P.steel,.023);disk(c,-.012,-.012,.113,.109,P.ink,P.steel,.018);rope(c,[[-.272,.202],[-.148,.161],[-.078,.087],[.064,.094],[.163,.018]]);return;}
 if(i===1){shadow(c,0,0,.282,.107);rect(c,-.15,-.079,.30,.158,P.wood3);poly(c,[[-.251,-.096],[-.155,-.07],[-.137,-.034],[.137,-.034],[.155,-.07],[.251,-.096],[.234,.089],[.11,.048],[-.11,.048],[-.235,.089]],P.iron);line(c,[[-.229,-.068],[-.156,-.033],[.152,-.033],[.229,-.068]],P.steel,.028);return;}
 if(i===2){shadow(c,0,0,.24,.51);wood(c,-.228,-.492,.456,.984,r,{n:9});for(const x of [-.239,.239]){line(c,[[x,-.5],[x,.5]],P.wood4,.055);for(const y of [-.447,0,.447])post(c,x,y,.091);}return;}
 if(i===3){shadow(c,0,0,.368,.34);wood(c,-.28,-.245,.56,.49,r);post(c,-.14,.104,.209);poly(c,[[-.197,.129],[-.086,.168],[.376,-.208],[.312,-.258]],P.wood3);line(c,[[-.178,.098],[.336,-.229]],P.wood4,.037);rope(c,[[.271,-.19],[.375,-.123],[.326,.009]]);disk(c,.329,.026,.062,.04,null,P.iron,.03);coil(c,-.18,-.13,.47);return;}
 disk(c,0,0,.326,.302,'#e8be6c42',null);shadow(c,0,0,.245,.23);masonry(c,-.157,-.157,.314,.314,r,{rows:2,n:2});lamp(c,0,0,1.12);
});
R('port','sea',.74,(c,i,r)=>{
 if(i===0||i===1){for(let j=0;j<5;j++){const k=j/4,y=-.337+j*.155,w=i===0?.117+j*.077:.21+r()*.14;const a=[[-w,y],[-w*.46,y+.026+r()*.024],[0,y+(i===0?-.12:.032)],[w*.52,y+.011],[w,y-.018]];
 line(c,a,j%2?'#a2c9ba87':'#d7e0c58f',.017+j*.002);if(i===1)for(let t=0;t<5;t++)disk(c,(r()-.5)*w*1.8,y+(r()-.5)*.082,.012+r()*.019,.011,'#deead696',null);}return;}
 if(i===2){for(let j=0;j<9;j++){const x=-.314+j*.083,y=-.052+r()*.16,b=-.30+r()*.16;line(c,[[x,y+.2],[x+.024,y+.07],[x-.062,b+.1],[x-.028,b]],j%2?'#557d62a2':'#2c6256ae',.052);line(c,[[x-.012,y+.15],[x+.002,y+.012],[x-.065,b+.103]],'#8ea2788c',.014);}return;}
 for(let j=0;j<9;j++){const x=-.37+r()*.73,y=-.25+r()*.51,s=.042+r()*.107;poly(c,[[x-s,y],[x-s*.63,y-s*.77],[x+s*.46,y-s*.87],[x+s,y-.04],[x+s*.42,y+s*.77],[x-s*.42,y+s*.64]],j%2?'#788b7fbc':'#536963cc','#6e8c81',.016);line(c,[[x-s,y+s*.5],[x,y+s*.83],[x+s*.76,y+s*.43]],'#c1d4bf8c',.014);}
});
})();
