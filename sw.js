/* ゲーム一式を端末に保存し、通信がないときはそこから起動する。
   index.html だけを更新した場合も、次にオンラインで開いたときに新しい版へ入れ替わる。 */
const PREFIX = 'moonlit-roofs-', CACHE = PREFIX + 'v12';
const FILES = ['index.html', 'three.min.js', 'manifest.json', 'icon-180.png', 'icon-512.png', 'font-title.woff2', 'font-text.woff2', 'font-bold.woff2'];
const fresh = u => new Request(u, { cache: 'no-cache' });

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(fresh))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), base = new URL('./', self.registration.scope);
  if (e.request.method !== 'GET' || url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  const name = url.pathname.slice(base.pathname.length) || 'index.html';
  if (!FILES.includes(name)) return;
  const key = new URL(name, base).href;
  const net = fetch(fresh(key)).then(async r => {
    if (!r.ok) throw new Error(r.status);
    await (await caches.open(CACHE)).put(key, r.clone());
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const saved = await (await caches.open(CACHE)).match(key);
    if (!saved) return net;
    if (name !== 'index.html') { net.catch(() => {}); return saved; }
    // 本体は最新を優先。3秒待っても届かなければ保存版で始める
    const wait = new Promise(r => setTimeout(() => r(saved), 3000));
    return Promise.race([net.catch(() => saved), wait]);
  })());
});
