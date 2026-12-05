// حافظهٔ هوشمند محل مطالعه (Reading Spot & View Scroll Memory):
// هنگام رفتن از میانهٔ هر متن (قرآن، نهج‌البلاغه، غررالحکم، درس‌نامه، موضوع، جست‌وجو یا دفتر)
// به «هم‌صحبت هوش مصنوعی» یا «منشور واژگان»، نشانی دقیق، جایگاه اسکرول، تعداد آیتم‌های بازشده و
// شناسهٔ قطعهٔ در حال خواندن ثبت می‌شود تا پس از بازگشت، صفحه دقیقاً روی همان جمله بایستد.

import { useEffect, useState } from 'react'
import { back, go, href, replaceCurrentHash } from './router'

export interface ReadingSpot {
  /** نشانی دقیق برای بازگشت (مثلاً /book/Nahj-al-Balagha-Radi/2/0?i=45 یا /quran/2/255) */
  path: string
  /** مسیر پایهٔ خوانشگر بدون پارامتر فوکوس (مثلاً /book/Nahj-al-Balagha-Radi/2/0 یا /quran/2) */
  basePath: string
  /** عنوان خوانا برای نمایش در نوار بازگشت */
  label: string
  /** مقدار دقیق scrollTop ظرف اسکرول در لحظهٔ خروج */
  scrollTop: number
  /** سلکتور عنصر دقیق برای مرکزنمایی و درخشش پس از بازگشت */
  anchorSelector?: string
  /** فاصلهٔ عمودی دقیق عنصر هدف نسبت به لبهٔ بالای ظرف اسکرول در لحظهٔ خروج */
  anchorOffsetTop?: number
  /** حداقل تعداد آیتم‌هایی که باید در خوانشگر باب رندر شود تا آیتم هدف در DOM باشد */
  minShown?: number
  /** آیا کاربر دکمهٔ بازگشت به محل مطالعه را زده یا با دکمهٔ عقب مرورگر برگشته است */
  pendingRestore?: boolean
  at: number
}

export interface SavedViewState {
  scrollTop: number
  shown?: number
  extra?: Record<string, unknown>
  at: number
}

const SPOT_STORAGE_KEY = 'mishkat.readingSpot.v1'
const VIEW_SCROLL_KEY = 'mishkat.viewScrolls.v1'
const STEP_DEFAULT = 20

let currentSpot: ReadingSpot | null = null
let recentConsumed: { spot: ReadingSpot; expiresAt: number } | null = null
const viewScrolls = new Map<string, SavedViewState>()
const listeners = new Set<() => void>()

function notify() {
  for (const fn of listeners) fn()
}

