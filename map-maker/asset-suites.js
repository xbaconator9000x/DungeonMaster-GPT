'use strict';
(()=>{
 const catalogue=window.WaymarkAssetCatalogue.packs, art=window.WaymarkArt;
 const base=art.asset, handlers=new Map();
 const seed=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
 const hash=s=>Array.from(s).reduce((n,c)=>Math.imul(n^c.charCodeAt(0),0x01000193),2166136261);
 const title=s=>s.charAt(0).toUpperCase()+s.slice(1);
 function register(packId,familyId,radius,draw){
  const pack=catalogue.find(p=>p.id===packId), family=pack?.families.find(f=>f.id===familyId);
  if(!family||typeof draw!=='function'||!Number.isFinite(radius)||radius<.3||radius>2.5)
   throw new Error('Invalid Waymark art registration: '+packId+'/'+familyId);
  family.variants.forEach((variant,index)=>{
   const key=packId+'-'+familyId+'-'+(index+1);
   if(Object.hasOwn(art.assets,key))throw new Error('Waymark asset registered twice: '+key);
   const transition=packId==='dungeon'&&familyId==='stairs';
   const label=transition?['Straight stairs down','Straight stairs up','Turning stairs','Dungeon ladder'][index]:title(variant);
   art.assets[key]={name:label,family:family.name,category:pack.name,pack:packId,radius,
    searchTags:transition||key==='exploration-climb-1'?'stairs ladders transitions':'',
    doorway:familyId==='door'&&key!=='dungeon-door-1', light:familyId==='light'&&index!==2||familyId==='camp'&&index===3};
   handlers.set(key,{index,draw});
  });
 }
 art.asset=(ctx,key)=>{
  const h=handlers.get(key);if(!h)return base(ctx,key);
  ctx.save();try{h.draw(ctx,h.index,seed(hash(key)));}finally{ctx.restore();}
 };
 window.WaymarkSuites={register,catalogue,implemented:()=>Array.from(handlers.keys())};
})();
