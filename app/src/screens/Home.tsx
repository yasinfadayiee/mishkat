import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { trackEvent } from '../auth'
import { lastPlace, loadDay, loadIndex, type BookMeta, type DailyAyah, type DailySaying, type Place } from '../books'
import {
  artRootPrismPoster,
  artTazhibFolio,
  bgLibraryHall,
  bgNahjAlcove,
  bgQuranPavilion,
  bgTopicsGarden,
  BookCover3D,
  coverGhurar,
  coverNahj,
  coverQuran,
  GalleryArt,
  heroSanctuary,
  lessonArtOf,
  OrnamentDivider,
  RubElHizb,
  TazhibCorner,
} from '../BrandLogo'
import { askAbout } from '../chat'
import { TranslationBox } from '../LexiconAnalysis'
import type { PosterPiece } from '../PosterStudio'

const PosterStudio = lazy(() => import('../PosterStudio').then((x) => ({ default: x.PosterStudio })))
const TutorialModal = lazy(() => import('../TutorialModal').then((x) => ({ default: x.TutorialModal })))
import { lessonCard } from '../data/lesson-index'
import { situations } from '../data/paths'
import { surahName } from '../data/surah-fa'
import type { Situation } from '../data/types'
import { go, href } from '../router'
import { fa, PHASE_NAME, phaseOf, useStore, type ThemeId } from '../store'
import { ArabicText, Icon, Recitation, Sheet } from '../ui'
import { PlanSection } from './Plans'

function greeting() {
  return { sahar: 'سحر بخیر', morning: 'صبح بخیر', noon: 'ظهر بخیر', asr: 'عصر بخیر', maghrib: 'عصر بخیر', night: 'شب بخیر' }[phaseOf()]
}

function dates() {
  const d = new Date()
  const part = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('fa-IR', o)
  const shamsi = `${part({ weekday: 'long' })} ${part({ day: 'numeric' })} ${part({ month: 'long' })} ${part({ year: 'numeric' })}`
  let qamari = ''
  try {
    const q = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('fa-IR-u-ca-islamic-umalqura', o)
    qamari = `${q({ day: 'numeric' })} ${q({ month: 'long' })} ${q({ year: 'numeric' }).replace(/\s*ه‍?\.ق\.?/, '')} ق`
  } catch {
    /* ignore */
  }
  return { shamsi, qamari }
}

const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000)

function useDaily() {
  const [d, setD] = useState<{ saying: DailySaying; ayah: DailyAyah } | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    loadDay(today)
      .then(setD)
      .catch(() => setFailed(true))
  }, [])
  return { d, failed }
}

const MAIN = ['Nahj-al-Balagha-Radi', 'ghurar']
const COVER_ART: Record<string, string> = {
  'Nahj-al-Balagha-Radi': coverNahj,
  ghurar: coverGhurar,
}
const QUICK_TOPICS = ['صبر', 'آرامش', 'عدالت', 'توکل', 'دوست']
const MOOD_ICONS: (keyof typeof Icon)[] = ['spark', 'life', 'shield', 'target']
const HERO_PALETTES: { id: ThemeId; label: string }[] = [
  { id: 'paper', label: 'کاغذ سمرقند' },
  { id: 'white', label: 'مرمر روشن' },
  { id: 'sage', label: 'باغ یشم' },
  { id: 'night', label: 'شبستان لاجورد' },
]

