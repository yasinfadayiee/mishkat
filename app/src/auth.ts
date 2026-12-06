import { useEffect, useState } from 'react'
import { CHAT_URL } from './chat'
import { isNativeApp } from './url-safety'

export type Platform = 'web' | 'android' | 'windows'
export type FeatureEvent =
  | 'app_open'
  | 'quran'
  | 'library'
  | 'lesson'
  | 'lexicon'
  | 'prism'
  | 'chat'
  | 'poster'
  | 'search'
  | 'tutorial'

export interface AuthUser {
  id: string
  name: string
  contactType: 'phone' | 'email'
  contactDisplay: string
  platform: Platform
  createdAt: string
  lastSeenAt: string
  stats?: {
    lessonsDone: number
    marksCount: number
    notesCount: number
    wordsCount: number
  }
}

export interface AuthSession {
  token: string
  user: AuthUser
  lastSyncedAt?: string
}

const AUTH_KEY = 'mishkat.auth.v1'
const DEVICE_KEY = 'mishkat.device.v1'

export function getPlatform(): Platform {
  if (typeof window === 'undefined') return 'web'
  try {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
    if (typeof cap?.isNativePlatform === 'function' && cap.isNativePlatform()) return 'android'
    if (window.location.protocol === 'app:' || /\bElectron\//i.test(navigator.userAgent)) return 'windows'
  } catch {
    /* ignore */
  }
  return isNativeApp() ? 'android' : 'web'
}

export function getDeviceId(): string {
  if (typeof window === 'undefined') return 'server-device'
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (!id || id.length < 8) {
      id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
      localStorage.setItem(DEVICE_KEY, id)
    }
    return id
  } catch {
    return `ephem-${Math.random().toString(36).slice(2, 10)}`
  }
}

function readAuth(): AuthSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(AUTH_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as AuthSession
    return parsed?.token && parsed?.user?.id ? parsed : null
  } catch {
    return null
  }
}

let currentAuth: AuthSession | null = readAuth()
const listeners = new Set<(s: AuthSession | null) => void>()

function writeAuth(next: AuthSession | null): void {
  currentAuth = next
  try {
    if (next) localStorage.setItem(AUTH_KEY, JSON.stringify(next))
    else localStorage.removeItem(AUTH_KEY)
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn(next))
}

export function getAuthSession(): AuthSession | null {
  return currentAuth
}

export function useAuth(): AuthSession | null {
  const [session, setSession] = useState<AuthSession | null>(currentAuth)
  useEffect(() => {
    setSession(currentAuth)
    listeners.add(setSession)
    return () => {
      listeners.delete(setSession)
    }
  }, [])
  return session
}

export const AUTH_ERROR_TEXT: Record<string, string> = {
  invalid_contact: 'لطفاً یک شمارهٔ موبایل معتبر (مثلاً ۰۹۱۲۳۴۵۶۷۸۹) یا ایمیل صحیح وارد کن.',
  invalid_password: 'رمز عبور باید دست‌کم ۶ کاراکتر باشد.',
  already_exists: 'این شماره یا ایمیل پیش‌تر ثبت شده است؛ از بخش «ورود به حساب» وارد شو.',
  invalid_credentials: 'شماره/ایمیل یا رمز عبور درست نیست.',
  rate_limit: 'تعداد تلاش‌ها زیاد بوده است؛ کمی بعد دوباره امتحان کن.',
  unauthorized: 'نشست حساب منقضی شده است؛ دوباره وارد شو.',
  offline: 'اتصال اینترنت برقرار نیست.',
  failed: 'درخواست انجام نشد. دوباره تلاش کن.',
}

export class AuthApiError extends Error {
  code: string
  constructor(code: string) {
    super(AUTH_ERROR_TEXT[code] ?? AUTH_ERROR_TEXT.failed)
    this.code = code
  }
}

