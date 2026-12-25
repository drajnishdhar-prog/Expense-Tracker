// Lets the Expense Tracker install as an app and open without internet.
// It only keeps the app's own files. Your expenses never pass through here.
const CACHE = "expense-app-v1";
const PAGE = "./index.html";
const LIBS = [
  "https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(async cache => {
    await cache.add(new Request(PAGE, { cache: "reload" }));
    // Extras: a slow or blocked one must not stop the install
    await Promise.all(["./manifest.json", "./icon-512.png"].concat(LIBS).map(u => cache.add(u).catch(() => {})));
  }));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("expense-app-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// The page: newest version from the internet; the saved copy if there is no internet or it is very slow
async function page() {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(PAGE);
  const fresh = fetch(PAGE, { cache: "no-cache" }).then(async res => {
    if (res.ok) await cache.put(PAGE, res.clone());
    return res.ok || !saved ? res : saved;
  });
  if (!saved) return fresh;
  fresh.catch(() => {});
  return Promise.race([fresh.catch(() => saved), new Promise(done => setTimeout(() => done(saved), 4000))]);
}

async function savedFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request.url);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request.url, res.clone());
  return res;
}

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const scope = new URL(self.registration.scope), url = new URL(req.url);
  if (req.mode === "navigate" && url.origin === scope.origin && [scope.pathname, scope.pathname + "index.html"].includes(url.pathname)) event.respondWith(page());
  else if (LIBS.includes(req.url) || url.href === scope.href + "icon-512.png") event.respondWith(savedFirst(req));
});
