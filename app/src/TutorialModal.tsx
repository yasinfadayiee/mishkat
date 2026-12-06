import { useEffect, useRef, useState } from 'react'
import { trackEvent } from './auth'
import { go, href } from './router'
import { fa } from './store'
import { Icon, Sheet } from './ui'

export interface TutorialChapter {
  id: string
  title: string
  durationLabel: string
  startSec: number
  summary: string
  steps: string[]
  actionLabel: string
  actionPath: string
}

export const TUTORIAL_CHAPTERS: TutorialChapter[] = [
  {
    id: 'home',
    title: 'نگارستان خانه و آیهٔ امروز',
    durationLabel: '۰:۰۰',
    startSec: 0,
    summary: 'آشنایی با میز مطالعهٔ مشکات، آیه و حکمت روز، نوار جست‌وجوی فوری (کلید /) و دسترسی سریع به کتاب‌های اصلی.',
    steps: [
      'در بالای صفحه، آیهٔ امروز و حکمت برگزیدهٔ نهج‌البلاغه با دکمهٔ تلاوت و بازترجمهٔ لغوی نمایش داده می‌شود.',
      'با قطب‌نمای «الان در چه حالی هستی؟» می‌توانی بر اساس حال‌وهوای روزت مستقیم وارد درس‌نامهٔ متناسب شوی.',
    ],
    actionLabel: 'نمایش صفحهٔ خانه',
    actionPath: '/',
  },
  {
    id: 'account',
    title: 'ثبت‌نام با موبایل یا ایمیل و حفظ دفتر',
    durationLabel: '۰:۱۸',
    startSec: 18,
    summary: 'ساخت حساب رایگان با شماره تلفن همراه یا ایمیل تا همهٔ نشان‌ها، یادداشت‌ها و واژه‌نامه‌ات بین وب، اندروید و ویندوز همگام بماند.',
    steps: [
      'روی نماد حساب کاربری در نوار بالا یا داخل «دفتر من» و «تنظیمات» بزن.',
      'شماره موبایل یا ایمیل و یک رمز ۶ کاراکتری وارد کن تا دفتر فعلی‌ات بدون حذف هیچ داده‌ای به ابر متصل شود.',
    ],
    actionLabel: 'گشودن دفتر من',
    actionPath: '/notes',
  },
  {
    id: 'quran',
    title: 'قرآن کریم و پخش تلاوت ۵ قاری',
    durationLabel: '۰:۳۵',
    startSec: 35,
    summary: 'خواندن ۱۱۴ سوره با خط خوانا، انتخاب قاری، پخش خودکار آیه‌به‌آیه، تغییر اندازهٔ قلم و حالت خواندن «ساده» یا «کامل».',
    steps: [
      'در بخش قرآن، سوره یا جزء مورد نظرت را باز کن و دکمهٔ «شنیدن تلاوت» را بزن.',
      'از نوار بالا می‌توانی قاری (العفاسی، پرهیزگار، منشاوی، عبدالباسط، حصری) و نمایش «ساده / کامل» را تنظیم کنی.',
    ],
    actionLabel: 'گشودن قرآن کریم',
    actionPath: '/quran',
  },
  {
    id: 'lexicon',
    title: 'کارگاه واکاوی لغوی و دام‌های ترجمه',
    durationLabel: '۰:۵۲',
    startSec: 52,
    summary: 'تشخیص هم‌نام‌های فریبندهٔ عربی–فارسی (مثل فتنه، قاسط، ظن، صبر) و مقایسهٔ ترجمهٔ رایج با دایرهٔ لغات کهن عربی.',
    steps: [
      'کنار هر آیه و حدیث، روی گزینهٔ «بازترجمهٔ عمیق» یا برچسب‌های زرد رنگ دام واژگانی کلیک کن.',
      'جدول ۵ستونه ریشه، قالب صرفی، معنای نخستین، معنای بافت جمله و خطای رایج ترجمه را یک‌جا می‌بینی.',
    ],
    actionLabel: 'دیدن نمونه در نهج‌البلاغه',
    actionPath: href.chapter('Nahj-al-Balagha-Radi', 2, 0),
  },
  {
    id: 'prism',
    title: 'آزمایشگاه منشور واژگان',
    durationLabel: '۱:۱۰',
    startSec: 70,
    summary: 'کاوش عمیق ریشه‌های کلیدی قرآن و نهج‌البلاغه، ترازوی سنجش برداشت و مشاهدهٔ هم‌آوایی زنده در کتاب‌ها.',
    steps: [
      'از منوی بالا (یا نماد منشور در موبایل) وارد آزمایشگاه منشور واژگان شو.',
      'هر ریشه را انتخاب کن، آزمون کوتاه برداشت درست را بزن و واژه را در واژه‌نامهٔ شخصی ذخیره کن.',
    ],
    actionLabel: 'ورود به منشور واژگان',
    actionPath: '/prism',
  },
  {
    id: 'library',
    title: 'کتابخانهٔ ۴۵ جلدی و موضوع‌ها',
    durationLabel: '۱:۲۷',
    startSec: 87,
    summary: 'دسترسی به نهج‌البلاغه، غررالحکم، صحیفهٔ سجادیه، کتب اربعه و ده‌ها کتاب حدیث همراه با سند و جست‌وجوی سریع.',
    steps: [
      'در کتابخانه می‌توانی کتاب‌ها را با فیلتر ترجمه‌دار یا موضوع مرور کنی.',
      'همهٔ متن‌های عربی بدون تغییر از منابع معتبر آمده و دکمهٔ «سند» در دسترس است.',
    ],
    actionLabel: 'گشودن کتابخانه',
    actionPath: '/library',
  },
  {
    id: 'lessons',
    title: 'درس‌نامه‌های گام‌به‌گام زندگی',
    durationLabel: '۱:۴۳',
    startSec: 103,
    summary: '۴۰ درس کوتاه و کاربردی برای مدیریت خشم، آرامش دل، روابط انسانی و تصمیم‌گیری بر پایهٔ آیه و روایت.',
    steps: [
      'در تب درس‌نامه‌های کتابخانه، فصل دلخواهت را انتخاب کن و کارت‌ها را ورق بزن.',
      'در پایان هر درس یک تمرین عملی کوتاه و پرسش آینه برای ثبت در دفتر تو هست.',
    ],
    actionLabel: 'مشاهدهٔ درس‌نامه‌ها',
    actionPath: '/library/lessons',
  },
  {
    id: 'chat',
    title: 'هم‌صحبت هوشمند و نوار بازگشت دقیق',
    durationLabel: '۲:۰۰',
    startSec: 120,
    summary: 'گفت‌وگو دربارهٔ همان آیه یا حدیثی که می‌خوانی و بازگشت با یک کلیک دقیقاً به همان سطر مطالعه.',
    steps: [
      'زیر هر متن دکمهٔ گفت‌وگو را بزن تا هم‌صحبت با در نظر گرفتن خود متن به پرسشت پاسخ دهد.',
      'در بالای هم‌صحبت، نوار طلایی «بازگشت به همان متن و جایگاه قبلی» تو را دقیقاً سر جایت برمی‌گرداند.',
    ],
    actionLabel: 'باز کردن هم‌صحبت',
    actionPath: '/chat',
  },
  {
    id: 'poster',
    title: 'نگارخانهٔ پوستر، دفتر شخصی و پوسته‌ها',
    durationLabel: '۲:۱۶',
    startSec: 136,
    summary: 'ساخت و ذخیرهٔ پوستر تذهیب با کیفیت بالا، مدیریت یادداشت‌ها و پشتیبان‌گیری، و ۴ پوستهٔ چشم‌نواز شب و روز.',
    steps: [
      'روی آیکون تصویر کنار آیه یا حکمت روز بزن و طرح دلخواه پوستر را دانلود یا هم‌رسانی کن.',
      'در تنظیمات می‌توانی میان کاغذ سمرقند، مرمر، باغ یشم و شبستان لاجورد جابه‌جا شوی.',
    ],
    actionLabel: 'رفتن به تنظیمات و پوسته',
    actionPath: '/settings',
  },
]

