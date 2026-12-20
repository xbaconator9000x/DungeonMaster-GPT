import { localEncounter,localOpening,localTerrainSquares,maxLocalTerrain,maxLocalEdges,waymarkMaterials,inspectWaymarkTerrain,mapWaymarkTerrain,mapWaymarkWalls,checkRoutes } from './local-encounter.mjs';
const form=document.querySelector('#editor');
const status=document.querySelector('#validation');
const download=document.querySelector('#download');
const entries=[
 ['title','Adventure title','The Glasshouse Key'], ['site','Opening location','Fern Glasshouse'],
 ['premise','Opening description','Bring the glasshouse key back before the doors are locked.'],
 ['opponent','Opponent name','Brass Custodian'], ['hp','Opponent HP (1–30)',7], ['ac','Opponent AC (8–18)',11],
 ['returnSite','Return location',"Gardener’s Office"], ['goal','Quest goal','Return the glasshouse key'],
 ['travel','Travel button label',"Return to the gardener’s office"], ['report','Report button label','Hand over the key'],
 ['outcome','Quest outcome','Key returned'], ['summary','Summary','The adventurers returned the key to the gardener.'],
 ['end','Ending message','The glasshouse adventure is complete.'],
];
const controls=new Map();
for(const [key,title,example] of entries){
 const numeric=typeof example==='number',long=['premise','summary','end'].includes(key);
 const label=document.createElement('label');label.textContent=title;label.htmlFor=key;
 const el=document.createElement(long?'textarea':'input');el.id=el.name=key;el.required=true;
 if(numeric){el.type='number';el.min=key==='hp'?1:8;el.max=key==='hp'?30:18;el.step=1;}
 else el.maxLength=long?180:60;
 document.querySelector(['title','site','premise','opponent','hp','ac'].includes(key)?'#opening':'#closing').append(label,el);
 controls.set(key,el);
}
const terrainKind=document.querySelector('#terrain-kind');
const column=document.querySelector('#rough-column'),row=document.querySelector('#rough-row');
const grid=document.querySelector('#rough-grid'),actionStatus=document.querySelector('#rough-action');
const shape=document.querySelector('#terrain-shape');
const cancelLine=document.querySelector('#cancel-line');
const undo=document.querySelector('#undo-terrain');
const terrain=new Map();
let lineStart=null,lastTerrain=null;
function clearLine(){
 lineStart=null;cancelLine.disabled=true;
}
function resetStroke(){
 clearLine();lastTerrain=null;undo.disabled=true;shape.value='square';
}
cancelLine.addEventListener('click',()=>{
 clearLine();syncSquares();actionStatus.textContent='Line cancelled. Terrain unchanged.';
 shape.focus();
});
for(const control of [shape,terrainKind])control.addEventListener('change',()=>{
 if(!lineStart)return;
 clearLine();syncSquares();actionStatus.textContent='Line cancelled after changing tools.';
});
undo.addEventListener('click',()=>{
 if(!lastTerrain)return;
 clearLine();terrain.clear();
 for(const [key,value] of lastTerrain)terrain.set(key,value);
 lastTerrain=null;undo.disabled=true;actionStatus.textContent='Last terrain edit undone.';
 squares[focusSquare].button.focus();refresh();
});
const keyAt=(column,row)=>column+','+row;
const terrainLabel=kind=>kind==='wall'?'Solid wall':kind==='rough'?'Difficult ground':'Open ground';
const squareStatus=document.querySelector('#rough-selection'),squares=[];
const {width,height,first,second,opponent}=localOpening;
const starts=[['Player one start',first],['Player two start',second],['Opponent start',opponent]];
const position=(x,y)=>'Column '+(x+1)+', row '+(y+1);
let focusSquare=0;
function setGridFocus(index){
 squares[focusSquare].button.tabIndex=-1;focusSquare=index;
 squares[index].button.tabIndex=0;
}
for(let y=0;y<height;y++){
 const line=document.createElement('div');
 for(let x=0;x<width;x++){
  const start=starts.find(([,p])=>p.x===x&&p.y===y)?.[0];
  const button=document.createElement('button'),index=squares.length;
  button.type='button';button.tabIndex=index===0?0:-1;
  button.setAttribute('aria-label',position(x,y)+(start?', '+start:''));
  if(start)button.setAttribute('aria-disabled','true');
  else button.setAttribute('aria-pressed','false');
  button.textContent=start?(start==='Opponent start'?'F':'P'):'·';
  button.addEventListener('focus',()=>setGridFocus(index));
  button.addEventListener('click',()=>{
   if(start)return;
   column.value=x+1;row.value=y+1;applyTerrain();
  });
  button.addEventListener('keydown',event=>{
   const shift={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
   if(!shift)return;
   event.preventDefault();
   const nextX=Math.max(0,Math.min(width-1,x+shift[0])),nextY=Math.max(0,Math.min(height-1,y+shift[1]));
   squares[nextY*width+nextX].button.focus();
  });
  squares.push({x,y,start,button});
  line.append(button);
 }
 grid.append(line);
}
function syncSquares(){
 for(const s of squares){
  if(s.start)continue;
  const kind=terrain.get(keyAt(s.x+1,s.y+1))?.kind;
  s.button.setAttribute('aria-pressed',String(Boolean(kind)));
  const first=lineStart?.c===s.x+1&&lineStart?.r===s.y+1;
  s.button.dataset.lineStart=String(first);
  s.button.setAttribute('aria-label',position(s.x,s.y)+', '+terrainLabel(kind)+(first?', line start':''));
  s.button.textContent=kind==='wall'?'■':kind==='rough'?'✓':'·';
 }
 squareStatus.textContent=terrain.size?terrain.size+' of '+maxLocalTerrain+' terrain squares placed.':'No terrain placed.';
}
function applyTerrain(){
 const c=column.valueAsNumber,r=row.valueAsNumber,kind=terrainKind.value;
 for(const el of [column,row])el.removeAttribute('aria-invalid');
 if(!Number.isInteger(c)||!Number.isInteger(r)||c<1||c>width||r<1||r>height){
  for(const el of [column,row])el.setAttribute('aria-invalid','true');
  actionStatus.textContent='Enter a column from 1 to '+width+' and a row from 1 to '+height+'.';return;
 }
 const index=(r-1)*width+c-1;
 if(squares[index].start){actionStatus.textContent='That square must be unoccupied at the start.';return;}
 setGridFocus(index);
 const isLine=shape.value==='line';
 if(isLine&&!lineStart){
  lineStart={c,r};cancelLine.disabled=false;syncSquares();
  actionStatus.textContent=position(c-1,r-1)+' selected. Choose the other end on the same row or column.';
  return;
 }
 const from=isLine?lineStart:{c,r};
 if(from.c!==c&&from.r!==r){
  actionStatus.textContent='Choose an end on the same row or column. Terrain unchanged.';return;
 }
 const cells=[];
 for(let y=Math.min(from.r,r);y<=Math.max(from.r,r);y++){
  for(let x=Math.min(from.c,c);x<=Math.max(from.c,c);x++)cells.push({column:x,row:y,kind});
 }
 if(cells.some(cell=>squares[(cell.row-1)*width+cell.column-1].start)){
  actionStatus.textContent='The line crosses a starting square. Terrain unchanged.';return;
 }
 const next=new Map(terrain);
 for(const cell of cells){
  const key=keyAt(cell.column,cell.row);
  if(kind==='erase')next.delete(key);
  else if(next.get(key)?.kind!==kind)next.set(key,cell);
 }
 if(next.size>maxLocalTerrain){
  actionStatus.textContent='That edit would exceed '+maxLocalTerrain+' terrain squares. Terrain unchanged.';return;
 }
 if(next.size!==terrain.size||[...next].some(([key,value])=>terrain.get(key)!==value)){
  lastTerrain=new Map(terrain);undo.disabled=false;
  terrain.clear();for(const [key,value] of next)terrain.set(key,value);
 }
 clearLine();
 actionStatus.textContent=isLine?'Applied to '+cells.length+' squares: '+terrainLabel(kind)+'.':position(c-1,r-1)+': '+terrainLabel(terrain.get(keyAt(c,r))?.kind)+'.';
 refresh();
}
document.querySelector('#rough-apply').addEventListener('click',applyTerrain);
for(const el of [column,row])el.addEventListener('keydown',event=>{
 if(event.key==='Enter'){event.preventDefault();applyTerrain();}
});
const edgeColumn=document.querySelector('#edge-column'),edgeRow=document.querySelector('#edge-row');
const edgeAxis=document.querySelector('#edge-axis'),edgeAdd=document.querySelector('#edge-add');
const edgeList=document.querySelector('#edge-list'),edgeStatus=document.querySelector('#edge-status');
const edgeGrid=document.querySelector('#edge-grid');
const edges=new Map(),edgeButtons=new Map(),edgeCells=[];
const edgeLine=document.querySelector('#edge-line'),edgeUndo=document.querySelector('#edge-undo');
const edgeEraseRun=document.querySelector('#edge-erase-run');
let firstEdge=null,previousEdges=null;
function resetWallHistory(){firstEdge=null;previousEdges=null;edgeUndo.disabled=true;}
function rememberWalls(){previousEdges=new Map(edges);edgeUndo.disabled=false;}
edgeLine.addEventListener('change',()=>{firstEdge=null;edgeEraseRun.disabled=!edgeLine.checked;if(!edgeLine.checked)edgeEraseRun.checked=false;syncEdges();});
edgeEraseRun.addEventListener('change',()=>{firstEdge=null;syncEdges();});
edgeUndo.addEventListener('click',()=>{
 if(!previousEdges)return;
 edges.clear();for(const [key,edge] of previousEdges)edges.set(key,edge);
 resetWallHistory();syncEdges();refresh();
 edgeStatus.textContent='Last wall edit undone.';
});
const edgeKey=edge=>[edge.x,edge.y,edge.axis].join(',');
const edgeLabel=({x,y,axis})=>position(x,y)+', '+(axis==='east'?'right edge':'bottom edge');
for(const [control,count] of [[edgeColumn,localOpening.width],[edgeRow,localOpening.height]]){
 for(let n=1;n<=count;n++)control.add(new Option(n,n));
}
for(let y=0;y<localOpening.height;y++)for(let x=0;x<localOpening.width;x++){
 const cell=document.createElement('div'),hint=document.createElement('span');
 cell.className='edge-cell';hint.setAttribute('aria-hidden','true');cell.append(hint);edgeGrid.append(cell);
 edgeCells.push({x,y,cell,hint});
 for(const axis of ['east','south']){
  if(axis==='east'?x===localOpening.width-1:y===localOpening.height-1)continue;
  const edge={x,y,axis},key=edgeKey(edge),button=document.createElement('button');
  button.type='button';button.tabIndex=-1;button.dataset.axis=axis;
  button.setAttribute('aria-label',edgeLabel(edge));button.title=edgeLabel(edge);
  button.addEventListener('click',()=>{
   edgeColumn.value=x+1;edgeRow.value=y+1;edgeAxis.value=axis;
   if(!edgeLine.checked&&edges.has(key))removeEdge(key);else addEdge(edge);
  });
  edgeButtons.set(key,button);cell.append(button);
 }
}
function removeEdge(key){
 rememberWalls();firstEdge=null;edges.delete(key);syncEdges();refresh();
 edgeStatus.textContent='Wall removed. '+edges.size+' of '+maxLocalEdges+' walls placed.';
}
function syncEdges(){
 for(const [key,button] of edgeButtons)button.setAttribute('aria-pressed',String(edges.has(key)));
 edgeList.replaceChildren();
 for(const [key,edge] of edges){
  const item=document.createElement('li'),remove=document.createElement('button');
  item.textContent=edgeLabel(edge)+' ';
  remove.type='button';remove.textContent='Remove';remove.setAttribute('aria-label','Remove wall at '+edgeLabel(edge));
  remove.addEventListener('click',()=>{
   removeEdge(key);edgeAdd.focus();
  });
  item.append(remove);edgeList.append(item);
 }
 edgeStatus.textContent=edges.size+' of '+maxLocalEdges+' walls placed.';
}
edgeAdd.addEventListener('click',()=>addEdge({x:Number(edgeColumn.value)-1,y:Number(edgeRow.value)-1,axis:edgeAxis.value}));
function addEdge(edge){
 if((edge.axis==='east'&&edge.x===localOpening.width-1)||(edge.axis==='south'&&edge.y===localOpening.height-1)){
  edgeStatus.textContent='Choose an edge between two squares, not the outside of the map.';return;
 }
 const key=edgeKey(edge);
 if(edgeLine.checked){
  if(!firstEdge){firstEdge=edge;edgeStatus.textContent=edgeLabel(edge)+' selected. Choose another edge on the same grid line to '+(edgeEraseRun.checked?'erase':'place')+' walls.';return;}
  const axis=edge.axis, fixed=axis==='east'?'x':'y',vary=axis==='east'?'y':'x';
  if(firstEdge.axis!==axis||firstEdge[fixed]!==edge[fixed]){
   edgeStatus.textContent='Choose another edge on the same grid line. Walls unchanged.';return;
  }
  const next=new Map(edges);
  for(let n=Math.min(firstEdge[vary],edge[vary]);n<=Math.max(firstEdge[vary],edge[vary]);n++){
   const item={...edge,[vary]:n};if(edgeEraseRun.checked)next.delete(edgeKey(item));else next.set(edgeKey(item),item);
  }
  if(next.size>maxLocalEdges){edgeStatus.textContent='That run would exceed '+maxLocalEdges+' walls. Walls unchanged.';return;}
  firstEdge=null;
  if(next.size!==edges.size){rememberWalls();edges.clear();for(const [k,v] of next)edges.set(k,v);}
  syncEdges();refresh();return;
 }
 if(edges.has(key)){edgeStatus.textContent='That wall is already placed.';return;}
 if(edges.size>=maxLocalEdges){edgeStatus.textContent='Remove a wall before adding more than '+maxLocalEdges+'.';return;}
 rememberWalls();edges.set(key,edge);syncEdges();refresh();
}
syncEdges();
function refresh(){
 syncSquares();
 for(const {x,y,cell,hint} of edgeCells){
  const kind=terrain.get(keyAt(x+1,y+1))?.kind;
  const square=squares[y*width+x];
  cell.dataset.kind=kind??'';
  hint.textContent=square.button.textContent==='·'?'':square.button.textContent;
 }
 const values=Object.fromEntries(entries.map(([key,,example])=>[key,typeof example==='number'?controls.get(key).valueAsNumber:controls.get(key).value]));
 for(const el of controls.values())el.removeAttribute('aria-invalid');
 if(terrain.size)values.terrainSquares=[...terrain.values()];
 if(edges.size)values.movementEdges=[...edges.values()];
 const missing=entries.find(([key])=>!controls.get(key).value);
 if(missing){status.textContent='Enter '+missing[1].toLowerCase()+'.';download.disabled=true;return null;}
 try{
  const {id,...result}=localEncounter(values);
  status.textContent='Ready to download. No table has been created.';download.disabled=false;return result;
 }catch(error){
  const key=error.message.match(/: (\w+)\.$/)?.[1];
  controls.get(key)?.setAttribute('aria-invalid','true');
  const title=entries.find(([name])=>name===key)?.[1];
  status.textContent=title?'Check '+title.toLowerCase()+'. Use the stated number range or plain text without angle brackets or extra spaces.':error.message;
  download.disabled=true;return null;
 }
}
const wayPicker=document.querySelector('#waymark-file');
const wayStatus=document.querySelector('#waymark-status'),wayPanel=document.querySelector('#waymark-map');
const wayRough=document.querySelector('#waymark-rough'),wayWall=document.querySelector('#waymark-wall');
const wayList=document.querySelector('#waymark-preview'),wayApply=document.querySelector('#waymark-apply');
const wayExclusions=document.querySelector('#waymark-exclusions');
const wayExcludedLayers=document.querySelector('#waymark-excluded-layers');
const wayPaintOnly=document.querySelector('#waymark-paint-only');
const wayEdgesPanel=document.querySelector('#waymark-edges');
const wayEdgesList=document.querySelector('#waymark-edge-list');
const wayEdgesStatus=document.querySelector('#waymark-edge-status');
const wayEdgesApply=document.querySelector('#waymark-edge-apply');
let pendingWayEdges=null;
function previewWayEdges(walls){
 if(!walls?.length)return;
 wayEdgesPanel.hidden=false;
 try{
  pendingWayEdges=mapWaymarkWalls(walls);
  for(const edge of pendingWayEdges){
   const item=document.createElement('li');
   item.textContent=edgeLabel(edge);wayEdgesList.append(item);
  }
  wayEdgesApply.disabled=false;
  wayEdgesStatus.textContent=pendingWayEdges.length+' movement edges ready. Existing movement walls will be replaced.';
 }catch(error){wayEdgesStatus.textContent=error.message+' No movement walls imported.';}
}
wayEdgesApply.addEventListener('click',()=>{
 if(!pendingWayEdges)return;
 try{checkRoutes([...terrain.values()],pendingWayEdges);}
 catch(error){wayEdgesStatus.textContent=error.message+' Movement walls unchanged.';return;}
 resetWallHistory();edges.clear();for(const edge of pendingWayEdges)edges.set(edgeKey(edge),edge);
 syncEdges();refresh();
 wayPicker.focus();clearWaymark();
 wayStatus.textContent='Movement walls replaced. Painted terrain and encounter text were not changed.';
});
let wayTiles=null,wayCells=null,wayRequest=0,wayExcluded=[];
const layerNames={walls:'drawn wall',rooms:'room',paths:'path',assets:'placed prop'};
function describeExclusions(){
 const counts=wayExcluded.map(({key,count})=>count+' '+layerNames[key]+(count===1?'':'s')).join(', ');
 return 'Not imported with painted terrain: '+counts+'. Drawn walls are edges, not blocked squares. The Waymark file will not change.';
}
function clearWaymark(){
 pendingWayEdges=null;wayEdgesPanel.hidden=true;wayEdgesApply.disabled=true;wayEdgesList.replaceChildren();wayEdgesStatus.textContent='';
 wayExcluded=[];wayExclusions.hidden=true;wayExcludedLayers.textContent='';wayPaintOnly.checked=false;
 ++wayRequest;wayTiles=null;wayCells=null;wayPanel.hidden=true;wayApply.disabled=true;wayList.replaceChildren();
}
function reviewWaymark(){
 wayList.replaceChildren();wayCells=null;wayApply.disabled=true;
 if(!wayTiles)return;
 try{
  wayCells=mapWaymarkTerrain(wayTiles,wayRough.value,wayWall.value);
  for(const cell of wayCells){
   const item=document.createElement('li');
   item.textContent=position(cell.column-1,cell.row-1)+': '+terrainLabel(cell.kind);
   wayList.append(item);
  }
  if(wayExcluded.length&&!wayPaintOnly.checked){
   wayStatus.textContent='Confirm painted tiles only before replacing terrain.';
   return;
  }
  wayApply.disabled=false;
  wayStatus.textContent='Ready to replace opening terrain with '+wayCells.length+' squares. All other squares will be open.';
 }catch(error){wayStatus.textContent=error.message+' Terrain unchanged.';}
}
for(const selector of [wayRough,wayWall,wayPaintOnly])selector.addEventListener('change',reviewWaymark);
wayPicker.addEventListener('change',async()=>{
 const file=wayPicker.files[0];
 if(!file)return;
 wayPicker.value='';clearWaymark();const request=wayRequest;
 wayStatus.textContent='Checking Waymark export…';
 try{
  if(file.size>8192)throw Error('Choose a Waymark JSON file no larger than 8 KiB.');
  let value;
  try{value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));}
  catch{throw Error('Could not read valid UTF-8 Waymark JSON.');}
  const {tiles,excluded}=inspectWaymarkTerrain(value);
  if(request!==wayRequest)return;
  wayTiles=tiles;wayExcluded=excluded;
  wayExclusions.hidden=!excluded.length;
  if(excluded.length)wayExcludedLayers.textContent=describeExclusions();
  const materials=[...new Set(tiles)];
  for(const selector of [wayRough,wayWall])
   selector.replaceChildren(new Option('None',''),...materials.map(key=>new Option(waymarkMaterials[key],key)));
  wayPanel.hidden=false;reviewWaymark();previewWayEdges(value.walls);
 }catch(error){if(request===wayRequest)wayStatus.textContent=error.message+' Terrain unchanged.';}
});
document.querySelector('#waymark-cancel').addEventListener('click',()=>{
 wayPicker.focus();clearWaymark();wayStatus.textContent='Waymark preview discarded. Terrain unchanged.';
});
wayApply.addEventListener('click',()=>{
 if(!wayCells||wayExcluded.length&&!wayPaintOnly.checked)return;
 lastTerrain=new Map(terrain);undo.disabled=false;clearLine();
 terrain.clear();for(const cell of wayCells)terrain.set(keyAt(cell.column,cell.row),cell);
 actionStatus.textContent='';
 wayPicker.focus();clearWaymark();wayStatus.textContent='Opening terrain replaced. Encounter text and stats were not changed.';
 refresh();
});
const picker=document.querySelector('#import-file');
const importStatus=document.querySelector('#import-status');
const review=document.querySelector('#import-review');
const preview=document.querySelector('#import-preview');
let pending=null,selection=0;
function clearPreview(){pending=null;review.hidden=true;preview.replaceChildren();}
picker.addEventListener('change',async()=>{
 const file=picker.files[0];
 if(!file)return;
 const selected=++selection;
 picker.value=''; // Selecting the same file again should work.
 clearPreview();importStatus.textContent='Checking encounter file…';
 try{
  if(file.size>8192)throw Error('Choose a JSON file no larger than 8 KiB.');
  let parsed;
  try{parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));}
  catch{throw Error('Could not read valid UTF-8 encounter JSON.');}
  const {id,...values}=localEncounter(parsed);
  if(selected!==selection)return;
  for(const [key,label] of entries){
   const dt=document.createElement('dt'),dd=document.createElement('dd');
   dt.textContent=label;dd.textContent=values[key];preview.append(dt,dd);
  }
  const cells=localTerrainSquares(values);
  for(const cell of cells.length?cells:[null]){
   const dt=document.createElement('dt'),dd=document.createElement('dd');
   dt.textContent=cell?terrainLabel(cell.kind):'Terrain';
   dd.textContent=cell?position(cell.column-1,cell.row-1):'None';
   preview.append(dt,dd);
  }
  for(const edge of values.movementEdges??[]){
   const dt=document.createElement('dt'),dd=document.createElement('dd');
   dt.textContent='Movement wall';dd.textContent=edgeLabel(edge);preview.append(dt,dd);
  }
  pending=values;review.hidden=false;
  importStatus.textContent='Valid encounter. Review the preview before replacing any fields.';
 }catch(error){
  if(selected===selection)importStatus.textContent=error.message+' The editor fields were not changed.';
 }
});
document.querySelector('#import-apply').addEventListener('click',()=>{
 if(!pending)return;
 for(const [key] of entries)controls.get(key).value=pending[key];
 terrain.clear();
 for(const cell of localTerrainSquares(pending))terrain.set(keyAt(cell.column,cell.row),cell);
 clearWaymark();wayStatus.textContent='';
 resetStroke();terrainKind.value='rough';column.value='';row.value='';actionStatus.textContent='';
 resetWallHistory();edges.clear();for(const edge of pending.movementEdges??[])edges.set(edgeKey(edge),edge);syncEdges();
 clearPreview();refresh();controls.get('title').focus();
 importStatus.textContent='Preview loaded. Edit the fields and download a new copy when ready.';
});
document.querySelector('#import-cancel').addEventListener('click',()=>{
 picker.focus();clearPreview();importStatus.textContent='Preview discarded. The editor fields were not changed.';
});
form.addEventListener('input',refresh);
document.querySelector('#example').addEventListener('click',()=>{
 if((terrain.size||edges.size||[...controls.values(),column,row].some(el=>el.value||el.validity.badInput))&&!confirm('Replace the current fields with the example?'))return;
 for(const [key,,example] of entries)controls.get(key).value=example;
 clearWaymark();wayStatus.textContent='';
 resetWallHistory();edges.clear();syncEdges();
 resetStroke();terrainKind.value='rough';terrain.clear();column.value='';row.value='';actionStatus.textContent='';
 refresh();controls.get('title').focus();
});
form.addEventListener('submit',event=>{
 event.preventDefault();const result=refresh();if(!result)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)+'\n'],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download='local-encounter.json';link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
});
refresh();
