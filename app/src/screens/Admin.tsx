import { useCallback, useEffect, useMemo, useState } from 'react'
import { bgMeDesk, MishkatEmblem, TazhibCorner } from '../BrandLogo'
import { CHAT_URL } from '../chat'
import { go } from '../router'
import { toast } from '../share'
import { fa, useStore } from '../store'
import { ConfirmSheet, Icon } from '../ui'

interface AdminOverview {
  generatedAt: string
  kpis: {
    totalUsers: number
    phoneUsers: number
    emailUsers: number
    signupsToday: number
    signups7d: number
    dauToday: number
    active7d: number
    active30d: number
    eventsToday: number
    aiChatToday: number
    aiLexiconToday: number
    totalLessonsDone: number
    totalMarks: number
    totalNotes: number
    totalWords: number
  }
  dailySeries: { day: string; dau: number; signups: number; events: number; aiChat: number; aiLexicon: number }[]
  platforms: {
    devices30d: Record<string, number>
    users: Record<string, number>
  }
  features30d: Record<string, number>
  recentActive: {
    day: string
    platform: string
    lastPath: string
    eventsCount: number
    updatedAt: string
    userName: string | null
    contactDisplay: string | null
  }[]
}

interface AdminUserRow {
  id: string
  name: string
  contactType: 'phone' | 'email'
  contactDisplay: string
  platform: 'web' | 'android' | 'windows'
  createdAt: string
  lastSeenAt: string
  stats: {
    lessonsDone: number
    marksCount: number
    notesCount: number
    wordsCount: number
  }
}

const KEY_STORAGE = 'mishkat.admin.key'
const FEATURE_LABELS: Record<string, string> = {
  quran: 'قرآن کریم و تلاوت',
  library: 'کتابخانه و نهج‌البلاغه',
  lesson: 'درس‌نامه‌ها',
  lexicon: 'واکاوی لغوی عمیق',
  prism: 'منشور واژگان',
  chat: 'هم‌صحبت هوش مصنوعی',
  poster: 'نگارخانهٔ پوستر',
  search: 'جست‌وجو در متون',
  tutorial: 'ویدیوی آموزشی',
  app_open: 'ورود به برنامه',
}
const PLATFORM_LABELS: Record<string, string> = {
  web: 'وب (PWA)',
  android: 'اندروید (APK)',
  windows: 'ویندوز (EXE)',
}

const fmtDate = (iso?: string) => {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('fa-IR', { dateStyle: 'medium', timeStyle: 'short' })
  } catch {
    return iso.slice(0, 16)
  }
}

