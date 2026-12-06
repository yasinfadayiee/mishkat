import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { askAbout, CHAT_ERROR_TEXT, ChatError, type ChatErrorCode } from './chat'
import { findRootEntry, scanSemanticTraps, type SemanticRootEntry } from './data/semantic-atlas'
import {
  analyzeLexicon,
  formatLexiconPlain,
  getBuiltinLexicon,
  getCachedLexicon,
  hasCachedByIdPrefix,
  hasCachedLexicon,
  parseLexicon,
  saveCachedLexicon,
  segmentTarget,
  splitArabicSentences,
  type LexiconTarget,
  type LexiconWord,
  type MisreadPair,
} from './lexicon'
import { openPrismFromReading, flashRestoredElement } from './reading-spot'
import { copyText, toast } from './share'
import { fa, useStore } from './store'
import { Icon } from './ui'

/** هنگام بستن پنل بلندِ کارگاه لغوی، اگر کارتِ آیه/حکمت به بالای کادر دید رفته بود، دوباره نرم به مرکز دید برگردد */
function keepHostCardInView(wrapEl: HTMLElement | null) {
  if (!wrapEl || typeof window === 'undefined') return
  const host =
    wrapEl.closest<HTMLElement>('.wisdom-plaque, .ayah, .sharh-part, .parallel, .topic-item, .mark-row, .cartouche') ?? wrapEl
  const scrollParent = wrapEl.closest<HTMLElement>('.reader-scroll, .study-scroll')
  requestAnimationFrame(() => {
    const rect = host.getBoundingClientRect()
    const topBound = scrollParent ? scrollParent.getBoundingClientRect().top + 56 : 72
    const bottomBound = scrollParent ? scrollParent.getBoundingClientRect().bottom - 40 : window.innerHeight - 40
    if (rect.top < topBound || rect.top > bottomBound) {
      host.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
    flashRestoredElement(host)
  })
}

export interface LexiconInlineProps {
  target?: LexiconTarget
  /** برای بخش‌هایی که متن عربیِ کامل را هنگام کلیک از کتاب/سوره بارگذاری می‌کنند */
  resolveTarget?: () => Promise<LexiconTarget | null>
  /** شناسهٔ متن (مثل q:2:11 یا b:ghurar:5) برای نمایش برچسب «آماده» پیش از بارگذاری کامل */
  cacheHintId?: string
  label?: string
  compact?: boolean
  variant?: 'default' | 'on-dark'
  /** با افزایش این شمارنده (مثلاً از منوی کارهای آیه) پنل باز و واکاوی آغاز می‌شود */
  openSignal?: number
}

export interface TranslationBoxProps {
  /** ترجمهٔ مرسومِ موجود در صفحه */
  text: string
  /** کلاس تایپوگرافی متن ترجمه (مانند ayah-fa، tb-fa، sp-fa، mk-daily-fa) */
  textClassName?: string
  target: LexiconTarget
  compact?: boolean
  variant?: 'default' | 'on-dark'
  openSignal?: number
}

/** سه سطح مطالعه برای درک تدریجی و حرفه‌ای‌تر بدون خستگی خواننده */
type StudyDepth = 'clarity' | 'interlinear' | 'scholar'

interface LexiconPanelProps {
  target: LexiconTarget
  initialSeg?: 'all' | number
  onClose: () => void
  onCached: () => void
}

function cleanQueryFromWord(w: LexiconWord): { rootId?: string; query: string } {
  const matchedRoot = findRootEntry(w.word) ?? (w.root && !w.root.includes('حرف') ? findRootEntry(w.root.split('·')[0].trim()) : null)
  if (matchedRoot) return { rootId: matchedRoot.id, query: matchedRoot.concordanceQuery }
  const bareWord = w.word.replace(/[ً-ٰٟۖ-ۭـ«»()﴿﴾،؛.:!؟?]/g, '').trim()
  return { query: bareWord }
}

/**
 * رادار هوشمند و آفلاینِ دام‌های واژگانی: واژه‌هایی را که در فارسی امروز تغییر معنایی یافته‌اند
 * بلافاصله در کنار هر آیه یا حکمت نشان می‌دهد تا خواننده پیش از هر چیز از کج‌فهمی آگاه شود.
 */
function SemanticTrapBar({
  ar,
  targetPath,
  targetLabel,
  anchorSelector,
  onOpenFullLexicon,
}: {
  ar: string
  targetPath?: string
  targetLabel?: string
  anchorSelector?: string
  onOpenFullLexicon: () => void
}) {
  const traps = useMemo(() => scanSemanticTraps(ar), [ar])
  const [selected, setSelected] = useState<SemanticRootEntry | null>(null)

  useEffect(() => {
    setSelected(null)
  }, [ar])

  if (!traps.length) return null

  return (
    <div className="sem-radar">
      <div className="sem-radar-bar" role="group" aria-label="هشدار واژگان دارای تفاوت معنایی با فارسی امروز">
        <span className="sem-radar-kicker">هشدار دام واژگانی:</span>
        {traps.map((entry) => {
          const active = selected?.id === entry.id
          return (
            <button
              key={entry.id}
              type="button"
              className={`sem-radar-chip ${active ? 'on' : ''}`}
              aria-expanded={active}
              onClick={() => setSelected(active ? null : entry)}
            >
              <b lang="ar">{entry.headwordAr.split('/')[0].trim()}</b>
              <span>ریشهٔ {entry.root}</span>
            </button>
          )
        })}
      </div>

      {selected && (
        <aside className="sem-radar-card" aria-label={`روشنگری لغوی دربارهٔ ${selected.headwordAr}`}>
          <div className="sem-rc-head">
            <div>
              <b className="sem-rc-title">{selected.titleFa}</b>
              <small>{selected.lexiconCite}</small>
            </div>
            <button type="button" className="lex-act icon" onClick={() => setSelected(null)} aria-label="بستن توضیح واژه">
              {Icon.close}
            </button>
          </div>

          <div className="sem-rc-stages">
            <div className="sem-rc-stage origin">
              <small>۱. تصویر اصیل در لغت کهن عربی</small>
              <p>{selected.sensoryOrigin}</p>
            </div>
            <div className="sem-rc-stage rev">
              <small>۲. معنای دقیق در قرآن و نهج‌البلاغه</small>
              <p>{selected.revelationMeaning}</p>
            </div>
            <div className="sem-rc-stage drift">
              <small>۳. دام ترجمه در فارسی امروز</small>
              <p>{selected.persianDrift}</p>
            </div>
          </div>

          <div className="sem-rc-foot">
            <button
              type="button"
              className="sem-rc-link primary"
              onClick={() =>
                openPrismFromReading({
                  rootId: selected.id,
                  path: targetPath,
                  label: targetLabel,
                  anchorSelector,
                })
              }
            >
              کاوش هم‌ریشه‌ها در قرآن، نهج‌البلاغه و غررالحکم ←
            </button>
            <button
              type="button"
              className="sem-rc-link"
              onClick={() => {
                setSelected(null)
                onOpenFullLexicon()
              }}
            >
              بازترجمهٔ کامل همین جمله از دایرهٔ لغات
            </button>
          </div>
        </aside>
      )}
    </div>
  )
}

function QuickSentencePills({
  target,
  sentences,
  activeSeg,
  isOpen,
  onPick,
}: {
  target: LexiconTarget
  sentences: string[]
  activeSeg?: 'all' | number
  isOpen: boolean
  onPick: (seg: 'all' | number) => void
}) {
  if (sentences.length < 2) return null
  const inlineLimit = 4
  const shown = sentences.slice(0, inlineLimit)
  const rest = sentences.length - shown.length

  return (
    <div className="lex-quick-segs" role="group" aria-label="بازترجمهٔ عمیق هر جمله به تفکیک">
      <small className="lex-quick-label">جمله‌به‌جمله:</small>
      {shown.map((s, idx) => {
        const ready = hasCachedLexicon(segmentTarget(target, sentences, idx))
        const active = isOpen && activeSeg === idx
        return (
          <button
            key={`${idx}-${s.slice(0, 10)}`}
            type="button"
            className={`lex-qseg-btn ${active ? 'on' : ''} ${ready ? 'ready' : ''}`}
            aria-pressed={active}
            aria-label={`بازترجمه و شرح عمیق جملهٔ ${fa(idx + 1)} از دایرهٔ لغات`}
            onClick={() => onPick(idx)}
          >
            <span>جملهٔ {fa(idx + 1)}</span>
            {ready && <em aria-hidden>✓</em>}
          </button>
        )
      })}
      {rest > 0 && (
        <button
          type="button"
          className="lex-qseg-btn more"
          aria-label={`مشاهدهٔ ${fa(rest)} جملهٔ دیگر برای بازترجمهٔ لغوی`}
          onClick={() => onPick(inlineLimit)}
        >
          +{fa(rest)} جملهٔ دیگر
        </button>
      )}
    </div>
  )
}

/** بخش تعاملی «پرهیز از برداشت اشتباه» همراه با گزینهٔ «محک برداشت من» */
function MisreadShield({ misreads }: { misreads: MisreadPair[] }) {
  const [quizMode, setQuizMode] = useState(false)
  const [picked, setPicked] = useState<Record<number, 'wrong' | 'right'>>({})

  if (!misreads.length) return null

  return (
    <div className="lex-card lex-misreads">
      <div className="lex-card-toprow">
        <h4 className="lex-h">پرهیز از برداشت اشتباه (تصحیح کج‌فهمی‌های رایج)</h4>
        <button
          type="button"
          className={`lex-mini-toggle ${quizMode ? 'on' : ''}`}
          aria-pressed={quizMode}
          onClick={() => {
            setQuizMode((v) => !v)
            setPicked({})
          }}
        >
          {quizMode ? 'نمایش مستقیم پاسخ‌ها' : 'محکِ برداشتِ من'}
        </button>
      </div>

      {quizMode ? (
        <div className="lex-mr-list">
          {misreads.map((m, i) => {
            const ans = picked[i]
            const orderFlip = i % 2 === 1
            const firstOpt = orderFlip ? ({ kind: 'right' as const, text: m.right }) : ({ kind: 'wrong' as const, text: m.wrong })
            const secondOpt = orderFlip ? ({ kind: 'wrong' as const, text: m.wrong }) : ({ kind: 'right' as const, text: m.right })

            return (
              <div key={i} className="lex-quiz-box">
                <small className="lex-quiz-prompt">کدام برداشت با معنای اصیل واژگان عربی این جمله سازگار است؟</small>
                <div className="lex-quiz-opts">
                  {[firstOpt, secondOpt].map((opt, idx) => {
                    const chosen = ans === opt.kind
                    const revealClass = ans ? (opt.kind === 'right' ? 'is-right' : chosen ? 'is-wrong' : 'dim') : ''
                    return (
                      <button
                        key={idx}
                        type="button"
                        className={`lex-quiz-opt ${revealClass}`}
                        onClick={() => setPicked((prev) => ({ ...prev, [i]: opt.kind }))}
                      >
                        <span className="lex-quiz-tag">
                          {ans ? (opt.kind === 'right' ? '✓ فهم دقیق از دایرهٔ لغات' : '✕ برداشت اشتباه رایج') : `گزینهٔ ${fa(idx + 1)}`}
                        </span>
                        <p>{opt.text}</p>
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="lex-mr-list">
          {misreads.map((m, i) => (
            <div key={i} className="lex-mr-pair">
              <div className="lex-mr-wrong">
                <i aria-hidden>✕</i>
                <div>
                  <small>برداشت اشتباه از ترجمه‌های سطحی</small>
                  <p>{m.wrong}</p>
                </div>
              </div>
              <div className="lex-mr-right">
                <i aria-hidden>✓</i>
                <div>
                  <small>فهم درست بر پایهٔ دایرهٔ لغات متن</small>
                  <p>{m.right}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** نمای میان‌سطری واژه‌به‌واژه (Interlinear Word-Bridge): چیدمان راست‌به‌چپ واژگان عربی دقیقاً بالای ریشه و معنای بافتی */
function InterlinearBridge({
  words,
  activeWord,
  onSelectWord,
  savedKeys,
  onToggleSave,
  onOpenPrism,
}: {
  words: LexiconWord[]
  activeWord: number | null
  onSelectWord: (idx: number) => void
  savedKeys: Set<string>
  onToggleSave: (w: LexiconWord) => void
  onOpenPrism: (rootId?: string, query?: string) => void
}) {
  if (!words.length) return null
  const focusedIdx = activeWord ?? 0
  const focused = words[focusedIdx] ?? words[0]
  const focusedPrism = cleanQueryFromWord(focused)
  const focusedKey = `${focused.word}|${focused.root}`
  const isSaved = savedKeys.has(focusedKey)

  return (
    <div className="lex-card lex-interlinear-wrap">
      <div className="lex-card-toprow">
        <div>
          <h4 className="lex-h">نقشهٔ میان‌سطری واژه‌به‌واژه ({fa(words.length)} واحد واژگانی)</h4>
          <small className="lex-subhint">به ترتیبِ راست‌به‌چپِ جمله؛ روی هر کاشی بزن تا کالبدشکافی و هم‌ریشه‌هایش باز شود</small>
        </div>
      </div>

      <div className="lex-il-track" dir="rtl" role="list" aria-label="نگاشت میان‌سطری واژگان عربی به فارسی">
        {words.map((w, i) => {
          const on = focusedIdx === i
          const shortRoot = w.root ? w.root.split('·')[0].trim() : ''
          return (
            <button
              key={`${w.word}-${i}`}
              type="button"
              role="listitem"
              className={`lex-il-tile ${on ? 'on' : ''} ${w.trap ? 'has-trap' : ''}`}
              onClick={() => onSelectWord(i)}
            >
              <span className="lex-il-num">{fa(i + 1)}</span>
              <b className="lex-il-ar" lang="ar">
                {w.word}
              </b>
              {shortRoot && <small className="lex-il-root">{shortRoot}</small>}
              <span className="lex-il-fa">{w.inContext || w.lexical}</span>
              {w.trap && <em className="lex-il-trap-flag">دام ترجمه</em>}
            </button>
          )
        })}
      </div>

      {focused && (
        <div className="lex-il-inspector">
          <header className="lex-il-ins-head">
            <div>
              <b className="lex-word-ar" lang="ar">
                {focused.word}
              </b>
              {focused.root && <span className="lex-root">{focused.root}</span>}
            </div>
            <div className="lex-il-ins-actions">
              <button
                type="button"
                className={`lex-act ${isSaved ? 'saved' : ''}`}
                aria-label={isSaved ? 'حذف واژه از واژه‌نامهٔ من' : 'ذخیرهٔ واژه در واژه‌نامهٔ من'}
                onClick={() => onToggleSave(focused)}
              >
                {isSaved ? Icon.bookmarked : Icon.bookmark}
                <span>{isSaved ? 'در واژه‌نامهٔ من' : 'ذخیرهٔ واژه'}</span>
              </button>
              <button
                type="button"
                className="lex-act"
                aria-label="مشاهدهٔ هم‌ریشه‌ها در قرآن و نهج‌البلاغه"
                onClick={() => onOpenPrism(focusedPrism.rootId, focusedPrism.rootId ? undefined : focusedPrism.query)}
              >
                {Icon.search}
                <span>هم‌ریشه‌ها در قرآن و نهج‌البلاغه</span>
              </button>
            </div>
          </header>

          <div className="lex-il-ins-grid">
            {focused.lexical && (
              <div className="lex-il-box">
                <small>معنای اصیل در دایرهٔ لغات کهن عربی</small>
                <p>{focused.lexical}</p>
              </div>
            )}
            {focused.inContext && (
              <div className="lex-il-box">
                <small>نقش و معنای دقیق در این جمله</small>
                <p>{focused.inContext}</p>
              </div>
            )}
          </div>

          {focused.trap && (
            <div className="lex-word-trap">
              <small>هشدار دام ترجمهٔ رایج:</small> {focused.trap}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function LexiconPanel({ target, initialSeg = 'all', onClose, onCached }: LexiconPanelProps) {
  const { p, setNote, toggleWord } = useStore()
  const sentences = useMemo(() => splitArabicSentences(target.ar), [target.ar])
  const [seg, setSeg] = useState<'all' | number>(initialSeg)
  const [depth, setDepth] = useState<StudyDepth>('clarity')
  const [activeWord, setActiveWord] = useState<number | null>(null)
  const [raw, setRaw] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ChatErrorCode | null>(null)
  const [segVer, setSegVer] = useState(0)
  const abortRef = useRef<AbortController | null>(null)
  const wordRefs = useRef<(HTMLElement | null)[]>([])

  useEffect(() => {
    setSeg(initialSeg)
  }, [initialSeg])

  const activeTarget = useMemo(() => segmentTarget(target, sentences, seg), [target, sentences, seg])

  const stop = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setBusy(false)
  }, [])

  const run = useCallback(
    async (reqTarget: LexiconTarget, refresh = false) => {
      abortRef.current?.abort()
      const ctl = new AbortController()
      abortRef.current = ctl
      setBusy(true)
      setError(null)
      setRaw('')
      setActiveWord(null)
      let acc = ''
      try {
        for await (const piece of analyzeLexicon(reqTarget, { signal: ctl.signal, refresh })) {
          acc += piece
          setRaw(acc)
        }
        if (acc.trim()) {
          saveCachedLexicon(reqTarget, acc)
          onCached()
          setSegVer((v) => v + 1)
        }
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
        setError(e instanceof ChatError ? e.code : 'failed')
      } finally {
        if (abortRef.current === ctl) abortRef.current = null
        setBusy(false)
      }
    },
    [onCached],
  )

  useEffect(() => {
    setActiveWord(null)
    const hit = getCachedLexicon(activeTarget)
    if (hit) {
      stop()
      setRaw(hit.raw)
      setError(null)
      return () => abortRef.current?.abort()
    }
    const seed = getBuiltinLexicon(activeTarget)
    if (seed) {
      stop()
      setRaw(seed)
      setError(null)
      return () => abortRef.current?.abort()
    }
    void run(activeTarget, false)
    return () => abortRef.current?.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTarget.id, activeTarget.ar])

  const parsed = useMemo(() => parseLexicon(raw), [raw])
  const hasContent = !!(parsed.retranslation || parsed.words.length || parsed.critique || parsed.misreads.length || parsed.explanation)
  const canSaveToNotes = /^(q|b):/.test(target.id) && !!parsed.retranslation
  const refFa = activeTarget.fa || parsed.matchedFa

  const savedWordKeys = useMemo(
    () => new Set((p.savedWords ?? []).map((item) => item.key)),
    [p.savedWords],
  )

  const handleToggleSaveWord = (w: LexiconWord) => {
    const key = `${w.word}|${w.root}`
    const already = savedWordKeys.has(key)
    toggleWord({
      key,
      word: w.word,
      root: w.root,
      lexical: w.lexical,
      inContext: w.inContext,
      trap: w.trap,
      source: activeTarget.title,
      path: activeTarget.path,
    })
    toast(already ? 'از واژه‌نامهٔ شخصی برداشته شد' : `«${w.word}» به واژه‌نامهٔ من در دفتر شخصی افزوده شد`)
  }

  const focusWordCard = (idx: number) => {
    setActiveWord(idx)
    if (depth === 'clarity') setDepth('interlinear')
    requestAnimationFrame(() => {
      wordRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
  }

  const saveToNotes = () => {
    if (!parsed.retranslation) return
    const entry = `بازترجمه از دایرهٔ لغات${typeof seg === 'number' ? ` (جملهٔ ${fa(seg + 1)})` : ''}: ${parsed.retranslation}`
    const existing = p.notes[target.id]?.note?.trim() ?? ''
    if (existing.includes(entry)) {
      toast('این بازترجمه از پیش در «دفتر من» ذخیره شده است')
      return
    }
    const nextNote = existing ? `${existing}\n\n${entry}` : entry
    setNote(target.id, {
      title: target.title,
      text: target.fa ?? target.ar,
      note: nextNote,
    })
    toast('در «دفتر من» ذخیره شد')
  }

  const trapWordsCount = parsed.words.filter((w) => !!w.trap).length

  return (
    <section className="lex-panel" aria-label={`بازترجمه و شرح از دایرهٔ لغات: ${activeTarget.title}`}>
      <header className="lex-head">
        <div className="lex-head-title">
          <b>کارگاه بازترجمه و کالبدشکافی معنا از دایرهٔ لغات عربی</b>
          <small>بر پایهٔ لغت‌نامه‌های کهن عربی (مفردات راغب، مقاییس‌اللغة و لسان‌العرب) برای فهم زلال و بی‌واسطه</small>
        </div>
        <div className="lex-head-actions">
          {busy ? (
            <button type="button" className="lex-act" onClick={stop} aria-label="توقف واکاوی">
              {Icon.close}
              <span>توقف</span>
            </button>
          ) : (
            <>
              {hasContent && (
                <>
                  <button
                    type="button"
                    className="lex-act"
                    onClick={() => copyText(formatLexiconPlain(activeTarget, parsed), 'بازترجمه و شرح لغوی رونوشت شد')}
                    aria-label="رونوشت بازترجمه و شرح لغوی"
                    title="رونوشت"
                  >
                    {Icon.copy}
                    <span>رونوشت</span>
                  </button>
                  {canSaveToNotes && (
                    <button
                      type="button"
                      className="lex-act"
                      onClick={saveToNotes}
                      aria-label="ذخیرهٔ بازترجمه در دفتر من"
                      title="ذخیره در دفتر من"
                    >
                      {Icon.pen}
                      <span>یادداشت</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="lex-act"
                    onClick={() => void run(activeTarget, true)}
                    aria-label="بازترجمه و واکاوی دوباره از صفر"
                    title="بازخوانی دوباره"
                  >
                    {Icon.refresh}
                    <span>بازخوانی</span>
                  </button>
                </>
              )}
              <button
                type="button"
                className="lex-act"
                onClick={() =>
                  askAbout({
                    title: activeTarget.title,
                    ar: activeTarget.ar,
                    fa: parsed.retranslation || activeTarget.fa,
                    plain: parsed.critique || undefined,
                    deep: parsed.explanation || undefined,
                    words: activeTarget.words,
                    source: activeTarget.source,
                    path: activeTarget.path ?? target.path,
                    anchorSelector: `[data-lex-anchor="${target.id}"]`,
                  })
                }
                aria-label="پرسش دربارهٔ این واکاوی از هم‌صحبت"
                title="پرسش در هم‌صحبت"
              >
                {Icon.chat}
                <span>گفت‌وگو</span>
              </button>
            </>
          )}
          <button
            type="button"
            className="lex-act icon"
            onClick={() => {
              stop()
              onClose()
            }}
            aria-label="بستن بازترجمه و شرح لغوی"
            title="بستن"
          >
            {Icon.close}
          </button>
        </div>
      </header>

      {sentences.length >= 2 && (
        <div className="lex-seg-wrap" data-v={segVer}>
          <div className="lex-seg-bar" role="tablist" aria-label="انتخاب بخش یا جمله برای بازترجمهٔ لغوی">
            <small>محدودهٔ بررسی:</small>
            <button
              type="button"
              role="tab"
              aria-selected={seg === 'all'}
              className={`lex-seg-pill ${seg === 'all' ? 'on' : ''}`}
              onClick={() => setSeg('all')}
            >
              کل این بخش ({fa(sentences.length)} جمله)
            </button>
            {sentences.map((s, idx) => {
              const segReady = hasCachedLexicon(segmentTarget(target, sentences, idx))
              return (
                <button
                  key={`${idx}-${s.slice(0, 12)}`}
                  type="button"
                  role="tab"
                  aria-selected={seg === idx}
                  className={`lex-seg-pill ${seg === idx ? 'on' : ''}`}
                  onClick={() => setSeg(idx)}
                >
                  <span>جملهٔ {fa(idx + 1)}</span>
                  {segReady && <em className="lex-seg-check" aria-label="ذخیره‌شده">✓</em>}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="lex-ar-source">
        <div className="lex-ar-head">
          <small>
            {typeof seg === 'number' ? `متن عربی جملهٔ ${fa(seg + 1)} از ${fa(sentences.length)}` : 'متن اصلی عربیِ مبنای بازترجمه'}
          </small>
          {parsed.words.length > 0 && (
            <small className="lex-ar-hint">
              {fa(parsed.words.length)} واژه تحلیل شده{trapWordsCount > 0 ? ` · ${fa(trapWordsCount)} هشدار دام ترجمه` : ''} — روی هر واژه بزن
            </small>
          )}
        </div>
        <p className={`lex-sub-ar ${activeTarget.kind === 'quran' ? 'quran' : 'arabic'}`} lang="ar" dir="rtl">
          {activeTarget.ar}
        </p>
        {parsed.words.length > 0 && (
          <div className="lex-word-strip" role="list" aria-label="واژگان این جمله در دایرهٔ لغات">
            {parsed.words.map((w, idx) => (
              <button
                key={`${w.word}-${idx}`}
                type="button"
                className={`lex-strip-chip ${activeWord === idx ? 'on' : ''} ${w.trap ? 'has-trap' : ''}`}
                onClick={() => focusWordCard(idx)}
                lang="ar"
                title={w.lexical || w.inContext}
              >
                <span>{w.word}</span>
                {w.trap && <em aria-label="دارای هشدار دام ترجمه">!</em>}
              </button>
            ))}
          </div>
        )}
      </div>

      {hasContent && (
        <div className="lex-depth-bar" role="tablist" aria-label="انتخاب سطح مطالعه و عمق شرح">
          <small className="lex-depth-lbl">سطح مطالعه:</small>
          <button
            type="button"
            role="tab"
            aria-selected={depth === 'clarity'}
            className={`lex-depth-btn ${depth === 'clarity' ? 'on' : ''}`}
            onClick={() => setDepth('clarity')}
          >
            <span>۱. فهم روشن و خلاصه</span>
          </button>
          {parsed.words.length > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={depth === 'interlinear'}
              className={`lex-depth-btn ${depth === 'interlinear' ? 'on' : ''}`}
              onClick={() => setDepth('interlinear')}
            >
              <span>۲. نقشهٔ میان‌سطری واژگان ({fa(parsed.words.length)})</span>
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={depth === 'scholar'}
            className={`lex-depth-btn ${depth === 'scholar' ? 'on' : ''}`}
            onClick={() => setDepth('scholar')}
          >
            <span>۳. پژوهش کامل و نقد ترجمه</span>
          </button>
        </div>
      )}

      <div className="lex-body" aria-live="polite">
        {busy && !raw && (
          <div className="lex-loading">
            <span className="lex-pulse" aria-hidden />
            <span>در حال استخراج ریشه‌های کهن عربی، سنجش خطاهای ترجمه و بازترجمهٔ دقیق جمله…</span>
          </div>
        )}

        {error && (
          <div className="lex-error" role="alert">
            <p>{CHAT_ERROR_TEXT[error]}</p>
            <button type="button" className="btn btn-gold" onClick={() => void run(activeTarget, false)}>
              تلاش دوباره
            </button>
          </div>
        )}

        {/* خلاصهٔ زلال و همه‌فهم برای درک فوری پیام جمله */}
        {(depth === 'clarity' || depth === 'scholar') && parsed.summary && (
          <div className="lex-card lex-essence-box">
            <small className="lex-essence-kicker">جانِ کلام به زبان روشن (بی‌واسطه از دایرهٔ لغات)</small>
            <p>{parsed.summary}</p>
          </div>
        )}

        {/* سنجش کنار همِ ترجمهٔ مرسوم و بازترجمهٔ لغوی */}
        {(depth === 'clarity' || depth === 'scholar') && parsed.retranslation && (
          <div className="lex-card lex-retrans">
            {refFa ? (
              <div className="lex-compare">
                <div className="lex-cmp-old">
                  <small>ترجمهٔ مرسوم صفحه (پیش‌نویس رایج)</small>
                  <p>{refFa}</p>
                </div>
                <div className="lex-cmp-new">
                  <small>بازترجمهٔ دقیق از دایرهٔ لغات عربی</small>
                  {parsed.retranslation.split(/\n+/).map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <h4 className="lex-h">بازترجمهٔ وفادار بر پایهٔ دایرهٔ لغات عربی</h4>
                {parsed.retranslation.split(/\n+/).map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </>
            )}
          </div>
        )}

        {/* نمای میان‌سطری واژه‌به‌واژه */}
        {depth === 'interlinear' && (
          <InterlinearBridge
            words={parsed.words}
            activeWord={activeWord}
            onSelectWord={(idx) => setActiveWord(idx)}
            savedKeys={savedWordKeys}
            onToggleSave={handleToggleSaveWord}
            onOpenPrism={(rootId, query) =>
              openPrismFromReading({
                rootId,
                query,
                path: activeTarget.path ?? target.path,
                label: activeTarget.title,
                anchorSelector: `[data-lex-anchor="${target.id}"]`,
              })
            }
          />
        )}

        {/* نقد موشکافانهٔ خطاهای ترجمهٔ مرسوم */}
        {depth === 'scholar' && parsed.critique && (
          <div className="lex-card lex-critique">
            <h4 className="lex-h">
              {refFa || activeTarget.fullFa ? 'نقد و سنجش خطاهای ترجمهٔ مرسوم در برابر متن عربی' : 'ظرافت‌های لغوی و دام‌های رایج ترجمه'}
            </h4>
            {parsed.critique.split(/\n+/).map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        )}

        {/* سپر پیشگیری از برداشت اشتباه + آزمون محک برداشت */}
        {(depth === 'clarity' || depth === 'scholar') && <MisreadShield misreads={parsed.misreads} />}

        {/* دکمهٔ دعوت به عمق بیشتر در نمای خلاصه */}
        {depth === 'clarity' && (parsed.words.length > 0 || parsed.critique || parsed.explanation) && (
          <div className="lex-step-deeper">
            {parsed.words.length > 0 && (
              <button type="button" className="lex-deeper-btn primary" onClick={() => setDepth('interlinear')}>
                {Icon.dict}
                <span>گشودن نقشهٔ میان‌سطری واژه‌به‌واژه ({fa(parsed.words.length)} واژه) ←</span>
              </button>
            )}
            <button type="button" className="lex-deeper-btn" onClick={() => setDepth('scholar')}>
              <span>مطالعهٔ نقد کامل ترجمه و شرح عمیق نحوی ←</span>
            </button>
          </div>
        )}

        {/* کارت‌های کامل دایرهٔ لغات در نمای پژوهشی */}
        {depth === 'scholar' && parsed.words.length > 0 && (
          <div className="lex-card lex-words-card">
            <h4 className="lex-h">دایرهٔ لغات و معنای ریشه‌ای تک‌تک واژگان ({fa(parsed.words.length)} واژه)</h4>
            <div className="lex-words-grid">
              {parsed.words.map((w, i) => {
                const wKey = `${w.word}|${w.root}`
                const saved = savedWordKeys.has(wKey)
                const prismLink = cleanQueryFromWord(w)
                return (
                  <article
                    key={`${w.word}-${i}`}
                    ref={(el) => {
                      wordRefs.current[i] = el
                    }}
                    className={`lex-word-card ${activeWord === i ? 'focus' : ''}`}
                  >
                    <header className="lex-word-top">
                      <b className="lex-word-ar" lang="ar">
                        {w.word}
                      </b>
                      {w.root && <span className="lex-root">{w.root}</span>}
                    </header>
                    {w.lexical && (
                      <p className="lex-word-lex">
                        <small>در دایرهٔ لغات کهن:</small> {w.lexical}
                      </p>
                    )}
                    {w.inContext && (
                      <p className="lex-word-ctx">
                        <small>در بافت این جمله:</small> {w.inContext}
                      </p>
                    )}
                    {w.trap && (
                      <p className="lex-word-trap">
                        <small>دام ترجمهٔ رایج:</small> {w.trap}
                      </p>
                    )}
                    <footer className="lex-word-foot">
                      <button
                        type="button"
                        className={`lex-wf-btn ${saved ? 'on' : ''}`}
                        onClick={() => handleToggleSaveWord(w)}
                      >
                        {saved ? '✓ در واژه‌نامهٔ من' : '+ ذخیره در واژه‌نامه'}
                      </button>
                      <button
                        type="button"
                        className="lex-wf-btn"
                        onClick={() =>
                          openPrismFromReading({
                            rootId: prismLink.rootId,
                            query: prismLink.rootId ? undefined : prismLink.query,
                            path: activeTarget.path ?? target.path,
                            label: activeTarget.title,
                            anchorSelector: `[data-lex-anchor="${target.id}"]`,
                          })
                        }
                      >
                        هم‌ریشه‌ها ←
                      </button>
                    </footer>
                  </article>
                )
              })}
            </div>
          </div>
        )}

        {/* شرح عمیق جمله‌محور */}
        {depth === 'scholar' && parsed.explanation && (
          <div className="lex-card lex-deep">
            <h4 className="lex-h">شرح عمیقِ جمله‌محور از درون دایرهٔ لغات خودش</h4>
            {parsed.explanation.split(/\n+/).map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        )}

        {hasContent && (
          <div className="lex-panel-foot">
            <button
              type="button"
              className="lex-collapse-return"
              onClick={() => {
                stop()
                onClose()
              }}
            >
              <span>بستن کارگاه لغوی و بازگشت به متن</span>
              <span aria-hidden="true">↑</span>
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

/**
 * قاب دوگانهٔ ترجمه: در کنارِ هر ترجمهٔ فارسی در برنامه، یک گزینهٔ جدا و مستقل می‌گذارد
 * تا خواننده بتواند میان «ترجمهٔ مرسوم» و «بازترجمه و شرح عمیق از دایرهٔ لغات» جابه‌جا شود،
 * دام‌های واژگانی همان جمله را در لحظه ببیند و هر جمله را جداگانه بررسی کند.
 */
export function TranslationBox({ text, textClassName, target, compact = false, variant = 'default', openSignal }: TranslationBoxProps) {
  const [lens, setLens] = useState<'common' | 'lexical'>('common')
  const [open, setOpen] = useState(false)
  const [initialSeg, setInitialSeg] = useState<'all' | number>('all')
  const [cacheVer, setCacheVer] = useState(0)
  const wrapRef = useRef<HTMLDivElement>(null)

  const sentences = useMemo(() => splitArabicSentences(target.ar), [target.ar])

  const cachedFull = useMemo(() => {
    void cacheVer
    const hit = getCachedLexicon(target)
    if (hit) return parseLexicon(hit.raw)
    const seed = getBuiltinLexicon(target)
    return seed ? parseLexicon(seed) : null
  }, [target, cacheVer])

  const anyCached = useMemo(() => {
    void cacheVer
    return hasCachedLexicon(target) || hasCachedByIdPrefix(target.id)
  }, [target, cacheVer])

  useEffect(() => {
    setLens('common')
    setOpen(false)
    setInitialSeg('all')
  }, [target.id, target.ar])

  useEffect(() => {
    if (openSignal && openSignal > 0) {
      setLens('lexical')
      setInitialSeg('all')
      setOpen(true)
    }
  }, [openSignal])

  const closeAndAnchor = () => {
    setOpen(false)
    keepHostCardInView(wrapRef.current)
  }

  const activateCommon = () => {
    const wasOpen = open
    setLens('common')
    setOpen(false)
    if (wasOpen) keepHostCardInView(wrapRef.current)
  }

  const activateLexical = () => {
    if (lens === 'lexical' && open && initialSeg === 'all') {
      closeAndAnchor()
      return
    }
    setLens('lexical')
    setInitialSeg('all')
    setOpen(true)
  }

  const pickSentence = (seg: 'all' | number) => {
    setLens('lexical')
    setInitialSeg(seg)
    setOpen(true)
  }

  const showLiveRetrans = lens === 'lexical' && !!cachedFull?.retranslation

  return (
    <div ref={wrapRef} data-lex-anchor={target.id} className={`tr-box ${variant === 'on-dark' ? 'on-dark' : ''} ${compact ? 'compact' : ''}`}>
      {showLiveRetrans ? (
        <div className="tr-lexical-live">
          <div className="tr-lexical-kicker">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              {Icon.lexicon}
              <span>بازترجمهٔ وفادار بر پایهٔ دایرهٔ لغات عربی</span>
            </span>
            {!open && (
              <button type="button" className="tr-expand-link" onClick={() => setOpen(true)}>
                گشودن شرح عمیق و نقشهٔ واژگان
              </button>
            )}
          </div>
          <p className={textClassName}>{cachedFull.retranslation}</p>
        </div>
      ) : (
        <p className={textClassName}>{text}</p>
      )}

      <div className={`lex-wrap ${compact ? 'compact' : ''} ${variant === 'on-dark' ? 'on-dark' : ''} ${open ? 'open' : ''}`}>
        <div className="lex-bar">
          <div className="tr-lens-switch" role="group" aria-label="انتخاب میان ترجمهٔ مرسوم و بازترجمه از دایرهٔ لغات">
            <button
              type="button"
              className={`tr-lens-opt ${lens === 'common' ? 'on' : ''}`}
              aria-pressed={lens === 'common'}
              onClick={activateCommon}
            >
              ترجمهٔ مرسوم
            </button>
            <button
              type="button"
              className={`tr-lens-opt lexical ${lens === 'lexical' ? 'on' : ''}`}
              aria-pressed={lens === 'lexical'}
              aria-expanded={open}
              onClick={activateLexical}
            >
              {Icon.lexicon}
              <span>بازترجمه و شرح عمیق از دایرهٔ لغات</span>
              {open ? (
                <em className="lex-badge">بستن</em>
              ) : anyCached ? (
                <em className="lex-badge ready">آماده</em>
              ) : null}
            </button>
          </div>

          <QuickSentencePills target={target} sentences={sentences} activeSeg={initialSeg} isOpen={open} onPick={pickSentence} />
        </div>

        {!open && (
          <SemanticTrapBar
            ar={target.ar}
            targetPath={target.path}
            targetLabel={target.title}
            anchorSelector={`[data-lex-anchor="${target.id}"]`}
            onOpenFullLexicon={activateLexical}
          />
        )}

        {open && (
          <LexiconPanel
            key={`${target.id}:${target.ar.length}`}
            target={target}
            initialSeg={initialSeg}
            onClose={closeAndAnchor}
            onCached={() => setCacheVer((v) => v + 1)}
          />
        )}
      </div>
    </div>
  )
}

export function LexiconInline({ target, resolveTarget, cacheHintId, label, compact = false, variant = 'default', openSignal }: LexiconInlineProps) {
  const [open, setOpen] = useState(false)
  const [initialSeg, setInitialSeg] = useState<'all' | number>('all')
  const [resolved, setResolved] = useState<LexiconTarget | null>(target ?? null)
  const [resolving, setResolving] = useState(false)
  const [resolveErr, setResolveErr] = useState(false)
  const [cached, setCached] = useState(() => (target ? hasCachedLexicon(target) || hasCachedByIdPrefix(target.id) : cacheHintId ? hasCachedByIdPrefix(cacheHintId) : false))
  const resolveRef = useRef(resolveTarget)
  resolveRef.current = resolveTarget
  const effectiveTarget = target ?? resolved
  const sentences = useMemo(() => (effectiveTarget ? splitArabicSentences(effectiveTarget.ar) : []), [effectiveTarget])

  useEffect(() => {
    setOpen(false)
    setInitialSeg('all')
    setResolved(target ?? null)
    setResolving(false)
    setResolveErr(false)
    setCached(target ? hasCachedLexicon(target) || hasCachedByIdPrefix(target.id) : cacheHintId ? hasCachedByIdPrefix(cacheHintId) : false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.id, target?.ar, cacheHintId])

  const loadTarget = useCallback(async () => {
    if (!resolveRef.current) {
      setResolveErr(true)
      return
    }
    setResolving(true)
    setResolveErr(false)
    try {
      const next = await resolveRef.current()
      if (next) setResolved(next)
      else setResolveErr(true)
    } catch {
      setResolveErr(true)
    } finally {
      setResolving(false)
    }
  }, [])

  const openAndResolve = useCallback(
    (seg: 'all' | number = 'all') => {
      setInitialSeg(seg)
      setOpen(true)
      if (!effectiveTarget && !resolving) void loadTarget()
    },
    [effectiveTarget, resolving, loadTarget],
  )

  useEffect(() => {
    if (openSignal && openSignal > 0) openAndResolve('all')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSignal])

  const wrapRef = useRef<HTMLDivElement>(null)
  const anchorId = effectiveTarget?.id ?? cacheHintId

  const closeInlineAndAnchor = () => {
    setOpen(false)
    keepHostCardInView(wrapRef.current)
  }

  const buttonLabel =
    label ??
    (effectiveTarget && !effectiveTarget.fa ? 'ترجمه و شرح عمیق از دایرهٔ لغات عربی' : 'بازترجمه و شرح عمیق از دایرهٔ لغات')

  return (
    <div
      ref={wrapRef}
      data-lex-anchor={anchorId}
      className={`lex-wrap ${compact ? 'compact' : ''} ${variant === 'on-dark' ? 'on-dark' : ''} ${open ? 'open' : ''}`}
    >
      <div className="lex-bar">
        <button
          type="button"
          className={`lex-trigger ${open ? 'on' : ''}`}
          aria-expanded={open}
          onClick={() => (open && initialSeg === 'all' ? closeInlineAndAnchor() : openAndResolve('all'))}
        >
          {Icon.lexicon}
          <span>{buttonLabel}</span>
          {open ? (
            <em className="lex-badge">بستن</em>
          ) : cached ? (
            <em className="lex-badge ready">آماده</em>
          ) : null}
        </button>

        {effectiveTarget && (
          <QuickSentencePills target={effectiveTarget} sentences={sentences} activeSeg={initialSeg} isOpen={open} onPick={(seg) => openAndResolve(seg)} />
        )}
      </div>

      {!open && effectiveTarget && (
        <SemanticTrapBar
          ar={effectiveTarget.ar}
          targetPath={effectiveTarget.path}
          targetLabel={effectiveTarget.title}
          anchorSelector={anchorId ? `[data-lex-anchor="${anchorId}"]` : undefined}
          onOpenFullLexicon={() => openAndResolve('all')}
        />
      )}

      {open &&
        (effectiveTarget ? (
          <LexiconPanel
            key={`${effectiveTarget.id}:${effectiveTarget.ar.length}`}
            target={effectiveTarget}
            initialSeg={initialSeg}
            onClose={closeInlineAndAnchor}
            onCached={() => setCached(true)}
          />
        ) : (
          <section className="lex-panel" aria-label="بازترجمه و شرح عمیق از دایرهٔ لغات">
            <header className="lex-head">
              <div className="lex-head-title">
                <b>کارگاه بازترجمه و کالبدشکافی معنا از دایرهٔ لغات عربی</b>
                <small>بازخوانی مستقل از ترجمه‌های مرسوم</small>
              </div>
              <div className="lex-head-actions">
                <button type="button" className="lex-act icon" onClick={() => setOpen(false)} aria-label="بستن شرح لغوی" title="بستن">
                  {Icon.close}
                </button>
              </div>
            </header>
            <div className="lex-body" aria-live="polite">
              {resolving ? (
                <div className="lex-loading">
                  <span className="lex-pulse" aria-hidden />
                  <span>در حال دریافت متن اصلی عربی برای بررسی دایرهٔ لغات…</span>
                </div>
              ) : (
                resolveErr && (
                  <div className="lex-error" role="alert">
                    <p>متن اصلی عربی در دسترس نیست؛ لطفاً اتصال را بررسی کن و دوباره امتحان کن.</p>
                    <button type="button" className="btn btn-gold" onClick={() => void loadTarget()}>
                      تلاش دوباره
                    </button>
                  </div>
                )
              )}
            </div>
          </section>
        ))}
    </div>
  )
}
