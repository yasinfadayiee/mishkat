import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { fetchRemoteAccount, getAuthSession, syncProgress } from './auth'

/** چهار پوستهٔ هماهنگ با هویت بصری مشکات (سه پوستهٔ روشن عاجی/زمردی + پوستهٔ شبانهٔ سرمه‌ای-زمردی) */
export type ThemeId = 'paper' | 'white' | 'sage' | 'night'
export const THEME_IDS: ThemeId[] = ['paper', 'white', 'sage', 'night']
/** پوسته‌های قدیمی ← پوستهٔ تازه */
const OLD_THEME: Record<string, ThemeId> = { parchment: 'paper', noon: 'sage', isfahan: 'night', emerald: 'night' }
export const migrateTheme = (t: unknown): ThemeId => (THEME_IDS.includes(t as ThemeId) ? (t as ThemeId) : (OLD_THEME[String(t)] ?? 'paper'))

/** هنگامِ روز؛ پوستهٔ «خودکار» رنگ‌هایش را با آن عوض می‌کند */
export type Phase = 'sahar' | 'morning' | 'noon' | 'asr' | 'maghrib' | 'night'
export function phaseOf(d = new Date()): Phase {
  let h = d.getHours() + d.getMinutes() / 60
  // فقط برای آزمایش در حالت توسعه: localStorage['mishkat.hour']
  if (import.meta.env.DEV) h = Number(localStorage.getItem('mishkat.hour') ?? h)
  if (h >= 3.5 && h < 6) return 'sahar'
  if (h >= 6 && h < 11) return 'morning'
  if (h >= 11 && h < 15) return 'noon'
  if (h >= 15 && h < 17.5) return 'asr'
  if (h >= 17.5 && h < 20) return 'maghrib'
  return 'night'
}
/** وقتی کاربر پوسته را خودش انتخاب کرده، آسمان خانه هم با همان پوسته هماهنگ می‌شود */
export const THEME_PHASE: Record<ThemeId, Phase> = { paper: 'morning', white: 'noon', sage: 'noon', night: 'night' }
export const PHASE_NAME: Record<Phase, string> = { sahar: 'سحر', morning: 'صبح', noon: 'ظهر', asr: 'عصر', maghrib: 'مغرب', night: 'شب' }

export interface Habit {
  lessonId: string
  short: string
  addedAt: string
}

export interface JournalEntry {
  lessonId: string
  text: string
  date: string
}

/** متن نشان‌شده در قرآن یا کتاب‌ها */
export interface Mark {
  /** q:سوره:آیه یا b:کتاب:شناسه */
  key: string
  title: string
  text: string
  at: string
}

/** یادداشتِ من روی یک متن: نوشتهٔ آزاد و پاسخ به پرسشِ آینه */
export interface Note {
  title: string
  /** متنِ اصلی (برای نمایش در یادداشت‌ها) */
  text: string
  note?: string
  answer?: string
  question?: string
  at: string
}

export interface Progress {
  onboarded: boolean
  name: string
  theme: ThemeId
  completed: Record<string, string>
  /** تمرین‌هایی که در پایان درس‌نامه‌ها پذیرفته شده */
  habits?: Habit[]
  /** فیلدهای نسخه‌های قدیمی (آزمون، ثبت روزانه و روزهای پیاپی)؛ دیگر به کار نمی‌روند ولی برای سازگاری پاک نمی‌شوند */
  quiz?: Record<string, boolean>
  checkins?: Record<string, string[]>
  studyDays?: string[]
  journal: JournalEntry[]
  /** برنامه‌های مطالعه: روزهای خوانده‌شده (شمارهٔ روز از ۰) */
  programs: Record<string, { startedAt: string; done?: number[] }>
  /** درس‌های نشان‌شده برای مطالعهٔ دوباره */
  saved: string[]
  marks: Mark[]
  /** کلید: q:سوره:آیه یا b:کتاب:شناسه */
  notes: Record<string, Note>
  /** ساعت یادآور روزانه (۰ تا ۲۳)، یا خاموش */
  remindHour?: number | null
  /** باب‌هایی که تا آخر خوانده شده: کتاب ← ["بخش-باب"]؛ فقط نشانهٔ جای مطالعه است */
  readCh?: Record<string, string[]>
  /** کاربر خودش پوسته انتخاب کرده است (وگرنه پوستهٔ خودکار) */
  themeSet?: boolean
  /** گنجینهٔ واژگان ذخیره‌شده توسط خواننده هنگام بررسی لغوی */
  savedWords?: SavedWord[]
  /** ریشه‌هایی که خواننده آزمون سنجش برداشت آن‌ها را در منشور واژگان با موفقیت گذرانده است */
  masteredRoots?: string[]
}

