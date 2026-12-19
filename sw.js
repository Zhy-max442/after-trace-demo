const CACHE_NAME='after-trace-library-v14';
const PRECACHE=[
  './','index.html','styles.css?v=14','lib/jszip.min.js?v=14','fixtures.js?v=14','library.js?v=14','device-adapter.js?v=14','app.js?v=14',
  'logo.svg','manifest.webmanifest','lib/Wesnoth-GPL-2.0.txt',
  'assets/helen.jpg','assets/helen-reading.mp3','assets/labrador.jpg','assets/dogs-breathing-preview.mp3',
  'assets/amada-dog-barking.ogg','assets/george-single-bark.ogg','assets/konrad.png','assets/wesnoth.jpg',
  'assets/wesnoth-preview.ogg','assets/trace-one.jpg'
];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME);
  await cache.addAll(PRECACHE.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key!==CACHE_NAME&&/^(after-trace-library-v|at-demo-v)\d/.test(key)).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));
async function partial(request, cached){
  const slice=/^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range')||'');
  if(!slice)return cached;
  const blob=await cached.blob();
  if(!blob.size||!(slice[1]||slice[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+blob.size}});
  const start=slice[1]?Number(slice[1]):Math.max(0,blob.size-Number(slice[2]));
  const end=slice[1]&&slice[2]?Math.min(blob.size-1,Number(slice[2])):blob.size-1;
  if(start<0||start>=blob.size||end<start) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+blob.size}});
  return new Response(blob.slice(start,end+1),{status:206,headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+blob.size,
    'Content-Length':end-start+1,'Content-Type':cached.headers.get('Content-Type')||blob.type}});
}
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!request.url.startsWith(self.registration.scope))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_NAME);
    if(request.mode==='navigate'){
      try{
        const online=await fetch(request,{cache:'no-store'});
        if(online.ok) return online;
        return (await cache.match('index.html'))||online;
      }catch(_){return (await cache.match('index.html'))||Response.error()}
    }
    const cached=await cache.match(request);
    return cached?partial(request,cached):fetch(request);
  })());
});
