/* 알파 에이전트 — 서비스 워커 (오프라인 껍데기 + 최신 자산 우선) */
'use strict';
var CACHE = 'alpha-agent-v1.6.4';
var ASSETS = [
  './', './index.html', './css/app.css',
  './js/compat.js', './js/core.js', './js/avatars.js', './js/engine.js', './js/data-dt.js', './js/data.js', './js/intent.js', './js/modules.js', './js/home.js',
  './js/studio.js', './js/dreamteam.js', './js/talk.js', './js/hub.js', './js/inspector.js',
  './js/library.js', './js/settings.js', './js/aibar.js', './js/brain.js', './js/hermes.js', './js/parts.js', './js/twin.js', './js/voice.js', './js/knowledge.js', './js/tasks.js', './js/boot.js',
  './manifest.json', './icons/icon-192.png', './icons/favicon-64.png', './icons/brand-mark-96.png', './icons/brand-orb-192.png', './watch/index.html',
  './knowledge/index.json'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS).catch(function () {}); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;   // API 호출은 그대로 통과
  e.respondWith(
    fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) { return hit || caches.match('./index.html'); });
    })
  );
});
