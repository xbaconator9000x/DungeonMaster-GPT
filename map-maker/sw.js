'use strict';
const cacheName='waymark-map-maker-v9-mapwide-ink-wash';
self.addEventListener('install',event=>{event.waitUntil(caches.open(cacheName).then(c=>c.addAll(['./','./index.html','./style.css','./art.js','./asset-catalog.js','./asset-suites.js','./packs-homes.js','./packs-town.js','./packs-wild.js','./packs-dungeon.js','./packs-misc.js','./ink-assets.js','./prop-maker.js','./editor.js'])).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('waymark-map-maker-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==location.origin||!url.pathname.startsWith(new URL(self.registration.scope).pathname))return;
 event.respondWith(caches.open(cacheName).then(async cache=>{
  try{const res=await fetch(event.request);if(res.ok)await cache.put(event.request,res.clone());return res;}catch(error){const cached=await cache.match(event.request);if(cached)return cached;if(event.request.mode==='navigate')return cache.match('./index.html');throw error;}
 }));
});
