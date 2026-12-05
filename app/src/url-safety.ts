/** بررسی ایمنی نشانی‌های بیرونی (فقط http و https مجازند) */
export function safeExternalUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : undefined
  } catch {
    return undefined
  }
}

/** تشخیص اجرای برنامه درون پوستهٔ بومی ویندوز (Electron) یا اندروید/آیفون (Capacitor) */
export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false
  const proto = window.location?.protocol
  if (proto === 'app:' || proto === 'capacitor:' || proto === 'file:') return true
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
  return Boolean(cap?.isNativePlatform?.())
}
