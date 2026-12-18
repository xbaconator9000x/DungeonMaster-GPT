// An original, self-contained two-scene campaign, with no private saves or sourcebook prose.
export function waypostDemo(engine) {
 const map=(id,name,kind,links,terrain)=>({id,name,kind,links,terrain,width:9,height:8,scaleFeet:5,walls:[],difficult:[],features:[],discovered:[]});
 const state=engine.newCampaign({
  id:'waypost-mini',title:'A Light at the Waypost',premise:'The road warden sent you to recover the waypost lantern from a scrap sentinel.',
  startMap:'waypost',config:{...engine.defaultConfig(),fogOfWar:false},player:{name:'Waypost runner',pos:{x:3,y:5}},companions:[],
  maps:[
   map('waypost','Old Waypost','battlefield',[{to:'warden',label:'Return to the road warden',hidden:false,arrival:[{x:3,y:6},{x:2,y:6},{x:4,y:6}],requiresDefeat:'sentinel',minutes:10}],[{x:3,y:4,type:'rubble'},{x:2,y:4,type:'stone'}]),
   map('warden','Warden’s Shelter','settlement',[],[{x:3,y:4,type:'wood'},{x:3,y:5,type:'road'}])
  ],
 });
 // This objective is part of the authored starting scenario, not a player grant.
 state.quests.lantern={title:'Return the waypost lantern',status:'active',progress:0,target:1};
 return engine.resolve(state,{type:'spawnEncounter',id:'waypost-setup',expectedRevision:state.revision,dmApproved:true,enemies:[
  {id:'sentinel',name:'Scrap Sentinel',pos:{x:3,y:4},hp:6,ac:10,speed:0,initiativeModifier:0,ability:{str:0,dex:0,con:0,int:0,wis:0,cha:0},attack:{name:'Scrap claw',bonus:0,dice:1,sides:4,mod:0,range:5,type:'slashing'}}
 ]}).state;
}
export function waypostCanReport(s) {
 return s.campaign?.id==='waypost-mini'&&s.activeMap==='warden'&&!s.combat&&s.actors.pc?.hp>0&&s.actors.sentinel?.hp===0&&s.quests.lantern?.status==='active';
}

// Only explicitly authored arrival tiles are exposed. The engine still verifies the move.
export function authoredRoutes(s) {
 if(s.combat||!s.maps||s.actors.pc?.hp<=0)return [];
 const party=Object.values(s.actors).filter(a=>a.mapId===s.activeMap&&a.control!=='enemy');
 return (s.maps[s.activeMap]?.links??[]).flatMap(link=>{
  const dest=s.maps[link.to];
  if(link.hidden||!dest||dest.scaleFeet!==5||!Array.isArray(link.arrival)||link.arrival.length<party.length||
    !Number.isInteger(link.minutes)||link.minutes<0||link.minutes>10080||
    (link.requiresDefeat!==undefined&&s.actors[link.requiresDefeat]?.hp!==0))return [];
  const points=link.arrival.slice(0,party.length);
  if(new Set(points.map(p=>p&&p.x+','+p.y)).size!==party.length||!points.every(p=>p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.y>=0&&p.x<dest.width&&p.y<dest.height&&
    !dest.walls.some(o=>o.x===p.x&&o.y===p.y)&&!(dest.obstacles??[]).some(o=>o.blocksMove&&o.x===p.x&&o.y===p.y)&&
    !Object.values(s.actors).some(a=>a.hp>0&&a.mapId===dest.id&&a.pos.x===p.x&&a.pos.y===p.y)))return [];
  return [{id:link.to,label:link.label,minutes:link.minutes,positions:Object.fromEntries(party.map((a,i)=>[a.id,{x:points[i].x,y:points[i].y}]))}];
 });
}
