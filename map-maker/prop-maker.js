'use strict';
window.WaymarkPropMaker=(()=>{
 const shapes=['rectangle','round','octagon'],materials=['wood','stone','metal','cloth'];
 const size=n=>Number.isInteger(n)&&n>=2&&n<=12;
 const grid=24, colour=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/.test(v);
 function validPaint(cells){
  return Array.isArray(cells)&&cells.length<=grid*grid&&cells.every((pair,i)=>
   Array.isArray(pair)&&pair.length===2&&Number.isInteger(pair[0])&&pair[0]>=0&&pair[0]<grid*grid&&
   (i===0||cells[i-1][0]<pair[0])&&colour(pair[1]));
 }
 function valid(p){
  return p&&Object.keys(p).length===(Object.hasOwn(p,'paint')?8:7)&&(!Object.hasOwn(p,'paint')||validPaint(p.paint))&&typeof p.id==='string'&&/^custom-[a-z0-9]{12}$/.test(p.id)&&
   typeof p.name==='string'&&p.name.trim()===p.name&&p.name.length>0&&p.name.length<=36&&
   shapes.includes(p.shape)&&materials.includes(p.material)&&typeof p.colour==='string'&&/^#[0-9a-f]{6}$/.test(p.colour)&&size(p.w)&&size(p.h);
 }
 function draw(c,p){
  const w=p.w/12,h=p.h/12,x=-w/2,y=-h/2;
  const path=()=>{
   c.beginPath();
   if(p.shape==='round'){c.ellipse(0,0,w/2,h/2,0,0,Math.PI*2);return;}
   const z=Math.min(w,h)*(p.shape==='octagon'?.24:.045);
   c.moveTo(x+z,y);c.lineTo(-x-z,y);c.lineTo(-x,y+z);c.lineTo(-x,-y-z);
   c.lineTo(-x-z,-y);c.lineTo(x+z,-y);c.lineTo(x,-y-z);c.lineTo(x,y+z);c.closePath();
  };
  c.save();
  c.translate(.025,.04);path();c.fillStyle='#17150f60';c.fill();c.translate(-.025,-.04);
  path();c.fillStyle=p.colour;c.fill();c.save();c.clip();
  const finish=c.createLinearGradient(x,y,-x,-y);finish.addColorStop(0,'#fff4d048');finish.addColorStop(.5,'#ffffff00');finish.addColorStop(1,'#160d0b57');c.fillStyle=finish;c.fillRect(x,y,w,h);
  let seed=831;const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  c.lineWidth=.007;
  for(let i=0;i<(p.material==='cloth'?150:72);i++){
   const a=x+next()*w,b=y+next()*h,k=next();c.strokeStyle=i%2?'#fff5d045':'#17130f3d';
   c.beginPath();c.moveTo(a,b);
   if(p.material==='wood')c.quadraticCurveTo(a+k*.09,b-.009,a+k*.19,b+.004);
   if(p.material==='stone')c.lineTo(a+k*.034,b+k*.018);
   if(p.material==='metal')c.lineTo(a+k*.085,b-k*.05);
   if(p.material==='cloth')c.lineTo(a+(i%2?k*.025:0),b+(i%2?0:k*.025));
   c.stroke();
  }
  if(p.material==='wood'||p.material==='stone'){
   c.lineWidth=.012;c.strokeStyle='#21180e61';
   const n=p.material==='wood'?4:3;
   for(let i=1;i<n;i++){const b=y+h*i/n;c.beginPath();c.moveTo(x,b);c.lineTo(-x,b);c.stroke();
    if(p.material==='stone'){const a=x+w*(i%2?.32:.66);c.beginPath();c.moveTo(a,b);c.lineTo(a,b+h/n);c.stroke();}
   }
  }
  for(const [i,hex] of p.paint??[]){
   c.fillStyle=hex;c.fillRect(x+(i%grid)*w/grid,y+Math.floor(i/grid)*h/grid,w/grid,h/grid);
  }
  c.restore();path();c.strokeStyle='#211912';c.lineWidth=.026;c.stroke();c.restore();
 }
 return {valid,draw,grid};
})();
