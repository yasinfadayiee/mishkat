// نسخهٔ سبک برای نصاب اندروید و ویندوز: قرآن، نهج‌البلاغه، سخن/آیهٔ روز، موضوع‌ها و درس‌نامه‌ها همراه برنامه می‌مانند
// و سایر کتاب‌ها به‌صورت آن‌لاین و خودکار (با ذخیرهٔ محلی) دریافت می‌شوند.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../app/', import.meta.url))
const SRC = join(ROOT, 'dist')
const DST = join(ROOT, 'dist-native')

rmSync(DST, { recursive: true, force: true })
cpSync(SRC, DST, {
  recursive: true,
  filter: (p) => !p.replace(/\\/g, '/').includes('/dist/books/'),
})
rmSync(join(DST, 'sw.js'), { force: true })

const booksSrc = join(SRC, 'books')
const booksDst = join(DST, 'books')
mkdirSync(booksDst, { recursive: true })

for (const item of ['index.json', 'manifest.json', 'daily', 'quran', 'Nahj-al-Balagha-Radi', 'topics']) {
  const from = join(booksSrc, item)
  if (existsSync(from)) cpSync(from, join(booksDst, item), { recursive: true })
}

const searchDst = join(booksDst, 'search')
mkdirSync(searchDst, { recursive: true })
for (const idx of ['quran.json', 'Nahj-al-Balagha-Radi.json']) {
  const from = join(booksSrc, 'search', idx)
  if (existsSync(from)) cpSync(from, join(searchDst, idx))
}

console.log('dist-native built cleanly (core offline + on-demand remote books)')
