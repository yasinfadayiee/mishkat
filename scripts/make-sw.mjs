// پس از ساخت نسخهٔ وب اجرا می‌شود و sw.js را می‌سازد تا برنامه سریع نصب و بدون اینترنت هم کار کند.
// سه حافظه دارد:
//   mishkat-shell-<نسخه>  کد و سبک و قلمِ سبک (.woff2) و آیکون‌های اصلی
//   mishkat-media-v1      تصاویر نگارخانه و جلدها (ذخیرهٔ تدریجی در نخستین نمایش، بدون قفل کردن نصب اولیه)
//   mishkat-books         کتاب‌ها؛ پایدار است و هر فایل فقط وقتی هشش در books/manifest.json عوض شود بروزرسانی می‌شود
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const dist = path.join(root, 'app', 'dist')

const SKIP_SHELL_RE = /(?:\.woff$|\.mp4$|^tutorial\/|^icons\/app\.ico$)/i
const RUNTIME_MEDIA_RE = /^assets\/.*\.(?:webp|jpe?g)$/i

const shellFiles = []
const walk = (dir) => {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name)
    const rel = path.relative(dist, p).split(path.sep).join('/')
    if (f.isDirectory()) {
      if (rel !== 'books' && rel !== 'tutorial') walk(p)
    } else if (f.name !== 'sw.js' && !SKIP_SHELL_RE.test(rel) && !RUNTIME_MEDIA_RE.test(rel)) {
      shellFiles.push(rel)
    }
  }
}
walk(dist)

const hash = crypto.createHash('sha1')
for (const f of shellFiles.sort()) hash.update(f).update(fs.readFileSync(path.join(dist, f)))
const manifest = path.join(dist, 'books', 'manifest.json')
if (fs.existsSync(manifest)) hash.update(fs.readFileSync(manifest))
const version = hash.digest('hex').slice(0, 10)

const sw = `// ساخته‌شده با scripts/make-sw.mjs — دستی ویرایش نشود
const SHELL = 'mishkat-shell-${version}'
const MEDIA = 'mishkat-media-v1'
const BOOKS = 'mishkat-books'
const FILES = ${JSON.stringify(['./', ...shellFiles.map((f) => './' + f)])}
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
  const isMedia = /\\.(?:webp|png|jpe?g)$/i.test(url.pathname) && url.pathname.includes('/assets/')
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
`
fs.writeFileSync(path.join(dist, 'sw.js'), sw)
console.log(`sw.js: ${shellFiles.length} فایل پوستهٔ فوری، نسخهٔ ${version}`)
