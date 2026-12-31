/* Офлайн-оболочка «Общих списков»: страница и модули Firebase */
const VERSION = "lists-v1";
const CACHE = "lists-shell-" + VERSION;
const PAGE = "./index.html";
const LIBS = [
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"
];

self.addEventListener("install", function (event) {
  event.waitUntil((async function () {
    const cache = await caches.open(CACHE);
    try { await cache.add(new Request(PAGE, { cache: "reload" })); } catch (e) { }
    await Promise.all(LIBS.map(function (u) {
      return cache.add(new Request(u, { mode: "cors" })).catch(function () { });
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", function (event) {
  event.waitUntil((async function () {
    const keys = await caches.keys();
    await Promise.all(keys.filter(function (k) {
      return k.indexOf("lists-shell-") === 0 && k !== CACHE;
    }).map(function (k) { return caches.delete(k); }));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", function (event) {
  const req = event.request;
  if (req.method !== "GET") return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }

  const sameOrigin = url.origin === self.location.origin;
  const isPage = req.mode === "navigate" || (sameOrigin && (url.pathname === "/lists/" || url.pathname === "/lists/index.html"));
  const isLib = url.hostname === "www.gstatic.com" && url.pathname.indexOf("/firebasejs/") === 0;

  if (isPage) {
    event.respondWith((async function () {
      const cache = await caches.open(CACHE);
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) { try { await cache.put(PAGE, fresh.clone()); } catch (e) { } }
        return fresh;
      } catch (e) {
        const hit = await cache.match(PAGE);
        if (hit) return hit;
        return new Response("Нет связи, а копии страницы на этом устройстве ещё нет. Открой её один раз с интернетом.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }
    })());
    return;
  }

  if (sameOrigin || isLib) {
    event.respondWith((async function () {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req, { ignoreVary: true });
      if (hit) return hit;
      try {
        const fresh = await fetch(req);
        if (fresh && (fresh.ok || fresh.type === "opaque")) { try { await cache.put(req, fresh.clone()); } catch (e) { } }
        return fresh;
      } catch (e) {
        return new Response("", { status: 504 });
      }
    })());
  }
});
