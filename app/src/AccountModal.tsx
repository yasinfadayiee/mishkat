import { useEffect, useState } from 'react'
import {
  AuthApiError,
  getPlatform,
  loginAccount,
  logoutAccount,
  registerAccount,
  syncProgress,
  useAuth,
} from './auth'
import { toast } from './share'
import { migrateTheme, useStore, type Progress } from './store'
import { Icon, Sheet } from './ui'

const PLATFORM_FA = { web: 'وب (PWA)', android: 'اپ اندروید', windows: 'اپ ویندوز' }

export function AuthSheet({
  open,
  onClose,
  defaultMode = 'register',
  onSuccess,
}: {
  open: boolean
  onClose: () => void
  defaultMode?: 'register' | 'login'
  onSuccess?: () => void
}) {
  const { p, set } = useStore()
  const [mode, setMode] = useState<'register' | 'login'>(defaultMode)
  const [contactKind, setContactKind] = useState<'phone' | 'email'>('phone')
  const [contact, setContact] = useState('')
  const [name, setName] = useState(p.name || '')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (open) {
      setMode(defaultMode)
      setErr('')
      setPassword('')
      if (!name && p.name) setName(p.name)
    }
  }, [open, defaultMode])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setErr('')

    const rawContact = contact.trim()
    if (!rawContact) {
      setErr(contactKind === 'phone' ? 'شمارهٔ تلفن همراهت را وارد کن.' : 'نشانی ایمیلت را وارد کن.')
      return
    }
    if (password.length < 6) {
      setErr('رمز عبور باید دست‌کم ۶ کاراکتر باشد.')
      return
    }

    setBusy(true)
    try {
      const fn = mode === 'register' ? registerAccount : loginAccount
      const res = await fn({
        contact: rawContact,
        password,
        name: mode === 'register' ? name.trim() : undefined,
        progress: p,
      })

      const remote = (res.progress ?? {}) as Partial<Progress>
      set((prev) => ({
        ...prev,
        ...remote,
        onboarded: true,
        name: (res.session.user.name || remote.name || prev.name || name.trim()).trim(),
        theme: migrateTheme(remote.theme ?? prev.theme),
      }))

      toast(mode === 'register' ? 'حساب کاربری ساخته و دفترت همگام شد' : 'خوش آمدی! دفترت همگام‌سازی شد')
      onSuccess?.()
      onClose()
    } catch (error) {
      setErr(error instanceof AuthApiError ? error.message : 'خطایی رخ داد. دوباره تلاش کن.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} label="حساب کاربری مِشکات">
      <div className="mk-auth-sheet">
        <div className="mk-auth-head">
          <div className="eyebrow">حساب شخصی و همگام‌سازی ابری</div>
          <h3 className="h2 sheet-title" style={{ marginBottom: 4 }}>
            {mode === 'register' ? 'ثبت‌نام با شماره تلفن یا ایمیل' : 'ورود به حساب مِشکات'}
          </h3>
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
            نشان‌ها، یادداشت‌ها، درس‌های گذرانده و واژه‌نامهٔ فعلی تو روی همهٔ دستگاه‌ها حفظ و همگام می‌شود.
          </p>
        </div>

        <div className="seg-tabs" role="tablist" aria-label="حالت ورود یا ثبت‌نام">
          <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'on' : ''} onClick={() => { setMode('register'); setErr('') }}>
            ثبت‌نام تازه
          </button>
          <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => { setMode('login'); setErr('') }}>
            ورود به حساب قبلی
          </button>
        </div>

        <form className="mk-auth-form" onSubmit={submit}>
          {mode === 'register' && (
            <label className="mk-auth-field">
              <span>نام و نشان (اختیاری)</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً سارا احمدی"
                autoComplete="name"
                maxLength={80}
              />
            </label>
          )}

          <div className="mk-auth-field">
            <div className="mk-auth-kind-row">
              <span>روش ثبت‌نام / ورود</span>
              <div className="mk-auth-kind-pills">
                <button type="button" className={contactKind === 'phone' ? 'on' : ''} onClick={() => setContactKind('phone')}>
                  شماره موبایل
                </button>
                <button type="button" className={contactKind === 'email' ? 'on' : ''} onClick={() => setContactKind('email')}>
                  ایمیل
                </button>
              </div>
            </div>
            <input
              type={contactKind === 'email' ? 'email' : 'tel'}
              inputMode={contactKind === 'email' ? 'email' : 'tel'}
              dir="ltr"
              value={contact}
              onChange={(e) => {
                const v = e.target.value
                setContact(v)
                if (v.includes('@')) setContactKind('email')
              }}
              placeholder={contactKind === 'phone' ? '09123456789 یا +98...' : 'name@example.com'}
              aria-label="شماره تلفن یا ایمیل"
              autoComplete={contactKind === 'email' ? 'email' : 'tel'}
              required
            />
          </div>

          <label className="mk-auth-field">
            <span>رمز عبور (دست‌کم ۶ کاراکتر)</span>
            <div className="mk-pw-wrap">
              <input
                type={showPw ? 'text' : 'password'}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                minLength={6}
                required
              />
              <button type="button" className="mk-pw-toggle" onClick={() => setShowPw((s) => !s)}>
                {showPw ? 'پنهان' : 'نمایش'}
              </button>
            </div>
          </label>

          {err && (
            <p className="warn-text" role="alert" style={{ margin: 0 }}>
              {err}
            </p>
          )}

          <button type="submit" className="btn btn-gold" style={{ width: '100%', marginTop: 4 }} disabled={busy}>
            {busy ? 'در حال اتصال…' : mode === 'register' ? 'ساخت حساب و همگام‌سازی دفتر' : 'ورود و همگام‌سازی'} {Icon.next}
          </button>
        </form>
      </div>
    </Sheet>
  )
}

