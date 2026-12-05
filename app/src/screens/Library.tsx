import { loadIndex, type BookMeta } from '../books'
import { CHAPTERS, lessonCard } from '../data/lesson-index'
import { Load, Skeleton, useLoad } from '../load'
import { go, href } from '../router'
import { fa, useStore } from '../store'
import { bgLibraryHall, bgNahjAlcove, BookCover3D, chapterArtOf, coverGhurar, coverNahj, coverQuran, lessonArtOf, TazhibCorner } from '../BrandLogo'
import { Icon } from '../ui'
import { TopicGrid } from './TopicGrid'

const COVER_SPINE: Record<string, string> = {
  quran: coverQuran,
  'Nahj-al-Balagha-Radi': coverNahj,
  ghurar: coverGhurar,
}

const TABS = [
  ['', 'کتاب‌ها'],
  ['topics', 'موضوع‌ها'],
  ['lessons', 'درس‌نامه‌ها'],
] as const

export const trLabel = (b: BookMeta) => (b.translated >= b.count ? 'ترجمهٔ کامل' : b.translated ? `${fa(b.translated)} از ${fa(b.count)} با ترجمه` : 'فقط متن عربی')

function BookTile({ b }: { b: BookMeta }) {
  const cover = COVER_SPINE[b.id]
  const pct = b.count > 0 ? Math.min(100, Math.round((b.translated / b.count) * 100)) : 0
  return (
    <button className="mk-lib-card" data-shelf={b.shelf} onClick={() => go(b.kind === 'quran' ? '/quran' : href.toc(b.id))}>
      <BookCover3D title={b.title} subtitle={`${fa(b.count)} متن`} shelf={b.shelf} cover={cover} size="md" />
      <span className="mk-lc-info">
        <b>{b.title}</b>
        <small>{b.author}</small>
        {b.desc && <p className="mk-lc-desc">{b.desc}</p>}
        <div className="mk-lc-prog">
          {b.translated > 0 ? (
            <>
              <span className="mk-lc-bar" aria-hidden>
                <i style={{ width: `${pct}%` }} />
              </span>
              <em>{trLabel(b)}</em>
            </>
          ) : (
            <em>{fa(b.count)} متن عربی با سند</em>
          )}
        </div>
      </span>
    </button>
  )
}

