/* Service worker: offline support + daily reminder notifications */
importScripts('db.js', 'srs.js');

const CACHE = 'kotoba-v15';
const SHELL = [
  './', 'index.html', 'styles.css', 'app.js', 'read.js', 'shadow.js', 'db.js', 'srs.js', 'manifest.webmanifest', 'starter-deck.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/badge-96.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== self.location.origin && !isFont) return; // API calls go straight to the network

  if (isFont) {
    // cache-first: fonts never change
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      }))
    );
    return;
  }

  // App files: answer from the cache right away (fast, even on a slow connection), and refresh the cache
  // in the background, so the next start has the newest version.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    const fresh = fetch(req).then((res) => {
      if (res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
      return res;
    });
    if (hit) {
      event.waitUntil(fresh.catch(() => {}));
      return hit;
    }
    try { return await fresh; } catch {
      return (req.mode === 'navigate' && (await cache.match('index.html'))) || Response.error();
    }
  })());
});

/** Tells the server that today's cards are done, so the hourly reminder stops (used when the server's copy is behind). */
async function reportDone(left) {
  try {
    const server = await KDB.getKV('server');
    if (!server || !server.url) return;
    await fetch(server.url.replace(/\/+$/, '') + '/study/status', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + server.password, 'Content-Type': 'application/json' },
      body: JSON.stringify({ day: SRS.dayString(), left }),
    });
  } catch { /* offline: the app reports it on its next sync */ }
}

/** The daily word reminder: its text, and the card session it opens (日→英 first, then 英→日). */
async function reminder() {
  try {
    const cards = (await KDB.all()).filter((c) => !c.deleted);
    const perDay = (await KDB.getKV('newPerDay')) || 10;
    const jp = SRS.counts(cards, 'jp', perDay);
    const en = SRS.counts(cards, 'en', perDay);
    const total = jp.left + jp.due + en.left + en.due;
    if (!cards.length) return { body: 'Add some words to start studying.', url: './#/', total: -1 };
    if (!total) return { body: 'Nothing due today — great job! Add a few new words from your book?', url: './#/', total };
    const parts = [];
    if (jp.left + jp.due) parts.push(`日→英: ${jp.left + jp.due} cards`);
    if (en.left + en.due) parts.push(`英→日: ${en.left + en.due} cards`);
    return { body: parts.join(' · '), url: jp.left + jp.due ? './#/study/jp' : './#/study/en', total };
  } catch {
    return { body: 'Time for your daily Japanese words.', url: './#/study/jp', total: -1 };
  }
}

self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let data = null;
    try { data = event.data && event.data.json(); } catch { /* push without payload */ }
    // A push with its own text (reading lesson, shadowing) is shown as it is.
    if (data && data.body) {
      await self.registration.showNotification(data.title || '言葉', {
        body: data.body,
        icon: 'icons/icon-192.png',
        badge: 'icons/badge-96.png',
        tag: data.tag || 'kotoba-daily',
        renotify: true,
        data: { url: data.url || './' },
      });
      return;
    }
    // The word reminder: the text comes from the words on this device.
    const daily = await reminder();
    const repeat = data && data.kind === 'words' && data.n > 0; // the hourly "still not done" reminder
    if (data && data.kind === 'words' && daily.total === 0) {
      // The server thought today wasn't finished, but this device knows it is: tell it to stop reminding.
      await reportDone(0);
      await self.registration.showNotification('言葉 — today is done ✓', {
        body: 'All of today\'s cards are finished. お疲れさま！',
        icon: 'icons/icon-192.png',
        badge: 'icons/badge-96.png',
        tag: 'kotoba-daily',
        silent: true,
        data: { url: './#/' },
      });
      return;
    }
    await self.registration.showNotification(repeat ? '言葉 — まだ残ってるよ！' : '言葉 — time to study', {
      body: repeat ? `${daily.body} — finish today's cards to stop the reminders.` : daily.body,
      icon: 'icons/icon-192.png',
      badge: 'icons/badge-96.png',
      tag: 'kotoba-daily',
      renotify: true,
      data: { url: daily.url || './' },
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const target = new URL(event.notification.data?.url || './', self.registration.scope).href;
    // Remember where to go. Android often freezes or reloads an app that is in the background, and then a message
    // sent to it is lost; the app reads this note when it opens or comes back, so it still lands on the right tab.
    try { await KDB.setKV('pendingOpen', { url: target, t: Date.now() }); } catch {}
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if (w.url.startsWith(self.registration.scope)) {
        try { await w.focus(); } catch {}
        try { w.postMessage({ type: 'open', url: target }); } catch {}
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