export function AccountCard({ compact = false }: { compact?: boolean }) {
  const { p, set } = useStore()
  const auth = useAuth()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [mode, setMode] = useState<'register' | 'login'>('register')
  const [syncing, setSyncing] = useState(false)

  const handleSyncNow = async () => {
    if (syncing) return
    setSyncing(true)
    const ok = await syncProgress(p, p.name)
    setSyncing(false)
    toast(ok ? 'دفتر با ابر مِشکات همگام شد' : 'اتصال اینترنت برقرار نیست؛ تغییرات به‌زودی همگام می‌شوند')
  }

  return (
    <>
      <section className={`mk-set-card mk-account-card ${auth ? 'signed' : 'guest'}`}>
        {auth ? (
          <div className="mk-acc-row">
            <div className="mk-acc-id">
              <div className="mk-acc-avatar" aria-hidden="true">
                {(auth.user.name || auth.user.contactDisplay || 'م').slice(0, 1)}
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="mk-acc-badges">
                  <span className="mk-acc-badge ok">همگام‌سازی ابری فعال ✓</span>
                  <span className="mk-acc-badge">{PLATFORM_FA[getPlatform()]}</span>
                </div>
                <h2 className="set-h" style={{ margin: '6px 0 2px' }}>
                  {auth.user.name || 'کاربر مِشکات'}
                </h2>
                <p className="muted" dir="ltr" style={{ margin: 0, textAlign: 'right', fontSize: 13.5, unicodeBidi: 'plaintext' }}>
                  {auth.user.contactDisplay}
                </p>
                {auth.lastSyncedAt && (
                  <small className="muted" style={{ display: 'block', marginTop: 4 }}>
                    آخرین همگام‌سازی: {new Date(auth.lastSyncedAt).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}
                  </small>
                )}
              </div>
            </div>
            <div className="mk-acc-actions">
              <button type="button" className="btn btn-ghost" onClick={handleSyncNow} disabled={syncing}>
                {Icon.refresh} {syncing ? 'در حال همگام‌سازی…' : 'همگام‌سازی الان'}
              </button>
              <button
                type="button"
                className="btn btn-quiet"
                onClick={async () => {
                  await logoutAccount()
                  toast('از حساب خارج شدی؛ داده‌ها روی دستگاه ماندند')
                }}
              >
                خروج از حساب
              </button>
            </div>
          </div>
        ) : (
          <div className="mk-acc-row">
            <div style={{ minWidth: 0 }}>
              <div className="eyebrow">حساب شخصی رایگان</div>
              <h2 className="set-h" style={{ margin: '4px 0 6px' }}>
                {compact ? 'ذخیرهٔ ابری با موبایل یا ایمیل' : 'دفترت را بین وب، اندروید و ویندوز همگام نگه دار'}
              </h2>
              <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
                با ثبت‌نام ساده توسط شماره تلفن همراه یا ایمیل، هیچ نشان، یادداشت و واژه‌ای با پاک شدن حافظهٔ مرورگر از بین نمی‌رود و سهمیهٔ روزانهٔ هوش مصنوعی هم دو برابر می‌شود.
              </p>
            </div>
            <div className="mk-acc-actions">
              <button
                type="button"
                className="btn btn-gold"
                onClick={() => {
                  setMode('register')
                  setSheetOpen(true)
                }}
              >
                {Icon.me} ثبت‌نام با موبایل / ایمیل
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setMode('login')
                  setSheetOpen(true)
                }}
              >
                ورود به حساب قبلی
              </button>
            </div>
          </div>
        )}
      </section>

      <AuthSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        defaultMode={mode}
        onSuccess={() => {
          if (!p.onboarded) set((prev) => ({ ...prev, onboarded: true }))
        }}
      />
    </>
  )
}
