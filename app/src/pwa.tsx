import { useEffect, useState } from 'react'
import { Icon, Sheet } from './ui'
import { isNativeApp } from './url-safety'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export { isNativeApp, safeExternalUrl } from './url-safety'

/** ثبت سرویس‌ورکر در نسخهٔ تولید وب برای کارکرد کامل آفلاین */
export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !import.meta.env.PROD || !('serviceWorker' in navigator)) return
  if (isNativeApp()) return
  if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') return
  window.addEventListener(
    'load',
    () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {})
    },
    { once: true },
  )
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  return isOnline
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus()
  if (isOnline) return null
  return (
    <div className="mk-offline-banner" role="status" aria-live="polite">
      <span>حالت بدون اینترنت فعال است · متون و کتاب‌های ذخیره‌شده در دسترس‌اند</span>
    </div>
  )
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isInstalled, setIsInstalled] = useState(false)
  const [isIOS, setIsIOS] = useState(false)

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    setIsInstalled(standalone)

    const ua = window.navigator.userAgent.toLowerCase()
    setIsIOS(/iphone|ipad|ipod/.test(ua))

    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setIsInstalled(true)
      setDeferredPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const install = async () => {
    if (!deferredPrompt) return false
    await deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      setIsInstalled(true)
      setDeferredPrompt(null)
      return true
    }
    return false
  }

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  }
}

export function PWAInstallCard() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall()
  const [showIOSGuide, setShowIOSGuide] = useState(false)

  if (isInstalled || isNativeApp()) return null

  return (
    <section className="mk-set-card mk-pwa-card">
      <div>
        <h2 className="set-h">نصب برنامه روی دستگاه</h2>
        <p className="muted" style={{ marginTop: 0, marginBottom: 12 }}>
          مشکات را مثل یک برنامهٔ مستقل روی صفحهٔ اصلی گوشی یا رایانه نصب کن تا تمام‌صفحه و بدون اینترنت هم باز شود.
        </p>
      </div>
      <div className="me-tools">
        {isInstallable ? (
          <button type="button" className="btn btn-gold" onClick={() => void install()}>
            {Icon.download} نصب مستقیم مشکات
          </button>
        ) : isIOS ? (
          <button type="button" className="btn btn-gold" onClick={() => setShowIOSGuide(true)}>
            {Icon.download} راهنمای نصب در آیفون و آیپد
          </button>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={() => setShowIOSGuide(true)}>
            {Icon.download} راهنمای افزودن به صفحهٔ اصلی
          </button>
        )}
        <a
          className="btn btn-ghost"
          href="https://github.com/yasinfadayiee/mishkat/releases/latest"
          target="_blank"
          rel="noopener noreferrer"
        >
          {Icon.download} نسخهٔ بومی ویندوز و اندروید
        </a>
      </div>

      <Sheet open={showIOSGuide} onClose={() => setShowIOSGuide(false)} label="راهنمای نصب مشکات">
        <h3 className="h2 sheet-title">نصب مشکات روی صفحهٔ اصلی</h3>
        {isIOS ? (
          <ol className="mk-install-steps">
            <li>در نوار پایین مرورگر سافاری، دکمهٔ اشتراک‌گذاری (Share) را لمس کن.</li>
            <li>در فهرست بازشده گزینهٔ «افزودن به صفحهٔ اصلی» (Add to Home Screen) را بزن.</li>
            <li>دکمهٔ تأیید (Add) را بزن تا آیکون مشکات به صفحهٔ اصلی اضافه شود.</li>
          </ol>
        ) : (
          <ol className="mk-install-steps">
            <li>از منوی مرورگر (⋮ در گوشهٔ بالا یا نماد نصب کنار نوار نشانی) گزینهٔ «نصب برنامه» یا «افزودن به صفحهٔ اصلی» را انتخاب کن.</li>
            <li>پس از نصب، مشکات بدون نوار مرورگر و با پشتیبانی آفلاین باز می‌شود.</li>
          </ol>
        )}
        <div className="confirm-actions">
          <button type="button" className="btn btn-gold" onClick={() => setShowIOSGuide(false)}>
            متوجه شدم
          </button>
        </div>
      </Sheet>
    </section>
  )
}
