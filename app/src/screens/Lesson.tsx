import { m } from 'framer-motion'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AmbientBackdrop, lessonArtOf, OrnamentDivider, TazhibCorner } from '../BrandLogo'
import { askAbout } from '../chat'
import { chapterOf, lessonById } from '../data/lessons'
import type { Lesson, Word } from '../data/types'
import { fa, useStore } from '../store'
import { LightDust, Ornament } from '../fx'
import { LexiconInline, TranslationBox } from '../LexiconAnalysis'
import { useDisplay } from '../prefs'
import { safeExternalUrl } from '../pwa'
import { applyRestoredScroll, consumeMatchingSpot, getViewState, saveViewState, setScrollTopInstant } from '../reading-spot'
import { go, href } from '../router'
import { ArabicText, Icon, Recitation, useDialog } from '../ui'

const CARTOUCHE = 'M50,0 C58,5 70,7 84,7 C93,7 100,13 100,22 L100,78 C100,87 93,93 84,93 C70,93 58,95 50,100 C42,95 30,93 16,93 C7,93 0,87 0,78 L0,22 C0,13 7,7 16,7 C30,7 42,5 50,0 Z'
const kindLabel = { quran: 'قرآن کریم', nahj: 'نهج‌البلاغه', hadith: 'حدیث' }