async function postJson<T>(path: string, body: unknown, token?: string): Promise<T> {
  if (!CHAT_URL) throw new AuthApiError('failed')
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new AuthApiError('offline')
  let res: Response
  try {
    res = await fetch(`${CHAT_URL}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    })
  } catch {
    throw new AuthApiError('offline')
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok) {
    throw new AuthApiError(typeof data.error === 'string' ? data.error : 'failed')
  }
  return data as T
}

export async function registerAccount(input: {
  contact: string
  password: string
  name?: string
  progress?: unknown
}): Promise<{ session: AuthSession; progress?: Record<string, unknown> }> {
  const out = await postJson<{ token: string; user: AuthUser; progress?: Record<string, unknown> }>('/auth/register', {
    ...input,
    platform: getPlatform(),
    deviceId: getDeviceId(),
  })
  const session: AuthSession = { token: out.token, user: out.user, lastSyncedAt: new Date().toISOString() }
  writeAuth(session)
  return { session, progress: out.progress }
}

export async function loginAccount(input: {
  contact: string
  password: string
  progress?: unknown
}): Promise<{ session: AuthSession; progress?: Record<string, unknown> }> {
  const out = await postJson<{ token: string; user: AuthUser; progress?: Record<string, unknown> }>('/auth/login', {
    ...input,
    platform: getPlatform(),
    deviceId: getDeviceId(),
  })
  const session: AuthSession = { token: out.token, user: out.user, lastSyncedAt: new Date().toISOString() }
  writeAuth(session)
  return { session, progress: out.progress }
}

export async function fetchRemoteAccount(): Promise<{ user: AuthUser; progress?: Record<string, unknown> } | null> {
  if (!currentAuth?.token || !CHAT_URL) return null
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null
  try {
    const res = await fetch(`${CHAT_URL}/auth/me`, {
      headers: { authorization: `Bearer ${currentAuth.token}` },
    })
    if (res.status === 401) {
      writeAuth(null)
      return null
    }
    if (!res.ok) return null
    const data = (await res.json()) as { user: AuthUser; progress?: Record<string, unknown> }
    writeAuth({ ...currentAuth, user: data.user, lastSyncedAt: new Date().toISOString() })
    return data
  } catch {
    return null
  }
}

export async function syncProgress(progress: unknown, name?: string): Promise<boolean> {
  if (!currentAuth?.token || !CHAT_URL) return false
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false
  try {
    const out = await postJson<{ ok: boolean; user: AuthUser }>('/auth/sync', {
      platform: getPlatform(),
      name,
      progress,
    }, currentAuth.token)
    if (out.user) {
      writeAuth({ ...currentAuth, user: out.user, lastSyncedAt: new Date().toISOString() })
    }
    return true
  } catch (e) {
    if (e instanceof AuthApiError && e.code === 'unauthorized') writeAuth(null)
    return false
  }
}

export async function logoutAccount(): Promise<void> {
  const tok = currentAuth?.token
  writeAuth(null)
  if (!tok || !CHAT_URL) return
  await fetch(`${CHAT_URL}/auth/logout`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${tok}` },
    body: '{}',
  }).catch(() => {})
}

const recentEvents = new Map<string, number>()

export function trackEvent(event: FeatureEvent, path = '/'): void {
  if (typeof window === 'undefined' || !CHAT_URL) return
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return
  const key = `${event}:${path}`
  const now = Date.now()
  const prev = recentEvents.get(key) ?? 0
  if (now - prev < 20_000) return
  recentEvents.set(key, now)

  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (currentAuth?.token) headers.authorization = `Bearer ${currentAuth.token}`

  fetch(`${CHAT_URL}/telemetry`, {
    method: 'POST',
    headers,
    keepalive: true,
    body: JSON.stringify({
      deviceId: getDeviceId(),
      platform: getPlatform(),
      event,
      path: path.slice(0, 120),
    }),
  }).catch(() => {})
}