export interface SavedWord {
  key: string
  word: string
  root: string
  lexical: string
  inContext?: string
  trap?: string
  source?: string
  path?: string
  at: string
}

const KEY = 'mishkat.progress.v1'

const initial: Progress = {
  onboarded: false,
  name: '',
  theme: 'paper',
  completed: {},
  habits: [],
  journal: [],
  programs: {},
  saved: [],
  marks: [],
  notes: {},
  savedWords: [],
  masteredRoots: [],
}

function hasAutostartParam(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (new URLSearchParams(location.search).get('autostart') === '1') return true
    const [, qs = ''] = location.hash.split('?')
    return new URLSearchParams(qs).get('autostart') === '1'
  } catch {
    return false
  }
}

function load(): Progress {
  const auto = hasAutostartParam()
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const x: Progress = { ...initial, ...JSON.parse(raw) }
      return { ...x, onboarded: auto || x.onboarded, theme: migrateTheme(x.theme) }
    }
  } catch {
    /* حالت خصوصی مرورگر یا ذخیره‌سازی مسدود */
  }
  return auto ? { ...initial, onboarded: true } : initial
}

export const dayKey = (d = new Date()) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

interface Store {
  p: Progress
  set: (fn: (p: Progress) => Progress) => void
  completeLesson: (id: string) => void
  adoptHabit: (lessonId: string, short: string) => void
  addJournal: (lessonId: string, text: string) => void
  toggleSaved: (lessonId: string) => void
  toggleMark: (m: Omit<Mark, 'at'>) => void
  setNote: (key: string, patch: Partial<Note> & Pick<Note, 'title' | 'text'>) => void
  /** شروع یا کنار گذاشتن برنامهٔ مطالعه، و علامت روز خوانده‌شده */
  startPlan: (id: string) => void
  stopPlan: (id: string) => void
  togglePlanDay: (id: string, day: number) => void
  /** باب به آخر رسید */
  markRead: (book: string, sec: number, ch: number) => void
  /** ذخیره یا حذف واژهٔ عربی در واژه‌نامهٔ شخصی من */
  toggleWord: (w: Omit<SavedWord, 'at'>) => void
  /** ثبت تسلط بر یک ریشه در ترازوی سنجش برداشت */
  markRootMastered: (rootId: string) => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [p, setP] = useState<Progress>(load)