// برای پیدا کردن واژه‌های هر تکه، حرکات و شکل‌های مختلف الف و یاء یکسان گرفته می‌شود
const bare = (t: string) =>
  t
    .replace(/[ً-ٰٟۖ-ۭـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ىی]/g, 'ي')
    .replace(/[،؛.:!؟«»()﴿﴾]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/* ستارهٔ هشت‌پر با شماره، برای هر تکهٔ شرح */
function Medallion({ n }: { n: number }) {
  return (
    <div className="medallion" aria-hidden>
      <svg viewBox="0 0 40 40">
        <rect x="8" y="8" width="24" height="24" rx="2" />
        <rect x="8" y="8" width="24" height="24" rx="2" transform="rotate(45 20 20)" />
      </svg>
      <span>{fa(n)}</span>
    </div>
  )
}

function Section({ id, icon, kicker, title, children }: { id: string; icon: keyof typeof Icon; kicker: string; title: string; children: ReactNode }) {
  return (
    <section className="study-section" id={`s-${id}`} data-sec={id}>
      <header className="sec-head">
        <span className="sec-icon">{Icon[icon]}</span>
        <div>
          <div className="sec-kicker">{kicker}</div>
          <h2>{title}</h2>
        </div>
      </header>
      {children}
    </section>
  )
}

export default function LessonScreen({ id, onClose }: { id: string; onClose: () => void }) {
  const lesson = lessonById(id)
  useEffect(() => {
    if (!lesson) go('/library/lessons', true)
  }, [lesson])
  return lesson ? <LessonPlayer key={id} lesson={lesson} onClose={onClose} /> : null
}

export function LessonPlayer({ lesson, onClose }: { lesson: Lesson; onClose: () => void }) {
  const { completeLesson, adoptHabit, addJournal, toggleSaved, p } = useStore()
  const cartGoldId = useId()
  const isSaved = p.saved.includes(lesson.id)
  const scroller = useRef<HTMLDivElement>(null)
  const [progress, setProgress] = useState(0)
  const [active, setActive] = useState('intro')
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)
  const [done, setDone] = useState(false)
  // اندازهٔ متن درس‌نامه همان تنظیم «نمایش» خوانشگر است
  const [display, setDisplay] = useDisplay()
  const scale = display.fa
  const setScale = (f: (x: number) => number) => setDisplay({ fa: f(display.fa), ar: f(display.ar) })
  const s = lesson.source
  const sh = lesson.sharh
  const adopted = (p.habits ?? []).some((h) => h.lessonId === lesson.id)
  const chapter = chapterOf(lesson.id)
  const heroArt = lessonArtOf(lesson.id)

  const toc = useMemo(
    () =>
      [
        ['intro', 'آغاز'],
        ['text', 'متن'],
        ['sharh', sh ? 'شرح جمله‌به‌جمله' : 'واژه‌ها'],
        ...(sh?.misread.length ? [['misread', 'برداشت نادرست']] : []),
        ['lessons', 'درس‌ها'],
        ...(lesson.mirror ? [['life', 'آینهٔ زندگی']] : []),
        ...(lesson.parallels.length ? [['parallels', 'هم‌صدا']] : []),
        ['act', 'عمل'],
      ] as [string, string][],
    [lesson, sh],
  )

  const lessonPath = href.lesson(lesson.id)

  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const spot = consumeMatchingSpot(lessonPath)
    if (spot) {
      applyRestoredScroll(el, spot)
      return
    }
    const mem = getViewState(lessonPath)
    if (mem && mem.scrollTop > 40) {
      setScrollTopInstant(el, mem.scrollTop)
    }
  }, [lessonPath])

  // نوار پیشرفت مطالعه و بخش فعال فهرست + ذخیرهٔ جایگاه اسکرول درس
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    let raf = 0
    const onScroll = () => {
      if (!raf) {
        raf = requestAnimationFrame(() => {
          raf = 0
          saveViewState(lessonPath, { scrollTop: el.scrollTop })
        })
      }
      const max = el.scrollHeight - el.clientHeight
      setProgress(max > 0 ? el.scrollTop / max : 0)
      const secs = [...el.querySelectorAll<HTMLElement>('[data-sec]')]
      const top = el.getBoundingClientRect().top + 150
      let cur = secs[0]?.dataset.sec ?? 'intro'
      for (const x of secs) if (x.getBoundingClientRect().top <= top) cur = x.dataset.sec!
      setActive(cur)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [lessonPath])

  const box = useRef<HTMLDivElement>(null)
  useDialog(box, true, onClose)

  // زبانهٔ فعال فهرست همیشه در دید بماند
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>('.study-toc')
    const chip = bar?.querySelector<HTMLElement>(`[data-to="${active}"]`)
    if (bar && chip) bar.scrollTo({ left: chip.offsetLeft - bar.clientWidth / 2 + chip.clientWidth / 2, behavior: 'smooth' })
  }, [active])

  const jump = (id: string) => {
    const el = scroller.current
    const target = el?.querySelector<HTMLElement>(`#s-${id}`)
    if (el && target) el.scrollTo({ top: el.scrollTop + target.getBoundingClientRect().top - el.getBoundingClientRect().top - 64, behavior: 'smooth' })
  }

  const wordsIn = (ar: string): Word[] => lesson.words.filter((w) => bare(ar).includes(bare(w.ar)))

  const finish = () => {
    if (note.trim() && !saved) addJournal(lesson.id, note.trim())
    completeLesson(lesson.id)
    setDone(true)
  }

  return (
    <m.div
      ref={box}
      className="study lesson-study"
      role="dialog"
      aria-modal="true"
      aria-label={lesson.title}
      data-dialog
      tabIndex={-1}
      style={{ ['--ts' as string]: scale, ['--fa' as string]: scale, ['--ar' as string]: display.ar, ['--lh' as string]: display.lh }}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 16 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
    >
      <AmbientBackdrop src={heroArt} className="reader-ambient" />
      <div className="study-progress">
        <b style={{ transform: `scaleX(${progress})` }} />
      </div>
      <div className="study-bar">
        <button className="icon-btn" onClick={onClose} aria-label="بستن">
          {Icon.close}
        </button>
        <div className={`study-bar-title ${progress > 0.05 ? 'on' : ''}`}>{lesson.title}</div>
        <button className={`icon-btn ${isSaved ? 'saved' : ''}`} onClick={() => toggleSaved(lesson.id)} aria-label={isSaved ? 'برداشتن نشان' : 'نشان کردن درس'}>
          {isSaved ? Icon.bookmarked : Icon.bookmark}
        </button>
        <div className="text-size" role="group" aria-label="اندازهٔ متن">
          <button onClick={() => setScale((x) => Math.max(0.9, +(x - 0.1).toFixed(1)))} aria-label="متن کوچک‌تر">
            آ<sub>−</sub>
          </button>
          <button onClick={() => setScale((x) => Math.min(1.4, +(x + 0.1).toFixed(1)))} aria-label="متن بزرگ‌تر">
            آ<sup>+</sup>
          </button>
        </div>
      </div>

      <div className="study-scroll" ref={scroller}>
        <header className="study-hero">
          <div className="study-hero-art" style={{ backgroundImage: `url(${heroArt})` }} />
          <LightDust density={18} />
          <div className="study-hero-fade" />
          <div className="study-hero-text">
            <div className="study-kicker">
              {chapter ? `${chapter.title} · درس ${fa(chapter.lessons.indexOf(lesson.id) + 1)} از ${fa(chapter.lessons.length)}` : lesson.topic}
            </div>
            <h1>{lesson.title}</h1>
            <p>{lesson.subtitle}</p>
            <div className="study-meta">
              <span>{kindLabel[s.kind]}</span>
              <span>{s.ref}</span>
              <span>{fa(lesson.minutes + (sh ? sh.parts.length * 2 : 0))} دقیقه مطالعه</span>
            </div>
          </div>
        </header>

        <nav className="study-toc" aria-label="فهرست بخش‌های درس">
          {toc.map(([id, label]) => (
            <button key={id} data-to={id} className={active === id ? 'on' : ''} onClick={() => jump(id)}>
              {label}
            </button>
          ))}
        </nav>

        <div className="study-body">
          <Section id="intro" icon="story" kicker="پیش از خواندن" title={lesson.hook.title}>
            <p className="prose lead">{lesson.hook.body}</p>
          </Section>

          <Section id="text" icon="quote" kicker="متن اصلی" title={s.speaker ? `سخن ${s.speaker}` : 'کلام خداوند'}>
            <div className="cartouche">
              <div className="cartouche-glass" aria-hidden="true" />
              <TazhibCorner className="tc-tr" />
              <TazhibCorner className="tc-tl" />
              <TazhibCorner className="tc-br" />
              <TazhibCorner className="tc-bl" />
              <svg className="cartouche-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <linearGradient id={cartGoldId} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#fff0c2" />
                    <stop offset="0.4" stopColor="#e6c27d" />
                    <stop offset="0.75" stopColor="#a8772f" />
                    <stop offset="1" stopColor="#f3d999" />
                  </linearGradient>
                </defs>
                <path d={CARTOUCHE} fill="none" stroke={`url(#${cartGoldId})`} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
                <path d={CARTOUCHE} fill="none" stroke="rgba(209,170,72,.38)" strokeWidth="1" vectorEffect="non-scaling-stroke" transform="translate(2.5 3.5) scale(.95 .93)" />
              </svg>
              <div className="cartouche-content">
                <Ornament width={120} />
                <div className="speaker">{s.speaker ? `${s.speaker} فرمود:` : 'خداوند می‌فرماید:'}</div>
                <div className={`${s.kind === 'quran' ? 'quran' : 'arabic'} verse-text`} lang="ar" dir="rtl">
                  {s.kind === 'quran' ? `﴿ ${s.arabic} ﴾` : s.arabic}
                </div>
                <OrnamentDivider className="cartouche-divider" />
                <p className="translation">{s.translation}</p>
                <div className="source-line">
                  <span>{s.ref}</span>
                  {s.grading && (
                    <span className={`source-grade ${/صحیح|حسن|موثق/.test(s.grading.value) ? 'ok' : 'warn'}`} title={`درجهٔ سند به نظر ${s.grading.by}`}>
                      سند: {s.grading.value}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="text-actions">
              {s.ayah && <Recitation {...s.ayah} />}
              <button
                type="button"
                className="btn btn-gold"
                onClick={() =>
                  askAbout({
                    title: `درس‌نامه: ${lesson.title}`,
                    ar: s.arabic,
                    fa: s.translation,
                    plain: sh?.essence,
                    words: lesson.words.map((w) => [w.ar, w.fa]),
                    source: `${s.ref}؛ ترجمه: ${s.translator}`,
                    url: s.verifyUrl,
                    path: lessonPath,
                    anchorSelector: '#s-text',
                  })
                }
              >
                {Icon.chat} پرسش از هم‌صحبت دربارهٔ این درس
              </button>
              {safeExternalUrl(s.verifyUrl) && (
                <a className="btn btn-ghost" href={safeExternalUrl(s.verifyUrl)} target="_blank" rel="noopener noreferrer">
                  {Icon.shield} تطبیق با منبع
                </a>
              )}
            </div>
            <p className="muted tiny center">ترجمه: {s.translator}</p>
            <LexiconInline
              target={{
                id: `l:${lesson.id}:main`,
                title: `${lesson.title} (${s.ref})`,
                ar: s.arabic,
                fa: s.translation,
                kind: s.kind,
                source: `${s.ref}؛ ترجمه: ${s.translator}`,
                words: lesson.words.map((w) => [w.ar, w.fa]),
                path: lessonPath,
              }}
            />
            {sh && (
              <blockquote className="essence">
                <span>پیام اصلی</span>
                {sh.essence}
              </blockquote>
            )}
          </Section>

          {sh ? (
            <Section id="sharh" icon="teacher" kicker="معلم کنار توست" title="شرح جمله‌به‌جمله">
              <p className="prose muted-prose">متن را تکه‌تکه با هم می‌خوانیم. برای هر تکه اول می‌بینی دقیقاً چه می‌گوید، بعد لایهٔ عمیق‌ترش، و در آخر جایش در زندگی امروز تو.</p>
              <div className="sharh">
                {sh.parts.map((part, k) => {
                  const ws = wordsIn(part.ar)
                  return (
                    <article key={k} className="sharh-part">
                      <Medallion n={k + 1} />
                      <div className="sp-card">
                        <ArabicText kind={s.kind} text={part.ar} className="sp-ar" />
                        <TranslationBox
                          compact
                          text={part.fa}
                          textClassName="sp-fa"
                          target={{
                            id: `l:${lesson.id}:p:${k}`,
                            title: `${lesson.title} — بخش ${fa(k + 1)}`,
                            ar: part.ar,
                            fullAr: s.arabic,
                            fa: part.fa,
                            fullFa: s.translation,
                            kind: s.kind,
                            source: s.ref,
                            words: ws.map((w) => [w.ar, w.fa]),
                            path: lessonPath,
                          }}
                        />
                        {ws.length > 0 && (
                          <div className="sp-words">
                            {ws.map((w, j) => (
                              <span key={j}>
                                <b lang="ar">{w.ar}</b>
                                {w.fa}
                              </span>
                            ))}
                          </div>
                        )}
                        <h3 className="sp-h">یعنی چه؟</h3>
                        <p className="prose">{part.plain}</p>
                        <div className="sp-deep">
                          <h3 className="sp-h">
                            {Icon.spark} ژرف‌تر
                          </h3>
                          <p className="prose">{part.deep}</p>
                        </div>
                        <div className="sp-life">
                          {Icon.life}
                          <p>{part.life}</p>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            </Section>
          ) : (
            <Section id="sharh" icon="words" kicker="کلمه به کلمه" title="واژه‌های کلیدی">
              <div className="words">
                {lesson.words.map((w, k) => (
                  <div key={k} className="word">
                    <span className="ar">{w.ar}</span>
                    <span className="fa">{w.fa}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {sh && sh.misread.length > 0 && (
            <Section id="misread" icon="shield" kicker="مراقب باش" title="برداشت‌های نادرست">
              {sh.misread.map((m, k) => (
                <div key={k} className="misread">
                  <div className="mr-wrong">
                    <i>✕</i>
                    <p>
                      <b>برداشت نادرست</b>
                      {m.wrong}
                    </p>
                  </div>
                  <div className="mr-right">
                    <i>✓</i>
                    <p>
                      <b>آنچه متن می‌گوید</b>
                      {m.right}
                    </p>
                  </div>
                </div>
              ))}
            </Section>
          )}

          <Section id="lessons" icon="target" kicker="از این سخن چه بیاموزیم" title="سه درس برای زندگی">
            {lesson.teacher.map((t, k) => (
              <div key={k} className="card point">
                <div className="num">{fa(k + 1)}</div>
                <div>
                  <h4>{t.title}</h4>
                  <p>{t.body}</p>
                </div>
              </div>
            ))}
          </Section>

          {lesson.mirror && (
            <Section id="life" icon="life" kicker="خودت را در این سخن ببین" title="در آینهٔ زندگی تو">
              <p className="prose lead-sm">{lesson.mirror.intro}</p>
              <ul className="mirror-moments">
                {lesson.mirror.moments.map((m, k) => (
                  <li key={k}>{m}</li>
                ))}
              </ul>
              <div className="mirror-box">
                <h3 className="sp-h">از خودت بپرس</h3>
                {lesson.mirror.signs.map((q, k) => (
                  <p key={k} className="mirror-q">
                    {q}
                  </p>
                ))}
              </div>
              <div className="mirror-box turn">
                <h3 className="sp-h">{Icon.target} دفعهٔ بعد</h3>
                <ol>
                  {lesson.mirror.turn.map((t, k) => (
                    <li key={k}>{t}</li>
                  ))}
                </ol>
              </div>
            </Section>
          )}

          {lesson.parallels.length > 0 && (
            <Section id="parallels" icon="link" kicker="این سخن تنها نیست" title="هم‌صدا با این کلام">
              {lesson.parallels.map((x, k) => (
                <div key={k} className="card parallel">
                  <div className="parallel-head">
                    <span className="parallel-school">{x.school === 'quran' ? 'قرآن کریم' : x.school === 'shia' ? 'منابع شیعه' : 'منابع اهل سنت'}</span>
                    <span aria-hidden="true">·</span>
                    <b>{x.label}</b>
                  </div>
                  <ArabicText kind={x.school === 'quran' ? 'quran' : 'shia'} text={x.arabic} />
                  <TranslationBox
                    compact
                    text={x.translation}
                    target={{
                      id: `l:${lesson.id}:par:${k}`,
                      title: `${x.label} (${x.ref})`,
                      ar: x.arabic,
                      fa: x.translation,
                      kind: x.school === 'quran' ? 'quran' : 'hadith',
                      source: x.ref,
                      path: lessonPath,
                    }}
                  />
                  <div className="source-line parallel-source">
                    <span>{x.ref}</span>
                    {x.grading && (
                      <span className={`source-grade ${/صحیح|حسن|موثق/.test(x.grading.value) ? 'ok' : 'warn'}`} title={`درجهٔ سند به نظر ${x.grading.by}`}>
                        سند: {x.grading.value}
                      </span>
                    )}
                    {safeExternalUrl(x.verifyUrl) && (
                      <a className="parallel-verify" href={safeExternalUrl(x.verifyUrl)} target="_blank" rel="noopener noreferrer">
                        تطبیق با منبع ↗
                      </a>
                    )}
                  </div>
                  {x.note && <div className="note">{x.note}</div>}
                </div>
              ))}
            </Section>
          )}

          <Section id="act" icon="pen" kicker="از دانستن تا شدن" title={lesson.practice.title}>
            <div className="card act-card">
              {lesson.practice.steps.map((t, k) => (
                <div key={k} className="practice-step">
                  <i>{fa(k + 1)}</i>
                  <span>{t}</span>
                </div>
              ))}
              <button className={`btn ${adopted ? 'btn-ghost' : 'btn-gold'}`} style={{ width: '100%', marginTop: 14 }} onClick={() => adoptHabit(lesson.id, lesson.practice.short)}>
                {adopted ? <>{Icon.check} در تمرین‌های روزانه‌ات است</> : 'این را تمرین روزانه‌ام می‌کنم'}
              </button>
            </div>
            <div className="reflect">
              <div className="sec-kicker">با خودت خلوت کن</div>
              <p className="reflect-q">{lesson.reflect}</p>
              <textarea className="journal-input" placeholder="چند خط برای خودت بنویس… فقط خودت می‌بینی." value={note} onChange={(e) => (setNote(e.target.value), setSaved(false))} />
              {note.trim() && (
                <button className="btn btn-ghost" disabled={saved} onClick={() => (addJournal(lesson.id, note.trim()), setSaved(true))}>
                  {saved ? <>{Icon.check} در دفترت ذخیره شد</> : 'ذخیره در دفتر من'}
                </button>
              )}
            </div>
          </Section>

          <div className="study-end">
            <Ornament width={160} />
            <button className={`btn ${done || p.completed[lesson.id] ? 'btn-ghost' : 'btn-gold'}`} onClick={finish}>
              {done || p.completed[lesson.id] ? <>{Icon.check} خوانده شد</> : 'علامت بزن: این درس را خواندم'}
            </button>
            <p className="muted tiny">پیش‌نویس شرح‌ها هنوز در انتظار تأیید کارشناس است؛ متن‌های عربی با منبع تطبیق داده شده‌اند.</p>
          </div>
        </div>
      </div>

    </m.div>
  )
}
