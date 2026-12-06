import { AnimatePresence, m } from 'framer-motion'
import { lazy, Suspense, useState } from 'react'
import { artRootPrismPoster, bgLibraryHall, bgTrustSeal, heroSanctuary, MishkatEmblem, MishkatLockup, OrnamentDivider } from '../BrandLogo'
import { AuthSheet } from '../AccountModal'
import { useAuth } from '../auth'
import { NUR } from '../data/verses'
import { useStore } from '../store'
import { Icon } from '../ui'

const TutorialModal = lazy(() => import('../TutorialModal').then((x) => ({ default: x.TutorialModal })))

const SLIDES = [
  {
    art: heroSanctuary,
    badge: 'محراب نور',
    title: 'مِشکات',
    lead: 'کتابخانه‌ای آرام برای خواندن کلام خدا و امیرالمؤمنین (ع)',
    body: 'مشکات یعنی جایگاه چراغ. این‌جا کتاب را به زبان امروز می‌خوانی، بی‌شتاب و هر وقت خواستی.',
    verse: true,
  },
  {
    art: bgLibraryHall,
    badge: 'کتابخانهٔ جامع',
    title: 'چه کتاب‌هایی دارد؟',
    lead: 'قرآن، نهج‌البلاغه و غررالحکم، کامل و با ترجمهٔ روان',
    body: 'قرآن کامل با ترجمهٔ آیت‌الله مکارم شیرازی و تلاوت پنج قاری. همهٔ خطبه‌ها، نامه‌ها و حکمت‌های نهج‌البلاغه و بیش از یازده هزار سخن غررالحکم با ترجمهٔ فارسی. ده‌ها کتاب حدیث دیگر هم فعلاً با متن عربی کامل هست.',
  },
  {
    art: artRootPrismPoster,
    badge: 'فهمِ لایه‌لایه و ریشه‌نگار',
    title: 'بازترجمهٔ عمیق و منشور واژگان',
    lead: 'هر سخن، اول به زبان روشن؛ بعد با ریشه‌یابی دقیق در لغت کهن عربی',
    body: 'کنار هر آیه و حکمت، رادار دام‌های واژگانی، نقشهٔ میان‌سطری واژه‌به‌واژه و آزمایشگاه «منشور واژگان» کمکت می‌کند اسیر ترجمه‌های سطحی یا کج‌فهمی نشوی.',
  },
  {
    art: bgTrustSeal,
    badge: 'زنجیرهٔ اعتبار',
    title: 'هر متن، سند دارد',
    lead: 'متن عربی دست نخورده است',
    body: 'متن هر آیه و حدیث عیناً از منبعش آمده و کنار هر متن دکمهٔ «سند» هست تا خودت ببینی. ترجمه و توضیح جدا از متن اصلی نشان داده می‌شوند، چون برداشت ما هستند، نه کلام معصوم.',
  },
]

export function Onboarding() {
  const { set } = useStore()
  const auth = useAuth()
  const [i, setI] = useState(0)
  const [name, setName] = useState('')
  const [tutOpen, setTutOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const last = i === SLIDES.length
  const slide = SLIDES[Math.min(i, SLIDES.length - 1)]
  const bgArt = last ? heroSanctuary : slide.art
  const isCoarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches

  const finish = () => set((x) => ({ ...x, onboarded: true, name: (name.trim() || x.name).trim() }))

  return (
    <div className="onboard-full onboard-brand">
      <div className="onboard-hero" style={{ backgroundImage: `url(${bgArt})` }}>
        <div className="onboard-hero-veil" />
        <div className="onboard-hero-inner">
          <AnimatePresence mode="wait">
            <m.div
              key={last ? 'last' : i}
              className="onboard-centerpiece"
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35 }}
            >
              {i === 0 ? (
                <MishkatLockup variant="vertical" tone="gold" size="md" />
              ) : (
                <div className="onboard-seal">
                  <MishkatEmblem tone="gold" size={86} />
                  <span className="onboard-badge">{last ? 'شروعِ مطالعه' : slide.badge}</span>
                </div>
              )}
            </m.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="onboard-panel">
        <OrnamentDivider className="onboard-orn" />
        <AnimatePresence mode="wait">
          <m.div key={i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28 }}>
            {!last ? (
              <>
                {slide.verse && (
                  <div className="onboard-verse quran" lang="ar">
                    {NUR.arabic}
                  </div>
                )}
                <h1>{slide.title}</h1>
                <p className="lead">{slide.lead}</p>
                <p className="body">{slide.body}</p>
              </>
            ) : (
              <>
                <h1>خوش آمدی</h1>
                <p className="lead">دوست داری با چه نامی صدایت کنیم؟</p>
                <input
                  className="text-input"
                  placeholder="نام تو (اختیاری)"
                  aria-label="نام تو"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && finish()}
                  autoFocus={!isCoarse}
                />
                {!auth && (
                  <button type="button" className="btn btn-emerald" style={{ width: '100%', marginTop: 12 }} onClick={() => setAuthOpen(true)}>
                    {Icon.me} ثبت‌نام با شماره تلفن یا ایمیل (حفظ همیشگی دفتر)
                  </button>
                )}
              </>
            )}
          </m.div>
        </AnimatePresence>
        <div className="dots-nav" role="tablist" aria-label="مرحله‌ها">
          {[...SLIDES, 0].map((_, k) => (
            <button key={k} role="tab" aria-selected={k === i} aria-label={`مرحلهٔ ${(k + 1).toLocaleString('fa-IR')}`} className={k === i ? 'on' : ''} onClick={() => setI(k)} />
          ))}
        </div>
        <button className="btn btn-gold" style={{ width: '100%' }} onClick={() => (last ? finish() : setI(i + 1))}>
          {last ? 'شروع مطالعه' : 'ادامه'} {Icon.next}
        </button>
        {!last && (
          <button type="button" className="btn btn-ghost" style={{ width: '100%' }} onClick={() => setTutOpen(true)}>
            {Icon.play} تماشای ویدیوی آموزش مِشکات
          </button>
        )}
        <button className="btn btn-quiet onboard-skip" onClick={() => (last ? finish() : setI(SLIDES.length))}>
          {last ? 'ادامه بدون نام' : 'رد شدن'}
        </button>
      </div>
      <AuthSheet open={authOpen} onClose={() => setAuthOpen(false)} defaultMode="register" />
      <Suspense fallback={null}>
        <TutorialModal open={tutOpen} onClose={() => setTutOpen(false)} />
      </Suspense>
    </div>
  )
}
