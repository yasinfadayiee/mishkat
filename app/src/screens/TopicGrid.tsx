import { bgTopicsGarden, TazhibCorner } from '../BrandLogo'
import { TOPICS } from '../data/topics'
import { fa } from '../store'

export function TopicGrid({ open }: { open: (id: string) => void }) {
  const groups = [...new Set(TOPICS.map((t) => t.group))]
  return (
    <section className="mk-topics-view">
      <div className="mk-topics-banner" style={{ backgroundImage: `url(${bgTopicsGarden})` }}>
        <TazhibCorner className="tc-tr" />
        <TazhibCorner className="tc-bl" />
        <div className="mk-tb-copy">
          <span className="eyebrow" style={{ color: 'var(--gold-hi)' }}>پُلِ میان کتاب‌ها · {fa(TOPICS.length)} موضوع کلیدی</span>
          <h2>یک موضوع، هم‌زمان از همهٔ منابع</h2>
          <p>هر دغدغه یا مفهوم اخلاقی را انتخاب کن تا آیات قرآن، خطبه‌ها و حکمت‌های نهج‌البلاغه، غررالحکم و کتب حدیث را یک‌جا در کنار هم بخوانی.</p>
        </div>
      </div>

      <div className="mk-topic-groups">
        {groups.map((g, idx) => {
          const items = TOPICS.filter((t) => t.group === g)
          return (
            <div key={g} className="mk-topic-group-card" data-tone={idx % 4}>
              <div className="mk-tg-head">
                <b>{g}</b>
                <small>{fa(items.length)} موضوع</small>
              </div>
              <div className="mk-tg-chips">
                {items.map((t) => (
                  <button key={t.id} type="button" onClick={() => open(t.id)}>
                    {t.name}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
