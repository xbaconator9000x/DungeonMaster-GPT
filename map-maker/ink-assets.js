'use strict';
// Draws Waymark's original stock geometry with restrained ink outlines and coloured wash.
// Custom stamps bypass this renderer. All dimensions remain in editor map units.
window.WaymarkInkAssets=(()=>{
 const pixelsPerUnit=144, half=2.5, size=2*half*pixelsPerUnit;
 // Each registered stock ID has at most one tightly cropped canvas. Keeping the full
 // finite bank avoids rebaking every frame when a map has many unique objects.
 const tiles=new Map();
 let sheet;
 const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
 const mix=(a,b,k)=>a+(b-a)*k;
 const hash=(x,y,n)=>((Math.imul(x+1,1597334677)^Math.imul(y+1,3812015801)^n)>>>0)/4294967296;
 const keySeed=key=>Array.from(key).reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619),2166136261);
 const targets={
  wood:[[223,204,169],[168,128,90],[55,44,35]],
  stone:[[222,223,216],[151,164,169],[43,53,58]],
  leaf:[[167,223,193],[69,154,134],[27,60,53]],
  water:[[172,223,216],[80,153,158],[30,62,66]],
  cloth:[[230,207,183],[179,120,106],[59,43,43]],
  cool:[[213,210,216],[138,140,169],[50,48,64]],
  ember:[[251,230,157],[223,143,83],[74,45,31]],
 };
 const vegetation=/oak|pine|willow|bush|reeds|flowers|forest-(tree|shrub|plant|canopy)|plant|kelp/;
 const warm=(r,g,b)=>r>g*1.10&&g>b*1.06;
 function material(key,r,g,b){
  if(g>r*1.015&&g>b*1.06)return vegetation.test(key)||g-r>9?'leaf':'stone';
  if(b>r*1.01&&g>b*.87&&b<g*1.23)return 'water';
  if(warm(r,g,b)){
   if((/fire|torch|brazier|forge|light|camp/.test(key))&&r-b>47)return 'ember';
   return 'wood';
  }
  if(r>g*1.12&&b>g*.92)return 'cloth';
  if(b>g*1.04||b>r*1.06)return 'cool';
  return 'stone';
 }
 function bake(art,key){
  if(!sheet){sheet=document.createElement('canvas');sheet.width=sheet.height=size;}
  const ctx=sheet.getContext('2d',{willReadFrequently:true});
  if(!ctx)return null;
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,size,size);
  ctx.setTransform(pixelsPerUnit,0,0,pixelsPerUnit,size/2,size/2);
  art.asset(ctx,key);
  const image=ctx.getImageData(0,0,size,size), d=image.data, n=keySeed(key);
  let left=size,top=size,right=-1,bottom=-1;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(d[(y*size+x)*4+3]){
   left=Math.min(left,x); right=Math.max(right,x); top=Math.min(top,y); bottom=Math.max(bottom,y);
  }
  if(right<0)return null;
  // Do not crop future artwork that exceeds this stock envelope.
  if(!left||!top||right===size-1||bottom===size-1)return null;
  const alphaAt=(x,y)=>d[(y*size+x)*4+3]; // RGB changes below; alpha is unchanged.
  const f=1+n%17, g=2+(n>>>6)%13;
  for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
   const i=(y*size+x)*4, a=d[i+3];if(!a)continue;
   const r=d[i],gr=d[i+1],b=d[i+2], l=.25*r+.58*gr+.17*b;
   const [paper,wash,ink]=targets[material(key,r,gr,b)];
   // Expand the existing drawing's ink range, not the outer size. One source texel
   // of dark contour is enough; broad cast shadows and soft translucent strokes stay soft.
   const perimeter=a>195&&Math.min(alphaAt(x-1,y),alphaAt(x+1,y),alphaAt(x,y-1),alphaAt(x,y+1))<126;
   const shadow=clamp((113-l)/49), value=clamp((l-112)/100);
   const drift=Math.sin((x+f)*.047)*Math.sin((y+g)*.062)+.55*Math.cos(x*.033+y*.083+g);
   const grain=(hash(x,y,n)-.5)*2.8;
   const hatch= l>91&&l<169&&a>218&&drift<-.55&&((x+2*y+f)%13)<2 ? 9:0;
   const tune=perimeter?.62:shadow*.88;
   for(let k=0;k<3;k++){
    const pigment=mix(wash[k],paper[k],value);
    const original=k===0?r:k===1?gr:b;
    const base=mix(pigment,original,.22);
    d[i+k]=mix(base,ink[k],tune)+(perimeter?0:drift*4.1+grain-hatch);
   }
  }
  const sprite=document.createElement('canvas');
  sprite.width=right-left+1; sprite.height=bottom-top+1;
  const out=sprite.getContext('2d');
  if(!out)return null;
  out.putImageData(image,-left,-top,left,top,sprite.width,sprite.height);
  return {sprite,x:(left-size/2)/pixelsPerUnit,y:(top-size/2)/pixelsPerUnit};
 }
 function draw(ctx,key){
  const art=window.WaymarkArt;
  if(!art||!Object.hasOwn(art.assets,key))return false;
  let tile;
  if(tiles.has(key))tile=tiles.get(key);
  else {tile=bake(art,key);tiles.set(key,tile);}
  if(!tile){art.asset(ctx,key);return true;}
  const {sprite,x,y}=tile;
  ctx.drawImage(sprite,x,y,sprite.width/pixelsPerUnit,sprite.height/pixelsPerUnit);
  return true;
 }
 return {draw};
})();
