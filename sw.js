// ساخته‌شده با scripts/make-sw.mjs — دستی ویرایش نشود
const SHELL = 'mishkat-shell-138df29d84'
const BOOKS = 'mishkat-books'
const FILES = ["./","./art/home-night.webp","./art/splash.webp","./assets/Book-D1rXZR2h.js","./assets/BrandLogo-C5HgX8Hb.js","./assets/Chat-sMU6d3Eq.js","./assets/Intro-DxAm75Fl.js","./assets/Lesson-DKIveP1e.js","./assets/LexiconAnalysis-DaWnIjW_.js","./assets/Library-UoeG_YUL.js","./assets/Me-CnQ39EGD.js","./assets/Onboarding-8ZEPPCOZ.js","./assets/Prism-CdFbITRS.js","./assets/Quran-C2Ik6WvK.js","./assets/ReturnSpotBar-Bt0oh3nB.js","./assets/Search-CvC8pfaD.js","./assets/Topics-CiQJu8f7.js","./assets/Trust-CpJAdOUi.js","./assets/amiri-arabic-400-normal-C_1DQziU.woff","./assets/amiri-arabic-400-normal-D0NIBXga.woff2","./assets/amiri-quran-arabic-400-normal-CZ144KtP.woff","./assets/amiri-quran-arabic-400-normal-wRcqfVJx.woff2","./assets/autotext-BfdF0AqS.js","./assets/backup-DdG37uin.js","./assets/companion-study-banner-IipEYc5X.jpg","./assets/cover-ghurar-BqTYUflX.webp","./assets/cover-nahj-B7_E_dJJ.webp","./assets/cover-quran-D0F7Nr8j.webp","./assets/display-Ci3U8t57.js","./assets/dist-BLmgc4Bi.js","./assets/esm-DrA_VqSD.js","./assets/esm-YELq--on.js","./assets/fx-4vakMpUN.js","./assets/index-DGQDSj27.css","./assets/index-TqmJ6ewK.js","./assets/is-html-element-CtocdrOo.js","./assets/is-svg-component-BdopSPiB.js","./assets/lesson-awake-dawn-OxIEdaI7.jpg","./assets/lesson-calm-sanctuary-R127_Om_.jpg","./assets/lesson-hope-horizon-pGxCYlPC.jpg","./assets/lesson-people-courtyard-CIaFiLFw.jpg","./assets/lesson-tongue-measure-B_tJTNI6.jpg","./assets/lesson-wisdom-hearth-n3VYD5JO.jpg","./assets/lessons-CVGoqXrh.js","./assets/library-hall-banner-XITBb29O.jpg","./assets/logo-appicon-BlFMfNQU.png","./assets/logo-emblem-gold-DUshG-Pu.png","./assets/logo-emblem-light-CxBD5ZGg.png","./assets/logo-horizontal-light-C9QKRWxG.png","./assets/logo-primary-light-DZ-QGxSz.png","./assets/logo-wordmark-emerald-CK6_Un6v.png","./assets/logo-wordmark-ivory-CeacN-VL.png","./assets/me-scholar-desk-DnFe77oU.jpg","./assets/motion-features-tRnwtlKj.js","./assets/nahj-alcove-banner-4F08koVT.jpg","./assets/paren-BT_DHTc7.woff2","./assets/poster-daily-ayah-Dom6keX-.jpg","./assets/poster-root-prism-gH0ZUSNY.jpg","./assets/prefs-ChQOsBG3.js","./assets/preload-helper-CRzLMJPS.js","./assets/quran-pavilion-banner-Cztpum7W.jpg","./assets/reader-AK7uAkIV.js","./assets/rolldown-runtime-XKyaHtl9.js","./assets/router-ateCKast.js","./assets/sanctuary-mihrab-hero-B4aX-F3g.jpg","./assets/search-BEyPDXav.js","./assets/search-astrolabe-vault-C1ez3vZv.jpg","./assets/search-worker-Wj3eEp_Y.js","./assets/share-B__uHRRo.js","./assets/surah-sarlawh-crown-4qe4ymT8.jpg","./assets/topics-hMDNOVin.js","./assets/topics-persian-garden-3feDumT1.jpg","./assets/trust-manuscript-seal-CIirjuu-.jpg","./assets/ui-DlDUw11Z.js","./assets/vazirmatn-arabic-400-normal-C4W5XURk.woff","./assets/vazirmatn-arabic-400-normal-DMZFCm7K.woff2","./assets/vazirmatn-arabic-700-normal-B5nPuCFv.woff","./assets/vazirmatn-arabic-700-normal-Dge_DOjm.woff2","./assets/vazirmatn-arabic-900-normal-BVDx3pOU.woff2","./assets/vazirmatn-arabic-900-normal-DxDkRnCr.woff","./assets/vazirmatn-latin-400-normal-GKyMcI03.woff","./assets/verses-DhhScGPB.js","./assets/web-Dy6qEK7A.js","./assets/web-agR-3OGK.js","./covers/c1.webp","./covers/c10.webp","./covers/c11.webp","./covers/c12.webp","./covers/c13.webp","./covers/c14.webp","./covers/c15.webp","./covers/c16.webp","./covers/c17.webp","./covers/c18.webp","./covers/c19.webp","./covers/c2.webp","./covers/c20.webp","./covers/c21.webp","./covers/c22.webp","./covers/c23.webp","./covers/c24.webp","./covers/c3.webp","./covers/c4.webp","./covers/c5.webp","./covers/c6.webp","./covers/c7.webp","./covers/c8.webp","./covers/c9.webp","./icons/app.ico","./icons/hero-lamp.webp","./icons/icon-180.png","./icons/icon-192.png","./icons/icon-32.png","./icons/icon-512.png","./icons/icon-64.png","./index.html","./manifest.webmanifest"]
// کتاب‌های کوچکی که خانه بدون آن‌ها کامل نمی‌شود
const BOOK_FILES = ['./books/index.json', './books/quran/index.json']

