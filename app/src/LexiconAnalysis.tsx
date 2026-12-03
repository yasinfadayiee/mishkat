import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { askAbout, CHAT_ERROR_TEXT, ChatError, type ChatErrorCode } from './chat'
import {
  analyzeLexicon,
  formatLexiconPlain,
  getCachedLexicon,
  hasCachedByIdPrefix,
  hasCachedLexicon,
  parseLexicon,
  saveCachedLexicon,
  splitArabicSentences,
  type LexiconTarget,
} from './lexicon'
import { copyText, toast } from './share'
import { fa, useStore } from './store'
import { Icon } from './ui'

interface LexiconInlineProps {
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

function segmentTarget(base: LexiconTarget, sentences: string[], seg: 'all' | number): LexiconTarget {
  if (seg === 'all' || !sentences[seg]) return base
  return {
    ...base,
    id: `${base.id}:seg:${seg}`,
    title: `${base.title} (جملهٔ ${fa(seg + 1)})`,
    ar: sentences[seg],
    fullAr: base.ar,
    fa: undefined,
  }
}

function LexiconPanel({ target, onClose, onCached }: { target: LexiconTarget; onClose: () => void; onCached: () => void }) {
  const { p, setNote } = useStore()
  const sentences = useMemo(() => splitArabicSentences(target.ar), [target.ar])
  const [seg, setSeg] = useState<'all' | number>('all')
  const [raw, setRaw] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ChatErrorCode | null>(null)
  const [segVer, setSegVer] = useState(0)
  const abortRef = useRef<AbortController | null>(null)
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
    const hit = getCachedLexicon(activeTarget)
    if (hit) {
      stop()
      setRaw(hit.raw)
      setError(null)
    } else {
      void run(activeTarget, false)
    }
    return () => abortRef.current?.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTarget.id, activeTarget.ar])

  const parsed = useMemo(() => parseLexicon(raw), [raw])
  const hasContent = !!(parsed.retranslation || parsed.words.length || parsed.critique || parsed.misreads.length || parsed.explanation)
  const canSaveToNotes = /^(q|b):/.test(target.id) && !!parsed.retranslation

  const saveToNotes = () => {
    if (!parsed.retranslation) return
    const entry = `بازترجمهٔ لغوی${typeof seg === 'number' ? ` (جملهٔ ${fa(seg + 1)})` : ''}: ${parsed.retranslation}`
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

  return (
    <section className="lex-panel" aria-label={`واکاوی لغوی: ${activeTarget.title}`}>
      <header className="lex-head">
        <div className="lex-head-title">
          <b>واکاوی لغوی و بازترجمهٔ عمیق</b>
          <small>بر پایهٔ ریشه و دایرهٔ لغات کهن عربی</small>
        </div>
        <div className="lex-head-actions">
          {busy ? (
            <button type="button" className="lex-act" onClick={stop}>
              توقف
            </button>
          ) : (
            hasContent && (
              <>
                <button
                  type="button"
                  className="lex-act"
                  onClick={() => copyText(formatLexiconPlain(activeTarget, parsed), 'واکاوی لغوی رونوشت شد')}
                  aria-label="رونوشت واکاوی لغوی"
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
                  aria-label="بازخوانی و واکاوی دوباره"
                  title="واکاوی دوباره"
                >
                  {Icon.refresh}
                  <span>تازه‌سازی</span>
                </button>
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
                      path: activeTarget.path,
                    })
                  }
                  aria-label="پرسش دربارهٔ این واکاوی از هم‌صحبت"
                  title="پرسش در هم‌صحبت"
                >
                  {Icon.chat}
                  <span>گفت‌وگو</span>
                </button>
              </>
            )
          )}
          <button
            type="button"
            className="lex-act icon"
            onClick={() => {
              stop()
              onClose()
            }}
            aria-label="بستن واکاوی لغوی"
            title="بستن"
          >
            {Icon.close}
          </button>
        </div>
      </header>

      {sentences.length >= 2 && (
        <div className="lex-seg-wrap" data-v={segVer}>
          <div className="lex-seg-bar" role="tablist" aria-label="انتخاب جمله برای واکاوی">
            <small>محدودهٔ واکاوی:</small>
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
                  {segReady && <i className="lex-seg-dot" aria-label="ذخیره‌شده" />}
                </button>
              )
            })}
          </div>
          {typeof seg === 'number' && sentences[seg] && (
            <p className="lex-sub-ar arabic" lang="ar" dir="rtl">
              {sentences[seg]}
            </p>
          )}
        </div>
      )}

      <div className="lex-body" aria-live="polite">
        {busy && !raw && (
          <div className="lex-loading">
            <span className="lex-pulse" aria-hidden />
            <span>در حال بررسی ریشهٔ واژگان، صرف‌ونحو و بازترجمهٔ عمیق متن عربی…</span>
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

        {parsed.retranslation && (
          <div className="lex-card lex-retrans">
            {activeTarget.fa ? (
              <div className="lex-compare">
                <div className="lex-cmp-old">
                  <small>ترجمهٔ رایجِ صفحه</small>
                  <p>{activeTarget.fa}</p>
                </div>
                <div className="lex-cmp-new">
                  <small>بازترجمهٔ دقیق بر پایهٔ دایرهٔ لغات</small>
                  {parsed.retranslation.split(/\n+/).map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <h4 className="lex-h">بازترجمهٔ دقیق و لغت‌محور</h4>
                {parsed.retranslation.split(/\n+/).map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </>
            )}
          </div>
        )}

        {parsed.words.length > 0 && (
          <div className="lex-card lex-words-card">
            <h4 className="lex-h">دایرهٔ لغات و ریشه‌شناسی واژگان ({fa(parsed.words.length)} واژه)</h4>
            <div className="lex-words-grid">
              {parsed.words.map((w, i) => (
                <article key={`${w.word}-${i}`} className="lex-word-card">
                  <header className="lex-word-top">
                    <b className="lex-word-ar" lang="ar">
                      {w.word}
                    </b>
                    {w.root && <span className="lex-root">{w.root}</span>}
                  </header>
                  {w.lexical && (
                    <p className="lex-word-def">
                      <small>معنای اصیل در لغت:</small> {w.lexical}
                    </p>
                  )}
                  {w.inContext && (
                    <p className="lex-word-ctx">
                      <small>در بافت این جمله:</small> {w.inContext}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </div>
        )}

        {parsed.critique && (
          <div className="lex-card lex-critique">
            <h4 className="lex-h">{activeTarget.fa ? 'سنجش ترجمهٔ رایج با متن عربی' : 'ظرافت‌های لغوی و دام‌های ترجمه'}</h4>
            {parsed.critique.split(/\n+/).map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        )}

        {parsed.misreads.length > 0 && (
          <div className="lex-card lex-misreads">
            <h4 className="lex-h">پیشگیری از برداشت نادرست</h4>
            <div className="lex-mr-list">
              {parsed.misreads.map((m, i) => (
                <div key={i} className="lex-mr-pair">
                  <div className="lex-mr-wrong">
                    <i aria-hidden>✕</i>
                    <div>
                      <small>برداشت نادرست یا سطحی</small>
                      <p>{m.wrong}</p>
                    </div>
                  </div>
                  <div className="lex-mr-right">
                    <i aria-hidden>✓</i>
                    <div>
                      <small>فهم دقیق بر پایهٔ واژگان متن</small>
                      <p>{m.right}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {parsed.explanation && (
          <div className="lex-card lex-deep">
            <h4 className="lex-h">شرح عمیق بر پایهٔ واژگان و ساختار نحوی</h4>
            {parsed.explanation.split(/\n+/).map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        )}

        {busy && raw && <p className="lex-streaming">در حال تکمیل واکاوی…</p>}

        {!busy && hasContent && (
          <p className="lex-foot">
            واکاوی لغوی و بازترجمه با تکیه بر ریشهٔ واژگان عربی و به کمک هوش مصنوعی تولید شده است؛ همواره با متن اصلی و لغت‌نامه‌های معتبر بسنج.
          </p>
        )}
      </div>
    </section>
  )
}

export function LexiconInline({ target, resolveTarget, cacheHintId, label, compact = false, variant = 'default', openSignal }: LexiconInlineProps) {
  const [open, setOpen] = useState(false)
  const [resolved, setResolved] = useState<LexiconTarget | null>(target ?? null)
  const [resolving, setResolving] = useState(false)
  const [resolveErr, setResolveErr] = useState(false)
  const [cached, setCached] = useState(() => (target ? hasCachedLexicon(target) : cacheHintId ? hasCachedByIdPrefix(cacheHintId) : false))
  const resolveRef = useRef(resolveTarget)
  resolveRef.current = resolveTarget
  const effectiveTarget = target ?? resolved

  useEffect(() => {
    setOpen(false)
    setResolved(target ?? null)
    setResolving(false)
    setResolveErr(false)
    setCached(target ? hasCachedLexicon(target) : cacheHintId ? hasCachedByIdPrefix(cacheHintId) : false)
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

  const openAndResolve = useCallback(() => {
    setOpen(true)
    if (!effectiveTarget && !resolving) void loadTarget()
  }, [effectiveTarget, resolving, loadTarget])

  useEffect(() => {
    if (openSignal && openSignal > 0) openAndResolve()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSignal])

  const buttonLabel = label ?? (effectiveTarget && !effectiveTarget.fa ? 'ترجمه و واکاوی لغوی از ریشهٔ واژگان' : 'واکاوی لغوی و بازترجمهٔ عمیق')

  return (
    <div className={`lex-wrap ${compact ? 'compact' : ''} ${variant === 'on-dark' ? 'on-dark' : ''} ${open ? 'open' : ''}`}>
      <div className="lex-bar">
        <button
          type="button"
          className={`lex-trigger ${open ? 'on' : ''}`}
          aria-expanded={open}
          onClick={() => (open ? setOpen(false) : openAndResolve())}
        >
          {Icon.lexicon}
          <span>{buttonLabel}</span>
          {open ? (
            <em className="lex-badge">بستن</em>
          ) : cached ? (
            <em className="lex-badge ready">آماده</em>
          ) : null}
        </button>
      </div>

      {open &&
        (effectiveTarget ? (
          <LexiconPanel key={`${effectiveTarget.id}:${effectiveTarget.ar.length}`} target={effectiveTarget} onClose={() => setOpen(false)} onCached={() => setCached(true)} />
        ) : (
          <section className="lex-panel" aria-label="واکاوی لغوی و بازترجمهٔ عمیق">
            <header className="lex-head">
              <div className="lex-head-title">
                <b>واکاوی لغوی و بازترجمهٔ عمیق</b>
                <small>بر پایهٔ ریشه و دایرهٔ لغات کهن عربی</small>
              </div>
              <div className="lex-head-actions">
                <button type="button" className="lex-act icon" onClick={() => setOpen(false)} aria-label="بستن واکاوی لغوی" title="بستن">
                  {Icon.close}
                </button>
              </div>
            </header>
            <div className="lex-body" aria-live="polite">
              {resolving ? (
                <div className="lex-loading">
                  <span className="lex-pulse" aria-hidden />
                  <span>در حال دریافت متن اصلی عربی برای واکاوی لغوی…</span>
                </div>
              ) : (
                resolveErr && (
                  <div className="lex-error" role="alert">
                    <p>متن اصلی عربی در دسترس نیست؛ لطفاً اتصال اینترنت را بررسی کن و دوباره امتحان کن.</p>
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
