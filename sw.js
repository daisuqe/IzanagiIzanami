// イザナギイザナミ オフライン対応（Service Worker）
// ・最初に開いたとき、ゲームに要るファイルを端末に保存する
// ・読み込みは「ネットワーク優先」：オンラインのときは毎回最新版を取りに行き、取れたら保存し直す。
//   オフラインのときだけ保存した版を返す（更新はこれまでどおり届く）
// ・?v= などが付いていても、保存した版が見つかるようにする（ignoreSearch）
// ・ほかのサイト（フレンズのサーバなど）への通信は扱わない
const CACHE = 'izanagi-izanami-v1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'yodaka.woff', 'yodaka.ttf', 'apple-touch-icon.png', 'favicon-16.png', 'favicon-32.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // このゲームの古い保存だけ消す（caches は同じサイトのほかのゲームと共通なので）
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('izanagi-izanami') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const isPage = req.mode === 'navigate';
  e.respondWith(fetch(req, { cache: 'no-cache' })
    .then(res => {
      if (res.ok) {
        const copy = res.clone();
        // ページは ?v= などを外した index.html として保存し直す（オフラインで開くときに見つかるように）
        caches.open(CACHE).then(c => c.put(isPage ? 'index.html' : req, copy));
      }
      return res;
    })
    .catch(() => caches.open(CACHE)   // このゲームの保存だけを見る
      .then(c => c.match(isPage ? 'index.html' : req, { ignoreSearch: true })
        .then(hit => hit || (isPage ? c.match('./') : undefined)))
      .then(hit => hit || Response.error())));
});
