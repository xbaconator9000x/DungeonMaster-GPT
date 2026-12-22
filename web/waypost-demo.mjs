import {localOpening,localTerrainSquares} from './local-encounter.mjs';
// An original, self-contained two-scene campaign, with no private saves or sourcebook prose.
export const quarryScenario={
 id:'quarry-mini',title:'The Bell at Slate Quarry',site:'Slate Quarry',returnSite:'Quarry Office',
 premise:'Recover the shift bell from the loose slate construct before the quarry reopens.',
 opponent:'Slate Construct',goal:'Return the shift bell',travel:'Return to the quarry office',report:'Hand over the bell',
 outcome:'Bell returned',summary:'Both adventurers returned the shift bell to the quarry keeper.',
 end:'The quarry adventure is complete.'
};
export function waypostDemo(engine, scenario=null) {
 const cells=localTerrainSquares(scenario);
 const points=kind=>cells.filter(p=>p.kind===kind).map(p=>({x:p.column-1,y:p.row-1}));
 const map=(id,name,kind,links,terrain)=>({id,name,kind,links,terrain,width:scenario?localOpening.width:9,height:localOpening.height,scaleFeet:5,...(id==='waypost'&&scenario?.movementEdges?{movementEdges:scenario.movementEdges}:{}),walls:id==='waypost'?points('wall'):[],difficult:id==='waypost'?points('rough'):[],features:[],discovered:[]});
 const state=engine.newCampaign({
  id:scenario?.id??'waypost-mini',title:scenario?.title??'A Light at the Waypost',premise:scenario?.premise??'The road warden sent you to recover the waypost lantern from a scrap sentinel.',
  startMap:'waypost',config:{...engine.defaultConfig(),fogOfWar:false},player:{name:'Waypost runner',pos:{...localOpening.first}},companions:[],
  maps:[
   map('waypost',scenario?.site??'Old Waypost','battlefield',[{to:'warden',label:scenario?.travel??'Return to the road warden',hidden:false,arrival:[{x:3,y:6},{x:2,y:6},{x:4,y:6}],requiresDefeat:'sentinel',minutes:10}],scenario?[{x:4,y:3,type:'stone'},{x:5,y:3,type:'rubble'}]:[{x:3,y:4,type:'rubble'},{x:2,y:4,type:'stone'}]),
   map('warden',scenario?.returnSite??'Warden’s Shelter','settlement',[],[{x:3,y:4,type:'wood'},{x:3,y:5,type:'road'}])
  ],
 });
 // This objective is part of the authored starting scenario, not a player grant.
 state.quests.lantern={title:scenario?.goal??'Return the waypost lantern',status:'active',progress:0,target:1};
 return engine.resolve(state,{type:'spawnEncounter',id:'waypost-setup',expectedRevision:state.revision,dmApproved:true,enemies:[
  {id:'sentinel',name:scenario?.opponent??'Scrap Sentinel',pos:{...localOpening.opponent},hp:scenario?.hp??6,ac:scenario?.ac??10,speed:0,initiativeModifier:0,ability:{str:0,dex:0,con:0,int:0,wis:0,cha:0},attack:{name:'Scrap claw',bonus:0,dice:1,sides:4,mod:0,range:5,type:'slashing'}}
 ]}).state;
}
export function waypostCanReport(s) {
 return ['waypost-mini',quarryScenario.id,'local-encounter-v1'].includes(s.campaign?.id)&&s.activeMap==='warden'&&!s.combat&&s.actors.pc?.hp>0&&s.actors.sentinel?.hp===0&&s.quests.lantern?.status==='active';
}

// An authored, optional helper. Not built from any character class, summon or feat.
export function waypostPorter(s) {
 if(!s.chatCharacterFinished||s.campaign?.id!=='waypost-mini'||s.activeMap!=='waypost'||s.combat||
  s.actors.pc?.hp<=0||s.actors.sentinel?.hp<=0||Object.hasOwn(s.actors,'mica-porter'))return null;
 const m=s.maps?.waypost,at=p=>p.x===4&&p.y===5;
 if(!m||m.walls.some(at)||(m.obstacles??[]).some(o=>o.blocksMove&&at(o))||Object.values(s.actors).some(a=>a.mapId==='waypost'&&a.hp>0&&at(a.pos)))return null;
 return {id:'mica-porter',name:'Mica',kind:'custom',actionPolicy:'no-attack',pos:{x:4,y:5},hp:7,hitDice:1,
  stats:{maxHp:7,ac:11,speed:25,level:1,hitDie:6,proficiency:2,ability:{str:1,dex:0,con:1,int:-2,wis:0,cha:0},
   attack:{id:'bump',name:'Bump',bonus:1,dice:1,sides:4,mod:0,range:5,type:'bludgeoning',melee:true}}};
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
