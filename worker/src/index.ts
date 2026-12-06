// واسط یکپارچهٔ مشکات: هوش مصنوعی (/chat, /lexicon)، حساب کاربری (/auth/*)، آمار (/telemetry) و پنل مدیریت (/admin/*)
import {
  contextText,
  hashPassword,
  lastNDays,
  LEXICON_SYSTEM,
  lexiconPrompt,
  mergeProgress,
  normalizeContact,
  normalizeEvent,
  normalizePlatform,
  parseChatBody,
  parseLexiconBody,
  progressCounts,
  randomHex,
  sanitizeProgress,
  sha256Hex,
  SYSTEM,
  timingSafeEqualStr,
  validatePassword,
  verifyPassword,
  type ProgressSnapshot,
} from './shared'

export interface Env {
  GEMINI_API_KEY: string
  ADMIN_SECRET?: string
  GEMINI_MODELS?: string
  ALLOWED_ORIGINS: string
  DAILY_PER_USER: string
  DAILY_TOTAL: string
  DAILY_LEXICON_PER_USER?: string
  DAILY_LEXICON_TOTAL?: string
  LIMITS: KVNamespace
  DB: D1Database
}

interface UserRow {
  id: string
  contact_type: string
  contact_norm: string
  contact_display: string
  name: string
  password_hash: string
  platform: string
  created_at: string
  last_seen_at: string
  lessons_done: number
  marks_count: number
  notes_count: number
  words_count: number
  progress_json: string
}

const DEFAULT_MODELS = 'gemini-3.6-flash,gemini-3.5-flash-lite'
const SESSION_DAYS = 180
const today = () => new Date().toISOString().slice(0, 10)

function cors(origin: string | null, env: Env): Record<string, string> | null {
  const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
  if (!origin || !allowed.includes(origin)) return null
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-max-age': '86400',
    vary: 'origin',
  }
}

const json = (status: number, body: unknown, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, 'content-type': 'application/json; charset=utf-8' } })

async function take(kv: KVNamespace, key: string, limit: number): Promise<boolean> {
  const n = Number((await kv.get(key)) ?? 0)
  if (n >= limit) return false
  await kv.put(key, String(n + 1), { expirationTtl: 60 * 60 * 36 })
  return true
}

async function lexiconCacheKey(ar: string, fa?: string, fullAr?: string, fullFa?: string): Promise<string> {
  const normAr = ar.replace(/\s+/g, ' ').trim()
  const normFa = (fa ?? '').replace(/\s+/g, ' ').trim()
  const normFull = (fullAr ?? '').replace(/\s+/g, ' ').trim()
  const normFullFa = (fullFa ?? '').replace(/\s+/g, ' ').trim()
  const hex = await sha256Hex(`${normAr}\n---\n${normFa}\n---\n${normFull}\n---\n${normFullFa}`)
  return `lex:v3:${hex.slice(0, 24)}`
}

function publicUser(u: UserRow) {
  return {
    id: u.id,
    name: u.name,
    contactType: u.contact_type,
    contactDisplay: u.contact_display,
    platform: u.platform,
    createdAt: u.created_at,
    lastSeenAt: u.last_seen_at,
    stats: {
      lessonsDone: u.lessons_done,
      marksCount: u.marks_count,
      notesCount: u.notes_count,
      wordsCount: u.words_count,
    },
  }
}

function parseProgressJson(raw: string | undefined): ProgressSnapshot {
  if (!raw) return {}
  try {
    return sanitizeProgress(JSON.parse(raw))
  } catch {
    return {}
  }
}

function bearerToken(req: Request): string | null {
  const h = req.headers.get('authorization') || ''
  if (!h.toLowerCase().startsWith('bearer ')) return null
  const token = h.slice(7).trim()
  return token || null
}

