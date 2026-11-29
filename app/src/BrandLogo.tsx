import { useId, type CSSProperties } from 'react'
import logoAppIcon from './assets/brand/logo-appicon.png'
import logoEmblemGold from './assets/brand/logo-emblem-gold.png'
import logoEmblemLight from './assets/brand/logo-emblem-light.png'
import logoHorizontalLight from './assets/brand/logo-horizontal-light.png'
import logoPrimaryLight from './assets/brand/logo-primary-light.png'
import logoWordmarkEmerald from './assets/brand/logo-wordmark-emerald.png'
import logoWordmarkIvory from './assets/brand/logo-wordmark-ivory.png'

export { default as heroSanctuary } from './assets/brand/hero-sanctuary.jpg'
export { default as coverQuran } from './assets/brand/cover-quran.jpg'
export { default as coverNahj } from './assets/brand/cover-nahj.jpg'
export { default as coverGhurar } from './assets/brand/cover-ghurar.jpg'
export { default as bgQuranPavilion } from './assets/brand/bg-quran-pavilion.jpg'
export { default as bgLibraryHall } from './assets/brand/bg-library-hall.jpg'
export { default as bgChatCourtyard } from './assets/brand/bg-chat-courtyard.jpg'
export { default as bgParchmentSilk } from './assets/brand/bg-parchment-silk.jpg'

export type BrandTone = 'emerald' | 'gold' | 'appicon'

/**
 * نشانِ اصلی مِشکات — استخراج‌شدهٔ دقیق از سند هویت بصری برند
 */
export function MishkatEmblem({
  tone = 'emerald',
  size = 48,
  className = '',
}: {
  tone?: BrandTone
  size?: number
  className?: string
}) {
  const src = tone === 'appicon' ? logoAppIcon : tone === 'gold' ? logoEmblemGold : logoEmblemLight
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={`mk-emblem-img mk-emblem-${tone} ${className}`}
      style={{ width: size, height: 'auto', display: 'block', objectFit: 'contain' }}
    />
  )
}

/**
 * قفل‌چین کامل لوگو با خوشنویسی اصلی برند و خط‌چین طلایی
 */
export function MishkatLockup({
  variant = 'horizontal',
  tone = 'emerald',
  size = 'md',
  className = '',
}: {
  variant?: 'vertical' | 'horizontal' | 'wordmark'
  tone?: BrandTone
  size?: 'sm' | 'md' | 'lg'
  showLatin?: boolean
  className?: string
}) {
  if (variant === 'wordmark') {
    const w = size === 'lg' ? 240 : size === 'md' ? 176 : 124
    const src = tone === 'gold' ? logoWordmarkIvory : logoWordmarkEmerald
    return (
      <img
        src={src}
        alt="مِشکات — MISHKAT"
        className={`mk-lockup-img mk-lockup-wordmark ${className}`}
        style={{ width: w, height: 'auto', display: 'block', objectFit: 'contain' }}
      />
    )
  }

  if (tone === 'emerald') {
    const src = variant === 'vertical' ? logoPrimaryLight : logoHorizontalLight
    const w =
      variant === 'vertical'
        ? size === 'lg'
          ? 210
          : size === 'md'
            ? 156
            : 112
        : size === 'lg'
          ? 240
          : size === 'md'
            ? 184
            : 146
    return (
      <img
        src={src}
        alt="مِشکات — MISHKAT"
        className={`mk-lockup-img mk-lockup-${variant} ${className}`}
        style={{ width: w, height: 'auto', display: 'block', objectFit: 'contain' }}
      />
    )
  }

  // حالت طلایی/عاجی روی زمینه‌های زمردی و سرمه‌ای عمیق
  const embW = variant === 'vertical' ? (size === 'lg' ? 118 : size === 'md' ? 86 : 56) : size === 'lg' ? 58 : size === 'md' ? 48 : 38
  const wmW = variant === 'vertical' ? (size === 'lg' ? 210 : size === 'md' ? 156 : 114) : size === 'lg' ? 150 : size === 'md' ? 124 : 98

  return (
    <div className={`mk-lockup-composed mk-lockup-${variant} mk-lockup-${size} ${className}`}>
      <img
        src={logoEmblemGold}
        alt=""
        aria-hidden="true"
        className="mk-composed-emblem"
        style={{ width: embW, height: 'auto', display: 'block', objectFit: 'contain' }}
      />
      <img
        src={logoWordmarkIvory}
        alt="مِشکات — MISHKAT"
        className="mk-composed-word"
        style={{ width: wmW, height: 'auto', display: 'block', objectFit: 'contain' }}
      />
    </div>
  )
}

/**
 * گوشهٔ تذهیب ایرانی ظریف برای کارت‌های متن و قاب‌های خطی
 */
