import { useEffect, useMemo, useState } from 'react'
import { norm } from '../books'
import { artRootPrismPoster, TazhibCorner } from '../BrandLogo'
import { DRIFT_CATEGORIES, findRootEntry, SEMANTIC_ATLAS, type DriftCategory, type SemanticRootEntry } from '../data/semantic-atlas'
import { surahName } from '../data/surah-fa'
import { resolveBookOrQuranTarget } from '../lexicon'
import { LexiconInline } from '../LexiconAnalysis'
import { ReturnSpotBar } from '../ReturnSpotBar'
import { go, href } from '../router'
import { useSearch, type SearchHit } from '../search'
import { toast } from '../share'
import { fa, useStore } from '../store'
import { Icon } from '../ui'

const CORPUS_BOOKS = ['quran', 'Nahj-al-Balagha-Radi', 'ghurar'] as const
const CORPUS_BOOKS_LIST: string[] = [...CORPUS_BOOKS]
type CorpusBookId = (typeof CORPUS_BOOKS)[number]

const CORPUS_META: Record<CorpusBookId, { title: string; badge: string }> = {
  quran: { title: 'قرآن کریم', badge: 'کلام وحی' },
  'Nahj-al-Balagha-Radi': { title: 'نهج‌البلاغه', badge: 'خطبه‌ها، نامه‌ها و حکمت‌ها' },
  ghurar: { title: 'غررالحکم و دررالکلم', badge: 'کلمات قصار امیرالمؤمنین (ع)' },
}

const CAT_LABELS: Record<DriftCategory, string> = {
  false_friend: 'هم‌نام فریبنده عربی–فارسی',
  addad: 'واژهٔ دوچهره (أضداد)',
  cosmic_law: 'سنت الهی و قانون هستی',
  ethics: 'اخلاق و خودشناسی',
}

function openHitPlace(h: SearchHit) {
  if (h.book === 'quran') go(href.surah(h.sec, h.i))
  else go(href.chapter(h.book, h.sec, h.ch, h.i))
}

function hitLabel(h: SearchHit): string {
  if (h.book === 'quran') return `${surahName(h.sec)}، آیهٔ ${fa(h.i)}`
  const bookTitle = h.book === 'Nahj-al-Balagha-Radi' ? 'نهج‌البلاغه' : 'غررالحکم'
  return `${bookTitle} · ${h.place}${h.n ? `، شمارهٔ ${fa(h.n)}` : ''}`
}

