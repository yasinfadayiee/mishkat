// موتور واکاوی لغوی و بازترجمهٔ عمیق: بر پایهٔ ریشه و دایرهٔ لغات عربی با کش محلی و واسط سمت سرور
import { findItem, loadChapter, loadSurah, norm } from './books'
import { getAuthSession, trackEvent } from './auth'
import { CHAT_URL, ChatError } from './chat'
import { lookupBuiltinLexicon } from './data/lexicon-seed'
import { surahName } from './data/surah-fa'
import { href } from './router'
import { fa } from './store'

export interface LexiconTarget {
  id: string
  title: string
  ar: string
  /** متن کامل بند هنگام واکاوی تک‌جمله، برای تشخیص مرجع ضمایر و سیاق */
  fullAr?: string
  fa?: string
  /** ترجمهٔ کامل بند هنگام واکاوی تک‌جمله، برای استخراج و نقد بخش متناظر در ترجمهٔ مرسوم */
  fullFa?: string
  kind?: 'quran' | 'nahj' | 'hadith' | 'book'
  source?: string
  words?: [string, string][]
  path?: string
}

export interface LexiconWord {
  word: string
  root: string
  lexical: string
  inContext: string
  /** دام ترجمه یا تفاوت معنای اصیل عربی با معنای رایج امروزی در فارسی */
  trap?: string
}

export interface MisreadPair {
  wrong: string
  right: string
}

export interface ParsedLexicon {
  matchedFa: string
  summary: string
  retranslation: string
  words: LexiconWord[]
  critique: string
  misreads: MisreadPair[]
  explanation: string
}

const STORAGE_KEY = 'mishkat.lexicon.v3'
const LEGACY_STORAGE_KEY = 'mishkat.lexicon.v2'
const MAX_ENTRIES = 120

type CacheEntry = { raw: string; at: string }
let memCache: Map<string, CacheEntry> | null = null

function loadStorageInto(map: Map<string, CacheEntry>, key: string) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed)) {
      for (const row of parsed) {
        if (Array.isArray(row) && typeof row[0] === 'string' && row[1] && typeof row[1].raw === 'string') {
          map.set(row[0], { raw: row[1].raw, at: String(row[1].at ?? '') })
        }
      }
    }
  } catch {
    /* حافظه در دسترس نیست یا خراب است */
  }
}

function ensureCache(): Map<string, CacheEntry> {
  if (memCache) return memCache
  memCache = new Map()
  loadStorageInto(memCache, LEGACY_STORAGE_KEY)
  loadStorageInto(memCache, STORAGE_KEY)
  return memCache
}

function persistCache(map: Map<string, CacheEntry>) {
  try {
    const entries = [...map.entries()].slice(-MAX_ENTRIES)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  } catch {
    /* حافظه پر یا مسدود است */
  }
}