export function TazhibCorner({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" width="30" height="30" fill="none" className={`mk-tazhib-corner ${className}`} aria-hidden="true">
      <path d="M2 34V10C2 5.6 5.6 2 10 2H34" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.72" />
      <path d="M6 34V12C6 8.7 8.7 6 12 6H34" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.45" />
      <path d="M2 2 C10 3 15 8 16 16 C8 15 3 10 2 2 Z" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.65" />
      <circle cx="10" cy="10" r="1.8" fill="currentColor" fillOpacity="0.85" />
    </svg>
  )
}

/**
 * جداکنندهٔ تذهیبِ ظریف بین متن عربی و ترجمهٔ فارسی
 */
export function OrnamentDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`mk-orn-divider ${className}`} aria-hidden="true">
      <i />
      <svg viewBox="0 0 40 16" width="36" height="14" fill="none">
        <path d="M20 1 L24 8 L20 15 L16 8 Z" stroke="currentColor" strokeWidth="1" fill="currentColor" fillOpacity="0.18" />
        <path d="M10 8 L13 5.5 L15 8 L13 10.5 Z" fill="currentColor" fillOpacity="0.65" />
        <path d="M30 8 L27 5.5 L25 8 L27 10.5 Z" fill="currentColor" fillOpacity="0.65" />
      </svg>
      <i />
    </div>
  )
}

/**
 * نشان هشت‌پرِ اصیلِ اسلامی (ربع‌الحزب) برای شمارهٔ سوره‌ها
 */
export function RubElHizb({ n, className = '' }: { n: string; className?: string }) {
  return (
    <span className={`mk-rub ${className}`}>
      <svg viewBox="0 0 48 48" width="42" height="42" fill="none" aria-hidden="true">
        <rect x="9" y="9" width="30" height="30" rx="2.5" fill="currentColor" stroke="#D4AF37" strokeWidth="1.4" />
        <rect x="9" y="9" width="30" height="30" rx="2.5" transform="rotate(45 24 24)" fill="currentColor" stroke="#D4AF37" strokeWidth="1.4" />
        <circle cx="24" cy="24" r="13.5" fill="currentColor" stroke="#D4AF37" strokeOpacity="0.5" strokeWidth="0.8" />
      </svg>
      <b>{n}</b>
    </span>
  )
}

/**
 * پس‌زمینهٔ معماری محراب و گره‌چینی ظریف طلایی
 */
export function MihrabPattern({ className = '' }: { className?: string }) {
  const uid = useId().replace(/:/g, '')
  const patId = `mk-girih-${uid}`
  return (
    <svg
      className={`mk-mihrab-bg ${className}`}
      viewBox="0 0 800 320"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <pattern id={patId} width="64" height="64" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="#D4AF37" strokeOpacity="0.1" strokeWidth="0.85">
            <path d="M32 6 L58 32 L32 58 L6 32 Z" />
            <rect x="16" y="16" width="32" height="32" />
            <circle cx="32" cy="32" r="4.5" />
          </g>
        </pattern>
      </defs>
      <rect width="800" height="320" fill={`url(#${patId})`} />
      <path
        d="M400 18 C320 68 260 120 260 220 V320 H540 V220 C540 120 480 68 400 18 Z"
        fill="none"
        stroke="#D4AF37"
        strokeOpacity="0.16"
        strokeWidth="1.1"
      />
    </svg>
  )
}

/**
 * جلد سه‌بعدی کتاب با عطف، لبهٔ برگ‌ها و شمسهٔ طلایی
 */
export function BookCover3D({
  title,
  subtitle,
  shelf = 'nahj',
  cover,
  size = 'md',
}: {
  title: string
  subtitle?: string
  shelf?: string
  cover?: string
  size?: 'sm' | 'md' | 'lg'
}) {
  return (
    <span
      className={`mk-book3d ${size} ${cover ? 'has-art' : 'no-art'}`}
      data-shelf={shelf}
      style={cover ? ({ '--cover-img': `url(${cover})` } as CSSProperties) : undefined}
      aria-hidden="true"
    >
      <span className="mk-book3d-spine" />
      <span className="mk-book3d-inner">
        {cover ? (
          <img src={logoEmblemGold} alt="" width={size === 'sm' ? 24 : 32} style={{ height: 'auto' }} />
        ) : (
          <svg className="medallion" viewBox="-50 -50 100 100">
            <g className="m-petals">
              {Array.from({ length: 12 }, (_, i) => i * 30).map((a) => (
                <path key={a} d="M0 -46 C8 -34 8 -24 0 -16 C-8 -24 -8 -34 0 -46 Z" transform={`rotate(${a})`} />
              ))}
            </g>
            <circle className="m-ring" r="17" />
            <circle className="m-dot" r="3" />
          </svg>
        )}
        <span className="mk-book3d-title">{title}</span>
        {subtitle && <span className="mk-book3d-sub">{subtitle}</span>}
      </span>
    </span>
  )
}
