import { AnimatePresence, LazyMotion, m, MotionConfig } from 'framer-motion'
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { findItem, loadIndex, type BookMeta, type Place } from './books'
import { ErrorBoundary, LoadFail, Skeleton, useLoad } from './load'
import { scheduleReminders } from './reminder'
import { back, canGoBack, go, href, useRoute, type Tab } from './router'
import { Home } from './screens/Home'
import { onToast } from './share'
import { StoreProvider, useStore } from './store'
import { MishkatEmblem, MishkatLockup } from './BrandLogo'
import { Girih, Icon } from './ui'
import { VERSION } from './version'

const loadBookScreens = () => import('./screens/Book')
const loadQuran = () => import('./screens/Quran')
const loadLibrary = () => import('./screens/Library')
const loadMe = () => import('./screens/Me')
const loadSearch = () => import('./screens/Search')
const BookToc = lazy(() => loadBookScreens().then((x) => ({ default: x.BookToc })))
const ChapterReader = lazy(() => loadBookScreens().then((x) => ({ default: x.ChapterReader })))
const Quran = lazy(() => loadQuran().then((x) => ({ default: x.Quran })))
const SurahReader = lazy(() => loadQuran().then((x) => ({ default: x.SurahReader })))
const Library = lazy(() => loadLibrary().then((x) => ({ default: x.Library })))
const Me = lazy(() => loadMe().then((x) => ({ default: x.Me })))
const Settings = lazy(() => loadMe().then((x) => ({ default: x.Settings })))
const SearchPage = lazy(() => loadSearch().then((x) => ({ default: x.SearchPage })))
const LessonScreen = lazy(() => import('./screens/Lesson'))
const TopicReader = lazy(() => import('./screens/Topics').then((x) => ({ default: x.TopicReader })))
const ChatScreen = lazy(() => import('./screens/Chat'))
const Trust = lazy(() => import('./screens/Trust').then((x) => ({ default: x.Trust })))
const Onboarding = lazy(() => import('./screens/Onboarding').then((x) => ({ default: x.Onboarding })))
const Intro = lazy(() => import('./screens/Intro').then((x) => ({ default: x.Intro })))
const prefetch = () => [loadBookScreens, loadQuran, loadLibrary, loadMe, loadSearch].forEach((f) => f().catch(() => {}))
const loadMotion = () => import('./motion-features').then((x) => x.default)

type NavTab = 'home' | 'quran' | 'library' | 'chat' | 'notes'
const NAV: { id: NavTab; label: string; icon: keyof typeof Icon }[] = [
  { id: 'home', label: 'خانه', icon: 'home' },
  { id: 'quran', label: 'قرآن کریم', icon: 'rahl' },
  { id: 'library', label: 'کتابخانه', icon: 'book' },
  { id: 'chat', label: 'هم‌صحبت', icon: 'chat' },
  { id: 'notes', label: 'دفتر من', icon: 'pen' },
]
const tabPath = (t: Tab) => (t === 'home' ? '/' : `/${t}`)

const introSeen = () => {
  try {
    return sessionStorage.getItem('mishkat.intro') === '1'
  } catch {
    return false
  }
}
const introShort = () => {
  try {
    return localStorage.getItem('mishkat.introSeen') === '1'
  } catch {
    return false
  }
}

function WithBook({ id, children }: { id: string; children: (meta: BookMeta) => React.ReactNode }) {
  const idx = useLoad(loadIndex, [])
  const meta = idx.data?.books.find((b) => b.id === id)
  if (idx.error)
    return (
      <div className="study reader">
        <div className="reader-scroll">
          <div className="reader-body">
            <LoadFail error={idx.error} retry={idx.retry} what="این کتاب" />
          </div>
        </div>
      </div>
    )
  if (!idx.data) return null
  if (!meta) {
    go('/library', true)
    return null
  }
  return <>{children(meta)}</>
}

function Toaster() {
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    onToast((m) => {
      setMsg(m)
      clearTimeout(t)
      t = setTimeout(() => setMsg(null), 2400)
    })
    return () => onToast(null)
  }, [])
  return (
    <div className="toast" role="status" aria-live="polite">
      {msg && <span>{msg}</span>}
    </div>
  )
}