function fnv1a(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

export function cacheKeyOf(target: LexiconTarget): string {
  const normAr = target.ar.replace(/\s+/g, ' ').trim()
  const normFull = target.fullAr && target.fullAr !== target.ar ? target.fullAr.replace(/\s+/g, ' ').trim() : ''
  return `${target.id}#${fnv1a(normFull ? `${normAr}\n${normFull}` : normAr)}`
}

export function getBuiltinLexicon(target: LexiconTarget): string | null {
  return lookupBuiltinLexicon(target.ar)
}

export function hasCachedLexicon(target: LexiconTarget): boolean {
  return ensureCache().has(cacheKeyOf(target)) || !!lookupBuiltinLexicon(target.ar)
}

export function hasCachedByIdPrefix(id: string): boolean {
  const prefix = `${id}#`
  for (const k of ensureCache().keys()) {
    if (k.startsWith(prefix)) return true
  }
  return false
}

export function getCachedLexicon(target: LexiconTarget): CacheEntry | null {
  const map = ensureCache()
  const key = cacheKeyOf(target)
  const hit = map.get(key)
  if (!hit) return null
  map.delete(key)
  map.set(key, hit)
  return hit
}

export function saveCachedLexicon(target: LexiconTarget, raw: string): void {
  const cleaned = raw.trim()
  if (!cleaned) return
  const map = ensureCache()
  const key = cacheKeyOf(target)
  map.delete(key)
  map.set(key, { raw: cleaned, at: new Date().toISOString() })
  while (map.size > MAX_ENTRIES) {
    const oldest = map.keys().next().value
    if (oldest === undefined) break
    map.delete(oldest)
  }
  persistCache(map)
}

/** ساخت هدف واکاوی برای یک جملهٔ مشخص از دل یک بند یا آیهٔ چندجمله‌ای، با حفظ ترجمه و سیاق کل بند */
export function segmentTarget(base: LexiconTarget, sentences: string[], seg: 'all' | number): LexiconTarget {
  if (seg === 'all' || !sentences[seg]) return base
  return {
    ...base,
    id: `${base.id}:seg:${seg}`,
    title: `${base.title} (جملهٔ ${fa(seg + 1)} از ${fa(sentences.length)})`,
    ar: sentences[seg],
    fullAr: base.fullAr ?? base.ar,
    fa: undefined,
    fullFa: base.fullFa ?? base.fa,
  }
}

const INTRO_COLON_RE = /[:：]\s*$/

/** متن عربی چندجمله‌ای یا چندبخشی را به جمله‌های مستقل می‌شکند تا هر جمله جداگانه از دایرهٔ لغات بازترجمه و شرح شود */
export function splitArabicSentences(ar: string): string[] {
  const clean = ar
    .replace(/^[﴿«\s]+|[﴾»\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (clean.length < 52) return []

  const rough = clean
    .split(/(?<=[.۔؟?!؛\n])\s+|(?<=[ۖۗۘۙۚۛ])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)

  const refined: string[] = []
  for (const part of rough) {
    const shouldSplitComma =
      part.includes('،') && (part.length > 95 || (rough.length === 1 && clean.length >= 68))
    if (shouldSplitComma) {
      for (const sub of part.split(/(?<=،)\s+/)) {
        const s = sub.trim()
        if (s) refined.push(s)
      }
    } else {
      refined.push(part)
    }
  }

  // سرآغازهای کوتاهِ نقلی (مانند «قَالَ عَلَيْهِ السَّلَامُ:») را به جملهٔ پس از خود و خرده‌عبارت‌های کوتاه را به جملهٔ مجاور می‌چسبانیم
  const merged: string[] = []
  let carry = ''
  for (const seg of refined) {
    const cur = carry ? `${carry} ${seg}` : seg
    carry = ''
    if ((cur.length < 22 || (cur.length < 36 && INTRO_COLON_RE.test(cur))) && merged.length === 0) {
      carry = cur
      continue
    }
    if (cur.length < 20 && merged.length > 0) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${cur}`
    } else {
      merged.push(cur)
    }
  }
  if (carry) {
    if (merged.length > 0) merged[merged.length - 1] = `${merged[merged.length - 1]} ${carry}`
    else merged.push(carry)
  }

  return merged.length >= 2 ? merged.slice(0, 18) : []
}

function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|\n)\s*#{1,6}\s+/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim()
}

type SectionKey = 'matchedFa' | 'summary' | 'retranslation' | 'words' | 'critique' | 'misreads' | 'explanation'

const TAG_RE = /\[\[\s*(ترجمه_رایج_بخش|ترجمه|خلاصه|واژگان|سنجش|برداشت|شرح)\s*\]\]/g
const TAG_MAP: Record<string, SectionKey> = {
  ترجمه_رایج_بخش: 'matchedFa',
  ترجمه: 'retranslation',
  خلاصه: 'summary',
  واژگان: 'words',
  سنجش: 'critique',
  برداشت: 'misreads',
  شرح: 'explanation',
}

function cleanTrap(val: string | undefined): string | undefined {
  if (!val) return undefined
  const t = val.replace(/^(دام ترجمه|خطای رایج|تفاوت با فارسی امروز)\s*[:：]?\s*/i, '').trim()
  if (!t || /^[-—–ندارد.]+$/.test(t)) return undefined
  return t
}

function parseWordsBlock(block: string): LexiconWord[] {
  const out: LexiconWord[] = []
  for (const rawLine of block.split(/\r?\n/)) {
    const line = rawLine.replace(/^[-•*\d۰-۹.)\s]+/, '').trim()
    if (!line || /^[-|:\s]+$/.test(line)) continue
    const cols = line.split(/[|｜]/).map((c) => stripMarkdown(c.trim()))
    const word = cols[0] ?? ''
    if (!word || /^(واژه|کلمه|واژهٔ عربی)$/.test(word)) continue
    if (cols.length >= 5) {
      out.push({
        word,
        root: cols[1],
        lexical: cols[2],
        inContext: cols[3],
        trap: cleanTrap(cols.slice(4).join(' — ')),
      })
    } else if (cols.length === 4) {
      out.push({ word, root: cols[1], lexical: cols[2], inContext: cols[3] })
    } else if (cols.length === 3) {
      out.push({ word, root: cols[1], lexical: cols[2], inContext: '' })
    } else if (cols.length === 2) {
      out.push({ word, root: '', lexical: cols[1], inContext: '' })
    } else {
      const colon = line.match(/^([^:：]+)[:：]\s*(.+)$/)
      if (colon) out.push({ word: stripMarkdown(colon[1]), root: '', lexical: stripMarkdown(colon[2]), inContext: '' })
    }
  }
  return out
}

function parseMisreadsBlock(block: string): MisreadPair[] {
  const out: MisreadPair[] = []
  for (const rawLine of block.split(/\r?\n/)) {
    const line = rawLine.replace(/^[-•*✕✓\d۰-۹.)\s]+/, '').trim()
    if (!line || /^[-|:\s]+$/.test(line)) continue
    const cols = line.split(/[|｜]/).map((c) => stripMarkdown(c.trim()))
    if (cols.length < 2) continue
    const wrong = cols[0].replace(/^(برداشت نادرست|برداشت اشتباه|کج‌فهمی)\s*[:：]?\s*/i, '').trim()
    const right = cols.slice(1).join(' — ').replace(/^(فهم دقیق|آنچه متن می‌گوید|معنای دقیق)\s*[:：]?\s*/i, '').trim()
    if (!wrong || !right || /^برداشت اشتباه/.test(wrong)) continue
    out.push({ wrong, right })
  }
  return out
}

export function parseLexicon(raw: string): ParsedLexicon {
  const matches = [...raw.matchAll(TAG_RE)]
  if (!matches.length) {
    return { matchedFa: '', summary: '', retranslation: '', words: [], critique: '', misreads: [], explanation: stripMarkdown(raw) }
  }

  const sections: Record<SectionKey, string> = {
    matchedFa: '',
    summary: '',
    retranslation: '',
    words: '',
    critique: '',
    misreads: '',
    explanation: '',
  }

  for (let i = 0; i < matches.length; i++) {
    const m = matches[i]
    const key = TAG_MAP[m[1]]
    const start = (m.index ?? 0) + m[0].length
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? raw.length) : raw.length
    const body = raw.slice(start, end).trim()
    if (key && body) sections[key] = sections[key] ? `${sections[key]}\n${body}` : body
  }

  const matchedFa = stripMarkdown(sections.matchedFa).replace(/^[-—–ندارد.]+$/, '').trim()
  const misreads = parseMisreadsBlock(sections.misreads)
  const explanation = stripMarkdown(sections.explanation)
  const explicitSummary = stripMarkdown(sections.summary)
  const derivedSummary =
    explicitSummary ||
    (misreads[0]?.right ? misreads[0].right : explanation.split(/\n+/)[0]?.trim() ?? '')

  return {
    matchedFa,
    summary: derivedSummary,
    retranslation: stripMarkdown(sections.retranslation),
    words: parseWordsBlock(sections.words),
    critique: stripMarkdown(sections.critique),
    misreads,
    explanation,
  }
}

export function formatLexiconPlain(target: LexiconTarget, parsed: ParsedLexicon): string {
  const refFa = target.fa || parsed.matchedFa
  const parts: string[] = [target.title, target.ar]
  if (refFa) parts.push(`ترجمهٔ مرسوم:\n${refFa}`)
  if (parsed.retranslation) parts.push(`بازترجمهٔ وفادار بر پایهٔ دایرهٔ لغات:\n${parsed.retranslation}`)
  if (parsed.summary) parts.push(`جانِ کلام به زبان روشن:\n${parsed.summary}`)
  if (parsed.words.length) {
    const lines = parsed.words.map((w) => {
      const details = [
        w.root && `ریشه/ساختار: ${w.root}`,
        w.lexical && `معنای اصیل لغوی: ${w.lexical}`,
        w.inContext && `در جمله: ${w.inContext}`,
        w.trap && `دام ترجمه: ${w.trap}`,
      ]
        .filter(Boolean)
        .join(' | ')
      return `• ${w.word}: ${details}`
    })
    parts.push(`دایرهٔ لغات و ریشه‌شناسی:\n${lines.join('\n')}`)
  }
  if (parsed.critique) parts.push(`نقد و سنجش ترجمهٔ مرسوم:\n${parsed.critique}`)
  if (parsed.misreads.length) {
    const lines = parsed.misreads.map((m) => `✕ برداشت نادرست: ${m.wrong}\n✓ فهم دقیق از دایرهٔ لغات: ${m.right}`)
    parts.push(`پیشگیری از برداشت اشتباه:\n${lines.join('\n\n')}`)
  }
  if (parsed.explanation) parts.push(`شرح عمیق جمله‌محور:\n${parsed.explanation}`)
  return parts.filter(Boolean).join('\n\n')
}

function buildChatFallbackBody(target: LexiconTarget): string {
  const prompt = [
    'این متن عربی را بدون تبعیت از ترجمهٔ مرسوم، از ریشهٔ اصیل واژگان در دایرهٔ لغات کهن عربی و ساختار نحوی خودش واکاوی، بازترجمه و عمیقاً شرح کن. از هم‌نام‌های فریبندهٔ عربی–فارسی پرهیز کن و برای حروف معانی ریشهٔ ساختگی ننویس (بنویس «حرف مبنی»).',
    target.fullAr && target.fullAr !== target.ar ? `بافت کل بند (فقط برای تشخیص مرجع ضمایر):\n${target.fullAr}` : '',
    target.fullFa && !target.fa ? `ترجمهٔ کل بند (برای یافتن بخش معادل همین جمله و نقد خطاهای آن):\n${target.fullFa}` : '',
    'پاسخ را دقیقاً و بدون مارک‌داون با برچسب‌های زیر بنویس:',
    target.fullFa && !target.fa ? '[[ترجمه_رایج_بخش]]\nفقط بخش متناظر همین جمله در ترجمهٔ کل بند' : '',
    '[[ترجمه]]\nبازترجمهٔ تازه و دقیق فارسی وفادار به تک‌تک واژگان و ساختار نحوی',
    '[[خلاصه]]\nیک یا دو جملهٔ بسیار ساده و روشن دربارهٔ جانِ پیام بدون اصطلاحات نحوی',
    '[[واژگان]]\nدر هر خط یک واژه یا حرف با ۵ ستون جداشده با | : واژهٔ عربی | ریشه یا حرف مبنی و قالب صرفی | معنای اصیل در دایرهٔ لغات کهن عربی | معنا و کارکرد دقیق در این جمله | دام ترجمه یا تفاوت با معنای امروزی (یا —)',
    '[[سنجش]]\nنقد و سنجش ترجمهٔ مرسوم با متن عربی و نشان دادن خطاها، تحریف‌های معنایی یا ظرافت‌های ازدست‌رفته',
    '[[برداشت]]\n۱ تا ۳ سطر با ۲ ستون جداشده با | : برداشت نادرست یا سطحی رایج | فهم دقیق و وفادار به دایرهٔ لغات متن عربی',
    '[[شرح]]\nشرح عمیق معنای کامل جمله از دل دایرهٔ لغات و ساختار نحوی آن',
  ]
    .filter(Boolean)
    .join('\n\n')

  return JSON.stringify({
    messages: [{ role: 'user', content: prompt }],
    context: {
      title: target.title,
      ar: target.ar,
      fa: target.fa ?? target.fullFa,
      words: target.words,
      source: target.source,
    },
  })
}

/** واکاوی لغوی و بازترجمه را می‌فرستد و تکه‌های پاسخ را همان‌طور که می‌رسند برمی‌گرداند */
export async function* analyzeLexicon(target: LexiconTarget, opts: { signal: AbortSignal; refresh?: boolean }): AsyncGenerator<string> {
  if (!CHAT_URL) throw new ChatError('unset')
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new ChatError('offline')

  const post = async (endpoint: '/lexicon' | '/chat', body: string) => {
    try {
      const token = getAuthSession()?.token
      trackEvent('lexicon', target.path ?? '/lexicon')
      return await fetch(`${CHAT_URL}${endpoint}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body,
        signal: opts.signal,
      })
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e
      throw new ChatError('offline')
    }
  }

  let res = await post(
    '/lexicon',
    JSON.stringify({
      ar: target.ar,
      fullAr: target.fullAr,
      fa: target.fa,
      fullFa: target.fullFa,
      title: target.title,
      kind: target.kind,
      source: target.source,
      words: target.words,
      refresh: opts.refresh,
    }),
  )

  // پشتیبانی از سرورهای قدیمی‌تر که هنوز مسیر /lexicon ندارند
  if (res.status === 404) {
    res = await post('/chat', buildChatFallbackBody(target))
  }

  if (!res.ok || !res.body) {
      const code = await res
        .json()
        .then((x: { error?: string }) => x.error)
        .catch(() => undefined)
      throw new ChatError(
        code === 'daily_user' || code === 'daily_total' || code === 'unset'
          ? code
          : res.status >= 500
            ? 'busy'
            : 'failed',
      )
    }

    const reader = res.body.getReader()
    const dec = new TextDecoder()
    let buf = ''
    let finished = false
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buf += dec.decode(value, { stream: true })
      let cut: number
      while ((cut = buf.indexOf('\n\n')) >= 0) {
        const line = buf.slice(0, cut).trim()
        buf = buf.slice(cut + 2)
        if (!line.startsWith('data:')) continue
        const ev = JSON.parse(line.slice(5)) as { t?: string; done?: boolean; error?: string }
        if (ev.t) yield ev.t
        if (ev.error) {
          throw new ChatError(
            ev.error === 'refusal' || ev.error === 'busy' || ev.error === 'unset' ? ev.error : 'failed',
          )
        }
        if (ev.done) finished = true
      }
    }
  if (!finished) throw new ChatError('failed')
}

