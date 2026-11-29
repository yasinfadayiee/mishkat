import { TOPICS } from '../data/topics'

export function TopicGrid({ open }: { open: (id: string) => void }) {
  const groups = [...new Set(TOPICS.map((t) => t.group))]
  return (
    <section>
      <div className="mk-sec-head">
        <div>
          <h2>یک موضوع، از همهٔ کتاب‌ها</h2>
          <p>قرآن، نهج‌البلاغه، غررالحکم و کتاب‌های حدیث، یک‌جا کنار هم</p>
        </div>
      </div>
      <div className="mk-topic-groups">
        {groups.map((g) => (
          <div key={g} className="mk-topic-group-card">
            <div className="mk-tg-head">{g}</div>
            <div className="mk-tg-chips">
              {TOPICS.filter((t) => t.group === g).map((t) => (
                <button key={t.id} onClick={() => open(t.id)}>
                  {t.name}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
