import { useEffect, useRef, useState } from 'react'
import { bgChatCourtyard, MishkatEmblem, TazhibCorner } from '../BrandLogo'
import { ask, CHAT_ERROR_TEXT, CHAT_URL, ChatError, deleteChat, getChat, loadChats, newId, saveChat, takePending, type Chat, type ChatErrorCode } from '../chat'
import { LexiconInline } from '../LexiconAnalysis'
import { returnToReadingSpot } from '../reading-spot'
import { ReturnSpotBar } from '../ReturnSpotBar'
import { go, previousPath } from '../router'
import { copyText } from '../share'
import { fa, useStore } from '../store'
import { Icon } from '../ui'

const SUGGEST = ['این جمله را ساده‌تر توضیح بده', 'امام این را در چه موقعیتی گفته است؟', 'این حرف در زندگی امروز من چه معنایی دارد؟']
const GENERAL = [
  'نهج‌البلاغه را از کجا شروع کنم؟',
  'فرق خطبه، نامه و حکمت در نهج‌البلاغه چیست؟',
  'آیهٔ نور (الله نور السماوات و الارض) دربارهٔ چیست؟',
  'مفهوم صبر جمیل در قرآن و روایات چگونه بیان شده؟',
]

export default function ChatScreen({ sub }: { sub?: string }) {
  const { p } = useStore()
  const [chat, setChat] = useState<Chat | null>(null)
  const [list, setList] = useState<Chat[]>(() => loadChats())
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ChatErrorCode | null>(null)
  const abort = useRef<AbortController | null>(null)
  const end = useRef<HTMLDivElement>(null)
  const tone = p.theme === 'night' ? 'gold' : 'emerald'

  useEffect(() => {
    if (!sub) {
      setChat(null)
      setList(loadChats())
    } else if (sub === 'new') {
      const ctx = takePending() ?? undefined
      setChat((c) => (c && !c.msgs.length && !ctx ? c : { id: newId(), title: ctx?.title ?? 'گفت‌وگوی تازه', at: new Date().toISOString(), ctx, msgs: [] }))
    } else {
      setChat((c) => (c?.id === sub ? c : (getChat(sub) ?? null)))
    }
    setError(null)
  }, [sub])
  useEffect(() => () => abort.current?.abort(), [])
  useEffect(() => {
    if (chat?.msgs.length) {
      end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }, [chat?.msgs.length, busy])

  async function send(q: string) {
    const question = q.trim()
    if (!question || busy) return
    const base: Chat = chat ?? { id: newId(), title: 'گفت‌وگوی تازه', at: new Date().toISOString(), msgs: [] }
    const asked = [...base.msgs, { role: 'user' as const, content: question }]
    const title = base.msgs.length ? base.title : (base.ctx?.title ?? question.slice(0, 60))
    let cur: Chat = { ...base, title, at: new Date().toISOString(), msgs: [...asked, { role: 'assistant', content: '' }] }
    setChat(cur)
    setText('')
    setError(null)
    setBusy(true)
    abort.current = new AbortController()
    let answer = ''
    try {
      for await (const piece of ask(asked, base.ctx, abort.current.signal)) {
        answer += piece
        cur = { ...cur, msgs: [...asked, { role: 'assistant', content: answer }] }
        setChat(cur)
      }
      saveChat(cur)
      setList(loadChats())
      if (sub !== cur.id) go(`/chat/${cur.id}`, true)
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      setChat({ ...base, title })
      setText(question)
      setError(e instanceof ChatError ? e.code : 'failed')
    } finally {
      setBusy(false)
    }
  }

  const composer = (
    <form
      className="chat-form"
      onSubmit={(e) => {
        e.preventDefault()
        void send(text)
      }}
    >
      <textarea
        id="chat-input"
        aria-label="پرسش تو"
        rows={2}
        value={text}
        placeholder={chat?.ctx ? 'دربارهٔ همین متن بپرس…' : 'هر پرسشی دربارهٔ قرآن، نهج‌البلاغه و حدیث داری بنویس…'}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !window.matchMedia?.('(pointer: coarse)').matches) {
            e.preventDefault()
            void send(text)
          }
        }}
      />
      <button className="btn" disabled={busy || !text.trim()}>
        {busy ? 'در حال نوشتن…' : 'بفرست'}
      </button>
    </form>
  )

  const notice = (
    <>
      {!CHAT_URL && (
        <div className="chat-preview-note">
          <span>نشانی سرویس گفت‌وگو در این نسخه تنظیم نشده است.</span>
        </div>
      )}
      {error && (
        <p className="chat-error" role="alert">
          {CHAT_ERROR_TEXT[error]}
        </p>
      )}
    </>
  )

  return (
    <div className="mk-chat-layout">
      <aside className="mk-chat-sidebar" aria-label="تاریخچهٔ گفت‌وگوها">
        <button className="btn btn-gold" style={{ width: '100%' }} onClick={() => go('/chat')}>
          {Icon.spark} گفت‌وگوی تازه
        </button>

        {list.length > 0 ? (
          <div className="mk-chat-hist">
            <small className="muted" style={{ fontWeight: 800 }}>
              گفت‌وگوهای پیشین ({fa(list.length)})
            </small>
            {list.map((c) => (
              <div key={c.id} className={`mk-chat-item ${chat?.id === c.id ? 'on' : ''}`}>
                <button className="mk-chat-item-open" onClick={() => go(`/chat/${c.id}`)}>
                  <b>{c.title}</b>
                  <small>
                    {new Date(c.at).toLocaleDateString('fa-IR')} · {(c.msgs.length / 2).toLocaleString('fa-IR', { maximumFractionDigits: 0 })} پرسش
                  </small>
                </button>
                <button
                  className="mini-btn"
                  aria-label={`پاک کردن گفت‌وگوی ${c.title}`}
                  onClick={() => {
                    deleteChat(c.id)
                    setList(loadChats())
                    if (chat?.id === c.id) go('/chat')
                  }}
                >
                  {Icon.close}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="ex-block">
            <h4 className="ex-h">حریم خصوصی</h4>
            <p className="muted" style={{ fontSize: 13 }}>
              گفت‌وگوهای تو فقط در حافظهٔ همین دستگاه نگه داشته می‌شوند.
            </p>
          </div>
        )}
      </aside>

      <section className="mk-chat-stage">
        <ReturnSpotBar fallbackPath={chat?.ctx?.path} fallbackLabel={chat?.ctx?.title ?? chat?.title} />
        {!chat ? (
          <>
            <header className="mk-section-hero emerald-veil" style={{ backgroundImage: `url(${bgChatCourtyard})`, marginBottom: 0 }}>
              <TazhibCorner className="tc-tr" />
              <TazhibCorner className="tc-bl" />
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <MishkatEmblem tone="gold" size={56} />
                <div>
                  <div className="eyebrow">هم‌صحبتِ مِشکات</div>
                  <h1 className="h1" style={{ marginTop: 4 }}>
                    هر جا نیاز به روشن‌شدن داشتی، بپرس
                  </h1>
                  <p style={{ marginTop: 4 }}>پاسخ‌ها با هوش مصنوعی نوشته می‌شوند؛ برای حکم شرعی به مرجع خودت مراجعه کن.</p>
                </div>
              </div>
            </header>

            <div className="mk-chat-prompt-grid">
              {GENERAL.map((s) => (
                <button key={s} className="chat-prompt-card" onClick={() => void send(s)} disabled={busy}>
                  <span className="cpc-icon">{Icon.spark}</span>
                  <b>{s}</b>
                  <span>{Icon.next}</span>
                </button>
              ))}
            </div>

            {notice}
            {composer}
          </>
        ) : (
          <>
            <div className="chat-top has-hero-photo" style={{ backgroundImage: `url(${bgChatCourtyard})` }}>
              <button className="link-btn chat-back-btn" onClick={() => go('/chat')}>
                → همهٔ گفت‌وگوها
              </button>
              <b style={{ fontSize: 16 }}>{chat.title}</b>
            </div>

            {chat.ctx && (
              <aside className="chat-ctx">
                {chat.ctx.ar && (
                  <p className="quran" lang="ar" style={{ fontSize: 21, margin: '0 0 8px' }}>
                    {chat.ctx.ar}
                  </p>
                )}
                {chat.ctx.fa && <p style={{ margin: '0 0 6px' }}>{chat.ctx.fa}</p>}
                {chat.ctx.ar && (
                  <LexiconInline
                    compact
                    variant="on-dark"
                    target={{
                      id: `chat:${chat.id}`,
                      title: chat.ctx.title ?? chat.title,
                      ar: chat.ctx.ar,
                      fa: chat.ctx.fa,
                      kind: 'book',
                      source: chat.ctx.source,
                      words: chat.ctx.words,
                      path: chat.ctx.path,
                    }}
                  />
                )}
                <small>
                  {chat.ctx.source}
                  {chat.ctx.path && (
                    <>
                      {' · '}
                      <button
                        type="button"
                        className="link-btn"
                        style={{ color: 'var(--gold-hi)' }}
                        onClick={() => returnToReadingSpot(previousPath(), chat.ctx!.path!)}
                      >
                        برگشت به متن ←
                      </button>
                    </>
                  )}
                </small>
              </aside>
            )}

            {!chat.msgs.length && (
              <div className="chat-chips">
                {(chat.ctx ? SUGGEST : GENERAL).map((s) => (
                  <button key={s} onClick={() => void send(s)} disabled={busy}>
                    {s}
                  </button>
                ))}
              </div>
            )}

            <div className="chat-log" aria-live="polite">
              {chat.msgs.map((m, k) => (
                <div key={k} className={`chat-msg ${m.role}`}>
                  <div className="chat-role-row">
                    <small className="chat-role">
                      {m.role === 'assistant' && <MishkatEmblem tone={tone} size={18} />}
                      <span>{m.role === 'user' ? 'تو' : 'هم‌صحبت مِشکات'}</span>
                    </small>
                    {m.role === 'assistant' && m.content && !busy && (
                      <button
                        type="button"
                        className="chat-copy-btn"
                        onClick={() => copyText(m.content, 'پاسخ رونوشت شد')}
                        aria-label="رونوشت پاسخ هم‌صحبت"
                      >
                        {Icon.copy}
                        <span>رونوشت</span>
                      </button>
                    )}
                  </div>
                  {m.content ? m.content.split(/\n+/).map((t, j) => <p key={j}>{t}</p>) : <p className="muted">در حال اندیشیدن…</p>}
                </div>
              ))}
              <div ref={end} />
            </div>

            {notice}
            {composer}
            <p className="chat-foot">پاسخ هوش مصنوعی است، نه نظر عالم دینی. همیشه با متن و منبع اصلی بسنج.</p>
          </>
        )}
      </section>
    </div>
  )
}