const BISMILLAH = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ'
const NUM_RE = /^[\s۰-۹٠-٩0-9]+[.\-–]\s*/

function stripBasmala(ar: string): string {
  const w = ar.split(' ')
  return norm(w.slice(0, 4).join(' ')) === norm(BISMILLAH) ? w.slice(4).join(' ') : ar
}

/** ساخت هدف واکاوی از نشانی کتاب/سوره و شناسهٔ متن (برای جست‌وجو، موضوع‌ها و دفتر من) */
export async function resolveBookOrQuranTarget(ref: {
  book: string
  sec: number
  ch: number
  i: number
  title?: string
  fa?: string
  shelf?: string
}): Promise<LexiconTarget | null> {
  if (ref.book === 'quran') {
    const surah = await loadSurah(ref.sec)
    const pair = surah.ayahs[ref.i - 1]
    if (!pair) return null
    const ar = ref.i === 1 && ref.sec !== 1 && ref.sec !== 9 ? stripBasmala(pair[0]) : pair[0]
    const label = `${surahName(ref.sec)}، آیهٔ ${fa(ref.i)}`
    return {
      id: `q:${ref.sec}:${ref.i}`,
      title: ref.title ?? label,
      ar,
      fa: pair[1] ?? ref.fa,
      kind: 'quran',
      source: `${label}؛ متن تنزیل، ترجمهٔ آیت‌الله مکارم شیرازی`,
      path: href.surah(ref.sec, ref.i),
    }
  }

  const chap = await loadChapter(ref.book, ref.sec, ref.ch)
  const it = chap.items.find((x) => x.i === ref.i)
  if (!it) return null
  const cleanAr = (it.v ?? it.ar).replace(NUM_RE, '').trim()
  const fallbackTitle = `${chap.t}${it.n ? `، شمارهٔ ${fa(it.n)}` : ''}`
  return {
    id: `b:${ref.book}:${ref.i}`,
    title: ref.title ?? fallbackTitle,
    ar: cleanAr,
    fa: it.fa ?? ref.fa,
    kind: ref.book === 'Nahj-al-Balagha-Radi' || ref.shelf === 'nahj' ? 'nahj' : 'hadith',
    source: ref.title ?? chap.t,
    words: it.w,
    path: href.chapter(ref.book, ref.sec, ref.ch, ref.i),
  }
}

/** ساخت هدف واکاوی از کلید ذخیرهٔ نشان/یادداشت (`q:سوره:آیه` یا `b:کتاب:شناسه`) */
export async function resolveKeyTarget(key: string, fallbackTitle?: string, fallbackFa?: string): Promise<LexiconTarget | null> {
  const [kind, a, b] = key.split(':')
  if (kind === 'q') {
    const s = Number(a)
    const ayah = Number(b)
    if (!s || !ayah) return null
    return resolveBookOrQuranTarget({ book: 'quran', sec: s, ch: 0, i: ayah, title: fallbackTitle, fa: fallbackFa })
  }
  if (kind === 'b' && a) {
    const itemId = Number(b)
    if (!Number.isFinite(itemId)) return null
    const at = await findItem(a, itemId)
    if (!at) return null
    return resolveBookOrQuranTarget({ book: a, sec: at[0], ch: at[1], i: itemId, title: fallbackTitle, fa: fallbackFa })
  }
  return null
}
