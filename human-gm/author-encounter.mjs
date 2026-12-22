import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const routes = new Map([
 ['/', ['text/html', './author-encounter.html']],
 ['/editor.mjs', ['text/javascript', './encounter-editor.mjs']],
 ['/local-encounter.mjs', ['text/javascript', '../web/local-encounter.mjs']],
]);
const headers = {
 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
export function createEncounterEditor(){
 const server=createServer((req,res)=>{
  const host='127.0.0.1:'+server.address().port;
  if(req.headers.host!==host||(req.headers.origin&&req.headers.origin!=='http://'+host)||
     ![undefined,'none','same-origin'].includes(req.headers['sec-fetch-site'])){
   res.writeHead(403,headers);return res.end();
  }
  const asset=req.method==='GET'&&routes.get(req.url);
  if(!asset){res.writeHead(404,headers);return res.end();}
  res.writeHead(200,{...headers,'Content-Type':asset[0]+'; charset=utf-8'});
  res.end(readFileSync(new URL(asset[1],import.meta.url)));
 });
 return {server,listen:()=>server.listen(0,'127.0.0.1')};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const {server,listen}=createEncounterEditor();
 server.once('listening',()=>console.log('Open http://127.0.0.1:'+server.address().port+'/ in a local browser. Ctrl+C to stop.'));
 listen();
}
