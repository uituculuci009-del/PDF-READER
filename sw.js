/* PDF Reader — service worker: instalare ca aplicație + funcționare offline.
   Când urci o versiune nouă a aplicației, mărește numărul din CACHE (v4, v5...)
   ca telefoanele să primească fișierele noi. / Bump CACHE on each new release. */
var CACHE = "pdf-reader-v3";
var CORE = ["./", "./index.html", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png"];
/* Librăriile PDF de pe CDN, salvate din prima deschidere pentru offline. */
var CDN = [
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js",
  "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js",
  "https://cdn.jsdelivr.net/npm/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js",
  "https://cdn.jsdelivr.net/gh/googlefonts/noto-fonts@main/hinted/ttf/NotoSans/NotoSans-Regular.ttf"
];
self.addEventListener("install", function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    return c.addAll(CORE).then(function(){
      return Promise.all(CDN.map(function(u){ return c.add(u).catch(function(){}); }));
    });
  }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.map(function(k){
      return k === CACHE ? null : caches.delete(k);
    }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener("fetch", function(e){
  if(e.request.method !== "GET") return;
  var url = new URL(e.request.url);
  if(e.request.mode === "navigate"){
    /* Pagina: întâi rețeaua (versiune nouă imediat), offline din cache. */
    e.respondWith(fetch(e.request).then(function(r){
      var copy = r.clone();
      caches.open(CACHE).then(function(c){ c.put("./index.html", copy); });
      return r;
    }).catch(function(){
      return caches.match("./index.html").then(function(r){ return r || caches.match("./"); });
    }));
    return;
  }
  /* Restul (iconițe, manifest, librării CDN): din cache, actualizat în fundal. */
  e.respondWith(caches.match(e.request).then(function(cached){
    var network = fetch(e.request).then(function(r){
      if(r && (r.ok || r.type === "opaque")){
        var copy = r.clone();
        caches.open(CACHE).then(function(c){ c.put(e.request, copy); });
      }
      return r;
    }).catch(function(){ return cached; });
    return cached || network;
  }));
});
