import { useId, useState, type CSSProperties } from 'react'
import logoAppIcon from './assets/brand/logo-appicon.png'
import logoEmblemGold from './assets/brand/logo-emblem-gold.png'
import logoEmblemLight from './assets/brand/logo-emblem-light.png'
import logoHorizontalLight from './assets/brand/logo-horizontal-light.png'
import logoPrimaryLight from './assets/brand/logo-primary-light.png'
import logoWordmarkEmerald from './assets/brand/logo-wordmark-emerald.png'
import logoWordmarkIvory from './assets/brand/logo-wordmark-ivory.png'

import heroSanctuaryUrl from './assets/gallery/sanctuary-mihrab-hero.webp'
import bgQuranPavilionUrl from './assets/gallery/quran-pavilion-banner.webp'
import bgLibraryHallUrl from './assets/gallery/library-hall-banner.webp'
import bgChatCourtyardUrl from './assets/gallery/companion-study-banner.webp'
import artRootPrismPosterUrl from './assets/gallery/poster-root-prism.webp'
import artTazhibFolioUrl from './assets/gallery/poster-daily-ayah.webp'
import bgSurahSarlawhUrl from './assets/gallery/surah-sarlawh-crown.webp'
import bgNahjAlcoveUrl from './assets/gallery/nahj-alcove-banner.webp'
import bgMeDeskUrl from './assets/gallery/me-scholar-desk.webp'
import bgSearchAstrolabeUrl from './assets/gallery/search-astrolabe-vault.webp'
import bgTrustSealUrl from './assets/gallery/trust-manuscript-seal.webp'
import bgTopicsGardenUrl from './assets/gallery/topics-persian-garden.webp'
import lessonCalmSanctuaryUrl from './assets/gallery/lesson-calm-sanctuary.webp'
import lessonAwakeDawnUrl from './assets/gallery/lesson-awake-dawn.webp'
import lessonTongueMeasureUrl from './assets/gallery/lesson-tongue-measure.webp'
import lessonPeopleCourtyardUrl from './assets/gallery/lesson-people-courtyard.webp'
import lessonWisdomHearthUrl from './assets/gallery/lesson-wisdom-hearth.webp'
import lessonHopeHorizonUrl from './assets/gallery/lesson-hope-horizon.webp'
import { chapterArtKeyOf, lessonArtKeyOf, type GalleryArtKey } from './data/lesson-art'

export const heroSanctuary = heroSanctuaryUrl
export const bgQuranPavilion = bgQuranPavilionUrl
export const bgLibraryHall = bgLibraryHallUrl
export const bgChatCourtyard = bgChatCourtyardUrl
export const artRootPrismPoster = artRootPrismPosterUrl
export const artTazhibFolio = artTazhibFolioUrl
export const bgSurahSarlawh = bgSurahSarlawhUrl
export const bgNahjAlcove = bgNahjAlcoveUrl
export const bgMeDesk = bgMeDeskUrl
export const bgSearchAstrolabe = bgSearchAstrolabeUrl
export const bgTrustSeal = bgTrustSealUrl
export const bgTopicsGarden = bgTopicsGardenUrl
export const lessonCalmSanctuary = lessonCalmSanctuaryUrl
export const lessonAwakeDawn = lessonAwakeDawnUrl
export const lessonTongueMeasure = lessonTongueMeasureUrl
export const lessonPeopleCourtyard = lessonPeopleCourtyardUrl
export const lessonWisdomHearth = lessonWisdomHearthUrl
export const lessonHopeHorizon = lessonHopeHorizonUrl

export { default as coverQuran } from './assets/brand/cover-quran.webp'
export { default as coverNahj } from './assets/brand/cover-nahj.webp'
export { default as coverGhurar } from './assets/brand/cover-ghurar.webp'

const GALLERY_ART_URLS: Record<GalleryArtKey, string> = {
  'calm-sanctuary': lessonCalmSanctuaryUrl,
  'awake-dawn': lessonAwakeDawnUrl,
  'tongue-measure': lessonTongueMeasureUrl,
  'people-courtyard': lessonPeopleCourtyardUrl,
  'wisdom-hearth': lessonWisdomHearthUrl,
  'hope-horizon': lessonHopeHorizonUrl,
  'mihrab-hero': heroSanctuaryUrl,
  'quran-pavilion': bgQuranPavilionUrl,
  'library-hall': bgLibraryHallUrl,
  'companion-study': bgChatCourtyardUrl,
  'root-prism': artRootPrismPosterUrl,
  'daily-ayah': artTazhibFolioUrl,
  'surah-sarlawh': bgSurahSarlawhUrl,
  'nahj-alcove': bgNahjAlcoveUrl,
  'me-desk': bgMeDeskUrl,
  'search-astrolabe': bgSearchAstrolabeUrl,
  'trust-seal': bgTrustSealUrl,
  'topics-garden': bgTopicsGardenUrl,
}

