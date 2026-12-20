// One original, two-scene encounter scaffold. No scripts, URLs, rules or raw saves.
export const localOpening=Object.freeze({
 width:10,height:8, first:Object.freeze({x:3,y:5}), second:Object.freeze({x:4,y:5}),
 opponent:Object.freeze({x:3,y:4}),
});
const occupied=[localOpening.first,localOpening.second,localOpening.opponent];
const labels = 'title site returnSite premise opponent goal travel report outcome summary end'.split(' ');
const squareFields=['roughSquare','wallSquare'];
export const maxLocalTerrain=16;
const terrainTypes=['rough','wall'];
const pointKey=(column,row)=>row*localOpening.width+column;
export function localTerrainSquares(encounter) {
 return encounter?.terrainSquares??squareFields.flatMap((key,index)=>encounter?.[key]?
  [{...encounter[key],kind:terrainTypes[index]}]:[]);
}
function localCell(p,label,kind=null){
 const {width,height}=localOpening;
 if(!p||Object.getPrototypeOf(p)!==Object.prototype||Object.keys(p).length!==(kind?3:2)||
    !Object.hasOwn(p,'column')||!Object.hasOwn(p,'row')||(kind&&!Object.hasOwn(p,'kind'))||
    !Number.isInteger(p.column)||p.column<1||p.column>width||
    !Number.isInteger(p.row)||p.row<1||p.row>height)
  throw Error(label+' needs a column from 1 to '+width+' and a row from 1 to '+height+'.');
 if(occupied.some(({x,y})=>p.column===x+1&&p.row===y+1))
  throw Error(label+' must be unoccupied at the start.');
 return {column:p.column,row:p.row,...(kind?{kind}:{})};
}
export const maxLocalEdges=16;
export function edgeBlocksStep(edges,x,y,nx,ny){
 return (edges??[]).some(e=>e.axis==='east'?
  y===ny&&y===e.y&&Math.min(x,nx)===e.x&&Math.abs(x-nx)===1:
  x===nx&&x===e.x&&Math.min(y,ny)===e.y&&Math.abs(y-ny)===1);
}
export function validGridEdges(edges,width,height){
 return Array.isArray(edges)&&edges.length<=maxLocalEdges&&Array.from(edges).every(e=>
  e&&Object.getPrototypeOf(e)===Object.prototype&&Object.keys(e).length===3&&
  ['east','south'].includes(e.axis)&&Number.isInteger(e.x)&&Number.isInteger(e.y)&&
  e.x>=0&&e.y>=0&&e.x<width-(e.axis==='east'?1:0)&&e.y<height-(e.axis==='south'?1:0))&&
  new Set(edges.map(e=>e.x+','+e.y+','+e.axis)).size===edges.length;
}
export function checkRoutes(cells,edges=[]){
 const {width,height,first,opponent}=localOpening;
 const walls=new Set(cells.filter(p=>p.kind==='wall').map(p=>pointKey(p.column,p.row)));
 if(!walls.size&&!edges.length)return;
 const foe=pointKey(opponent.x+1,opponent.y+1);
 // The stationary foe must not act as the only bridge between open squares.
 const closed=new Set([...walls,foe]);
 const seen=new Set([pointKey(first.x+1,first.y+1)]);
 const queue=[[first.x+1,first.y+1]];
 let reachesOpponent=false;
 for(const [column,row] of queue)for(const [dc,dr] of [[-1,0],[1,0],[0,-1],[0,1]]){
  const c=column+dc,r=row+dr,key=pointKey(c,r);
  if(c<1||c>width||r<1||r>height||edgeBlocksStep(edges,column-1,row-1,c-1,r-1))continue;
  if(key===foe)reachesOpponent=true;
  if(closed.has(key)||seen.has(key))continue;
  seen.add(key);queue.push([c,r]);
 }
 if(!reachesOpponent||seen.size!==width*height-closed.size)
  throw Error('Walls must leave all open squares connected and a way to reach the opponent.');
}
function localTerrainList(cells){
 if(!Array.isArray(cells)||cells.length>maxLocalTerrain)
  throw Error('Use a terrain list of at most '+maxLocalTerrain+' squares.');
 const seen=new Set();
 const result=Array.from(cells,p=>{
  const kind=p?.kind;
  if(!terrainTypes.includes(kind))throw Error('Each terrain square must be rough or wall.');
  const cell=localCell(p,'Terrain square',kind),key=pointKey(cell.column,cell.row);
  if(seen.has(key))throw Error('Duplicate terrain square at column '+cell.column+', row '+cell.row+'.');
  seen.add(key);return cell;
 }).sort((a,b)=>pointKey(a.column,a.row)-pointKey(b.column,b.row));
 return result;
}
// Waymark v1 paints art; it does not assign movement rules. These are its exported tile keys.
export const waymarkMaterials=Object.freeze({
 grass:'Meadow',forest:'Forest floor',sand:'Sand',dirt:'Dirt',rock:'Rock',
 water:'Water',pave:'Cobblestone',plank:'Timber',snow:'Snow',mud:'Marsh',
});
export function inspectWaymarkTerrain(value){
 const fields=['version','title','width','height','lighting','tone','tiles','paths','rooms','walls','assets'];
 if(!value||Object.getPrototypeOf(value)!==Object.prototype||value.version!==1||
    Object.keys(value).some(key=>!fields.includes(key))||
    typeof value.title!=='string'||!value.title.trim()||value.title.length>70||
    !['day','dusk','night','fog'].includes(value.lighting)||
    !Number.isInteger(value.tone)||value.tone<0||value.tone>100)
  throw Error('Choose a version 1 Waymark editable JSON export.');
 const {width,height}=localOpening;
 if(value.width!==width||value.height!==height)
  throw Error('Resize your Waymark map to '+width+' columns by '+height+' rows before exporting.');
 const excluded=[];
 for(const key of ['paths','rooms','walls','assets']){
  if(key==='walls'&&!Object.hasOwn(value,key))continue; // Older Waymark v1 exports.
  if(!Array.isArray(value[key]))throw Error('Invalid Waymark '+key+' layer.');
  if(value[key].length)excluded.push({key,count:value[key].length});
 }
 const tiles=value.tiles;
 if(!Array.isArray(tiles)||tiles.length!==width*height||
    !Array.from(tiles).every(tile=>typeof tile==='string'&&Object.hasOwn(waymarkMaterials,tile)))
  throw Error('The Waymark export has invalid painted tiles.');
 return {tiles:[...tiles],excluded};
}
// Waymark v1 endpoints are grid intersections in tile units, not pixels.
export function mapWaymarkWalls(walls){
 const {width,height}=localOpening;
 if(!Array.isArray(walls)||walls.length>maxLocalEdges)
  throw Error('Use at most 16 Waymark wall segments.');
 const edges=new Map();
 const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isInteger)&&
  p[0]>=0&&p[0]<=width&&p[1]>=0&&p[1]<=height;
 for(const [i,wall] of walls.entries()){
  const bad=()=>Error('Waymark wall '+(i+1)+' must be grid-snapped, straight and between two squares. Snap it to an internal grid line in Waymark.');
  if(!wall||Object.getPrototypeOf(wall)!==Object.prototype||Object.keys(wall).length!==3||
     !['stone','wood'].includes(wall.material)||!point(wall.a)||!point(wall.b))throw bad();
  const [x,y]=wall.a,[nx,ny]=wall.b;
  if((x===nx)===(y===ny))throw bad();
  const vertical=x===nx;
  if(vertical?(x===0||x===width):(y===0||y===height))throw bad();
  const from=vertical?Math.min(y,ny):Math.min(x,nx),to=vertical?Math.max(y,ny):Math.max(x,nx);
  for(let n=from;n<to;n++){
   const edge=vertical?{x:x-1,y:n,axis:'east'}:{x:n,y:y-1,axis:'south'};
   edges.set([edge.x,edge.y,edge.axis].join(','),edge);
   if(edges.size>maxLocalEdges)throw Error('Waymark walls span more than 16 unique square edges. Shorten or remove walls in Waymark.');
  }
 }
 return [...edges.values()];
}
export function readWaymarkTerrain(value){
 const {tiles,excluded}=inspectWaymarkTerrain(value);
 if(excluded.length)throw Error('Waymark geometry is not supported. Choose a painted-terrain-only import explicitly.');
 return tiles;
}
export function mapWaymarkTerrain(tiles,rough,wall){
 if(!rough&&!wall)throw Error('Choose at least one painted material to map.');
 for(const key of [rough,wall].filter(Boolean))
  if(!Object.hasOwn(waymarkMaterials,key)||!tiles.includes(key))throw Error('Choose a material present on this map.');
 if(rough&&rough===wall)throw Error('Choose different materials for difficult and blocked squares.');
 const cells=localTerrainList(tiles.flatMap((tile,i)=>{
  const kind=tile===rough?'rough':tile===wall?'wall':null;
  return kind?[{column:i%localOpening.width+1,row:Math.floor(i/localOpening.width)+1,kind}]:[];
 }));
 checkRoutes(cells);return cells;
}
export function localEncounter(value) {
 if(!value||Object.getPrototypeOf(value)!==Object.prototype||Object.keys(value).some(k=>!labels.includes(k)&&!['hp','ac','terrainSquares','movementEdges',...squareFields].includes(k)))
  throw Error('Expected exactly the fields in the local encounter example, including HP and AC.');
 const result={id:'local-encounter-v1'};
 for(const key of labels){
  const text=value[key], max=['premise','summary','end'].includes(key)?180:60;
  if(!Object.hasOwn(value,key)||typeof text!=='string'||text.length<1||text.length>max||
     text!==text.trim()||/[\p{Cc}\p{Cf}\x3c\x3e]/u.test(text))
   throw Error('Invalid local encounter label: '+key+'.');
  result[key]=text;
 }
 for(const [key,min,max] of [['hp',1,30],['ac',8,18]]){
  if(!Object.hasOwn(value,key)||!Number.isInteger(value[key])||value[key]<min||value[key]>max)throw Error('Invalid local encounter stat: '+key+'.');
  result[key]=value[key];
 }
 const placed=squareFields.filter(key=>Object.hasOwn(value,key));
 if(Object.hasOwn(value,'terrainSquares')){
  if(placed.length)throw Error('Use the terrain list or legacy terrain fields, not both.');
  const cells=value.terrainSquares;
  result.terrainSquares=localTerrainList(cells);
 }else{
  if(placed.length>1)throw Error('Choose one legacy terrain square: difficult or blocked, not both.');
  if(placed.length){
   const key=placed[0];
   result[key]=localCell(value[key],key==='roughSquare'?'Difficult square':'Blocked square');
  }
 }
 if(Object.hasOwn(value,'movementEdges')){
  if(!validGridEdges(value.movementEdges,localOpening.width,localOpening.height))
   throw Error('Movement edges require at most 16 unique internal boundaries: zero-based x, y and east or south axis.');
  result.movementEdges=value.movementEdges.map(({x,y,axis})=>({x,y,axis})).sort((a,b)=>a.y-b.y||a.x-b.x||a.axis.localeCompare(b.axis));
 }
 checkRoutes(localTerrainSquares(result),result.movementEdges);

 return result;
}