/** استخراج مسیر پایهٔ خوانشگر برای تطبیق تاریخچه و اسکرول */
export function normalizeBasePath(path: string): string {
  const clean = (path || '/').replace(/^#/, '')
  const [rawPathname] = clean.split('?')
  const parts = rawPathname.split('/').filter(Boolean)
  if (parts[0] === 'quran' && parts[1] && /^\d+$/.test(parts[1])) {
    return `/quran/${parts[1]}`
  }
  if (parts[0] === 'book' && parts[1] && parts[2] !== undefined && parts[3] !== undefined) {
    return `/book/${parts[1]}/${parts[2]}/${parts[3]}`
  }
  return `/${parts.join('/')}`
}

/** آیا این مسیر خودش صفحهٔ مقصد جانبی (گفت‌وگو یا منشور واژگان) است؟ */
export function isDetourRoute(path: string): boolean {
  const clean = (path || '/').replace(/^#/, '')
  return clean.startsWith('/chat') || clean.startsWith('/prism')
}

/** محاسبهٔ هم‌زمانِ تعداد آیتم‌های قابل‌نمایش در خوانشگر باب بدون تأخیر رندر دوم */
export function computeEffectiveShown(params: {
  stateShown: number
  focusIndex: number
  restoredShown?: number
  step?: number
  total?: number
}): number {
  const step = params.step ?? STEP_DEFAULT
  const forFocus = params.focusIndex >= 0 ? params.focusIndex + 12 : step
  const raw = Math.max(step, params.stateShown, forFocus, params.restoredShown ?? step)
  return params.total !== undefined ? Math.min(params.total, raw) : raw
}

/** تصمیم‌گیری تمیز برای نحوهٔ ناوبری هنگام بازگشت به محل مطالعه */
export function resolveReturnAction(
  spot: Pick<ReadingSpot, 'path' | 'basePath'>,
  prevPathInStack: string | undefined,
): { mode: 'back' | 'go'; targetPath: string } {
  if (prevPathInStack) {
    if (prevPathInStack === spot.path || normalizeBasePath(prevPathInStack) === spot.basePath) {
      return { mode: 'back', targetPath: spot.path }
    }
  }
  return { mode: 'go', targetPath: spot.path }
}

function hydrateFromSession() {
  if (typeof window === 'undefined') return
  try {
    const rawSpot = sessionStorage.getItem(SPOT_STORAGE_KEY)
    if (rawSpot) {
      const parsed = JSON.parse(rawSpot) as ReadingSpot
      if (parsed && typeof parsed.path === 'string') currentSpot = parsed
    }
    const rawViews = sessionStorage.getItem(VIEW_SCROLL_KEY)
    if (rawViews) {
      const obj = JSON.parse(rawViews) as Record<string, SavedViewState>
      for (const [k, v] of Object.entries(obj)) {
        if (v && typeof v.scrollTop === 'number') viewScrolls.set(k, v)
      }
    }
  } catch {
    /* ignore storage errors */
  }
}

hydrateFromSession()

function persistSpot() {
  if (typeof window === 'undefined') return
  try {
    if (currentSpot) sessionStorage.setItem(SPOT_STORAGE_KEY, JSON.stringify(currentSpot))
    else sessionStorage.removeItem(SPOT_STORAGE_KEY)
  } catch {
    /* ignore */
  }
}

let persistViewsTimer: ReturnType<typeof setTimeout> | undefined
function schedulePersistViews() {
  if (typeof window === 'undefined') return
  clearTimeout(persistViewsTimer)
  persistViewsTimer = setTimeout(() => {
    try {
      const entries = [...viewScrolls.entries()].slice(-35)
      sessionStorage.setItem(VIEW_SCROLL_KEY, JSON.stringify(Object.fromEntries(entries)))
    } catch {
      /* ignore */
    }
  }, 220)
}

/** ذخیرهٔ وضعیت اسکرول و تعداد آیتم‌های هر صفحه/خوانشگر */
export function saveViewState(basePath: string, patch: Omit<SavedViewState, 'at'>) {
  const key = normalizeBasePath(basePath)
  const prev = viewScrolls.get(key)
  viewScrolls.set(key, {
    scrollTop: patch.scrollTop,
    shown: patch.shown !== undefined ? Math.max(prev?.shown ?? 0, patch.shown) : prev?.shown,
    extra: patch.extra ? { ...(prev?.extra ?? {}), ...patch.extra } : prev?.extra,
    at: Date.now(),
  })
  schedulePersistViews()
}

export function getViewState(basePath: string): SavedViewState | undefined {
  return viewScrolls.get(normalizeBasePath(basePath))
}

/** ثبت صریح محل مطالعه (قابل تست واحد و مستقل از DOM) */
export function setReadingSpot(spot: Omit<ReadingSpot, 'basePath' | 'at'> & { basePath?: string; at?: number }): ReadingSpot {
  const next: ReadingSpot = {
    path: spot.path,
    basePath: spot.basePath ?? normalizeBasePath(spot.path),
    label: spot.label,
    scrollTop: Math.max(0, Math.round(spot.scrollTop)),
    anchorSelector: spot.anchorSelector,
    anchorOffsetTop: spot.anchorOffsetTop !== undefined ? Math.round(spot.anchorOffsetTop) : undefined,
    minShown: spot.minShown,
    pendingRestore: spot.pendingRestore ?? false,
    at: spot.at ?? Date.now(),
  }
  currentSpot = next
  recentConsumed = null
  saveViewState(next.basePath, {
    scrollTop: next.scrollTop,
    ...(next.minShown !== undefined ? { shown: next.minShown } : {}),
  })
  persistSpot()
  notify()
  return next
}

export function getReadingSpot(): ReadingSpot | null {
  return currentSpot
}

export function clearReadingSpot() {
  currentSpot = null
  recentConsumed = null
  persistSpot()
  notify()
}

/** مشاهدهٔ بدون مصرفِ نشانهٔ بازگشت (برای محاسبهٔ تعداد آیتم‌ها در رندر اول) */
export function peekMatchingSpot(routePath: string): ReadingSpot | null {
  const base = normalizeBasePath(routePath)
  if (currentSpot && (currentSpot.basePath === base || currentSpot.path === routePath)) {
    return currentSpot
  }
  if (recentConsumed && Date.now() < recentConsumed.expiresAt) {
    if (recentConsumed.spot.basePath === base || recentConsumed.spot.path === routePath) {
      return recentConsumed.spot
    }
  }
  return null
}

/** مصرف نشانهٔ بازگشت توسط خوانشگر مقصد هنگام سوار شدن دوباره در DOM (مقاوم در برابر StrictMode و تغییر چیدمان) */
export function consumeMatchingSpot(routePath: string): ReadingSpot | null {
  const base = normalizeBasePath(routePath)
  if (currentSpot) {
    if (currentSpot.basePath !== base && currentSpot.path !== routePath) return null
    const matched = { ...currentSpot }
    currentSpot = null
    recentConsumed = { spot: matched, expiresAt: Date.now() + 650 }
    persistSpot()
    notify()
    return matched
  }
  if (recentConsumed && Date.now() < recentConsumed.expiresAt) {
    if (recentConsumed.spot.basePath === base || recentConsumed.spot.path === routePath) {
      return recentConsumed.spot
    }
  }
  return null
}

/** یافتن ظرف اسکرول فعال در صفحه (خوانشگر کتاب/قرآن، درس‌نامه یا پنجرهٔ اصلی) */
export function readActiveScrollMetrics(): { container: HTMLElement | null; scrollTop: number; shownCount?: number } {
  if (typeof document === 'undefined') return { container: null, scrollTop: 0 }
  const studyScroller = document.querySelector<HTMLElement>('.study.lesson-study .study-scroll, .study.reader .reader-scroll')
  if (studyScroller) {
    const renderedBlocks = studyScroller.querySelectorAll('[data-i]').length
    return {
      container: studyScroller,
      scrollTop: studyScroller.scrollTop,
      shownCount: renderedBlocks > 0 ? renderedBlocks : undefined,
    }
  }
  return {
    container: null,
    scrollTop: typeof window !== 'undefined' ? window.scrollY : 0,
  }
}

/** استنتاج عنوان فارسی خوانا از مسیر فعلی اگر عنوان صریح داده نشده باشد */
function fallbackLabelForRoute(routePath: string): string {
  if (typeof document !== 'undefined') {
    const barTitle = document.querySelector('.study-bar-title span, .study-bar-title')?.textContent?.trim()
    if (barTitle) return barTitle
  }
  if (routePath === '/' || !routePath) return 'صفحهٔ خانه'
  if (routePath.startsWith('/search')) return 'نتایج جست‌وجو'
  if (routePath.startsWith('/notes')) return 'دفتر من'
  if (routePath.startsWith('/library')) return 'کتابخانه'
  if (routePath.startsWith('/quran')) return 'قرآن کریم'
  return 'متن در حال مطالعه'
}

/**
 * ثبت هوشمند محل مطالعهٔ فعلی پیش از رفتن به «هم‌صحبت» یا «منشور واژگان».
 * اگر کاربر از پیش در صفحهٔ گفت‌وگو یا منشور باشد، جایگاه مطالعهٔ اصلیِ قبلی حفظ می‌شود!
 */
export function captureActiveReadingSpot(hint?: {
  path?: string
  label?: string
  anchorSelector?: string
}): ReadingSpot | null {
  if (typeof window === 'undefined') {
    if (hint?.path && !isDetourRoute(hint.path)) {
      return setReadingSpot({
        path: hint.path,
        label: hint.label || 'متن در حال مطالعه',
        scrollTop: 0,
        anchorSelector: hint.anchorSelector,
      })
    }
    return currentSpot
  }

  const nowHash = window.location.hash.replace(/^#/, '') || '/'
  if (isDetourRoute(nowHash)) {
    // اگر کاربر الان داخل گفت‌وگو یا منشور است و بین آن‌ها جابه‌جا می‌شود، محل مطالعهٔ اصلی قبلی دست‌نخورده بماند
    return currentSpot
  }

  const { container, scrollTop, shownCount } = readActiveScrollMetrics()
  const nowBase = normalizeBasePath(nowHash)
  const hintBase = hint?.path ? normalizeBasePath(hint.path) : null

  // اگر خوانشگر فعلی باز است و hint.path به آیتم/آیهٔ مشخصی از همین خوانشگر اشاره می‌کند (مثلاً ?i=45 یا /quran/2/255)،
  // همان نشانی دقیق را هم در ReadingSpot و هم در تاریخچهٔ فعلی جایگزین می‌کنیم تا حتی دکمهٔ Back مرورگر هم دقیق برگردد!
  const effectivePath = hint?.path && hintBase === nowBase ? hint.path : nowHash

  let inferredAnchor = hint?.anchorSelector
  if (!inferredAnchor && hint?.path) {
    const qMatch = hint.path.match(/\?i=(\d+)/)
    const quranMatch = hint.path.match(/^\/quran\/\d+\/(\d+)/)
    if (qMatch) inferredAnchor = `[data-i="${qMatch[1]}"]`
    else if (quranMatch) inferredAnchor = `#a-${quranMatch[1]}`
  }

  let anchorOffsetTop: number | undefined
  if (inferredAnchor && typeof document !== 'undefined') {
    const root: ParentNode = container ?? document
    const anchorEl = root.querySelector<HTMLElement>(inferredAnchor)
    if (anchorEl) {
      const cTop = container ? container.getBoundingClientRect().top : 0
      anchorOffsetTop = Math.round(anchorEl.getBoundingClientRect().top - cTop)
    }
  }

  if (effectivePath !== nowHash && normalizeBasePath(effectivePath) === nowBase) {
    replaceCurrentHash(effectivePath)
  }

  return setReadingSpot({
    path: effectivePath,
    basePath: nowBase,
    label: hint?.label || fallbackLabelForRoute(nowHash),
    scrollTop,
    anchorSelector: inferredAnchor,
    anchorOffsetTop,
    minShown: shownCount ? shownCount + 8 : undefined,
    pendingRestore: true,
  })
}

/** بازگشت خودکار به محل دقیق مطالعه (از دکمهٔ نوار بازگشت در گفت‌وگو یا منشور واژگان) */
export function returnToReadingSpot(prevStackPath?: string, fallback = '/') {
  if (!currentSpot) {
    back(fallback)
    return
  }
  currentSpot = { ...currentSpot, pendingRestore: true }
  persistSpot()
  const action = resolveReturnAction(currentSpot, prevStackPath)
  if (action.mode === 'back') back(currentSpot.path)
  else go(currentSpot.path)
}

/** رفتن به منشور واژگان با ثبت خودکار محل مطالعهٔ فعلی برای بازگشت یک‌کلیکی */
export function openPrismFromReading(opts: {
  rootId?: string
  query?: string
  path?: string
  label?: string
  anchorSelector?: string
}) {
  captureActiveReadingSpot({
    path: opts.path,
    label: opts.label,
    anchorSelector: opts.anchorSelector,
  })
  go(href.prism(opts.rootId, opts.query))
}

/** درخشش نرم و اسکرول مطمئن روی قطعهٔ بازیابی‌شده */
export function flashRestoredElement(el: HTMLElement | null | undefined) {
  if (!el) return
  el.classList.remove('flash')
  void el.offsetWidth
  el.classList.add('flash')
}

/** تنظیم فوری scrollTop بدون انیمیشن CSS scroll-behavior: smooth برای بازیابی آنی جایگاه در اولین رندر */
export function setScrollTopInstant(el: HTMLElement, top: number) {
  const prev = el.style.scrollBehavior
  el.style.scrollBehavior = 'auto'
  el.scrollTop = Math.max(0, top)
  void el.scrollTop
  el.style.scrollBehavior = prev
}

/** اعمال دقیق اسکرول بازیابی‌شده با هم‌ترازی زیرپیکسلی نسبت به عنصر هدف و پایداری در برابر تغییر چیدمان */
export function applyRestoredScroll(container: HTMLElement | null, spot: ReadingSpot) {
  const align = (): HTMLElement | null => {
    if (container) setScrollTopInstant(container, spot.scrollTop)
    else if (typeof window !== 'undefined') window.scrollTo({ top: spot.scrollTop, behavior: 'auto' })

    const root: ParentNode | null = container ?? (typeof document !== 'undefined' ? document : null)
    const anchor = spot.anchorSelector && root ? root.querySelector<HTMLElement>(spot.anchorSelector) : null
    if (!anchor) return null

    if (spot.anchorOffsetTop !== undefined) {
      const cTop = container ? container.getBoundingClientRect().top : 0
      const curOffset = anchor.getBoundingClientRect().top - cTop
      const delta = curOffset - spot.anchorOffsetTop
      if (Math.abs(delta) > 2) {
        if (container) setScrollTopInstant(container, container.scrollTop + delta)
        else if (typeof window !== 'undefined') window.scrollTo({ top: window.scrollY + delta, behavior: 'auto' })
      }
    } else if (container) {
      const cRect = container.getBoundingClientRect()
      const aRect = anchor.getBoundingClientRect()
      if (aRect.bottom < cRect.top + 60 || aRect.top > cRect.bottom - 60) {
        const prev = container.style.scrollBehavior
        container.style.scrollBehavior = 'auto'
        anchor.scrollIntoView({ behavior: 'auto', block: 'center' })
        container.style.scrollBehavior = prev
      }
    } else if (typeof window !== 'undefined') {
      const aRect = anchor.getBoundingClientRect()
      if (aRect.bottom < 60 || aRect.top > window.innerHeight - 60) {
        anchor.scrollIntoView({ behavior: 'auto', block: 'center' })
      }
    }
    return anchor
  }

  const anchor = align()
  if (anchor) flashRestoredElement(anchor)
  if (typeof requestAnimationFrame !== 'undefined') {
    requestAnimationFrame(() => {
      align()
    })
  }
}

export function useReadingSpot(): ReadingSpot | null {
  const [spot, setSpot] = useState<ReadingSpot | null>(() => getReadingSpot())
  useEffect(() => {
    const sync = () => setSpot(getReadingSpot())
    listeners.add(sync)
    sync()
    return () => {
      listeners.delete(sync)
    }
  }, [])
  return spot
}