export default function PrismScreen({ initialRoot, initialQuery }: { initialRoot?: string; initialQuery?: string }) {
  const { p, toggleWord, markRootMastered } = useStore()
  const [cat, setCat] = useState<'all' | DriftCategory>('all')
  const [filterQ, setFilterQ] = useState('')
  const [activeId, setActiveId] = useState<string>(() => {
    if (initialRoot) {
      const found = findRootEntry(initialRoot)
      if (found) return found.id
    }
    if (initialQuery) {
      const found = findRootEntry(initialQuery)
      if (found) return found.id
    }
    return SEMANTIC_ATLAS[0].id
  })
  const [customConcordance, setCustomConcordance] = useState<string>(() => {
    if (initialQuery && !findRootEntry(initialQuery)) return initialQuery
    return ''
  })
  const [calChoice, setCalChoice] = useState<'trap' | 'true' | null>(null)
  const [corpusFilter, setCorpusFilter] = useState<'all' | CorpusBookId>('all')

  useEffect(() => {
    if (initialRoot) {
      const found = findRootEntry(initialRoot)
      if (found) {
        setActiveId(found.id)
        setCustomConcordance('')
      }
    } else if (initialQuery) {
      const found = findRootEntry(initialQuery)
      if (found) {
        setActiveId(found.id)
        setCustomConcordance('')
      } else {
        setCustomConcordance(initialQuery)
      }
    }
  }, [initialRoot, initialQuery])

  const activeRoot: SemanticRootEntry = useMemo(
    () => SEMANTIC_ATLAS.find((e) => e.id === activeId) ?? SEMANTIC_ATLAS[0],
    [activeId],
  )

  useEffect(() => {
    setCalChoice(null)
  }, [activeRoot.id])

  const filteredRoots = useMemo(() => {
    const k = norm(filterQ.trim())
    return SEMANTIC_ATLAS.filter((e) => {
      if (cat !== 'all' && e.category !== cat) return false
      if (!k) return true
      return norm(`${e.headwordAr} ${e.root} ${e.titleFa} ${e.shortTrap}`).includes(k)
    })
  }, [cat, filterQ])

  const effectiveSearchTerm = customConcordance.trim() || activeRoot.concordanceQuery
  const searchState = useSearch(effectiveSearchTerm, CORPUS_BOOKS_LIST)

  const totalHits = CORPUS_BOOKS.reduce((sum, b) => sum + (searchState?.counts[b] ?? 0), 0)
  const masteredSet = useMemo(() => new Set(p.masteredRoots ?? []), [p.masteredRoots])
  const savedWordKeys = useMemo(() => new Set((p.savedWords ?? []).map((w) => w.key)), [p.savedWords])
  const rootSaveKey = `${activeRoot.headwordAr}|${activeRoot.root}`
  const isRootSaved = savedWordKeys.has(rootSaveKey)

  const handleSaveRoot = () => {
    toggleWord({
      key: rootSaveKey,
      word: activeRoot.headwordAr,
      root: `${activeRoot.root} · ${CAT_LABELS[activeRoot.category]}`,
      lexical: activeRoot.sensoryOrigin,
      inContext: activeRoot.revelationMeaning,
      trap: activeRoot.persianDrift,
      source: activeRoot.lexiconCite,
      path: href.prism(activeRoot.id),
    })
    toast(isRootSaved ? 'از واژه‌نامهٔ شخصی برداشته شد' : `ریشهٔ «${activeRoot.root}» در واژه‌نامهٔ من ذخیره شد`)
  }

  const pickCalibrator = (choice: 'trap' | 'true') => {
    setCalChoice(choice)
    if (choice === 'true') {
      markRootMastered(activeRoot.id)
    }
  }

  const flipCalOrder = SEMANTIC_ATLAS.indexOf(activeRoot) % 2 === 1
  const calOptions = flipCalOrder
    ? ([
        { id: 'true' as const, text: activeRoot.calibrator.trueChoice },
        { id: 'trap' as const, text: activeRoot.calibrator.trapChoice },
      ] as const)
    : ([
        { id: 'trap' as const, text: activeRoot.calibrator.trapChoice },
        { id: 'true' as const, text: activeRoot.calibrator.trueChoice },
      ] as const)

  return (
    <div className="prism-page">
      <ReturnSpotBar />
      <header className="mk-section-hero prism-hero" style={{ backgroundImage: `url(${artRootPrismPoster})` }}>
        <TazhibCorner className="tc-tr" />
        <TazhibCorner className="tc-bl" />
        <div className="prism-hero-top">
          <div>
            <div className="eyebrow">آزمایشگاه ریشه‌نگار و هم‌افق متون</div>
            <h1 className="h1" style={{ marginTop: 6 }}>
              منشور واژگان و شبکهٔ هم‌ریشه‌ها
            </h1>
            <p className="prism-hero-sub">
              بسیاری از کج‌فهمی‌ها در ترجمهٔ قرآن و حدیث از تغییر معنای واژگان عربی در فارسی امروز سرچشمه می‌گیرد. در این آزمایشگاه، مسیر دگردیسی هر واژه را از لغت کهن تا قرآن، نهج‌البلاغه و غررالحکم به‌صورت زنده مقایسه و راستی‌آزمایی کن.
            </p>
          </div>
          <div className="prism-mastery-box">
            <b>
              {fa(masteredSet.size)} از {fa(SEMANTIC_ATLAS.length)}
            </b>
            <span>ریشهٔ کلیدی سنجیده‌شده</span>
          </div>
        </div>
      </header>

      <div className="prism-workbench">
        {/* ستون فهرست ریشه‌ها و فیلتر دسته‌بندی */}
        <aside className="prism-sidebar" aria-label="اطلس ریشه‌ها و دام‌های ترجمه">
          <label className="mk-search-field prism-search">
            {Icon.search}
            <input
              type="search"
              value={filterQ}
              onChange={(e) => setFilterQ(e.target.value)}
              placeholder="جست‌وجوی واژه یا ریشه (مثلاً فتنه، قسط، ظن)…"
              aria-label="فیلتر فهرست ریشه‌ها"
            />
          </label>

          <div className="prism-cats" role="tablist" aria-label="دسته‌بندی دام‌های واژگانی">
            {DRIFT_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={cat === c.id}
                className={`prism-cat-btn ${cat === c.id ? 'on' : ''}`}
                onClick={() => setCat(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="prism-root-list" role="listbox" aria-label="ریشه‌های کلیدی">
            {filteredRoots.map((entry) => {
              const on = !customConcordance && entry.id === activeRoot.id
              const mastered = masteredSet.has(entry.id)
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="option"
                  aria-selected={on}
                  className={`prism-root-item ${on ? 'on' : ''}`}
                  onClick={() => {
                    setActiveId(entry.id)
                    setCustomConcordance('')
                    if (window.innerWidth <= 980) {
                      requestAnimationFrame(() => document.querySelector('.prism-stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
                    }
                  }}
                >
                  <div className="pri-top">
                    <b className="pri-ar" lang="ar">
                      {entry.headwordAr}
                    </b>
                    <span className="pri-root">
                      {entry.root}
                      {mastered && <em title="سنجیده‌شده در ترازوی فهم"> ✓</em>}
                    </span>
                  </div>
                  <span className="pri-title">{entry.titleFa}</span>
                </button>
              )
            })}
            {!filteredRoots.length && (
              <div className="prism-empty-filter">
                <p>در اطلسِ ازپیش‌تحلیل‌شده موردی با «{filterQ}» نبود، اما می‌توانی همین واژه را مستقیماً در شبکهٔ هم‌آواییِ ۳ کتاب کاوش کنی:</p>
                <button
                  type="button"
                  className="btn btn-emerald"
                  onClick={() => setCustomConcordance(filterQ.trim())}
                >
                  کاوش زندهٔ «{filterQ.trim()}» در قرآن و حدیث ←
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* صحنهٔ اصلی منشور معنا، ترازوی سنجش برداشت و شبکهٔ هم‌آوایی سه کتاب */}
        <div className="prism-stage">
          {!customConcordance && (
            <>
              <article className="prism-card prism-spectrum-card">
                <header className="prism-card-head">
                  <div>
                    <div className="prism-meta-line">
                      <span>ریشهٔ {activeRoot.root}</span>
                      <span aria-hidden>·</span>
                      <span>{CAT_LABELS[activeRoot.category]}</span>
                      <span aria-hidden>·</span>
                      <span>{activeRoot.lexiconCite}</span>
                    </div>
                    <h2 className="prism-main-title">
                      <span className="prism-title-ar" lang="ar">
                        {activeRoot.headwordAr}
                      </span>{' '}
                      — {activeRoot.titleFa}
                    </h2>
                  </div>
                  <button
                    type="button"
                    className={`lex-act prism-save-btn ${isRootSaved ? 'saved' : ''}`}
                    aria-label={isRootSaved ? 'حذف از واژه‌نامهٔ من' : 'ذخیره در واژه‌نامهٔ من'}
                    onClick={handleSaveRoot}
                  >
                    {isRootSaved ? Icon.bookmarked : Icon.bookmark}
                    <span>{isRootSaved ? 'در واژه‌نامهٔ من' : 'ذخیره در واژه‌نامهٔ من'}</span>
                  </button>
                </header>

                <div className="prism-spectrum-grid">
                  <div className="prism-tier t-origin">
                    <span className="prism-tier-num">لایهٔ ۱ · خاستگاه حسی در لغت کهن</span>
                    <p>{activeRoot.sensoryOrigin}</p>
                  </div>
                  <div className="prism-tier t-revelation">
                    <span className="prism-tier-num">لایهٔ ۲ · معنای اصیل در قرآن و نهج‌البلاغه</span>
                    <p>{activeRoot.revelationMeaning}</p>
                  </div>
                  <div className="prism-tier t-drift">
                    <span className="prism-tier-num">لایهٔ ۳ · دام ترجمه و تغییر معنایی در فارسی امروز</span>
                    <p>{activeRoot.persianDrift}</p>
                  </div>
                </div>
              </article>

              {/* ترازوی تعاملی سنجش برداشت */}
              <section className="prism-card prism-calibrator" aria-label="ترازوی سنجش برداشت">
                <div className="prism-cal-head">
                  <div>
                    <span className="prism-sec-kicker">ترازوی سنجش برداشت</span>
                    <h3>پیش از خواندن ترجمه، برداشت خودت را محک بزن</h3>
                  </div>
                  {masteredSet.has(activeRoot.id) && <span className="prism-mastered-tag">✓ تسلط ثبت شد</span>}
                </div>

                <div className="prism-cal-verse">
                  <p className="quran" lang="ar" dir="rtl">
                    ﴿ {activeRoot.calibrator.arSample} ﴾
                  </p>
                  <small>{activeRoot.calibrator.source}</small>
                </div>

                <p className="prism-cal-q">{activeRoot.calibrator.prompt}</p>

                <div className="prism-cal-options">
                  {calOptions.map((opt, idx) => {
                    const pickedThis = calChoice === opt.id
                    const stateClass = calChoice
                      ? opt.id === 'true'
                        ? 'correct'
                        : pickedThis
                          ? 'wrong'
                          : 'muted-opt'
                      : ''
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={`prism-cal-opt ${stateClass}`}
                        onClick={() => pickCalibrator(opt.id)}
                      >
                        <span className="prism-opt-label">
                          {calChoice
                            ? opt.id === 'true'
                              ? '✓ منطبق با دایرهٔ لغات کهن عربی'
                              : '✕ برداشت سطحی ناشی از ترجمهٔ رایج'
                            : `برداشت ${fa(idx + 1)}`}
                        </span>
                        <p>{opt.text}</p>
                      </button>
                    )
                  })}
                </div>

                {calChoice && (
                  <div className={`prism-cal-feedback ${calChoice === 'true' ? 'ok' : 'guide'}`} role="status">
                    <b>{calChoice === 'true' ? 'آفرین! دقیقاً به ریشهٔ اصیل واژه رسیدی:' : 'نکتهٔ کلیدی در دایرهٔ لغات:'}</b>
                    <p>{activeRoot.calibrator.insight}</p>
                  </div>
                )}
              </section>
            </>
          )}

          {/* موتور زندهٔ هم‌آوایی در سه کتاب مرجع (قرآن، نهج‌البلاغه و غررالحکم) */}
          <section className="prism-card prism-concordance" aria-label="هم‌آوایی زنده در قرآن، نهج‌البلاغه و غررالحکم">
            <header className="prism-conc-head">
              <div>
                <span className="prism-sec-kicker">تفسیر واژه با هم‌نشینی متون</span>
                <h3>هم‌آوایی زندهٔ «{effectiveSearchTerm}» در قرآن کریم، نهج‌البلاغه و غررالحکم</h3>
              </div>

              <form
                className="prism-conc-custom"
                onSubmit={(e) => {
                  e.preventDefault()
                }}
              >
                <input
                  type="search"
                  value={customConcordance}
                  onChange={(e) => setCustomConcordance(e.target.value)}
                  placeholder={`یا هر واژهٔ دیگر را کاوش کن (فعلی: ${activeRoot.concordanceQuery})…`}
                  aria-label="کاوش زندهٔ هر واژه در سه کتاب مرجع"
                />
                {customConcordance && (
                  <button type="button" className="link-btn" onClick={() => setCustomConcordance('')}>
                    بازگشت به «{activeRoot.concordanceQuery}»
                  </button>
                )}
              </form>
            </header>

            <div className="prism-corpus-tabs" role="tablist" aria-label="تفکیک شواهد در سه کتاب مرجع">
              <button
                type="button"
                role="tab"
                aria-selected={corpusFilter === 'all'}
                className={`prism-ctab ${corpusFilter === 'all' ? 'on' : ''}`}
                onClick={() => setCorpusFilter('all')}
              >
                <span>همهٔ متون مرجع</span>
                <b>{searchState ? fa(totalHits) : '…'}</b>
              </button>
              {CORPUS_BOOKS.map((b) => (
                <button
                  key={b}
                  type="button"
                  role="tab"
                  aria-selected={corpusFilter === b}
                  className={`prism-ctab ${corpusFilter === b ? 'on' : ''}`}
                  onClick={() => setCorpusFilter(b)}
                >
                  <span>{CORPUS_META[b].title}</span>
                  <b>{searchState ? fa(searchState.counts[b] ?? 0) : '…'}</b>
                </button>
              ))}
            </div>

            {!searchState || (!searchState.done && totalHits === 0) ? (
              <div className="lex-loading">
                <span className="lex-pulse" aria-hidden />
                <span>در حال جست‌وجوی هم‌زمان در آیات قرآن کریم، نهج‌البلاغه و غررالحکم…</span>
              </div>
            ) : totalHits === 0 ? (
              <p className="muted" style={{ margin: '12px 0 0' }}>
                موردی با عبارت «{effectiveSearchTerm}» در این سه مجموعه یافت نشد. واژهٔ عربی بی‌اعراب یا ریشهٔ ساده‌تر را امتحان کن.
              </p>
            ) : (
              <div className="prism-conc-columns">
                {CORPUS_BOOKS.filter((b) => corpusFilter === 'all' || corpusFilter === b).map((bookId) => {
                  const list = (searchState.hits[bookId] ?? []).slice(0, corpusFilter === 'all' ? 3 : 10)
                  const count = searchState.counts[bookId] ?? 0
                  if (!list.length) return null
                  return (
                    <div key={bookId} className="prism-conc-group">
                      <div className="prism-cg-head">
                        <b>{CORPUS_META[bookId].title}</b>
                        <span>
                          {CORPUS_META[bookId].badge} · {fa(count)} مورد
                        </span>
                      </div>
                      <div className="prism-cg-list">
                        {list.map((h) => {
                          const label = hitLabel(h)
                          const hintId = h.book === 'quran' ? `q:${h.sec}:${h.i}` : `b:${h.book}:${h.i}`
                          const arText = h.arFull ?? h.ar
                          return (
                            <article key={`${h.book}-${h.sec}-${h.ch}-${h.i}`} className="prism-hit-card">
                              <div className="prism-hit-top">
                                <small>{label}</small>
                                <button type="button" className="link-btn" onClick={() => openHitPlace(h)}>
                                  گشودن در متن اصلی ←
                                </button>
                              </div>
                              {arText && (
                                <p className={h.book === 'quran' ? 'quran prism-hit-ar' : 'arabic prism-hit-ar'} lang="ar" dir="rtl">
                                  {arText}
                                </p>
                              )}
                              {h.fa && <p className="prism-hit-fa">{h.fa}</p>}
                              <LexiconInline
                                compact
                                cacheHintId={hintId}
                                resolveTarget={() =>
                                  resolveBookOrQuranTarget({
                                    book: h.book,
                                    sec: h.sec,
                                    ch: h.ch,
                                    i: h.i,
                                    title: label,
                                    fa: h.fa,
                                  })
                                }
                              />
                            </article>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