  const hydratedRemote = useRef(false)
  const syncMounted = useRef(false)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(p))
    } catch {
      /* بدون ذخیره‌سازی هم اپ کار می‌کند */
    }
    if (!syncMounted.current) {
      syncMounted.current = true
      return
    }
    if (!getAuthSession()) return
    const timer = setTimeout(() => {
      void syncProgress(p, p.name)
    }, 1800)
    return () => clearTimeout(timer)
  }, [p])

  // بازیابی پیشرفت ذخیره‌شدهٔ حساب در ابر هنگام باز شدن برنامه
  useEffect(() => {
    if (hydratedRemote.current || !getAuthSession()) return
    hydratedRemote.current = true
    fetchRemoteAccount()
      .then((res) => {
        if (!res?.progress) return
        const remote = res.progress as Partial<Progress>
        setP((prev) => ({
          ...prev,
          ...remote,
          onboarded: prev.onboarded || Boolean(remote.onboarded),
          name: (res.user.name || remote.name || prev.name || '').trim(),
          theme: migrateTheme(remote.theme ?? prev.theme),
        }))
      })
      .catch(() => {})
  }, [])

  // پوسته و رنگ نوار وضعیت سیستم
  useEffect(() => {
    const apply = () => {
      const theme = p.theme
      document.documentElement.dataset.phase = THEME_PHASE[theme]
      document.documentElement.dataset.theme = theme
      // نوار وضعیت مرورگر و اندروید به رنگ پوسته
      requestAnimationFrame(() => {
        const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg1').trim()
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg)
        import('@capacitor/core').then(({ Capacitor, SystemBars, SystemBarsStyle }) => {
          if (Capacitor.isNativePlatform()) {
            SystemBars.setStyle({ style: theme === 'night' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
          }
        })
      })
    }
    apply()
  }, [p.theme])

  const set = useCallback((fn: (p: Progress) => Progress) => setP((prev) => fn(prev)), [])

  const store = useMemo<Store>(() => {
    const today = dayKey()
    return {
      p,
      set,
      completeLesson: (id) =>
        set((x) => ({
          ...x,
          completed: { ...x.completed, [id]: x.completed[id] ?? today },
        })),
      adoptHabit: (lessonId, short) =>
        set((x) =>
          (x.habits ?? []).some((h) => h.lessonId === lessonId)
            ? x
            : { ...x, habits: [...(x.habits ?? []), { lessonId, short, addedAt: today }] },
        ),
      addJournal: (lessonId, text) =>
        set((x) => ({ ...x, journal: [{ lessonId, text, date: today }, ...x.journal] })),
      toggleMark: (m) =>
        set((x) => ({ ...x, marks: x.marks.some((k) => k.key === m.key) ? x.marks.filter((k) => k.key !== m.key) : [{ ...m, at: today }, ...x.marks] })),
      setNote: (key, patch) =>
        set((x) => {
          const n = { ...x.notes[key], ...patch, at: today }
          const notes = { ...x.notes }
          if (n.note?.trim() || n.answer?.trim()) notes[key] = n
          else delete notes[key]
          return { ...x, notes }
        }),
      toggleSaved: (lessonId) =>
        set((x) => ({ ...x, saved: x.saved.includes(lessonId) ? x.saved.filter((i) => i !== lessonId) : [lessonId, ...x.saved] })),
      markRead: (book, sec, ch) =>
        set((x) => {
          const k = `${sec}-${ch}`
          const list = x.readCh?.[book] ?? []
          return list.includes(k) ? x : { ...x, readCh: { ...x.readCh, [book]: [...list, k] } }
        }),
      startPlan: (id) => set((x) => ({ ...x, programs: { ...x.programs, [id]: x.programs[id] ?? { startedAt: today, done: [] } } })),
      stopPlan: (id) =>
        set((x) => {
          const programs = { ...x.programs }
          delete programs[id]
          return { ...x, programs }
        }),
      togglePlanDay: (id, day) =>
        set((x) => {
          const cur = x.programs[id] ?? { startedAt: today, done: [] }
          const done = cur.done ?? []
          return { ...x, programs: { ...x.programs, [id]: { ...cur, done: done.includes(day) ? done.filter((d) => d !== day) : [...done, day] } } }
        }),
      toggleWord: (w) =>
        set((x) => {
          const cur = x.savedWords ?? []
          const exists = cur.some((item) => item.key === w.key)
          return {
            ...x,
            savedWords: exists ? cur.filter((item) => item.key !== w.key) : [{ ...w, at: today }, ...cur].slice(0, 200),
          }
        }),
      markRootMastered: (rootId) =>
        set((x) => {
          const cur = x.masteredRoots ?? []
          return cur.includes(rootId) ? x : { ...x, masteredRoots: [...cur, rootId] }
        }),
    }
  }, [p, set])

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('StoreProvider missing')
  return s
}

export const fa = (n: number) => n.toLocaleString('fa-IR')