export default function AdminScreen() {
  const { p } = useStore()
  const [secret, setSecret] = useState(() => {
    try {
      return sessionStorage.getItem(KEY_STORAGE) || ''
    } catch {
      return ''
    }
  })
  const [inputKey, setInputKey] = useState('')
  const [authed, setAuthed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [overview, setOverview] = useState<AdminOverview | null>(null)
  const [users, setUsers] = useState<AdminUserRow[]>([])
  const [totalUsers, setTotalUsers] = useState(0)
  const [q, setQ] = useState('')
  const [platFilter, setPlatFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [chartMetric, setChartMetric] = useState<'dau' | 'events' | 'signups'>('dau')
  const [delTarget, setDelTarget] = useState<AdminUserRow | null>(null)

  const loadDashboard = useCallback(
    async (adminKey: string, query = q, plat = platFilter, type = typeFilter) => {
      if (!CHAT_URL || !adminKey.trim()) return
      setBusy(true)
      setErr('')
      try {
        const hdrs = { authorization: `Bearer ${adminKey.trim()}` }
        const qs = new URLSearchParams()
        if (query.trim()) qs.set('q', query.trim())
        if (plat) qs.set('platform', plat)
        if (type) qs.set('type', type)

        const [ovRes, usrRes] = await Promise.all([
          fetch(`${CHAT_URL}/admin/overview`, { headers: hdrs }),
          fetch(`${CHAT_URL}/admin/users?${qs.toString()}`, { headers: hdrs }),
        ])
        if (ovRes.status === 401 || usrRes.status === 401) {
          try {
            sessionStorage.removeItem(KEY_STORAGE)
          } catch {
            /* ignore */
          }
          setSecret('')
          setAuthed(false)
          setErr('کلید مدیریت نادرست است.')
          return
        }
        if (!ovRes.ok || !usrRes.ok) {
          setErr('دریافت آمار از سرور ناموفق بود.')
          return
        }
        const ovData = (await ovRes.json()) as AdminOverview
        const usrData = (await usrRes.json()) as { total: number; users: AdminUserRow[] }
        setOverview(ovData)
        setUsers(usrData.users ?? [])
        setTotalUsers(usrData.total ?? 0)
        setAuthed(true)
        try {
          sessionStorage.setItem(KEY_STORAGE, adminKey.trim())
        } catch {
          /* ignore */
        }
      } catch {
        setErr('اتصال به سرور آمار برقرار نشد.')
      } finally {
        setBusy(false)
      }
    },
    [q, platFilter, typeFilter],
  )

  useEffect(() => {
    if (secret) void loadDashboard(secret)
  }, [secret, loadDashboard])

  const exportCsv = () => {
    const header = ['شناسه', 'نام', 'نوع تماس', 'شماره یا ایمیل', 'پلتفرم', 'تاریخ ثبت‌نام', 'آخرین فعالیت', 'درس‌ها', 'نشان‌ها', 'یادداشت‌ها', 'واژگان']
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
    const rows = users.map((u) =>
      [
        u.id,
        u.name || '—',
        u.contactType === 'phone' ? 'موبایل' : 'ایمیل',
        u.contactDisplay,
        PLATFORM_LABELS[u.platform] ?? u.platform,
        u.createdAt,
        u.lastSeenAt,
        u.stats.lessonsDone,
        u.stats.marksCount,
        u.stats.notesCount,
        u.stats.wordsCount,
      ]
        .map(esc)
        .join(','),
    )
    const csv = `\uFEFF${header.map(esc).join(',')}\n${rows.join('\n')}`
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `mishkat-users-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
    toast('فایل اکسل (CSV) کاربران ذخیره شد')
  }

  const deleteUser = async (u: AdminUserRow) => {
    if (!CHAT_URL || !secret) return
    try {
      const res = await fetch(`${CHAT_URL}/admin/users/${encodeURIComponent(u.id)}`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${secret}` },
      })
      if (res.ok) {
        toast('کاربر حذف شد')
        void loadDashboard(secret)
      } else {
        toast('حذف کاربر ناموفق بود')
      }
    } catch {
      toast('خطا در ارتباط با سرور')
    }
  }

  const series = useMemo(() => (overview?.dailySeries ?? []).slice(-14), [overview])
  const chartMax = useMemo(
    () => Math.max(1, ...series.map((d) => (chartMetric === 'dau' ? d.dau : chartMetric === 'events' ? d.events : d.signups))),
    [series, chartMetric],
  )

  const featureRows = useMemo(() => {
    const entries = Object.entries(overview?.features30d ?? {}).filter(([k]) => k !== 'app_open')
    entries.sort((a, b) => b[1] - a[1])
    const maxVal = Math.max(1, ...entries.map(([, v]) => v))
    return entries.map(([key, count]) => ({ key, label: FEATURE_LABELS[key] ?? key, count, pct: Math.round((count / maxVal) * 100) }))
  }, [overview])

  const platformRows = useMemo(() => {
    const d30 = overview?.platforms.devices30d ?? { web: 0, android: 0, windows: 0 }
    const uMap = overview?.platforms.users ?? { web: 0, android: 0, windows: 0 }
    const totalDev = Math.max(1, (d30.web ?? 0) + (d30.android ?? 0) + (d30.windows ?? 0))
    return (['web', 'android', 'windows'] as const).map((k) => ({
      key: k,
      label: PLATFORM_LABELS[k],
      devices: d30[k] ?? 0,
      users: uMap[k] ?? 0,
      pct: Math.round(((d30[k] ?? 0) / totalDev) * 100),
    }))
  }, [overview])

  if (!authed) {
    return (
      <div className="mk-admin-wrap">
        <section className="mk-set-card mk-admin-login">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
            <MishkatEmblem tone={p.theme === 'night' ? 'gold' : 'emerald'} size={44} />
            <div>
              <div className="eyebrow">بخش محرمانهٔ مدیریت</div>
              <h1 className="h2" style={{ margin: '2px 0 0' }}>
                پنل آمار و کاربران مِشکات
              </h1>
            </div>
          </div>
          <p className="muted" style={{ marginTop: 0 }}>
            برای مشاهدهٔ آمار بازدید، پلتفرم‌ها و فهرست کاربران ثبت‌نامی، کلید مدیریت سرور را وارد کن.
          </p>
          <form
            className="mk-auth-form"
            onSubmit={(e) => {
              e.preventDefault()
              if (!inputKey.trim()) return
              setSecret(inputKey.trim())
            }}
          >
            <label className="mk-auth-field">
              <span>کلید مدیریت (Admin Secret)</span>
              <input
                type="password"
                dir="ltr"
                value={inputKey}
                onChange={(e) => setInputKey(e.target.value)}
                placeholder="MK-Admin-..."
                autoComplete="current-password"
                required
              />
            </label>
            {err && (
              <p className="warn-text" role="alert" style={{ margin: 0 }}>
                {err}
              </p>
            )}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="submit" className="btn btn-gold" disabled={busy || !inputKey.trim()}>
                {busy ? 'در حال بررسی…' : 'ورود به پنل ادمین'} {Icon.next}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => go('/settings')}>
                بازگشت به تنظیمات
              </button>
            </div>
          </form>
        </section>
      </div>
    )
  }

  const k = overview!.kpis

  return (
    <div className="mk-admin-wrap">
      <header className="mk-section-hero emerald-veil" style={{ backgroundImage: `url(${bgMeDesk})`, marginBottom: 0 }}>
        <TazhibCorner className="tc-tr" />
        <TazhibCorner className="tc-bl" />
        <div className="mk-admin-hero-row">
          <div>
            <div className="eyebrow">مدیریت و آمار زندهٔ مِشکات</div>
            <h1 className="h1" style={{ marginTop: 4 }}>
              پنل ادمین و تحلیل کاربران
            </h1>
            <p style={{ marginTop: 4 }}>آخرین بروزرسانی: {fmtDate(overview?.generatedAt)}</p>
          </div>
          <div className="mk-admin-hero-actions">
            <button type="button" className="btn btn-gold" onClick={() => void loadDashboard(secret)} disabled={busy}>
              {Icon.refresh} {busy ? 'در حال بروزرسانی…' : 'بروزرسانی آمار'}
            </button>
            <button type="button" className="btn btn-ghost" style={{ background: 'rgba(255,255,255,0.1)', color: '#fffdf5' }} onClick={exportCsv}>
              {Icon.download} خروجی CSV
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ background: 'rgba(255,255,255,0.06)', color: '#fffdf5' }}
              onClick={() => {
                try {
                  sessionStorage.removeItem(KEY_STORAGE)
                } catch {
                  /* ignore */
                }
                setSecret('')
                setAuthed(false)
              }}
            >
              قفل پنل
            </button>
          </div>
        </div>
      </header>

      {/* ─── شاخص‌های کلیدی (KPI) ─── */}
      <section className="mk-admin-kpis" aria-label="خلاصهٔ آمار">
        <article className="mk-kpi-card accent">
          <small>کل کاربران ثبت‌نامی</small>
          <b>{fa(k.totalUsers)}</b>
          <span>
            {fa(k.phoneUsers)} موبایل · {fa(k.emailUsers)} ایمیل
          </span>
        </article>
        <article className="mk-kpi-card">
          <small>کاربران فعال امروز (DAU)</small>
          <b>{fa(k.dauToday)}</b>
          <span>
            ۷ روز: {fa(k.active7d)} · ۳۰ روز: {fa(k.active30d)}
          </span>
        </article>
        <article className="mk-kpi-card">
          <small>ثبت‌نام تازه</small>
          <b>{fa(k.signupsToday)}</b>
          <span>در ۷ روز گذشته: {fa(k.signups7d)} نفر</span>
        </article>
        <article className="mk-kpi-card">
          <small>تعامل امروز با بخش‌ها</small>
          <b>{fa(k.eventsToday)}</b>
          <span>بازدید و کنش فعال امروز</span>
        </article>
        <article className="mk-kpi-card">
          <small>هوش مصنوعی امروز</small>
          <b>{fa(k.aiChatToday + k.aiLexiconToday)}</b>
          <span>
            هم‌صحبت: {fa(k.aiChatToday)} · لغت‌شناسی: {fa(k.aiLexiconToday)}
          </span>
        </article>
        <article className="mk-kpi-card">
          <small>اندوختهٔ جمعی کاربران</small>
          <b>{fa(k.totalMarks + k.totalNotes)}</b>
          <span>
            {fa(k.totalLessonsDone)} درس · {fa(k.totalWords)} واژه
          </span>
        </article>
      </section>

      {/* ─── نمودار ۱۴ روز اخیر + تفکیک پلتفرم‌ها ─── */}
      <section className="mk-admin-charts">
        <article className="mk-set-card">
          <div className="mk-sec-head" style={{ marginBottom: 12 }}>
            <div>
              <h2 className="set-h" style={{ margin: 0 }}>
                روند ۱۴ روز گذشته
              </h2>
              <p className="muted" style={{ margin: '2px 0 0', fontSize: 13 }}>
                کاربران فعال روزانه، رویدادها و ثبت‌نام‌ها
              </p>
            </div>
            <div className="filter-row" style={{ margin: 0 }}>
              <button type="button" className={chartMetric === 'dau' ? 'on' : ''} onClick={() => setChartMetric('dau')}>
                کاربر فعال
              </button>
              <button type="button" className={chartMetric === 'events' ? 'on' : ''} onClick={() => setChartMetric('events')}>
                بازدید بخش‌ها
              </button>
              <button type="button" className={chartMetric === 'signups' ? 'on' : ''} onClick={() => setChartMetric('signups')}>
                ثبت‌نام
              </button>
            </div>
          </div>
          <div className="mk-admin-bars" role="img" aria-label="نمودار روند روزانه">
            {series.map((d) => {
              const val = chartMetric === 'dau' ? d.dau : chartMetric === 'events' ? d.events : d.signups
              const h = Math.max(4, Math.round((val / chartMax) * 100))
              return (
                <div key={d.day} className="mk-bar-col" title={`${d.day}: ${fa(val)}`}>
                  <span className="mk-bar-val">{val > 0 ? fa(val) : ''}</span>
                  <div className="mk-bar-track">
                    <div className="mk-bar-fill" style={{ height: `${h}%` }} />
                  </div>
                  <small className="mk-bar-day">{d.day.slice(5).replace('-', '/')}</small>
                </div>
              )
            })}
          </div>
        </article>

        <article className="mk-set-card">
          <h2 className="set-h">پلتفرم‌های کاربران (۳۰ روز اخیر)</h2>
          <div className="mk-progress-list">
            {platformRows.map((pl) => (
              <div key={pl.key} className="mk-prog-row">
                <div className="mk-prog-meta">
                  <b>{pl.label}</b>
                  <span>
                    {fa(pl.devices)} دستگاه ({fa(pl.pct)}٪) · {fa(pl.users)} ثبت‌نامی
                  </span>
                </div>
                <div className="mk-prog-track">
                  <div className="mk-prog-fill" style={{ width: `${Math.max(pl.devices ? 6 : 0, pl.pct)}%` }} />
                </div>
              </div>
            ))}
          </div>

          <h2 className="set-h" style={{ marginTop: 22 }}>
            بخش‌های پرکاربرد (۳۰ روز اخیر)
          </h2>
          {featureRows.length === 0 ? (
            <p className="muted" style={{ fontSize: 13.5 }}>
              هنوز رویدادی در ۳۰ روز اخیر ثبت نشده است.
            </p>
          ) : (
            <div className="mk-progress-list">
              {featureRows.map((f) => (
                <div key={f.key} className="mk-prog-row">
                  <div className="mk-prog-meta">
                    <b>{f.label}</b>
                    <span>{fa(f.count)} بار</span>
                  </div>
                  <div className="mk-prog-track">
                    <div className="mk-prog-fill gold" style={{ width: `${Math.max(4, f.pct)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      {/* ─── فهرست کاربران ثبت‌نامی ─── */}
      <section className="mk-set-card">
        <div className="mk-sec-head">
          <div>
            <h2 className="set-h" style={{ margin: 0 }}>
              کاربران ثبت‌نام‌شده ({fa(totalUsers)} نفر)
            </h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: 13 }}>
              اطلاعات تماس، پلتفرم، تاریخ عضویت و میزان پیشرفت در برنامه
            </p>
          </div>
          <div className="mk-admin-filters">
            <label className="mk-search-field compact">
              {Icon.search}
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void loadDashboard(secret, q, platFilter, typeFilter)}
                placeholder="جست‌وجوی نام، موبایل یا ایمیل…"
              />
            </label>
            <select aria-label="فیلتر تماس" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); void loadDashboard(secret, q, platFilter, e.target.value) }}>
              <option value="">همهٔ تماس‌ها</option>
              <option value="phone">فقط موبایل</option>
              <option value="email">فقط ایمیل</option>
            </select>
            <select aria-label="فیلتر پلتفرم" value={platFilter} onChange={(e) => { setPlatFilter(e.target.value); void loadDashboard(secret, q, e.target.value, typeFilter) }}>
              <option value="">همهٔ پلتفرم‌ها</option>
              <option value="web">وب</option>
              <option value="android">اندروید</option>
              <option value="windows">ویندوز</option>
            </select>
            <button type="button" className="btn btn-emerald" onClick={() => void loadDashboard(secret, q, platFilter, typeFilter)}>
              جست‌وجو
            </button>
          </div>
        </div>

        {users.length === 0 ? (
          <p className="muted center" style={{ padding: '24px 0' }}>
            هنوز کاربری با این فیلتر پیدا نشد.
          </p>
        ) : (
          <div className="mk-admin-table-wrap">
            <table className="mk-admin-table">
              <thead>
                <tr>
                  <th>نام</th>
                  <th>شماره یا ایمیل</th>
                  <th>پلتفرم</th>
                  <th>تاریخ ثبت‌نام</th>
                  <th>آخرین فعالیت</th>
                  <th>فعالیت در دفتر</th>
                  <th aria-label="عملیات" />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td data-label="نام">
                      <b>{u.name || 'بدون نام'}</b>
                    </td>
                    <td data-label="تماس" dir="ltr" style={{ textAlign: 'right' }}>
                      <span className="mk-acc-badge">{u.contactType === 'phone' ? 'موبایل' : 'ایمیل'}</span>{' '}
                      <span>{u.contactDisplay}</span>
                    </td>
                    <td data-label="پلتفرم">{PLATFORM_LABELS[u.platform] ?? u.platform}</td>
                    <td data-label="عضویت">{fmtDate(u.createdAt)}</td>
                    <td data-label="آخرین فعالیت">{fmtDate(u.lastSeenAt)}</td>
                    <td data-label="پیشرفت">
                      {fa(u.stats.lessonsDone)} درس · {fa(u.stats.marksCount)} نشان · {fa(u.stats.notesCount)} یادداشت · {fa(u.stats.wordsCount)} واژه
                    </td>
                    <td>
                      <button type="button" className="link-btn danger" onClick={() => setDelTarget(u)}>
                        حذف
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ─── آخرین فعالیت‌های زنده ─── */}
      {overview && overview.recentActive.length > 0 && (
        <section className="mk-set-card">
          <h2 className="set-h">آخرین نشست‌های فعال</h2>
          <div className="mk-recent-list">
            {overview.recentActive.map((r, idx) => (
              <div key={`${r.updatedAt}-${idx}`} className="mk-recent-row">
                <div style={{ minWidth: 0 }}>
                  <b>{r.userName || r.contactDisplay || 'کاربر مهمان'}</b>{' '}
                  <span className="mk-acc-badge">{PLATFORM_LABELS[r.platform] ?? r.platform}</span>
                  <div className="muted" dir="ltr" style={{ fontSize: 12.5, textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {r.lastPath}
                  </div>
                </div>
                <div style={{ textAlign: 'left', flexShrink: 0 }}>
                  <div>{fa(r.eventsCount)} کنش</div>
                  <small className="muted">{fmtDate(r.updatedAt)}</small>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <ConfirmSheet
        open={Boolean(delTarget)}
        title="حذف حساب کاربر"
        body={delTarget ? `حساب «${delTarget.name || delTarget.contactDisplay}» برای همیشه حذف شود؟` : undefined}
        confirmLabel="حذف کاربر"
        danger
        onConfirm={() => {
          if (delTarget) void deleteUser(delTarget)
        }}
        onClose={() => setDelTarget(null)}
      />
    </div>
  )
}