async function getSession(req: Request, env: Env): Promise<{ user: UserRow; tokenHash: string } | null> {
  const token = bearerToken(req)
  if (!token) return null
  const tokenHash = await sha256Hex(token)
  const now = new Date().toISOString()
  const row = await env.DB.prepare(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? LIMIT 1`,
  )
    .bind(tokenHash, now)
    .first<UserRow>()
  if (!row) return null
  return { user: row, tokenHash }
}

function isAdminAuthorized(req: Request, env: Env): boolean {
  const secret = (env.ADMIN_SECRET || '').trim()
  const token = bearerToken(req)
  if (!secret || !token) return false
  return timingSafeEqualStr(token, secret)
}

async function bumpMetrics(db: D1Database, day: string, deltas: [string, number][]): Promise<void> {
  if (!deltas.length) return
  const stmt = db.prepare(
    `INSERT INTO daily_metrics (day, metric, count) VALUES (?, ?, ?) ON CONFLICT(day, metric) DO UPDATE SET count = count + excluded.count`,
  )
  await db.batch(deltas.map(([metric, count]) => stmt.bind(day, metric, count)))
}

async function issueSession(db: D1Database, userId: string, platform: string): Promise<string> {
  const token = randomHex(32)
  const tokenHash = await sha256Hex(token)
  const now = new Date()
  const expires = new Date(now.getTime() + SESSION_DAYS * 86_400_000)
  await db
    .prepare(`INSERT INTO sessions (token_hash, user_id, platform, created_at, expires_at) VALUES (?, ?, ?, ?, ?)`)
    .bind(tokenHash, userId, platform, now.toISOString(), expires.toISOString())
    .run()
  return token
}

function streamGemini(
  env: Env,
  ctx: ExecutionContext,
  headers: Record<string, string>,
  geminiBody: string,
  timeoutMs: number,
  onComplete?: (fullText: string) => Promise<void>,
): Response {
  const models = (env.GEMINI_MODELS || DEFAULT_MODELS).split(',').map((s) => s.trim()).filter(Boolean)
  const enc = new TextEncoder()
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
  const out = writable.getWriter()
  const send = (data: unknown) => out.write(enc.encode(`data: ${JSON.stringify(data)}\n\n`))

  ctx.waitUntil(
    (async () => {
      try {
        let res: Response | null = null
        for (const model of models) {
          res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
            body: geminiBody,
            signal: AbortSignal.timeout(timeoutMs),
          }).catch(() => null)
          if (res?.ok && res.body) break
          if (res && res.status !== 429 && res.status < 500) break
        }
        if (!res?.ok || !res.body) {
          await send({ error: !res || res.status === 429 || res.status >= 500 ? 'busy' : 'failed' })
          return
        }
        const reader = res.body.getReader()
        const dec = new TextDecoder()
        let buf = ''
        let blocked = false
        let fullText = ''
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          buf += dec.decode(value, { stream: true })
          let cut: number
          while ((cut = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, cut).trim()
            buf = buf.slice(cut + 1)
            if (!line.startsWith('data:')) continue
            const ev = JSON.parse(line.slice(5)) as {
              candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[]
              promptFeedback?: { blockReason?: string }
            }
            if (ev.promptFeedback?.blockReason) blocked = true
            const cand = ev.candidates?.[0]
            for (const p of cand?.content?.parts ?? []) {
              if (p.text) {
                fullText += p.text
                await send({ t: p.text })
              }
            }
            if (cand?.finishReason === 'SAFETY' || cand?.finishReason === 'PROHIBITED_CONTENT') blocked = true
          }
        }
        if (!blocked && onComplete) await onComplete(fullText).catch(() => {})
        await send(blocked ? { error: 'refusal' } : { done: true })
      } catch {
        await send({ error: 'failed' })
      } finally {
        await out.close().catch(() => {})
      }
    })(),
  )

  return new Response(readable, { headers: { ...headers, 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store' } })
}

async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const raw = await req.json()
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const headers = cors(req.headers.get('origin'), env)
    if (!headers) return new Response('forbidden', { status: 403 })
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })

    const url = new URL(req.url)
    const pathname = url.pathname
    const ip = req.headers.get('cf-connecting-ip') ?? 'unknown'
    const day = today()

    /* ───────── ثبت‌نام و ورود کاربر (تلفن همراه یا ایمیل) ───────── */
    if (req.method === 'POST' && pathname === '/auth/register') {
      const b = await readJson(req)
      if (!b) return json(400, { error: 'bad_request' }, headers)
      if (!(await take(env.LIMITS, `reg:${day}:${ip}`, 15))) return json(429, { error: 'rate_limit' }, headers)

      const contact = normalizeContact(b.contact)
      if (!contact) return json(400, { error: 'invalid_contact' }, headers)

      const password = validatePassword(b.password)
      if (!password) return json(400, { error: 'invalid_password' }, headers)

      const existing = await env.DB.prepare(`SELECT id FROM users WHERE contact_norm = ? LIMIT 1`).bind(contact.norm).first<{ id: string }>()
      if (existing) return json(409, { error: 'already_exists' }, headers)

      const platform = normalizePlatform(b.platform)
      const progress = sanitizeProgress(b.progress)
      const name = typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 80) : (progress.name || '')
      if (name) progress.name = name
      const counts = progressCounts(progress)
      const now = new Date().toISOString()
      const userId = randomHex(12)
      const pwHash = await hashPassword(password)
      const progressJson = JSON.stringify(progress)

      await env.DB.prepare(
        `INSERT INTO users (id, contact_type, contact_norm, contact_display, name, password_hash, platform, created_at, last_seen_at, lessons_done, marks_count, notes_count, words_count, progress_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(
          userId,
          contact.type,
          contact.norm,
          contact.display,
          name,
          pwHash,
          platform,
          now,
          now,
          counts.lessonsDone,
          counts.marksCount,
          counts.notesCount,
          counts.wordsCount,
          progressJson,
        )
        .run()

      const token = await issueSession(env.DB, userId, platform)
      ctx.waitUntil(bumpMetrics(env.DB, day, [['signups', 1], [`signups:${contact.type}`, 1], [`platform_reg:${platform}`, 1]]).catch(() => {}))

      return json(
        200,
        {
          token,
          user: {
            id: userId,
            name,
            contactType: contact.type,
            contactDisplay: contact.display,
            platform,
            createdAt: now,
            lastSeenAt: now,
            stats: counts,
          },
          progress,
        },
        headers,
      )
    }

    if (req.method === 'POST' && pathname === '/auth/login') {
      const b = await readJson(req)
      if (!b) return json(400, { error: 'bad_request' }, headers)
      if (!(await take(env.LIMITS, `login:${day}:${ip}`, 30))) return json(429, { error: 'rate_limit' }, headers)

      const contact = normalizeContact(b.contact)
      const password = typeof b.password === 'string' ? b.password : ''
      if (!contact || !password) return json(400, { error: 'bad_request' }, headers)

      const row = await env.DB.prepare(`SELECT * FROM users WHERE contact_norm = ? LIMIT 1`).bind(contact.norm).first<UserRow>()
      if (!row || !(await verifyPassword(password, row.password_hash))) {
        return json(401, { error: 'invalid_credentials' }, headers)
      }

      const platform = normalizePlatform(b.platform)
      const stored = parseProgressJson(row.progress_json)
      const incoming = sanitizeProgress(b.progress)
      const merged = mergeProgress(stored, incoming)
      const name = merged.name || row.name
      if (name) merged.name = name
      const counts = progressCounts(merged)
      const now = new Date().toISOString()

      await env.DB.prepare(
        `UPDATE users SET name = ?, platform = ?, last_seen_at = ?, lessons_done = ?, marks_count = ?, notes_count = ?, words_count = ?, progress_json = ? WHERE id = ?`,
      )
        .bind(name, platform, now, counts.lessonsDone, counts.marksCount, counts.notesCount, counts.wordsCount, JSON.stringify(merged), row.id)
        .run()

      const token = await issueSession(env.DB, row.id, platform)
      const updatedRow: UserRow = { ...row, name, platform, last_seen_at: now, lessons_done: counts.lessonsDone, marks_count: counts.marksCount, notes_count: counts.notesCount, words_count: counts.wordsCount }
      return json(200, { token, user: publicUser(updatedRow), progress: merged }, headers)
    }

    if (req.method === 'GET' && pathname === '/auth/me') {
      const session = await getSession(req, env)
      if (!session) return json(401, { error: 'unauthorized' }, headers)
      const now = new Date().toISOString()
      ctx.waitUntil(env.DB.prepare(`UPDATE users SET last_seen_at = ? WHERE id = ?`).bind(now, session.user.id).run().catch(() => {}))
      return json(200, { user: publicUser({ ...session.user, last_seen_at: now }), progress: parseProgressJson(session.user.progress_json) }, headers)
    }

    if (req.method === 'POST' && pathname === '/auth/sync') {
      const session = await getSession(req, env)
      if (!session) return json(401, { error: 'unauthorized' }, headers)
      const b = await readJson(req)
      if (!b) return json(400, { error: 'bad_request' }, headers)

      const platform = normalizePlatform(b.platform)
      const incoming = sanitizeProgress(b.progress)
      const next = b.merge === true ? mergeProgress(parseProgressJson(session.user.progress_json), incoming) : incoming
      const name = (typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 80) : next.name || session.user.name).trim()
      if (name) next.name = name
      const counts = progressCounts(next)
      const now = new Date().toISOString()

      await env.DB.prepare(
        `UPDATE users SET name = ?, platform = ?, last_seen_at = ?, lessons_done = ?, marks_count = ?, notes_count = ?, words_count = ?, progress_json = ? WHERE id = ?`,
      )
        .bind(name, platform, now, counts.lessonsDone, counts.marksCount, counts.notesCount, counts.wordsCount, JSON.stringify(next), session.user.id)
        .run()

      const updated: UserRow = { ...session.user, name, platform, last_seen_at: now, lessons_done: counts.lessonsDone, marks_count: counts.marksCount, notes_count: counts.notesCount, words_count: counts.wordsCount }
      return json(200, { ok: true, user: publicUser(updated), progress: next }, headers)
    }

    if (req.method === 'POST' && pathname === '/auth/logout') {
      const token = bearerToken(req)
      if (token) {
        const tokenHash = await sha256Hex(token)
        await env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(tokenHash).run().catch(() => {})
      }
      return json(200, { ok: true }, headers)
    }

    /* ───────── تله‌متری و آمار استفاده از بخش‌های برنامه ───────── */
    if (req.method === 'POST' && pathname === '/telemetry') {
      const b = await readJson(req)
      if (!b) return json(400, { error: 'bad_request' }, headers)
      const rawDevice = typeof b.deviceId === 'string' ? b.deviceId.trim() : ''
      const event = normalizeEvent(b.event)
      if (rawDevice.length < 6 || rawDevice.length > 128 || !event) return json(400, { error: 'bad_request' }, headers)

      const platform = normalizePlatform(b.platform)
      const pathStr = typeof b.path === 'string' ? b.path.trim().slice(0, 120) : '/'
      const deviceHash = (await sha256Hex(rawDevice)).slice(0, 24)
      const session = await getSession(req, env).catch(() => null)
      const userId = session?.user.id ?? null
      const now = new Date().toISOString()

      ctx.waitUntil(
        (async () => {
          const ins = await env.DB.prepare(
            `INSERT OR IGNORE INTO active_devices (day, device_hash, platform, user_id, last_path, events_count, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?)`,
          )
            .bind(day, deviceHash, platform, userId, pathStr, now)
            .run()
          const isNewToday = (ins.meta?.changes ?? 0) > 0
          await env.DB.prepare(
            `UPDATE active_devices SET events_count = events_count + 1, platform = ?, user_id = COALESCE(?, user_id), last_path = ?, updated_at = ? WHERE day = ? AND device_hash = ?`,
          )
            .bind(platform, userId, pathStr, now, day, deviceHash)
            .run()

          const deltas: [string, number][] = [
            ['events_total', 1],
            [`event:${event}`, 1],
          ]
          if (isNewToday) {
            deltas.push(['dau', 1], [`dau:${platform}`, 1])
          }
          await bumpMetrics(env.DB, day, deltas)
          if (userId) {
            await env.DB.prepare(`UPDATE users SET last_seen_at = ? WHERE id = ?`).bind(now, userId).run()
          }
        })().catch(() => {}),
      )

      return json(200, { ok: true }, headers)
    }

    /* ───────── پنل مدیریت و آمار (محافظت‌شده با کلید محرمانهٔ سرور) ───────── */
    if (req.method === 'GET' && pathname === '/admin/overview') {
      if (!isAdminAuthorized(req, env)) return json(401, { error: 'unauthorized' }, headers)

      const days30 = lastNDays(30)
      const day30Start = days30[0]
      const day7Start = days30[days30.length - 7]

      const [userAgg, activeCounts, metricRows, devicePlatforms, userPlatforms, recentRows] = await Promise.all([
        env.DB.prepare(
          `SELECT
             COUNT(*) AS totalUsers,
             SUM(CASE WHEN contact_type = 'phone' THEN 1 ELSE 0 END) AS phoneUsers,
             SUM(CASE WHEN contact_type = 'email' THEN 1 ELSE 0 END) AS emailUsers,
             SUM(CASE WHEN substr(created_at, 1, 10) = ? THEN 1 ELSE 0 END) AS signupsToday,
             SUM(CASE WHEN substr(created_at, 1, 10) >= ? THEN 1 ELSE 0 END) AS signups7d,
             COALESCE(SUM(lessons_done), 0) AS totalLessonsDone,
             COALESCE(SUM(marks_count), 0) AS totalMarks,
             COALESCE(SUM(notes_count), 0) AS totalNotes,
             COALESCE(SUM(words_count), 0) AS totalWords
           FROM users`,
        )
          .bind(day, day7Start)
          .first<Record<string, number>>(),
        env.DB.prepare(
          `SELECT
             COUNT(DISTINCT CASE WHEN day = ? THEN device_hash END) AS dauToday,
             COUNT(DISTINCT CASE WHEN day >= ? THEN device_hash END) AS active7d,
             COUNT(DISTINCT device_hash) AS active30d
           FROM active_devices WHERE day >= ?`,
        )
          .bind(day, day7Start, day30Start)
          .first<Record<string, number>>(),
        env.DB.prepare(`SELECT day, metric, count FROM daily_metrics WHERE day >= ?`).bind(day30Start).all<{ day: string; metric: string; count: number }>(),
        env.DB.prepare(`SELECT platform, COUNT(DISTINCT device_hash) AS count FROM active_devices WHERE day >= ? GROUP BY platform`).bind(day30Start).all<{ platform: string; count: number }>(),
        env.DB.prepare(`SELECT platform, COUNT(*) AS count FROM users GROUP BY platform`).all<{ platform: string; count: number }>(),
        env.DB.prepare(
          `SELECT a.day, a.platform, a.last_path AS lastPath, a.events_count AS eventsCount, a.updated_at AS updatedAt, u.name AS userName, u.contact_display AS contactDisplay
           FROM active_devices a LEFT JOIN users u ON a.user_id = u.id
           ORDER BY a.updated_at DESC LIMIT 15`,
        ).all<Record<string, unknown>>(),
      ])

      const byDay = new Map<string, { day: string; dau: number; signups: number; events: number; aiChat: number; aiLexicon: number }>()
      for (const d of days30) byDay.set(d, { day: d, dau: 0, signups: 0, events: 0, aiChat: 0, aiLexicon: 0 })

      const featureTotals: Record<string, number> = {}
      let eventsToday = 0
      let aiChatToday = 0
      let aiLexiconToday = 0

      for (const row of metricRows.results ?? []) {
        const slot = byDay.get(row.day)
        if (slot) {
          if (row.metric === 'dau') slot.dau = row.count
          else if (row.metric === 'signups') slot.signups = row.count
          else if (row.metric === 'events_total') {
            slot.events = row.count
            if (row.day === day) eventsToday = row.count
          } else if (row.metric === 'ai_chat') {
            slot.aiChat = row.count
            if (row.day === day) aiChatToday = row.count
          } else if (row.metric === 'ai_lexicon') {
            slot.aiLexicon = row.count
            if (row.day === day) aiLexiconToday = row.count
          }
        }
        if (row.metric.startsWith('event:')) {
          const evName = row.metric.slice(6)
          featureTotals[evName] = (featureTotals[evName] ?? 0) + row.count
        }
      }

      const platformsDevices: Record<string, number> = { web: 0, android: 0, windows: 0 }
      for (const r of devicePlatforms.results ?? []) platformsDevices[r.platform] = r.count

      const platformsUsers: Record<string, number> = { web: 0, android: 0, windows: 0 }
      for (const r of userPlatforms.results ?? []) platformsUsers[r.platform] = r.count

      return json(
        200,
        {
          generatedAt: new Date().toISOString(),
          kpis: {
            totalUsers: Number(userAgg?.totalUsers ?? 0),
            phoneUsers: Number(userAgg?.phoneUsers ?? 0),
            emailUsers: Number(userAgg?.emailUsers ?? 0),
            signupsToday: Number(userAgg?.signupsToday ?? 0),
            signups7d: Number(userAgg?.signups7d ?? 0),
            dauToday: Number(activeCounts?.dauToday ?? 0),
            active7d: Number(activeCounts?.active7d ?? 0),
            active30d: Number(activeCounts?.active30d ?? 0),
            eventsToday,
            aiChatToday,
            aiLexiconToday,
            totalLessonsDone: Number(userAgg?.totalLessonsDone ?? 0),
            totalMarks: Number(userAgg?.totalMarks ?? 0),
            totalNotes: Number(userAgg?.totalNotes ?? 0),
            totalWords: Number(userAgg?.totalWords ?? 0),
          },
          dailySeries: [...byDay.values()],
          platforms: { devices30d: platformsDevices, users: platformsUsers },
          features30d: featureTotals,
          recentActive: recentRows.results ?? [],
        },
        headers,
      )
    }

    if (req.method === 'GET' && pathname === '/admin/users') {
      if (!isAdminAuthorized(req, env)) return json(401, { error: 'unauthorized' }, headers)
      const q = (url.searchParams.get('q') ?? '').trim()
      const platform = (url.searchParams.get('platform') ?? '').trim()
      const contactType = (url.searchParams.get('type') ?? '').trim()
      const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit')) || 200))
      const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0)

      const clauses: string[] = []
      const params: unknown[] = []
      if (q) {
        clauses.push(`(name LIKE ? OR contact_display LIKE ?)`)
        params.push(`%${q}%`, `%${q}%`)
      }
      if (platform && ['web', 'android', 'windows'].includes(platform)) {
        clauses.push(`platform = ?`)
        params.push(platform)
      }
      if (contactType && ['phone', 'email'].includes(contactType)) {
        clauses.push(`contact_type = ?`)
        params.push(contactType)
      }
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''

      const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS c FROM users ${where}`).bind(...params).first<{ c: number }>()
      const rows = await env.DB.prepare(
        `SELECT id, name, contact_type, contact_display, platform, created_at, last_seen_at, lessons_done, marks_count, notes_count, words_count
         FROM users ${where} ORDER BY last_seen_at DESC, created_at DESC LIMIT ? OFFSET ?`,
      )
        .bind(...params, limit, offset)
        .all<UserRow>()

      return json(200, { total: Number(totalRow?.c ?? 0), users: (rows.results ?? []).map(publicUser) }, headers)
    }

    if (req.method === 'DELETE' && pathname.startsWith('/admin/users/')) {
      if (!isAdminAuthorized(req, env)) return json(401, { error: 'unauthorized' }, headers)
      const id = decodeURIComponent(pathname.slice('/admin/users/'.length)).trim()
      if (!id) return json(400, { error: 'bad_request' }, headers)
      await env.DB.batch([
        env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(id),
        env.DB.prepare(`DELETE FROM users WHERE id = ?`).bind(id),
      ])
      return json(200, { ok: true }, headers)
    }

    /* ───────── گفت‌وگو و واکاوی لغوی هوش مصنوعی ───────── */
    if (req.method !== 'POST') return json(404, { error: 'not_found' }, headers)

    if (pathname === '/chat') {
      let input: ReturnType<typeof parseChatBody>
      try {
        input = parseChatBody(await req.json())
      } catch {
        input = null
      }
      if (!input) return json(400, { error: 'bad_request' }, headers)

      const session = await getSession(req, env).catch(() => null)
      const baseUserLimit = Number(env.DAILY_PER_USER) || 20
      const userLimit = session ? baseUserLimit * 2 : baseUserLimit
      const subjectKey = session ? `usr:${session.user.id}` : `ip:${ip}`

      if (!(await take(env.LIMITS, `all:${day}`, Number(env.DAILY_TOTAL) || 400))) return json(429, { error: 'daily_total' }, headers)
      if (!(await take(env.LIMITS, `chat:${day}:${subjectKey}`, userLimit))) return json(429, { error: 'daily_user' }, headers)

      ctx.waitUntil(bumpMetrics(env.DB, day, [['ai_chat', 1]]).catch(() => {}))

      const messages = input.messages.map((m) => ({ ...m }))
      if (input.context) {
        const text = contextText(input.context)
        if (text) messages[0].content = `<متن و منبع>\n${text}\n</متن و منبع>\n\nپرسش خواننده:\n${messages[0].content}`
      }

      const body = JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: 2000, temperature: 0.4 },
      })

      return streamGemini(env, ctx, headers, body, 30000)
    }

    if (pathname === '/lexicon') {
      let input: ReturnType<typeof parseLexiconBody>
      try {
        input = parseLexiconBody(await req.json())
      } catch {
        input = null
      }
      if (!input) return json(400, { error: 'bad_request' }, headers)

      const cacheKey = await lexiconCacheKey(input.ar, input.fa, input.fullAr, input.fullFa)
      if (!input.refresh) {
        const cached = await env.LIMITS.get(cacheKey).catch(() => null)
        if (cached) {
          const enc = new TextEncoder()
          const sse = `data: ${JSON.stringify({ t: cached })}\n\ndata: ${JSON.stringify({ done: true, cached: true })}\n\n`
          ctx.waitUntil(bumpMetrics(env.DB, day, [['ai_lexicon', 1]]).catch(() => {}))
          return new Response(enc.encode(sse), { headers: { ...headers, 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store' } })
        }
      }

      const session = await getSession(req, env).catch(() => null)
      const baseLexLimit = Number(env.DAILY_LEXICON_PER_USER) || 30
      const userLimit = session ? Math.round(baseLexLimit * 1.7) : baseLexLimit
      const subjectKey = session ? `usr:${session.user.id}` : `ip:${ip}`

      if (!(await take(env.LIMITS, `lex-all:${day}`, Number(env.DAILY_LEXICON_TOTAL) || 600))) return json(429, { error: 'daily_total' }, headers)
      if (!(await take(env.LIMITS, `lex:${day}:${subjectKey}`, userLimit))) return json(429, { error: 'daily_user' }, headers)

      ctx.waitUntil(bumpMetrics(env.DB, day, [['ai_lexicon', 1]]).catch(() => {}))

      const body = JSON.stringify({
        systemInstruction: { parts: [{ text: LEXICON_SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text: lexiconPrompt(input) }] }],
        generationConfig: { maxOutputTokens: 8192, temperature: 0.2 },
      })

      return streamGemini(env, ctx, headers, body, 60000, async (fullText) => {
        const trimmed = fullText.trim()
        if (trimmed.length >= 80) {
          await env.LIMITS.put(cacheKey, trimmed, { expirationTtl: 60 * 60 * 24 * 30 })
        }
      })
    }

    return json(404, { error: 'not_found' }, headers)
  },
} satisfies ExportedHandler<Env>
