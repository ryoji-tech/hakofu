/* 箱譜ツール：電波がなくても開けるように、ページを端末に覚えておく。
   電波があるときは新しい版を取りに行き（3秒まで待つ）、だめなら覚えている版を開く。
   曲のデータはここでは扱わない（端末の localStorage に入っている）。 */
const CACHE = 'hakofu-v1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  /* github.io はほかのツールと同じ場所になるので、消すのは自分の分だけ */
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('hakofu-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function fromNetwork(url, isPage){
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 3000);
  try{
    const res = await fetch(url, {cache: 'no-cache', signal: ctl.signal});
    if(!res.ok || res.redirected) return null;
    /* 会場のWi-Fiのログイン画面などを、アプリとして覚えないようにする */
    if(isPage && !(await res.clone().text()).includes('id="score"')) return null;
    return res;
  }catch(e){ return null; }
  finally{ clearTimeout(timer); }
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if(req.method !== 'GET' || url.origin !== location.origin) return;
  const isPage = req.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const fresh = await fromNetwork(req.url, isPage);
    if(fresh){ await cache.put(isPage ? './index.html' : req, fresh.clone()); return fresh; }
    const saved = await cache.match(isPage ? './index.html' : req, {ignoreSearch: true});
    return saved || fetch(req);
  })());
});