export function lessonArtOf(lessonId: string): string {
  return GALLERY_ART_URLS[lessonArtKeyOf(lessonId)]
}

export function chapterArtOf(chapterId: string): string {
  return GALLERY_ART_URLS[chapterArtKeyOf(chapterId)]
}

const SECTION_BACKDROPS: Record<string, string> = {
  home: heroSanctuaryUrl,
  quran: bgQuranPavilionUrl,
  library: bgLibraryHallUrl,
  prism: artRootPrismPosterUrl,
  chat: bgChatCourtyardUrl,
  notes: bgMeDeskUrl,
  settings: bgMeDeskUrl,
  search: bgSearchAstrolabeUrl,
  trust: bgTrustSealUrl,
}

export function sectionBackdropOf(tab: string): string {
  return SECTION_BACKDROPS[tab] ?? heroSanctuaryUrl
}

export function shelfBackdropOf(tone?: string): string {
  if (tone === 'quran') return bgSurahSarlawhUrl
  if (tone === 'nahj') return bgNahjAlcoveUrl
  if (tone === 'arbaa' || tone === 'saduq' || tone === 'sunni' || tone === 'other') return bgLibraryHallUrl
  if (tone === 'topic') return bgTopicsGardenUrl
  return bgNahjAlcoveUrl
}

export function AmbientBackdrop({ src, className = '' }: { src: string; className?: string }) {
  return (
    <div className={`mk-ambient-backdrop ${className}`} aria-hidden="true">
      <div className="mk-ambient-photo" style={{ backgroundImage: `url(${src})` }} />
      <div className="mk-ambient-veil" />
    </div>
  )
}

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
      referrerPolicy="no-referrer"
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
        referrerPolicy="no-referrer"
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
        referrerPolicy="no-referrer"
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
        referrerPolicy="no-referrer"
        className="mk-composed-emblem"
        style={{ width: embW, height: 'auto', display: 'block', objectFit: 'contain' }}
      />
      <img
        src={logoWordmarkIvory}
        alt="مِشکات — MISHKAT"
        referrerPolicy="no-referrer"
        className="mk-composed-word"
        style={{ width: wmW, height: 'auto', display: 'block', objectFit: 'contain' }}
      />
    </div>
  )
}

/**
 * شمسهٔ شانزده‌پر موزه‌ای برای آرایهٔ کانونی پوسترها و قاب‌های نگارستانی
 */
export function ShamsaMedallion({ size = 64, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="-60 -60 120 120"
      width={size}
      height={size}
      fill="none"
      className={`mk-shamsa ${className}`}
      aria-hidden="true"
    >
      <circle r="54" stroke="currentColor" strokeOpacity="0.26" strokeWidth="0.9" strokeDasharray="2 3" />
      <circle r="44" stroke="currentColor" strokeOpacity="0.48" strokeWidth="1" />
      {Array.from({ length: 16 }, (_, i) => i * 22.5).map((deg) => (
        <path
          key={deg}
          d="M0 -48 C6.5 -35 6.5 -22 0 -13 C-6.5 -22 -6.5 -35 0 -48 Z"
          transform={`rotate(${deg})`}
          stroke="currentColor"
          strokeOpacity="0.72"
          strokeWidth="0.95"
          fill="currentColor"
          fillOpacity="0.1"
        />
      ))}
      <circle r="15" stroke="currentColor" strokeOpacity="0.85" strokeWidth="1.2" fill="currentColor" fillOpacity="0.14" />
      <circle r="4.5" fill="currentColor" fillOpacity="0.9" />
    </svg>
  )
}

/**
 * قاب تصویر مقاوم (Zero-Broken-Image Policy) با جایگزین هندسی تذهیب در صورت خطای بارگذاری
 */
export function GalleryArt({
  src,
  alt,
  className = '',
}: {
  src: string
  alt: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return (
      <div className={`mk-gallery-fallback ${className}`} role="img" aria-label={alt}>
        <ShamsaMedallion size={84} />
      </div>
    )
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`mk-gallery-img ${className}`}
    />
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
        <rect x="9" y="9" width="30" height="30" rx="2.5" fill="currentColor" stroke="#C99E32" strokeWidth="1.3" />
        <rect x="9" y="9" width="30" height="30" rx="2.5" transform="rotate(45 24 24)" fill="currentColor" stroke="#C99E32" strokeWidth="1.3" />
        <circle cx="24" cy="24" r="13.5" fill="currentColor" stroke="#C99E32" strokeOpacity="0.5" strokeWidth="0.8" />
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
          <g fill="none" stroke="#C99E32" strokeOpacity="0.1" strokeWidth="0.85">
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
        stroke="#C99E32"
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
          <img src={logoEmblemGold} alt="" referrerPolicy="no-referrer" width={size === 'sm' ? 24 : 32} style={{ height: 'auto' }} />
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