function Shell() {
  const { p, set } = useStore()
  const route = useRoute()
  const [lastTab, setLastTab] = useState<Tab>(route.tab ?? 'home')
  const tab = route.tab ?? lastTab
  useEffect(() => {
    if (route.tab) setLastTab(route.tab)
  }, [route.tab])
  const view = route.view
  const [intro, setIntro] = useState(!introSeen())
  const endIntro = useCallback(() => {
    setIntro(false)
    try {
      sessionStorage.setItem('mishkat.intro', '1')
      localStorage.setItem('mishkat.introSeen', '1')
    } catch {
      /* ignore */
    }
  }, [])

  const scrolls = useRef<Record<string, number>>({})
  const shown = useRef(tab)
  useLayoutEffect(() => {
    if (shown.current === tab) return
    scrolls.current[shown.current] = window.scrollY
    shown.current = tab
    const y = scrolls.current[tab] ?? 0
    let n = 0
    const restore = () => {
      window.scrollTo({ top: y })
      if (Math.abs(window.scrollY - y) > 2 && n++ < 20) requestAnimationFrame(restore)
    }
    restore()
  }, [tab])

  useEffect(() => {
    import('./backup').then((b) => b.persistStorage())
  }, [])

  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    document.fonts.ready.then(() => (t = setTimeout(prefetch, 1500)))
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    let off: (() => void) | undefined
    import('@capacitor/core').then(async ({ Capacitor }) => {
      if (!Capacitor.isNativePlatform()) return
      const { App } = await import('@capacitor/app')
      const h = await App.addListener('backButton', () => {
        const r = location.hash.replace(/^#/, '') || '/'
        if (document.querySelector('.sheet-backdrop')) return window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        if (r === '/' && !canGoBack()) return App.exitApp()
        back('/')
      })
      off = () => h.remove()
    })
    return () => off?.()
  }, [])

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        go('/search')
      }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  const remindHour = p.remindHour
  useEffect(() => {
    if (remindHour !== undefined && remindHour !== null) scheduleReminders(remindHour).catch(() => {})
  }, [remindHour])

  const openPlace = (pl: Place) => go(pl.book === 'quran' ? href.surah(pl.sec, pl.i) : href.chapter(pl.book, pl.sec, pl.ch, pl.i))
  const openMark = async (key: string) => {
    const [k, a, b] = key.split(':')
    if (k === 'q') return go(href.surah(Number(a), Number(b)))
    const at = await findItem(a, Number(b)).catch(() => null)
    if (at) go(href.chapter(a, at[0], at[1], Number(b)))
  }
  const close = (fallback: string) => () => back(fallback)

  if (intro)
    return (
      <Suspense fallback={<div className="intro" />}>
        <AnimatePresence>{intro && <Intro onDone={endIntro} short={introShort() || matchMedia('(prefers-reduced-motion: reduce)').matches} />}</AnimatePresence>
      </Suspense>
    )

  if (!p.onboarded)
    return (
      <div className="mk-shell">
        <Girih id="g0" />
        <Suspense fallback={null}>
          <Onboarding />
        </Suspense>
      </div>
    )

  const navOn = (id: NavTab) => tab === id || (id === 'notes' && tab === 'settings')

  return (
    <div className="mk-shell" data-section={tab}>
      <a className="skip-link" href="#main" onClick={(e) => (e.preventDefault(), document.getElementById('main')?.focus())}>
        رفتن به محتوا
      </a>
      <Girih />

      <div className="mk-header-wrap">
        <header className="mk-topbar" aria-label="ناوبری اصلی">
          <button className="mk-brand-btn" onClick={() => go('/')} aria-label="بازگشت به خانه">
            <MishkatLockup variant="horizontal" tone="gold" size="sm" />
            <span className="mk-brand-sep" aria-hidden="true" />
            <span className="mk-brand-tag">کتابخانهٔ مستند قرآن، نهج‌البلاغه و حدیث</span>
          </button>

          <nav className="mk-nav-pills" role="tablist" aria-label="بخش‌های برنامه">
            {NAV.map((n) => {
              const active = navOn(n.id)
              return (
                <button key={n.id} role="tab" aria-selected={active} aria-current={active ? 'page' : undefined} className={`mk-nav-pill ${active ? 'on' : ''}`} onClick={() => go(tabPath(n.id))}>
                  {active && <m.span layoutId="mk-active-tab" className="mk-nav-pill-bg" transition={{ type: 'spring', stiffness: 360, damping: 30 }} />}
                  {Icon[n.icon]}
                  <span>{n.label}</span>
                </button>
              )
            })}
          </nav>

          <div className="mk-top-tools">
            <button className={`mk-tool-pill ${tab === 'search' ? 'on' : ''}`} onClick={() => go('/search')} aria-label="جست‌وجو">
              {Icon.search}
              <span className="mk-tl-txt">جست‌وجو</span>
              <kbd aria-hidden>/</kbd>
            </button>
            <button className={`mk-tool-pill ${tab === 'trust' ? 'on' : ''}`} onClick={() => go('/trust')} aria-label="زنجیرهٔ اعتبار">
              {Icon.shield}
              <span className="mk-tl-txt">اصالت و سند</span>
            </button>
            <button
              type="button"
              className="mk-tool-pill mk-tool-icon"
              onClick={() => set((x) => ({ ...x, theme: x.theme === 'night' ? 'paper' : 'night', themeSet: true }))}
              aria-label={p.theme === 'night' ? 'تغییر به نمای روز عاجی' : 'تغییر به نمای شب زمردی'}
              title={p.theme === 'night' ? 'نمای روز (عاجی مشکات)' : 'نمای شب (زمرد و لاجورد)'}
            >
              <span className="mk-theme-orb" />
            </button>
            <button className={`mk-tool-pill mk-tool-icon ${tab === 'settings' ? 'on' : ''}`} onClick={() => go('/settings')} aria-label="تنظیمات">
              {Icon.gear}
            </button>
          </div>
        </header>
      </div>

      <main className="mk-main" id="main" tabIndex={-1}>
        <Suspense fallback={<Skeleton kind="reader" rows={3} />}>
          <m.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
            {tab === 'home' && <Home openPlace={openPlace} />}
            {tab === 'quran' && <Quran />}
            {tab === 'library' && <Library sub={route.tab === 'library' ? route.sub : undefined} />}
            {tab === 'chat' && <ChatScreen sub={route.tab === 'chat' ? route.sub : undefined} />}
            {tab === 'notes' && <Me openMark={openMark} />}
            {tab === 'settings' && <Settings />}
            {tab === 'search' && <SearchPage initial={route.q.get('q') ?? ''} />}
            {tab === 'trust' && <Trust back={() => back('/')} />}
          </m.div>
        </Suspense>
      </main>

      <footer className="mk-footer">
        <div className="mk-footer-brand">
          <MishkatEmblem tone={p.theme === 'night' ? 'gold' : 'emerald'} size={26} />
          <span>مِشکات · نسخهٔ {VERSION} — متن اصلی آیات و احادیث بدون تغییر از منابع معتبر</span>
        </div>
        <button className="link-btn" onClick={() => go('/trust')}>
          {Icon.shield} منشور اصالت و منابع ←
        </button>
      </footer>

      <nav className="mk-dock" role="tablist" aria-label="بخش‌های برنامه">
        {NAV.map((n) => (
          <button key={n.id} role="tab" aria-selected={navOn(n.id)} aria-current={navOn(n.id) ? 'page' : undefined} className={navOn(n.id) ? 'on' : ''} onClick={() => go(tabPath(n.id))}>
            {Icon[n.icon]}
            <span>{n.label}</span>
          </button>
        ))}
      </nav>

      <Suspense fallback={<div className="study reader"><div className="reader-scroll"><div className="reader-body"><Skeleton kind="reader" rows={3} /></div></div></div>}>
        <AnimatePresence>
          {view?.kind === 'lesson' && <LessonScreen key={`lesson-${view.id}`} id={view.id} onClose={close(tabPath(lastTab))} />}
          {view?.kind === 'surah' && <SurahReader key="surah" n={view.n} ayah={view.ayah} onClose={close('/quran')} />}
          {view?.kind === 'topic' && <TopicReader key={`topic-${view.id}`} id={view.id} onClose={close('/library/topics')} />}
          {view?.kind === 'toc' && <WithBook key={`toc-${view.book}`} id={view.book}>{(meta) => <BookToc meta={meta} onClose={close('/library')} />}</WithBook>}
          {view?.kind === 'chapter' && (
            <WithBook key={`ch-${view.book}`} id={view.book}>
              {(meta) => <ChapterReader meta={meta} sec={view.sec} ch={view.ch} focus={view.focus} onClose={close(href.toc(view.book))} />}
            </WithBook>
          )}
        </AnimatePresence>
      </Suspense>
      <Toaster />
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <LazyMotion features={loadMotion} strict>
        <MotionConfig reducedMotion="user">
          <StoreProvider>
            <Shell />
          </StoreProvider>
        </MotionConfig>
      </LazyMotion>
    </ErrorBoundary>
  )
}
