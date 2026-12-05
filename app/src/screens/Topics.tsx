import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { loadIndex, loadTopic, type BookMeta } from '../books'
import { LoadFail, Skeleton, useLoad } from '../load'
import { TOPICS } from '../data/topics'
import { ReaderShell } from '../reader'
import { applyRestoredScroll, consumeMatchingSpot, getViewState, saveViewState, setScrollTopInstant } from '../reading-spot'
import { surahName } from '../data/surah-fa'
import { go, href } from '../router'
import { fa } from '../store'
import { LexiconInline } from '../LexiconAnalysis'
import { resolveBookOrQuranTarget } from '../lexicon'
import { bgTopicsGarden, TazhibCorner } from '../BrandLogo'

type Row = { book: string; sec: number; ch: number; i: number; n: number; fa: string; sm: string }

export function TopicReader({ id, onClose }: { id: string; onClose: () => void }) {
  const topic = TOPICS.find((t) => t.id === id)
  useEffect(() => {
    if (!topic) go('/library/topics', true)
  }, [topic])
  if (!topic) return null
  return <TopicReaderBody id={id} topic={topic} onClose={onClose} />
}

function TopicReaderBody({ id, topic, onClose }: { id: string; topic: (typeof TOPICS)[number]; onClose: () => void }) {
  const topicPath = href.topic(id)
  const scroller = useRef<HTMLDivElement>(null)
  const [books, setBooks] = useState<BookMeta[]>([])
  const r = useLoad(() => loadTopic(id), [id])
  const [more, setMore] = useState<Record<string, boolean>>(() => (getViewState(topicPath)?.extra?.more as Record<string, boolean>) ?? {})
  useEffect(() => {
    loadIndex()
      .then((x) => setBooks(x.books))
      .catch(() => {})
  }, [])
  const rows: Row[] | null = useMemo(() => r.data?.rows.map(([book, sec, ch, i, n, f, sm]) => ({ book, sec, ch, i, n, fa: f, sm })) ?? null, [r.data])
  const total = (b: string) => r.data?.count[b] ?? 0

  const groups = useMemo(() => {
    const order = ['quran', 'Nahj-al-Balagha-Radi', 'ghurar', 'sahifa', 'tuhaf']
    const g = new Map<string, Row[]>()
    for (const r of rows ?? []) g.set(r.book, [...(g.get(r.book) ?? []), r])
    return [...g.entries()].sort((a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99) || b[1].length - a[1].length)
  }, [rows])
  const title = (b: string) => (b === 'quran' ? 'قرآن کریم' : (books.find((x) => x.id === b)?.title ?? b))
  const shelf = (b: string) => (b === 'quran' ? 'quran' : books.find((x) => x.id === b)?.shelf)

  useLayoutEffect(() => {
    const el = scroller.current
    if (!el || !rows) return
    const spot = consumeMatchingSpot(topicPath)
    if (spot) {
      applyRestoredScroll(el, spot)
      return
    }
    const mem = getViewState(topicPath)
    if (mem && mem.scrollTop > 40) setScrollTopInstant(el, mem.scrollTop)
  }, [rows, topicPath])

  useEffect(() => {
    const el = scroller.current
    if (!el || !rows) return
    let raf = 0
    const onScroll = () => {
      if (!raf) {
        raf = requestAnimationFrame(() => {
          raf = 0
          saveViewState(topicPath, { scrollTop: el.scrollTop, extra: { more } })
        })
      }
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [rows, topicPath, more])

  return (
    <ReaderShell title={`موضوع: ${topic.name}`} tone="topic" onClose={onClose} scrollRef={scroller}>
      <div className="reader-body">
        <header className="topic-head has-hero-photo" style={{ backgroundImage: `url(${bgTopicsGarden})` }}>
          <TazhibCorner className="tc-tr" />
          <TazhibCorner className="tc-bl" />
          <div className="eyebrow">{topic.group}</div>
          <h1>{topic.name}</h1>
          <p style={{ margin: 0, color: 'rgba(247,243,233,0.9)' }}>{topic.line}</p>
          {rows && (
            <div className="topic-map">
              {groups.map(([b]) => (
                <button key={b} data-shelf={shelf(b)} onClick={() => document.getElementById(`t-${b}`)?.scrollIntoView({ behavior: 'smooth' })}>
                  {title(b)} <em>{fa(total(b))}</em>
                </button>
              ))}
            </div>
          )}
        </header>
        {r.error ? <LoadFail error={r.error} retry={r.retry} what="این موضوع" /> : null}
        {!rows && !r.error && <Skeleton kind="list" rows={6} />}
        {rows && !rows.length && <p className="muted center">هنوز متن ترجمه‌شده‌ای دربارهٔ این موضوع پیدا نشد.</p>}
        {groups.map(([b, list]) => {
          const shown = more[b] ? list.slice(0, 60) : list.slice(0, 6)
          return (
            <section key={b} id={`t-${b}`} data-shelf={shelf(b)}>
              <h2 style={{ margin: '0 0 10px' }}>
                {title(b)} <small className="muted">{fa(total(b))} متن</small>
              </h2>
              {shown.map((r) => (
                <article key={`${r.sec}:${r.ch}:${r.i}`} className="topic-item">
                  <button
                    type="button"
                    className="topic-item-open"
                    onClick={() => go(b === 'quran' ? href.surah(r.sec, r.i) : href.chapter(b, r.sec, r.ch, r.i))}
                  >
                    {r.sm && <b style={{ color: 'var(--em)' }}>{r.sm}</b>}
                    <p style={{ margin: 0 }}>{r.fa.length > 260 ? `${r.fa.slice(0, 260)}…` : r.fa}</p>
                    <small style={{ color: 'var(--gold)', fontWeight: 800 }}>
                      {b === 'quran' ? `${surahName(r.sec)}، آیهٔ ${fa(r.n)}` : r.n ? `شمارهٔ ${fa(r.n)}` : 'در کتاب'} ←
                    </small>
                  </button>
                  <LexiconInline
                    compact
                    cacheHintId={b === 'quran' ? `q:${r.sec}:${r.i}` : `b:${b}:${r.i}`}
                    resolveTarget={async () => {
                      const resolved = await resolveBookOrQuranTarget({
                        book: b,
                        sec: r.sec,
                        ch: r.ch,
                        i: r.i,
                        title: b === 'quran' ? `${surahName(r.sec)}، آیهٔ ${fa(r.n)}` : `${title(b)}${r.n ? `، شمارهٔ ${fa(r.n)}` : ''}`,
                        fa: r.fa,
                        shelf: shelf(b),
                      })
                      return resolved ? { ...resolved, path: topicPath } : null
                    }}
                  />
                </article>
              ))}
              {list.length > 6 && !more[b] && (
                <button className="link-btn" onClick={() => setMore((x) => ({ ...x, [b]: true }))}>
                  {fa(Math.min(60, list.length) - 6)} متن دیگر ←
                </button>
              )}
            </section>
          )
        })}
      </div>
    </ReaderShell>
  )
}
