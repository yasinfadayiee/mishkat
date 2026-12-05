import { useEffect, useState } from 'react'
import { loadIndex, loadToc, type BookMeta, type Toc } from '../books'
import { PLANS, planDays, type Plan } from '../data/plans'
import { Skeleton } from '../load'
import { go, href } from '../router'
import { bgNahjAlcove } from '../BrandLogo'
import { fa, useStore } from '../store'
import { ConfirmSheet, Icon, Sheet } from '../ui'

type Loaded = { plan: Plan; meta: BookMeta; book: Toc; days: [number, number][][] }

function usePlans(ids: string[], enabled: boolean) {
  const [loaded, setLoaded] = useState<Record<string, Loaded>>({})
  const key = ids.join(',')
  useEffect(() => {
    if (!enabled) return
    const need = PLANS.filter((x) => key.split(',').includes(x.id))
    let live = true
    loadIndex()
      .then(async (ix) => {
        const next: Record<string, Loaded> = {}
        for (const plan of need) {
          const meta = ix.books.find((b) => b.id === plan.book)
          const book = meta && (await loadToc(plan.book).catch(() => null))
          if (meta && book) next[plan.id] = { plan, meta, book, days: planDays(plan, book) }
        }
        if (live) setLoaded((l) => ({ ...l, ...next }))
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [key, enabled])
  return loaded
}

/** قطب‌نمای برنامهٔ مطالعه (در ستون همراهِ بنتوی خانه) */
export function PlanSection() {
  const { p, stopPlan, togglePlanDay } = useStore()
  const [picking, setPicking] = useState(false)
  const [stopping, setStopping] = useState<Plan | null>(null)
  const active = PLANS.filter((x) => p.programs[x.id])
  const loaded = usePlans(
    active.map((x) => x.id),
    active.length > 0,
  )

  return (
    <div className="mk-plan-compass" style={{ backgroundImage: `url(${bgNahjAlcove})` }}>
      <div className="mk-plan-compass-veil" aria-hidden="true" />
      {active.map((plan) => {
        const l = loaded[plan.id]
        if (!l) return <Skeleton key={plan.id} kind="card" />
        const done = p.programs[plan.id].done ?? []
        const day = l.days.findIndex((_, k) => !done.includes(k))
        const finished = day === -1
        const today = finished ? [] : l.days[day]
        return (
          <div key={plan.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="mk-plan-head">
              <b>{plan.title}</b>
              <small>{finished ? 'تمام شد' : `روز ${fa(day + 1)} از ${fa(l.days.length)}`}</small>
            </div>
            <div className="mk-plan-bar" aria-hidden>
              <i style={{ width: `${(done.length / l.days.length) * 100}%` }} />
            </div>
            {!finished ? (
              <>
                <div className="mk-plan-chapters">
                  {today.map((sc) => (
                    <button key={sc.join('-')} className="mk-plan-ch" onClick={() => go(href.chapter(plan.book, sc[0], sc[1]))}>
                      {l.book.sections[sc[0]]?.chapters[sc[1]]?.t ?? ''} ←
                    </button>
                  ))}
                </div>
                <div className="mk-plan-foot">
                  <button className="btn btn-gold" onClick={() => togglePlanDay(plan.id, day)}>
                    این روز را خواندم
                  </button>
                  <button className="link-btn" style={{ color: 'var(--gold-hi)' }} onClick={() => setStopping(plan)}>
                    کنار گذاشتن
                  </button>
                </div>
              </>
            ) : (
              <p className="muted" style={{ margin: 0, color: '#e6decb' }}>
                همهٔ روزهای این برنامه خوانده شد.
              </p>
            )}
          </div>
        )
      })}

      {!active.length && (
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14, flex: 1 }}>
          <button className="mk-plan-invite" onClick={() => setPicking(true)}>
            <span className="mk-plan-invite-ico">{Icon.book}</span>
            <span style={{ flex: 1 }}>
              <b>برنامهٔ مطالعهٔ روزانه</b>
              <small>یک کتاب را آرام‌آرام، هر روز چند باب بخوان</small>
            </span>
            <span style={{ color: 'var(--gold-hi)' }}>{Icon.next}</span>
          </button>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {PLANS.slice(0, 3).map((pl) => (
              <button
                key={pl.id}
                className="mk-plan-ch"
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => setPicking(true)}
              >
                {pl.title}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn btn-gold" style={{ padding: '7px 14px', fontSize: 13 }} onClick={() => setPicking(true)}>
              انتخاب برنامهٔ مطالعه ←
            </button>
          </div>
        </div>
      )}

      {active.length > 0 && (
        <button className="link-btn" style={{ alignSelf: 'flex-start', color: 'var(--gold-hi)' }} onClick={() => setPicking(true)}>
          + افزودن برنامهٔ دیگر
        </button>
      )}

      <PlanPicker open={picking} onClose={() => setPicking(false)} />
      <ConfirmSheet
        open={Boolean(stopping)}
        title="کنار گذاشتن برنامهٔ مطالعه"
        body={stopping ? `برنامهٔ «${stopping.title}» از فهرست برنامه‌های فعال کنار گذاشته شود؟` : undefined}
        confirmLabel="کنار گذاشتن"
        danger
        onConfirm={() => {
          if (stopping) stopPlan(stopping.id)
        }}
        onClose={() => setStopping(null)}
      />
    </div>
  )
}

function PlanPicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { p, startPlan } = useStore()
  const loaded = usePlans(
    PLANS.map((x) => x.id),
    open,
  )
  const list = PLANS.filter((x) => !p.programs[x.id])
  return (
    <Sheet open={open} onClose={onClose} label="برنامه‌های مطالعه">
      <h3 className="h2 sheet-title">برنامه‌های مطالعه</h3>
      <p className="muted">برنامه جای مطالعه‌ات را نگه می‌دارد؛ هر روز چند باب، بی‌شتاب.</p>
      <div className="plan-list">
        {list.map((plan) => {
          const l = loaded[plan.id]
          return (
            <button key={plan.id} className="plan-pick" onClick={() => (startPlan(plan.id), onClose())}>
              <div style={{ flex: 1 }}>
                <b style={{ display: 'block' }}>{plan.title}</b>
                <small style={{ display: 'block', color: 'var(--muted)' }}>{plan.desc}</small>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--gold)' }}>{l ? `${fa(l.days.length)} روز · شروع ←` : '…'}</span>
              </div>
            </button>
          )
        })}
        {!list.length && <p className="muted">همهٔ برنامه‌ها را شروع کرده‌ای.</p>}
      </div>
    </Sheet>
  )
}