self.addEventListener('install', (e) => {
  e.waitUntil(
    // cache: 'reload' تا نسخهٔ قدیمی از حافظهٔ HTTP مرورگر برداشته نشود
    Promise.all([caches.open(SHELL).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))), caches.open(BOOKS).then((c) => Promise.all(BOOK_FILES.map((f) => c.match(f).then((hit) => hit || c.add(new Request(f, { cache: 'reload' }))))))]).then(() => self.skipWaiting()),
  )
})

// فایل‌های کتابی که محتوایشان عوض شده (یا دیگر نیست) پاک می‌شوند؛ بقیه می‌مانند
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
    // نخستین بار با این روش: نسخه‌های قدیمیِ این فایل‌ها تازه گرفته شوند
    for (const f of BOOK_FILES) await c.delete(f)
  }
  await c.put('./books/manifest.json', res)
  await Promise.all(BOOK_FILES.map((f) => c.match(f).then((hit) => hit || c.add(new Request(f, { cache: 'reload' })).catch(() => {}))))
}

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== BOOKS).map((k) => caches.delete(k))))
      .then(() => refreshBooks().catch(() => {}))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  const isBook = url.pathname.includes('/books/') && !url.pathname.endsWith('/manifest.json')
  e.respondWith(
    caches.open(isBook ? BOOKS : SHELL).then((c) =>
      c.match(req, { ignoreSearch: true }).then(
        (hit) =>
          hit ||
          fetch(req)
            .then((res) => {
              const ct = res.headers.get('content-type') || ''
              if (res.ok && isBook && ct.includes('json')) c.put(req, res.clone())
              return res
            })
            .catch(() => (req.mode === 'navigate' ? caches.match('./') : Response.error())),
      ),
    ),
  )
})