export function Library({ sub }: { sub?: string }) {
  const idx = useLoad(loadIndex, [])
  const { p } = useStore()
  const tab = sub === 'topics' || sub === 'lessons' ? sub : ''
  const books = idx.data?.books ?? []
  const translated = books.filter((b) => b.translated > 0)
  const full = books.filter((b) => b.translated >= b.count).length
  const arabicOnly = books.filter((b) => !b.translated)
  const saved = p.saved.map(lessonCard).filter((l) => !!l)

  return (
    <div>
      <header className="mk-section-hero navy-veil" style={{ backgroundImage: `url(${bgLibraryHall})` }}>
        <TazhibCorner className="tc-tr" />
        <TazhibCorner className="tc-bl" />
        <div className="eyebrow">کتابخانهٔ مِشکات</div>
        <h1 className="h1" style={{ marginTop: 6 }}>
          {idx.data ? `گنجینهٔ ${fa(books.length)} کتاب مرجع` : 'کتابخانه'}
        </h1>
        <p>متن عربی همهٔ کتاب‌ها بدون هیچ تغییری از منابع معتبر آمده است و ترجمهٔ فارسی و شرح روشن کتاب‌به‌کتاب افزوده می‌شود.</p>
        {idx.data && (
          <div className="mk-stat-pills">
            <span>{fa(books.length)} کتاب کامل</span>
            <span>{fa(full)} کتاب با ترجمهٔ کامل فارسی</span>
            <span>۳۰+ موضوع قرآنی و روایی</span>
          </div>
        )}
      </header>

      <div className="mk-toolbar-row">
        <button className="mk-search-field" style={{ textAlign: 'right' }} onClick={() => go('/search')}>
          {Icon.search}
          <span style={{ flex: 1, color: 'var(--muted)' }}>جست‌وجو در متن همهٔ کتاب‌های کتابخانه…</span>
          <kbd style={{ padding: '2px 8px', borderRadius: 7, background: 'var(--gold-soft)', fontSize: 12 }}>/</kbd>
        </button>

        <div className="seg-tabs" role="tablist" aria-label="بخش‌های کتابخانه">
          {TABS.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => go(id ? `/library/${id}` : '/library', true)}>
              {label}
            </button>
          ))}
          <button type="button" role="tab" aria-selected={false} onClick={() => go(href.prism())}>
            منشور واژگان
          </button>
        </div>
      </div>

      {tab === '' && (
        <Load r={idx} what="کتابخانه" skel={<Skeleton kind="list" rows={6} />}>
          {() => (
            <>
              <div className="mk-sec-head">
                <div>
                  <h2>کتاب‌های با ترجمهٔ فارسی</h2>
                  <p>{fa(translated.length)} کتابِ آماده برای مطالعه همراه با ترجمه</p>
                </div>
              </div>
              <div className="mk-lib-grid">
                {translated.map((b) => (
                  <BookTile key={b.id} b={b} />
                ))}
              </div>

              <details className="mk-arabic-vault">
                <summary style={{ backgroundImage: `url(${bgNahjAlcove})` }}>
                  <span>
                    <b>گنجینهٔ متون اصلی عربی ({fa(arabicOnly.length)} کتاب)</b>
                    <small>متن کامل عربی با سند؛ ترجمهٔ فارسی در حال آماده‌سازی است</small>
                  </span>
                  {Icon.next}
                </summary>
                <div className="mk-vault-inner">
                  {(idx.data?.shelves ?? []).map((s) => {
                    const list = arabicOnly.filter((b) => b.shelf === s.id)
                    if (!list.length) return null
                    return (
                      <div key={s.id}>
                        <h3 className="mk-subshelf-h">{s.title}</h3>
                        <div className="mk-lib-grid">
                          {list.map((b) => (
                            <BookTile key={b.id} b={b} />
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </details>
            </>
          )}
        </Load>
      )}

      {tab === 'topics' && <TopicGrid open={(id) => go(href.topic(id))} />}

      {tab === 'lessons' && (
        <>
          {saved.length > 0 && (
            <section style={{ marginBottom: 24 }}>
              <div className="mk-sec-head">
                <h2>درس‌نامه‌های نشان‌شده</h2>
              </div>
              <div className="saved-row">
                {saved.map((l) => (
                  <button key={l!.id} className="saved-card" onClick={() => go(href.lesson(l!.id))}>
                    <span className="saved-art" style={{ backgroundImage: `url(${lessonArtOf(l!.id)})` }} />
                    <b>{l!.title}</b>
                    <small className="muted">{l!.ref}</small>
                  </button>
                ))}
              </div>
            </section>
          )}
          <div className="mk-sec-head">
            <div>
              <h2>درس‌نامه‌های جمله‌به‌جمله</h2>
              <p>{fa(CHAPTERS.reduce((n, c) => n + c.lessons.length, 0))} درسِ برگزیده با شرح، واژه‌شناسی و آینهٔ زندگی</p>
            </div>
          </div>
          <div className="mk-lesson-grid">
            {CHAPTERS.map((c, idxChap) => (
              <div key={c.id} className="mk-lesson-chapter">
                <header className="mk-lc-banner" style={{ backgroundImage: `url(${chapterArtOf(c.id)})` }}>
                  <TazhibCorner className="tc-tr" />
                  <span className="mk-lc-kicker">
                    فصل {fa(idxChap + 1)} — {fa(c.lessons.length)} درس‌نامه
                  </span>
                  <h3>{c.title}</h3>
                  <small>{c.subtitle}</small>
                </header>
                <div className="mk-lesson-list">
                  {c.lessons.map((id) => {
                    const l = lessonCard(id)
                    return (
                      l && (
                        <button key={id} className="mk-lesson-row" onClick={() => go(href.lesson(id))}>
                          <span className="mk-lr-thumb" style={{ backgroundImage: `url(${lessonArtOf(id)})` }} />
                          <span className="mk-lr-txt">
                            <b>{l.title}</b>
                            <small>{l.ref}</small>
                          </span>
                          {p.completed[id] ? (
                            <span className="mk-lr-done" aria-label="خوانده‌شده">
                              {Icon.check}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--gold)' }}>{Icon.next}</span>
                          )}
                        </button>
                      )
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
