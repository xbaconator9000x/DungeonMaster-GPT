import assert from 'node:assert/strict';
import { once } from 'node:events';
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
