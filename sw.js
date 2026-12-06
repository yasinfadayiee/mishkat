// ساخته‌شده با scripts/make-sw.mjs — دستی ویرایش نشود
const SHELL = 'mishkat-shell-f397c5564a'
const MEDIA = 'mishkat-media-v1'
const BOOKS = 'mishkat-books'
const FILES = ["./","./assets/AccountModal-DbfoLVef.js","./assets/Admin-DrVDdtB1.js","./assets/Book-DO5ouh8r.js","./assets/Chat-DstDS_d2.js","./assets/Home-CTfkP9GG.js","./assets/Intro-BwuG6Wk6.js","./assets/Lesson-DOQMBj5H.js","./assets/LexiconAnalysis-ClKY4BWU.js","./assets/Library-CE3MN9DL.js","./assets/Me-aDjaRPF_.js","./assets/Onboarding-D241tr4f.js","./assets/PosterStudio-CVuIbqmS.js","./assets/Prism-BCsPtYXt.js","./assets/Quran-WCdHLYvb.js","./assets/ReturnSpotBar-U_hfk6IU.js","./assets/Search-Cml-zr_0.js","./assets/Topics-FSzpZmH2.js","./assets/Trust-ChwWeQqr.js","./assets/TutorialModal-DIlZsjFf.js","./assets/amiri-arabic-400-normal-D0NIBXga.woff2","./assets/amiri-quran-arabic-400-normal-wRcqfVJx.woff2","./assets/autotext-DuJYWDQw.js","./assets/backup-CYbVpRAq.js","./assets/cover-ghurar-BUdeppt0.js","./assets/display-Ch_BO7_m.js","./assets/dist-BLmgc4Bi.js","./assets/esm-BahL4G4g.js","./assets/esm-DQx3wqc9.js","./assets/fx-cyyHbuta.js","./assets/index-Cwnlfjfx.js","./assets/index-DxJfuw46.css","./assets/is-html-element-CtocdrOo.js","./assets/is-svg-component-BdopSPiB.js","./assets/logo-appicon-BlFMfNQU.png","./assets/logo-emblem-gold-DUshG-Pu.png","./assets/logo-emblem-light-CxBD5ZGg.png","./assets/logo-horizontal-light-C9QKRWxG.png","./assets/logo-primary-light-DZ-QGxSz.png","./assets/logo-wordmark-emerald-CK6_Un6v.png","./assets/logo-wordmark-ivory-CeacN-VL.png","./assets/motion-features-1ixFwxiV.js","./assets/paren-BT_DHTc7.woff2","./assets/prefs-ChQOsBG3.js","./assets/proxy-5qeC8V5m.js","./assets/reader-DdWUA4ZJ.js","./assets/rolldown-runtime-XKyaHtl9.js","./assets/search-BEyPDXav.js","./assets/search-worker-Wj3eEp_Y.js","./assets/topics-hMDNOVin.js","./assets/vazirmatn-arabic-400-normal-DMZFCm7K.woff2","./assets/vazirmatn-arabic-700-normal-Dge_DOjm.woff2","./assets/vazirmatn-arabic-900-normal-BVDx3pOU.woff2","./assets/verses-DhhScGPB.js","./assets/web-Dy6qEK7A.js","./assets/web-agR-3OGK.js","./icons/icon-180.png","./icons/icon-192.png","./icons/icon-32.png","./icons/icon-512.png","./icons/icon-64.png","./index.html","./manifest.webmanifest"]
const BOOK_FILES = ['./books/index.json', './books/quran/index.json']

self.addEventListener('install', (e) => {
  e.waitUntil(
    Promise.all([
      caches.open(SHELL).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))),
      caches.open(BOOKS).then((c) => Promise.all(BOOK_FILES.map((f) => c.match(f).then((hit) => hit || c.add(new Request(f, { cache: 'reload' })))))),
    ]).then(() => self.skipWaiting()),
  )
})

async function refreshBooks() {
  const res = await fetch('./books/manifest.json', { cache: 'no-store' })
  if (!res.ok) return
  const next = await res.clone().json()
  const c = await caches.open(BOOKS)
  const old = await c.match('./books/manifest.json').then((r) => (r ? r.json() : null))
  if (old) {
    const scope = new URL('./books/', self.registration.scope).href
    for (const req of await c.keys()) {
      const f = req.url.startsWith(scope) ? decodeURIComponent(req.url.slice(scope.length).split('?')[0]) : null
      if (f && f !== 'manifest.json' && old[f] !== next[f]) await c.delete(req)
    }
  } else {
    for (const f of BOOK_FILES) await c.delete(f)
  }
  await c.put('./books/manifest.json', res)
  await Promise.all(BOOK_FILES.map((f) => c.match(f).then((hit) => hit || c.add(new Request(f, { cache: 'reload' })).catch(() => {}))))
}

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== BOOKS && k !== MEDIA).map((k) => caches.delete(k))))
      .then(() => refreshBooks().catch(() => {}))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.includes('/tutorial/')) return
  const isBook = url.pathname.includes('/books/') && !url.pathname.endsWith('/manifest.json')
  const isMedia = /\.(?:webp|png|jpe?g)$/i.test(url.pathname) && url.pathname.includes('/assets/')
  const storeName = isBook ? BOOKS : isMedia ? MEDIA : SHELL

  e.respondWith(
    caches.open(storeName).then((c) =>
      c.match(req, { ignoreSearch: true }).then(
        (hit) =>
          hit ||
          fetch(req)
            .then((res) => {
              const ct = res.headers.get('content-type') || ''
              if (res.ok && ((isBook && ct.includes('json')) || isMedia)) c.put(req, res.clone())
              return res
            })
            .catch(() => (req.mode === 'navigate' ? caches.match('./') : Response.error())),
      ),
    ),
  )
})
