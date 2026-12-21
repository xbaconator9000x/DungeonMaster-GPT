import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url), {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.dirname(fileURLToPath(import.meta.url));
const selected=process.env.WAYMARK_ART_ONLY||'';
const artScripts=['art.js','asset-catalog.js','asset-suites.js','packs-homes.js','packs-town.js','packs-wild.js','packs-dungeon.js','packs-misc.js','packs-tech.js'];
const filetypes={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json'};
const server=createServer(async(req,res)=>{
 let url=new URL(req.url,'http://localhost').pathname;
 try{
  if(url==='/__artcheck'&&selected){
   const names=artScripts.filter(f=>f===selected||!f.startsWith('packs-'));
   res.setHeader('Content-Type','text/html');res.end('<!doctype html>'+names.map(f=>'<script src="/'+f+'"></script>').join(''));return;
  }
  if(url==='/')url='/index.html';
  if(!/^\/[a-zA-Z0-9._-]+$/.test(url))throw Error('Missing file');
  res.setHeader('Content-Type',filetypes[path.extname(url)]||'application/octet-stream');res.end(await readFile(path.join(root,url.slice(1))));
 }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const binary=process.env.CHROMIUM_BIN;
const browser=await chromium.launch(binary?{executablePath:binary,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--single-process']}:{}).catch(e=>{server.close();throw e;});
const base='http://127.0.0.1:'+server.address().port;
const out=process.env.WAYMARK_ART_OUTPUT,pngOut=process.env.WAYMARK_ASSET_PNG_DIR;
const data=b=>Buffer.from(b.split(',')[1],'base64');
try{
 const page=await browser.newPage({viewport:{width:390,height:800},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+(selected?'/__artcheck':'/'));
 const proofs=await page.evaluate(()=>{
  const W=window.WaymarkSuites, A=window.WaymarkArt;
  const png=(key,span,scale)=>{
   const c=document.createElement('canvas');c.width=c.height=span;
   const ctx=c.getContext('2d');ctx.translate(span/2,span/2);ctx.scale(scale,scale);A.asset(ctx,key);
   const d=ctx.getImageData(0,0,span,span).data;
   let drawn=0,minX=span,minY=span,maxX=-1,maxY=-1;for(let i=0;i<d.length;i+=4)if(d[i+3]>12){const x=i/4%span,y=(i/4/span)|0;drawn++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
   return {canvas:c,drawn,pad:Math.min(minX,minY,span-1-maxX,span-1-maxY)};
  };
  return W.catalogue.map(pack=>{
   const cols=Math.max(...pack.families.map(f=>f.variants.length)),cell=134,row=141;
   const board=document.createElement('canvas');board.width=175+cols*cell;board.height=41+pack.families.length*row;
   const ctx=board.getContext('2d');ctx.fillStyle='#252d25';ctx.fillRect(0,0,board.width,board.height);ctx.fillStyle='#f1d8a2';ctx.font='bold 23px system-ui';ctx.fillText(pack.name,14,28);
   const records=[];
   for(const [fi,f] of pack.families.entries()){
    const baseY=41+row*fi;ctx.font='bold 13px system-ui';ctx.fillStyle='#f1d8a2';ctx.fillText(f.name,12,baseY+55);
    for(const [i,name] of f.variants.entries()){
     const key=pack.id+'-'+f.id+'-'+(i+1),x=175+cell*i;
     if(!Object.hasOwn(A.assets,key))continue;
     ctx.fillStyle=(fi+i)%2?'#625c47':'#575946';ctx.fillRect(x,baseY,cell-2,row-2);
     const p=png(key,128,64);ctx.drawImage(p.canvas,x+2,baseY+2);
     ctx.font='11px system-ui';ctx.fillStyle='#f1e5c7';ctx.fillText(name,x+5,baseY+134,cell-11);
     records.push({key,drawn:p.drawn,pad:p.pad,png:p.canvas.toDataURL()});
    }
   }
   return {id:pack.id,records,sheet:board.toDataURL()};
  }).filter(p=>p.records.length>0);
 });
 if(out)await mkdir(out,{recursive:true});
 const all=proofs.flatMap(p=>p.records);
 assert.equal(all.length,selected?all.length:364,'Each planned variant must render');
 assert.ok(all.length);
 const hashes=new Set();
 for(const p of proofs){
  if(out)await writeFile(path.join(out,p.id+'-sheet.png'),data(p.sheet));
  if(pngOut)await mkdir(path.join(pngOut,p.id),{recursive:true});
  for(const r of p.records){
   assert.ok(r.drawn>=28,r.key+' is blank or too small at native size');
   assert.ok(r.pad>=1,r.key+' touches the 2-tile export edge');
   const bytes=data(r.png),h=createHash('sha256').update(bytes).digest('hex');
   assert.ok(!hashes.has(h),r.key+' is a byte-identical duplicate');hashes.add(h);
   if(pngOut)await writeFile(path.join(pngOut,p.id,r.key+'.png'),bytes);
  }
 }
 if(!selected){
  await page.locator('[data-tool=asset]').click();
  const packs=await page.locator('#category').evaluate(e=>Array.from(e.options,o=>o.value));
  assert.equal(packs.length,20);assert.ok(packs.includes('Custom'));
  assert.match(await page.locator('#assetCount').innerText(),/of 394/);
  await page.locator('#assetNext').click();assert.match(await page.locator('#assetCount').innerText(),/31–60 of 394/);
  for(const [pack,key] of [['Futuristic Technology','future-tech-lab-1'],['Artificer Workshop','artificer-workshop-1']]){
   await page.locator('#category').selectOption(pack);
   assert.match(await page.locator('#assetCount').innerText(),/1–4 of 4/);
   await page.locator('[data-asset='+key+']').click();
  }
  await page.locator('#category').selectOption('Forest');
  await page.locator('#assetSearch').fill('pine');
  assert.match(await page.locator('#assetCount').innerText(),/1–1 of 1/);
  await page.locator('[data-asset=forest-tree-2]').click();
  await page.locator('#map').tap({position:{x:120,y:80}});
  const map=await page.evaluate(()=>{
   return JSON.parse(localStorage.getItem('waymark-map-v1'));
  });
  assert.equal(map.assets.at(-1)?.type,'forest-tree-2');
  await page.reload();
  await page.locator('[data-tool=asset]').click();assert.match(await page.locator('#assetCount').innerText(),/of 394/);
  assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('waymark-map-v1')).assets.some(a=>a.type==='forest-tree-2')));
 }
 assert.deepEqual(errors,[]);
 console.log('PASS '+all.length+' distinct transparent artworks across '+proofs.length+' suites'+(selected?'':'; live filter, pagination, touch placement and reload'));
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
