// مسیریاب سبک بر پایهٔ hash؛ تاریخچهٔ مرورگر همان پشتهٔ بازگشت است.
//   #/                       خانه
//   #/quran  #/quran/2  #/quran/2/255
//   #/library  #/library/topics  #/library/lessons
//   #/search?q=صبر
//   #/notes  #/settings  #/trust
//   #/chat  #/chat/new  #/chat/<id>
//   #/book/ghurar  #/book/ghurar/9/3?i=1519
//   #/topic/sabr  #/lesson/<id>
import { useEffect, useState } from 'react'

export type Tab = 'home' | 'quran' | 'library' | 'chat' | 'notes' | 'search' | 'trust' | 'settings' | 'prism' | 'admin'
export type View =
  | { kind: 'surah'; n: number; ayah?: number }
  | { kind: 'toc'; book: string }
  | { kind: 'chapter'; book: string; sec: number; ch: number; focus?: number }
  | { kind: 'topic'; id: string }
  | { kind: 'lesson'; id: string }

export interface Route {
  /** زبانه‌ای که این مسیر به آن تعلق دارد؛ برای صفحه‌های تمام‌صفحه، null (همان زبانهٔ قبلی زیرش می‌ماند) */
  tab: Tab | null
  view: View | null
  sub?: string
  q: URLSearchParams
  path: string
}

const TABS: Tab[] = ['home', 'quran', 'library', 'chat', 'notes', 'search', 'trust', 'settings', 'prism', 'admin']
const num = (s?: string) => (s && /^\d+$/.test(s) ? Number(s) : undefined)

export function parse(hash = location.hash): Route {
  const raw = hash.replace(/^#\/?/, '')
  const [p, qs = ''] = raw.split('?')
  const parts = p.split('/').filter(Boolean).map(decodeURIComponent)
  const q = new URLSearchParams(qs)
  const path = `/${parts.join('/')}`
  const [head, a, b, c] = parts
  if (!head) return { tab: 'home', view: null, q, path }
  if (head === 'quran' && num(a) !== undefined) {
    const n = num(a)!
    if (n >= 1 && n <= 114) return { tab: null, view: { kind: 'surah', n, ayah: num(b) }, q, path }
    return { tab: 'quran', view: null, q, path }
  }
  if (head === 'book' && a) {
    if (num(b) !== undefined && num(c) !== undefined) return { tab: null, view: { kind: 'chapter', book: a, sec: num(b)!, ch: num(c)!, focus: num(q.get('i') ?? undefined) }, q, path }
    return { tab: null, view: { kind: 'toc', book: a }, q, path }
  }
  if (head === 'topic' && a) return { tab: null, view: { kind: 'topic', id: a }, q, path }
  if (head === 'lesson' && a) return { tab: null, view: { kind: 'lesson', id: a }, q, path }
  if ((TABS as string[]).includes(head)) return { tab: head as Tab, view: null, sub: a, q, path }
  return { tab: 'home', view: null, q, path }
}

/** نشانی یک صفحه */
export const href = {
  surah: (n: number, ayah?: number) => `/quran/${n}${ayah ? `/${ayah}` : ''}`,
  toc: (book: string) => `/book/${book}`,
  chapter: (book: string, sec: number, ch: number, focus?: number) => `/book/${book}/${sec}/${ch}${focus !== undefined ? `?i=${focus}` : ''}`,
  topic: (id: string) => `/topic/${id}`,
  lesson: (id: string) => `/lesson/${id}`,
  prism: (rootId?: string, query?: string) => {
    const params = new URLSearchParams()
    if (rootId) params.set('r', rootId)
    if (query) params.set('q', query)
    const qs = params.toString()
    return `/prism${qs ? `?${qs}` : ''}`
  },
}

// پشتهٔ صفحه‌هایی که در همین اجرا دیده شده؛ برای این‌که «بستن» بداند پشت سرش چیزی هست یا نه
const stack: string[] = []
let expectingPop = false
const current = () => location.hash.replace(/^#/, '') || '/'

/** رفتن به صفحهٔ تازه (یک پله به تاریخچه افزوده می‌شود) */
export function go(path: string, replace = false) {
  if (path === current()) return
  if (replace) {
    stack[stack.length - 1] = path
    history.replaceState(history.state, '', `#${path}`)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else {
    expectingPop = false
    location.hash = path
  }
}

/** جایگزینی بی‌صدای نشانی فعلی در تاریخچه (بدون رندر میانی اضافی پیش از رفتن به صفحهٔ دیگر) */
export function replaceCurrentHash(path: string) {
  if (typeof window === 'undefined' || path === current()) return
  if (stack.length) stack[stack.length - 1] = path
  else stack.push(path)
  history.replaceState(history.state, '', `#${path}`)
}

/** نشانی یک پله عقب‌تر در پشتهٔ فعلی برنامه */
export const previousPath = () => (stack.length > 1 ? stack[stack.length - 2] : undefined)

/** یک پله برگشت؛ اگر پشت سر چیزی نیست، به fallback (یا خانه) */
export function back(fallback = '/') {
  if (stack.length > 1) {
    expectingPop = true
    history.back()
  } else {
    go(fallback, true)
  }
}

export const canGoBack = () => stack.length > 1

if (typeof window !== 'undefined') {
  stack.push(current())
  window.addEventListener('popstate', () => {
    expectingPop = true
    setTimeout(() => {
      expectingPop = false
    }, 0)
  })
  window.addEventListener('hashchange', () => {
    const now = current()
    if (expectingPop) {
      expectingPop = false
      if (stack.length > 1 && stack[stack.length - 2] === now) {
        stack.pop()
        return
      }
    }
    if (stack[stack.length - 1] !== now) stack.push(now)
  })
}

export function useRoute() {
  const [r, setR] = useState(() => parse())
  useEffect(() => {
    const on = () => setR(parse())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return r
}

/** نشانیِ قابل فرستادن برای دیگران (همیشه نسخهٔ وب، حتی در اندروید و ویندوز) */
export const WEB = 'https://yasinfadayiee.github.io/mishkat/'
export const shareUrl = (path: string) => `${WEB}#${path}`
