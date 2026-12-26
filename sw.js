// Cool Care — Lightweight Service Worker for GitHub Pages (subpath-safe, zero-cost offline shell)
// Bump CACHE_VERSION whenever you want to force-refresh all cached app files.
const CACHE_VERSION = "coolcare-v1";

const APP_SHELL = [
  "./",
  "./index.html",
  "./records.html",
  "./bill.html",
  "./manifest.json",
  "./css/styles.css",
  "./js/config.js",
  "./js/utils.js",
  "./js/firebase.js",
  "./js/pdf.js",
  "./js/signature.js",
  "./js/pwa.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
];

// Only cache known static external CDNs (never cache Firestore/Auth API calls)
function isCacheableExternal(url) {
  if (url.hostname === "cdn.tailwindcss.com") return true;
  if (url.hostname === "cdnjs.cloudflare.com") return true;
  if (url.hostname === "fonts.googleapis.com") return true;
  if (url.hostname === "fonts.gstatic.com") return true;
  if (url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/")) return true;
  return false;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("coolcare-") && k !== CACHE_VERSION)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Network-first for same-origin HTML/CSS/JS so GitHub Pages updates apply immediately when online
async function networkFirst(request, isNavigation) {
  const cache = await caches.open(CACHE_VERSION);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreSearch: isNavigation });
    if (cached) return cached;
    if (isNavigation) {
      const fallback = await cache.match("./index.html");
      if (fallback) return fallback;
    }
    return new Response("Offline — please reconnect once to load this page.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

// Stale-while-revalidate for icons and pinned static CDN assets (Tailwind, jsPDF, Fonts, Firebase SDK)
async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_VERSION);
  const cached = await cache.match(request);
  const fetchPromise = fetch(request)
    .then((response) => {
      if (response && (response.ok || response.type === "opaque")) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => cached);

  return cached || fetchPromise;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  if (url.origin === self.location.origin) {
    if (url.pathname.endsWith(".png") || url.pathname.endsWith(".ico") || url.pathname.endsWith(".svg")) {
      event.respondWith(staleWhileRevalidate(request));
      return;
    }
    event.respondWith(networkFirst(request, request.mode === "navigate"));
    return;
  }

  if (isCacheableExternal(url)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
