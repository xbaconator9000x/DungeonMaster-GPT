import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readWaymarkTerrain, mapWaymarkTerrain, mapWaymarkWalls } from '../web/local-encounter.mjs';
import { createEncounterEditor } from './author-encounter.mjs';
const {server,listen}=createEncounterEditor();
listen();await once(server,'listening');
assert.equal(server.address().address,'127.0.0.1');
const url='http://127.0.0.1:'+server.address().port;
try{
 const page=await fetch(url+'/');
 assert.equal(page.status,200);assert.match(page.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 assert.match(await page.text(),/Draft a local encounter/);
 for(const route of ['/editor.mjs','/local-encounter.mjs']){
  const r=await fetch(url+route);assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/javascript/);
 }
 for(const route of ['/view','/act','/package.json','/private-save.json','/?file=private-save.json'])assert.equal((await fetch(url+route)).status,404);
 assert.equal((await fetch(url+'/',{method:'POST',body:'{}'})).status,404);
 assert.equal((await fetch(url+'/',{headers:{Origin:'https://example.test'}})).status,403);
 console.log('Only fixed encounter editor assets are exposed on the exact local origin.');
}finally{server.close();await once(server,'close');}

const makeTiles=(kind,indices)=>Array.from({length:80},(_,i)=>indices.includes(i)?kind:'grass');
const painted={version:1,title:'Test bank',width:10,height:8,lighting:'day',tone:50,
 tiles:makeTiles('water',[0,79]),paths:[],rooms:[],assets:[]}; // Older v1, without walls.
assert.deepEqual(mapWaymarkTerrain(readWaymarkTerrain(painted),'','water'),[
 {row:1,column:1,kind:'wall'},{row:8,column:10,kind:'wall'},
]);
assert.throws(()=>readWaymarkTerrain({...painted,tiles:makeTiles('__proto__',[1])}),/invalid painted tiles/);
assert.throws(()=>mapWaymarkTerrain(readWaymarkTerrain(painted),'grass',''),/at most 16/);
assert.throws(()=>mapWaymarkTerrain(readWaymarkTerrain({...painted,tiles:makeTiles('water',[1,10])}),'','water'),/open squares connected/);

const wall=(a,b)=>({a,b,material:'stone'});
assert.deepEqual(mapWaymarkWalls([wall([5,7],[5,5]),wall([5,5],[5,6]),wall([2,4],[3,4])]),[
 {x:4,y:5,axis:'east'},{x:4,y:6,axis:'east'},{x:2,y:3,axis:'south'},
]);
for(const bad of [[0,1,0,2],[1,1,2,2],[1.05,1,1.05,2],[1,1,1,1],[1,1,1,9]])
 assert.throws(()=>mapWaymarkWalls([wall(bad.slice(0,2),bad.slice(2))]),/grid-snapped/);
assert.throws(()=>mapWaymarkWalls([1,2,3].map(x=>wall([x,0],[x,8]))),/16 unique/);