export function Home({ openPlace }: { openPlace: (p: Place) => void }) {
  const { p, set, toggleMark } = useStore()
  const { shamsi, qamari } = dates()
  const [sit, setSit] = useState<Situation | null>(null)
  const [allSits, setAllSits] = useState(false)
  const [posterOpen, setPosterOpen] = useState<{ open: boolean; idx: number }>({ open: false, idx: 0 })
  const [tutOpen, setTutOpen] = useState(false)
  const [books, setBooks] = useState<BookMeta[]>([])
  const place = lastPlace()
  const { d: daily, failed } = useDaily()
  const saying = daily?.saying
  const ayah = daily?.ayah
  useEffect(() => {
    loadIndex()
      .then((x) => setBooks(x.books))
      .catch(() => setBooks([]))
  }, [])
  const main = MAIN.map((id) => books.find((b) => b.id === id)).filter((b): b is BookMeta => !!b)
  const sayKey = saying ? `b:Nahj-al-Balagha-Radi:${saying.i}` : ''
  const ayahFirst = ayah ? Number(ayah.a.split('-')[0]) : 0
  const cleanSayingAr = saying ? saying.ar.replace(/^\s*[0-9٠-٩۰-۹]+\s*[.\-–]\s*/, '') : ''

  const posterPieces = useMemo<PosterPiece[]>(() => {
    const out: PosterPiece[] = []
    if (ayah) {
      out.push({
        id: `q:${ayah.s}:${ayah.a}`,
        kicker: 'آیهٔ روشنگر امروز · کلام وحی',
        ar: ayah.ar,
        fa: ayah.fa,
        source: `${surahName(ayah.s)}، آیهٔ ${ayah.a.replace(/\d+/g, (x) => fa(Number(x)))}`,
        kind: 'quran',
      })
    }
    if (saying) {
      out.push({
        id: sayKey,
        kicker: 'حکمت امروز · امیرالمؤمنین (ع)',
        ar: cleanSayingAr,
        fa: saying.fa,
        gist: saying.sm,
        source: `نهج‌البلاغه، حکمت ${fa(saying.n)}`,
        kind: 'nahj',
      })
    }
    return out
  }, [ayah, saying, sayKey, cleanSayingAr])

  return (
    <div className="mk-home">
      {/* ─── منطقهٔ ۱: بنتوی بالایی (محرابِ نور + همراه و قطب‌نمای مطالعه) ─── */}
      <section className="mk-bento-top">
        <header className="mk-hero-sanctuary" style={{ backgroundImage: `url(${heroSanctuary})` }}>
          <TazhibCorner className="tc-tr" />
          <TazhibCorner className="tc-bl" />
          <div className="mk-hero-toprow">
            <span className="mk-celestial-meta">
              <span>{shamsi}</span>
              {qamari && (
                <>
                  <i aria-hidden="true">·</i>
                  <span>{qamari}</span>
                </>
              )}
              <i aria-hidden="true">·</i>
              <span>هنگام {PHASE_NAME[phaseOf()]}</span>
            </span>

            <div className="mk-hero-palette-bar" role="radiogroup" aria-label="انتخاب سریع پوستهٔ رنگی">
              {HERO_PALETTES.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  role="radio"
                  aria-checked={p.theme === th.id}
                  className={`mk-hp-btn ${p.theme === th.id ? 'on' : ''}`}
                  onClick={() => set((x) => ({ ...x, theme: th.id, themeSet: true }))}
                >
                  {th.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mk-hero-copy">
            <h1>
              {greeting()}
              {p.name ? `، ${p.name}` : ''}
            </h1>
            <p>
              نگارستانِ آرامِ مطالعهٔ <span className="gold-text">قرآن کریم</span>، <span className="gold-text">نهج‌البلاغه</span> و{' '}
              <span className="gold-text">غررالحکم</span>؛ مستند به منبع، همراه با ریشه‌شناسی واژگان و شرحِ روشن به زبان امروز.
            </p>
          </div>

          <div className="mk-hero-searchbar">
            <button className="mk-glass-search" onClick={() => go('/search')} aria-label="جست‌وجو در همهٔ کتاب‌ها">
              {Icon.search}
              <span>جست‌وجوی واژه یا مفهوم در آیات قرآن و کتاب‌های حدیث…</span>
              <kbd aria-hidden>/</kbd>
            </button>
            <div className="mk-quick-topics" aria-label="کلیدواژه‌های پیشنهادی">
              <small>پیشنهاد جست‌وجو:</small>
              {QUICK_TOPICS.map((w) => (
                <button key={w} onClick={() => go(`/search?q=${encodeURIComponent(w)}`)}>
                  {w}
                </button>
              ))}
              <button type="button" className="mk-hero-tut-pill" onClick={() => setTutOpen(true)}>
                {Icon.play} ویدیوی آموزش کامل برنامه
              </button>
            </div>
          </div>
        </header>

        <div className="mk-companion-stack">
          {place ? (
            <button className="mk-continue-tile" onClick={() => openPlace(place)}>
              <span className="mk-ct-badge">{place.book === 'quran' ? Icon.rahl : Icon.book}</span>
              <span className="mk-ct-body">
                <small>ادامهٔ مطالعهٔ تو</small>
                <b>{place.book === 'quran' ? surahName(place.sec) : place.title}</b>
                <span>{place.book === 'quran' ? (place.i ? `از آیهٔ ${fa(place.i)}` : 'سورهٔ برگزیده') : place.label}</span>
              </span>
              <span className="cc-go">{Icon.next}</span>
            </button>
          ) : (
            <button className="mk-continue-tile" onClick={() => go(href.chapter('Nahj-al-Balagha-Radi', 2, 0))}>
              <span className="mk-ct-badge">{Icon.spark}</span>
              <span className="mk-ct-body">
                <small>پیشنهادِ آغاز</small>
                <b>حکمت‌های کوتاه نهج‌البلاغه</b>
                <span>جملاتِ درخشانِ امیرالمؤمنین (ع) با شرح ساده و عالمانه</span>
              </span>
              <span className="cc-go">{Icon.next}</span>
            </button>
          )}

          <PlanSection />
        </div>
      </section>

      {/* ─── منطقهٔ ۲: دوگانهٔ نور و حکمت امروز ─── */}
      <section aria-label="آیه و سخن امروز">
        <div className="mk-sec-head">
          <div>
            <h2>تأملِ امروز</h2>
            <p>یک آیهٔ روشنگر و یک حکمت از امیرالمؤمنین (ع) در قاب تذهیبِ امروزت</p>
          </div>
          {posterPieces.length > 0 && (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                trackEvent('poster', '/')
                setPosterOpen({ open: true, idx: 0 })
              }}
            >
              {Icon.card} نگارخانهٔ پوستر امروز ←
            </button>
          )}
        </div>
        {failed && <p className="muted">سخن و آیهٔ امروز بدون اینترنت باز نشد.</p>}
        <div className="mk-daily-stage">
          {ayah && (
            <article className="mk-stage-emerald" style={{ backgroundImage: `url(${artTazhibFolio})` }}>
              <TazhibCorner className="tc-tr" />
              <TazhibCorner className="tc-bl" />
              <div className="mk-stage-top">
                <span className="mk-stage-kicker">آیهٔ امروز · کلام وحی</span>
                <span className="mk-stage-ref">
                  {surahName(ayah.s)}، آیهٔ {ayah.a.replace(/\d+/g, (x) => fa(Number(x)))}
                </span>
              </div>

              <ArabicText kind="quran" text={ayah.ar} className="mk-daily-ar-emerald" />
              <OrnamentDivider />
              <TranslationBox
                compact
                variant="on-dark"
                text={ayah.fa}
                textClassName="mk-daily-fa"
                target={{
                  id: `q:${ayah.s}:${ayah.a}`,
                  title: `${surahName(ayah.s)}، آیهٔ ${ayah.a.replace(/\d+/g, (x) => fa(Number(x)))}`,
                  ar: ayah.ar,
                  fa: ayah.fa,
                  kind: 'quran',
                  source: `${surahName(ayah.s)}، آیهٔ ${ayah.a}`,
                  path: href.surah(ayah.s, ayahFirst || undefined),
                }}
              />

              <footer className="mk-stage-foot">
                <Recitation surah={ayah.s} from={ayahFirst || 1} />
                <div className="mk-stage-tools">
                  <button
                    type="button"
                    className="mini-btn"
                    style={{ color: '#fffdf5', borderColor: 'rgba(209, 170, 72, 0.45)', background: 'rgba(255, 255, 255, 0.1)' }}
                    aria-label="طراحی پوستر تذهیب آیهٔ امروز"
                    title="طراحی پوستر تذهیب"
                    onClick={() => setPosterOpen({ open: true, idx: 0 })}
                  >
                    {Icon.card}
                  </button>
                  <button className="btn btn-gold" onClick={() => go(href.surah(ayah.s, ayahFirst || undefined))}>
                    گشودن در سوره {Icon.next}
                  </button>
                </div>
              </footer>
            </article>
          )}

          {saying && (
            <article className="mk-stage-ivory">
              <TazhibCorner className="tc-tr" />
              <TazhibCorner className="tc-bl" />
              <div className="mk-stage-top">
                <span className="mk-stage-kicker">سخن امروز · امیرالمؤمنین (ع)</span>
                <RubElHizb n={fa(saying.n)} />
              </div>

              <ArabicText kind="hadith" text={cleanSayingAr} className="mk-daily-ar-scroll" />
              <OrnamentDivider />
              <TranslationBox
                compact
                text={saying.fa}
                textClassName="mk-daily-fa"
                target={{
                  id: sayKey,
                  title: `نهج‌البلاغه، حکمت ${fa(saying.n)}`,
                  ar: cleanSayingAr,
                  fa: saying.fa,
                  kind: 'nahj',
                  source: `نهج‌البلاغه، حکمت ${fa(saying.n)}`,
                  path: href.chapter('Nahj-al-Balagha-Radi', saying.sec, saying.ch, saying.i),
                }}
              />
              <div className="mk-daily-gist">
                <small>جانِ کلام به زبان امروز</small>
                {saying.sm}
              </div>

              <footer className="mk-stage-foot">
                <span>نهج‌البلاغه، حکمت {fa(saying.n)}</span>
                <div className="mk-stage-tools">
                  <button
                    className={`mini-btn ${p.marks.some((x) => x.key === sayKey) ? 'on' : ''}`}
                    aria-label="نشان کردن"
                    aria-pressed={p.marks.some((x) => x.key === sayKey)}
                    onClick={() => toggleMark({ key: sayKey, title: `نهج‌البلاغه، حکمت ${fa(saying.n)}`, text: saying.fa })}
                  >
                    {p.marks.some((x) => x.key === sayKey) ? Icon.bookmarked : Icon.bookmark}
                  </button>
                  <button
                    type="button"
                    className="mini-btn"
                    aria-label="طراحی پوستر تذهیب حکمت امروز"
                    title="طراحی پوستر تذهیب"
                    onClick={() => setPosterOpen({ open: true, idx: ayah ? 1 : 0 })}
                  >
                    {Icon.card}
                  </button>
                  <button
                    className="mini-btn"
                    aria-label="پرسش از هم‌صحبت"
                    onClick={() =>
                      askAbout({
                        title: `نهج‌البلاغه، حکمت ${fa(saying.n)}`,
                        ar: cleanSayingAr,
                        fa: saying.fa,
                        plain: saying.sm,
                        source: `نهج‌البلاغه، حکمت ${fa(saying.n)}`,
                        path: href.chapter('Nahj-al-Balagha-Radi', saying.sec, saying.ch, saying.i),
                      })
                    }
                  >
                    {Icon.chat}
                  </button>
                  <button className="btn btn-emerald" onClick={() => go(href.chapter('Nahj-al-Balagha-Radi', saying.sec, saying.ch, saying.i))}>
                    در کتاب {Icon.next}
                  </button>
                </div>
              </footer>
            </article>
          )}
        </div>
      </section>

      {/* ─── منطقهٔ ۲.۵: تالار نمایشگاهی منشور واژگان و نگارخانهٔ پوستر ─── */}
      <section aria-label="منشور واژگان و پیشگیری از کج‌فهمی ترجمه">
        <div className="mk-prism-banner">
          <TazhibCorner className="tc-tr" />
          <TazhibCorner className="tc-bl" />
          <div className="mk-pb-copy">
            <div>
              <span className="mk-pb-eyebrow">قابلیت ویژهٔ مِشکات · ریشه‌نگاری و هم‌آوایی متون</span>
              <h2>منشورِ واژگان و ترازوی سنجش برداشت</h2>
              <p>
                چرا واژه‌هایی مانند «فتنه»، «قاسط»، «ظنّ»، «قَدَر»، «بلا» یا «صبر» در ترجمه‌های رایج، خواننده را به برداشتِ وارونه می‌اندازند؟ ریشهٔ اصیل هر واژه را در لغت کهن ببین، برداشت خودت را محک بزن و کاربرد زنده‌اش را هم‌زمان در قرآن، نهج‌البلاغه و غررالحکم مقایسه کن.
              </p>
            </div>

            <div className="mk-pb-roots" role="group" aria-label="نمونه ریشه‌های پرچالش">
              {[
                ['ftn', 'الْفِتْنَة · عیارسنجی نه آشوب'],
                ['qst', 'قَاسِط vs مُقْسِط · واژهٔ دوچهره'],
                ['znn', 'الظَّنّ · گمان یا یقین؟'],
                ['qdr', 'الْقَدَر · قانون هستی نه جبر'],
                ['blw', 'الْبَلَاء · شکوفاسازی ظرفیت'],
              ].map(([id, label]) => (
                <button key={id} type="button" className="mk-pb-chip" onClick={() => go(href.prism(id))}>
                  {label}
                </button>
              ))}
            </div>

            <div className="mk-pb-actions">
              <button type="button" className="btn btn-gold" onClick={() => go(href.prism())}>
                {Icon.lexicon} ورود به آزمایشگاه منشور واژگان ←
              </button>
              {posterPieces.length > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ background: 'rgba(255,255,255,0.08)', color: '#fffdf5', borderColor: 'rgba(209,170,72,0.4)' }}
                  onClick={() => setPosterOpen({ open: true, idx: 0 })}
                >
                  {Icon.card} طراحی پوستر تذهیب امروز
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            className="mk-pb-poster-frame"
            onClick={() => go(href.prism())}
            aria-label="کاوش در آزمایشگاه منشور واژگان"
          >
            <GalleryArt src={artRootPrismPoster} alt="پوستر منشور واژگان مشکات بر روی کاغذ سمرقند و کتاب لغت کهن" />
            <div className="mk-pb-poster-caption">
              <span>اطلس ۲۴ ریشهٔ کلیدی + هم‌آوایی زندهٔ ۳ کتاب</span>
              <span>کاوش ←</span>
            </div>
          </button>
        </div>
      </section>

      {/* ─── منطقهٔ ۳: گنجینهٔ کتب اصلی با جلد سه‌بعدی ─── */}
      <section aria-label="کتاب‌های اصلی">
        <div className="mk-sec-head">
          <div>
            <h2>گنجینهٔ کتب اصلی</h2>
            <p>ورود مستقیم به قرآن کریم، نهج‌البلاغه و غررالحکم با ترجمه و شرح کامل</p>
          </div>
          <button className="link-btn" onClick={() => go('/library')}>
            همهٔ ۴۵ کتاب در کتابخانه ←
          </button>
        </div>

        <div className="mk-vault-grid">
          <button className="mk-vault-card v-emerald has-vault-art" style={{ backgroundImage: `url(${bgQuranPavilion})` }} onClick={() => go('/quran')}>
            <BookCover3D title="قرآن کریم" subtitle="۱۱۴ سوره" shelf="quran" cover={coverQuran} />
            <span className="mk-vc-body">
              <span className="mk-vc-kicker">متن عثمانی · ۵ قاری برجسته</span>
              <h3>قرآن کریم</h3>
              <p>۱۱۴ سوره، ۶٬۲۳۶ آیه با ترجمهٔ آیت‌الله مکارم شیرازی، بازترجمهٔ ریشه‌ای و تلاوت آیه‌به‌آیه.</p>
              <span className="mk-vc-cta">گشودن مصحف ←</span>
            </span>
          </button>

          {main.map((b, idx) => (
            <button
              key={b.id}
              className={`mk-vault-card ${idx === 0 ? 'v-navy' : 'v-gold'} has-vault-art`}
              style={{ backgroundImage: `url(${idx === 0 ? bgNahjAlcove : bgLibraryHall})` }}
              onClick={() => go(href.toc(b.id))}
            >
              <BookCover3D title={b.title} subtitle={`${fa(b.count)} متن`} shelf={b.shelf} cover={COVER_ART[b.id] ?? coverNahj} />
              <span className="mk-vc-body">
                <span className="mk-vc-kicker">{b.translated >= b.count ? 'ترجمهٔ کامل · مستند به منبع' : `${fa(b.translated)} متن با ترجمه`}</span>
                <h3>{b.title}</h3>
                <p>{b.id === 'Nahj-al-Balagha-Radi' ? 'خطبه‌ها، نامه‌ها و حکمت‌های امیرالمؤمنین (ع) همراه با شرح عالمان و نقشهٔ واژگان.' : 'بیش از ۱۱ هزار کلمهٔ قصار با ترجمهٔ فارسی روان و بازترجمهٔ واژگانی.'}</p>
                <span className="mk-vc-cta">ورود به کتاب ←</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* ─── منطقهٔ ۴: قطب‌نمای حال‌وهوا در باغ خلوت ایرانی ─── */}
      <section aria-label="قطب‌نمای موقعیت‌های زندگی">
        <div className="mk-garden-compass-shell" style={{ backgroundImage: `url(${bgTopicsGarden})` }}>
          <TazhibCorner className="tc-tr" />
          <TazhibCorner className="tc-bl" />
          <div className="mk-sec-head mk-garden-head">
            <div>
              <span className="eyebrow" style={{ color: 'var(--gold-hi)' }}>خلوتِ تأمل · هم‌پای زندگی امروز</span>
              <h2>الان در چه حالی هستی؟</h2>
              <p>از حال و موقعیت امروزت مستقیماً به درس‌نامه‌ها، آیات آرامش‌بخش و حکمت‌های راه‌گشا برو</p>
            </div>
            <button className="btn btn-gold" onClick={() => setAllSits(true)}>
              مشاهدهٔ همهٔ موقعیت‌ها ←
            </button>
          </div>

          <div className="mk-mood-grid">
            {situations.slice(0, 8).map((s, k) => (
              <button key={s.id} type="button" className="mk-mood-tile" data-tone={k % 4} onClick={() => setSit(s)}>
                <span className="mk-mood-top">
                  <i>{Icon[MOOD_ICONS[k % MOOD_ICONS.length]]}</i>
                  <small>{fa(s.lessons.length)} درس‌نامه</small>
                </span>
                <b>{s.label}</b>
              </button>
            ))}
          </div>
        </div>
      </section>

      <Suspense fallback={null}>
        <PosterStudio
          open={posterOpen.open}
          onClose={() => setPosterOpen((s) => ({ ...s, open: false }))}
          pieces={posterPieces}
          initialIndex={posterOpen.idx}
        />
        <TutorialModal open={tutOpen} onClose={() => setTutOpen(false)} />
      </Suspense>

      <Sheet open={allSits} onClose={() => setAllSits(false)} label="وقتی…">
        <h3 className="h2 sheet-title">وقتی…</h3>
        <p className="muted">از موقعیت زندگی‌ات، به درس‌نامه‌ای که دربارهٔ آن است.</p>
        <div className="situations">
          {situations.map((s) => (
            <button key={s.id} onClick={() => (setAllSits(false), setSit(s))}>
              {s.label}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={!!sit} onClose={() => setSit(null)} label={sit?.label}>
        {sit && (
          <>
            <h3 className="h2 sheet-title">{sit.label}</h3>
            <p className="muted" style={{ marginTop: 0 }}>
              این درس‌نامه‌ها دربارهٔ همین موقعیت‌اند:
            </p>
            <div className="situations">
              {sit.lessons
                .map((id) => lessonCard(id))
                .filter((l) => !!l)
                .map((l) => (
                  <button key={l!.id} className="sheet-lesson" onClick={() => (setSit(null), go(href.lesson(l!.id)))}>
                    <span className="sl-art" style={{ backgroundImage: `url(${lessonArtOf(l!.id)})` }} />
                    <span>
                      <b>{l!.title}</b>
                      <small style={{ display: 'block', color: 'var(--muted)' }}>{l!.ref}</small>
                    </span>
                  </button>
                ))}
            </div>
          </>
        )}
      </Sheet>
    </div>
  )
}