const HOSTED_VIDEO_BASE = 'https://yasinfadayiee.github.io/mishkat/tutorial'

function resolveTutorialBase(): string {
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io')) {
    return './tutorial'
  }
  if (typeof window !== 'undefined' && window.location.protocol === 'http:' && window.location.hostname === 'localhost') {
    return './tutorial'
  }
  return HOSTED_VIDEO_BASE
}

export function TutorialModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [activeIdx, setActiveIdx] = useState(0)
  const [videoErr, setVideoErr] = useState(false)
  const [timestamps, setTimestamps] = useState<number[]>(() => TUTORIAL_CHAPTERS.map((c) => c.startSec))

  const base = resolveTutorialBase()
  const videoUrl = `${base}/mishkat-tutorial-fa.mp4`
  const hostedMp4 = `${HOSTED_VIDEO_BASE}/mishkat-tutorial-fa.mp4`

  useEffect(() => {
    if (!open) return
    setVideoErr(false)
    trackEvent('tutorial', '/tutorial')
    fetch(`${base}/chapters.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((list: { id: string; startSec: number }[] | null) => {
        if (!Array.isArray(list) || !list.length) return
        setTimestamps(
          TUTORIAL_CHAPTERS.map((ch, idx) => {
            const found = list.find((x) => x.id === ch.id)
            return typeof found?.startSec === 'number' ? found.startSec : ch.startSec ?? idx * 16
          }),
        )
      })
      .catch(() => {})
  }, [open, base])

  const jumpToChapter = (idx: number) => {
    setActiveIdx(idx)
    const v = videoRef.current
    const sec = timestamps[idx] ?? TUTORIAL_CHAPTERS[idx].startSec
    if (v && !videoErr) {
      try {
        v.currentTime = sec
        void v.play().catch(() => {})
      } catch {
        /* ignore */
      }
    }
  }

  const active = TUTORIAL_CHAPTERS[activeIdx] ?? TUTORIAL_CHAPTERS[0]
  const fmtSec = (s: number) => {
    const m = Math.floor(s / 60)
    const r = Math.floor(s % 60)
    return `${fa(m)}:${r < 10 ? `۰${fa(r)}` : fa(r)}`
  }

  return (
    <Sheet open={open} onClose={onClose} label="ویدیو و راهنمای آموزش کامل مِشکات">
      <div className="mk-tutorial-modal">
        <div className="mk-tut-head">
          <div className="eyebrow">راهنمای گام‌به‌گام مِشکات</div>
          <h3 className="h2 sheet-title" style={{ marginBottom: 4 }}>
            آموزش کامل استفاده از همهٔ قابلیت‌ها
          </h3>
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
            ویدیوی معرفی را ببین یا روی هر فصل بزن تا هم به همان بخش از ویدیو بپری و هم خلاصه و اجرای مستقیمش را ببینی.
          </p>
        </div>

        <div className="mk-tut-video-wrap">
          {!videoErr ? (
            <video
              ref={videoRef}
              className="mk-tut-video"
              controls
              playsInline
              preload="metadata"
              src={videoUrl}
              onError={() => setVideoErr(true)}
              onTimeUpdate={() => {
                const t = videoRef.current?.currentTime ?? 0
                let found = 0
                for (let i = 0; i < timestamps.length; i++) {
                  if (t >= timestamps[i] - 0.3) found = i
                }
                if (found !== activeIdx) setActiveIdx(found)
              }}
            />
          ) : (
            <div className="mk-tut-fallback">
              <div className="mk-tut-badge">{Icon.play} راهنمای تعاملی آماده است</div>
              <p>
                فایل ویدیو در حال حاضر در این پیش‌نمایش محلی در دسترس نیست یا اتصال اینترنت قطع است. از فهرست فصل‌های زیر می‌توانید به‌صورت تصویری و تعاملی همهٔ قابلیت‌ها را مرور و اجرا کنید یا نسخهٔ MP4 را مستقیم دریافت کنید.
              </p>
              <a className="btn btn-gold" href={hostedMp4} target="_blank" rel="noopener noreferrer">
                {Icon.download} دریافت ویدیوی آموزشی (MP4)
              </a>
            </div>
          )}
        </div>

        <div className="mk-tut-body">
          <div className="mk-tut-chapters" role="tablist" aria-label="فصل‌های آموزش">
            {TUTORIAL_CHAPTERS.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                role="tab"
                aria-selected={idx === activeIdx}
                className={`mk-tut-chap ${idx === activeIdx ? 'on' : ''}`}
                onClick={() => jumpToChapter(idx)}
              >
                <span className="mk-tut-num">{fa(idx + 1)}</span>
                <span className="mk-tut-cname">{ch.title}</span>
                <small>{fmtSec(timestamps[idx] ?? ch.startSec)}</small>
              </button>
            ))}
          </div>

          <article className="mk-tut-detail">
            <div className="mk-tut-d-head">
              <span className="mk-acc-badge">فصل {fa(activeIdx + 1)} از {fa(TUTORIAL_CHAPTERS.length)}</span>
              <h4>{active.title}</h4>
            </div>
            <p className="mk-tut-sum">{active.summary}</p>
            <ul className="mk-tut-steps">
              {active.steps.map((st, k) => (
                <li key={k}>{st}</li>
              ))}
            </ul>
            <div className="mk-tut-foot">
              <button
                type="button"
                className="btn btn-emerald"
                onClick={() => {
                  onClose()
                  go(active.actionPath)
                }}
              >
                {active.actionLabel} {Icon.next}
              </button>
              <a className="btn btn-ghost" href={hostedMp4} download="Mishkat-Tutorial-fa.mp4" target="_blank" rel="noopener noreferrer">
                {Icon.download} دانلود MP4
              </a>
            </div>
          </article>
        </div>
      </div>
    </Sheet>
  )
}
