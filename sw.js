'use strict';

const APP_VERSION = '1.11.0';
const CACHE_NAME = 'skycast-static-' + APP_VERSION;
const API_CACHE_NAME = 'skycast-api-v1';
const MAX_API_ENTRIES = 40;
let isTrimmingApi = false;

const STATIC_ASSETS = [
  './index.html',
  './manifest.json',
  './css/app.css?v=1.11.0',
  './css/astro-map.css?v=1.11.0',
  './js/theme-init.js?v=1.11.0',
  './js/core.js?v=1.11.0',
  './js/icons.js?v=1.11.0',
  './js/storage.js?v=1.11.0',
  './js/api.js?v=1.11.0',
  './js/chart.js?v=1.11.0',
  './js/app.js?v=1.11.0',
  './js/astro-math.js?v=1.11.0',
  './js/astro-map.js?v=1.11.0',
  './assets/astro/earth-day.jpg',
  './assets/astro/earth-night.jpg',
  './assets/astro/moon.jpg',
  './icons/icon.svg',
  './icons/icon-maskable.svg',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png'
];

// Cache only forecast & air-quality API responses (not autocomplete or reverse geocoding).
const CACHEABLE_API_ORIGINS = [
  'https://api.open-meteo.com',
  'https://ensemble-api.open-meteo.com',
  'https://air-quality-api.open-meteo.com'
];

function isAppShellPath(pathname) {
  const scopePath = new URL('./', self.registration.scope).pathname;
  return pathname === scopePath || pathname === scopePath + 'index.html';
}

function offlineHtmlResponse() {
  return new Response(
    '<!DOCTYPE html><html lang="ru"><meta charset="UTF-8"><title>SkyCast — Офлайн</title><body><h1>Нет подключения к интернету</h1></body></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

async function trimCache(cacheName, maxEntries) {
  if (isTrimmingApi) return;
  isTrimmingApi = true;
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length <= maxEntries) return;
    const excess = keys.length - maxEntries;
    for (let i = 0; i < excess; i++) {
      await cache.delete(keys[i]);
    }
  } finally {
    isTrimmingApi = false;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(STATIC_ASSETS.map((url) => new Request(url, { cache: 'reload' })))
    )
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING' || (event.data && event.data.type === 'SKIP_WAITING')) {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => k.startsWith('skycast-') && k !== CACHE_NAME && k !== API_CACHE_NAME)
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Network-first with bounded cache for weather & AQI APIs
  if (CACHEABLE_API_ORIGINS.includes(url.origin)) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(API_CACHE_NAME)
              .then((cache) => cache.put(event.request, clone))
              .then(() => trimCache(API_CACHE_NAME, MAX_API_ENTRIES))
              .catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches.open(API_CACHE_NAME)
            .then((cache) => cache.match(event.request))
            .then((cached) =>
              cached || new Response(JSON.stringify({ error: 'offline' }), {
                status: 503,
                headers: { 'Content-Type': 'application/json' }
              })
            )
        )
    );
    return;
  }

  // Pass through other cross-origin requests natively (geocoding, reverse-geocoding)
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML document navigations (only cache matching-version app-shell into ./index.html)
  if (event.request.mode === 'navigate' || event.request.destination === 'document') {
    if (isAppShellPath(url.pathname)) {
      event.respondWith(
        fetch(event.request)
          .then((response) => {
            if (response && response.ok) {
              const textClone = response.clone();
              const cacheClone = response.clone();
              textClone.text()
                .then((html) => {
                  if (html.indexOf('SkyCast v' + APP_VERSION) !== -1) {
                    return caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', cacheClone));
                  }
                })
                .catch(() => {});
            }
            return response;
          })
          .catch(() =>
            caches.open(CACHE_NAME)
              .then((cache) => cache.match('./index.html'))
              .then((cached) => cached || offlineHtmlResponse())
          )
      );
    } else {
      event.respondWith(
        fetch(event.request)
          .catch(() => caches.open(CACHE_NAME).then((cache) => cache.match(event.request)).then((cached) => cached || new Response('Offline', { status: 503 })))
      );
    }
    return;
  }

  // Cache-first for same-origin static assets inside CACHE_NAME with destination-aware fallback
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request)
          .then((response) => {
            if (response && response.status === 200 && response.type === 'basic') {
              const clone = response.clone();
              cache.put(event.request, clone).catch(() => {});
            }
            return response;
          })
          .catch(() => {
            if (event.request.destination === 'image') return Response.error();
            return new Response('', { status: 503, statusText: 'Offline' });
          });
      })
    )
  );
});
