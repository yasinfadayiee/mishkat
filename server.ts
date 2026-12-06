import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express, { type Request, type Response } from 'express'
import { GoogleGenAI, ThinkingLevel, type GenerateContentResponse } from '@google/genai'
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
  sanitizeChatContext,
  sanitizeProgress,
  sha256Hex,
  SYSTEM,
  timingSafeEqualStr,
  validatePassword,
  verifyPassword,
  type Msg,
  type ProgressSnapshot,
} from './worker/src/shared.ts'

export { parseChatBody, parseLexiconBody, sanitizeChatContext }

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const appDir = path.join(rootDir, 'app')
const distDir = path.join(appDir, 'dist')
const PORT = Number(process.env.PORT) || 3000

const MAX_KV_ENTRIES = 5000
const memStore = new Map<string, { value: string; expiresAt: number }>()
function pruneMemStore(now = Date.now()): void {
  if (memStore.size < MAX_KV_ENTRIES) return
  for (const [k, v] of memStore) {
    if (now > v.expiresAt) memStore.delete(k)
  }
  while (memStore.size >= MAX_KV_ENTRIES) {
    const oldest = memStore.keys().next().value
    if (oldest === undefined) break
    memStore.delete(oldest)
  }
}
function kvGet(key: string): string | null {
  const entry = memStore.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    memStore.delete(key)
    return null
  }
  return entry.value
}
function kvPut(key: string, value: string, ttlSeconds: number): void {
  pruneMemStore()
  memStore.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 })
}
function takeQuota(key: string, limit: number): boolean {
  const n = Number(kvGet(key) ?? 0)
  if (n >= limit) return false
  kvPut(key, String(n + 1), 60 * 60 * 36)
  return true
}

const today = () => new Date().toISOString().slice(0, 10)

interface LocalUser {
  id: string
  contactType: 'phone' | 'email'
  contactNorm: string
  contactDisplay: string
  name: string
  passwordHash: string
  platform: 'web' | 'android' | 'windows'
  createdAt: string
  lastSeenAt: string
  progress: ProgressSnapshot
}

interface LocalSession {
  tokenHash: string
  userId: string
  platform: string
  createdAt: string
  expiresAt: string
}

interface LocalDeviceDay {
  day: string
  deviceHash: string
  platform: 'web' | 'android' | 'windows'
  userId?: string
  lastPath: string
  eventsCount: number
  updatedAt: string
}

interface LocalDbData {
  users: LocalUser[]
  sessions: LocalSession[]
  metrics: Record<string, number> // `${day}|${metric}`
  devices: Record<string, LocalDeviceDay> // `${day}|${deviceHash}`
}

export function createLocalBackend(persistFile?: string) {
  let db: LocalDbData = { users: [], sessions: [], metrics: {}, devices: {} }
  if (persistFile && fs.existsSync(persistFile)) {
    try {
      db = { ...db, ...(JSON.parse(fs.readFileSync(persistFile, 'utf8')) as Partial<LocalDbData>) }
    } catch {
      /* ignore corrupt cache */
    }
  }
  const save = () => {
    if (!persistFile) return
    try {
      fs.mkdirSync(path.dirname(persistFile), { recursive: true })
      fs.writeFileSync(persistFile, JSON.stringify(db, null, 2))
    } catch {
      /* ignore write error */
    }
  }
  const bump = (day: string, metric: string, count = 1) => {
    const k = `${day}|${metric}`
    db.metrics[k] = (db.metrics[k] ?? 0) + count
  }
  const pubUser = (u: LocalUser) => ({
    id: u.id,
    name: u.name,
    contactType: u.contactType,
    contactDisplay: u.contactDisplay,
    platform: u.platform,
    createdAt: u.createdAt,
    lastSeenAt: u.lastSeenAt,
    stats: progressCounts(u.progress),
  })
  const issueSession = async (userId: string, platform: string) => {
    const token = randomHex(32)
    const tokenHash = await sha256Hex(token)
    const now = new Date()
    db.sessions.push({
      tokenHash,
      userId,
      platform,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 180 * 86_400_000).toISOString(),
    })
    save()
    return token
  }
  const findSession = async (authHeader?: string) => {
    const h = authHeader || ''
    if (!h.toLowerCase().startsWith('bearer ')) return null
    const token = h.slice(7).trim()
    if (!token) return null
    const tokenHash = await sha256Hex(token)
    const now = new Date().toISOString()
    const s = db.sessions.find((x) => x.tokenHash === tokenHash && x.expiresAt > now)
    if (!s) return null
    const user = db.users.find((u) => u.id === s.userId)
    return user ? { user, tokenHash } : null
  }
  return {
    db,
    bump,
    pubUser,
    issueSession,
    findSession,
    save,
    async register(body: Record<string, unknown>) {
      const contact = normalizeContact(body.contact)
      if (!contact) return { status: 400, body: { error: 'invalid_contact' } }
      const password = validatePassword(body.password)
      if (!password) return { status: 400, body: { error: 'invalid_password' } }
      if (db.users.some((u) => u.contactNorm === contact.norm)) return { status: 409, body: { error: 'already_exists' } }
      const platform = normalizePlatform(body.platform)
      const progress = sanitizeProgress(body.progress)
      const name = (typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 80) : progress.name || '').trim()
      if (name) progress.name = name
      const now = new Date().toISOString()
      const user: LocalUser = {
        id: randomHex(12),
        contactType: contact.type,
        contactNorm: contact.norm,
        contactDisplay: contact.display,
        name,
        passwordHash: await hashPassword(password),
        platform,
        createdAt: now,
        lastSeenAt: now,
        progress,
      }
      db.users.push(user)
      const d = today()
      bump(d, 'signups', 1)
      bump(d, `signups:${contact.type}`, 1)
      const token = await issueSession(user.id, platform)
      save()
      return { status: 200, body: { token, user: pubUser(user), progress } }
    },
    async login(body: Record<string, unknown>) {
      const contact = normalizeContact(body.contact)
      const password = typeof body.password === 'string' ? body.password : ''
      if (!contact || !password) return { status: 400, body: { error: 'bad_request' } }
      const user = db.users.find((u) => u.contactNorm === contact.norm)
      if (!user || !(await verifyPassword(password, user.passwordHash))) {
        return { status: 401, body: { error: 'invalid_credentials' } }
      }
      const platform = normalizePlatform(body.platform)
      const merged = mergeProgress(user.progress, sanitizeProgress(body.progress))
      user.name = (merged.name || user.name).trim()
      if (user.name) merged.name = user.name
      user.platform = platform
      user.lastSeenAt = new Date().toISOString()
      user.progress = merged
      const token = await issueSession(user.id, platform)
      save()
      return { status: 200, body: { token, user: pubUser(user), progress: merged } }
    },
    async sync(authHeader: string | undefined, body: Record<string, unknown>) {
      const s = await findSession(authHeader)
      if (!s) return { status: 401, body: { error: 'unauthorized' } }
      const incoming = sanitizeProgress(body.progress)
      const next = body.merge === true ? mergeProgress(s.user.progress, incoming) : incoming
      s.user.name = (typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 80) : next.name || s.user.name).trim()
      if (s.user.name) next.name = s.user.name
      s.user.platform = normalizePlatform(body.platform)
      s.user.lastSeenAt = new Date().toISOString()
      s.user.progress = next
      save()
      return { status: 200, body: { ok: true, user: pubUser(s.user), progress: next } }
    },
    async telemetry(authHeader: string | undefined, body: Record<string, unknown>) {
      const rawDevice = typeof body.deviceId === 'string' ? body.deviceId.trim() : ''
      const event = normalizeEvent(body.event)
      if (rawDevice.length < 6 || rawDevice.length > 128 || !event) return { status: 400, body: { error: 'bad_request' } }
      const platform = normalizePlatform(body.platform)
      const pathStr = typeof body.path === 'string' ? body.path.trim().slice(0, 120) : '/'
      const d = today()
      const deviceHash = (await sha256Hex(rawDevice)).slice(0, 24)
      const key = `${d}|${deviceHash}`
      const sess = await findSession(authHeader)
      const now = new Date().toISOString()
      const existing = db.devices[key]
      if (!existing) {
        db.devices[key] = { day: d, deviceHash, platform, userId: sess?.user.id, lastPath: pathStr, eventsCount: 1, updatedAt: now }
        bump(d, 'dau', 1)
        bump(d, `dau:${platform}`, 1)
      } else {
        existing.eventsCount += 1
        existing.platform = platform
        if (sess?.user.id) existing.userId = sess.user.id
        existing.lastPath = pathStr
        existing.updatedAt = now
      }
      if (sess?.user) sess.user.lastSeenAt = now
      bump(d, 'events_total', 1)
      bump(d, `event:${event}`, 1)
      save()
      return { status: 200, body: { ok: true } }
    },
    adminOverview() {
      const d = today()
      const days30 = lastNDays(30)
      const day30Start = days30[0]
      const day7Start = days30[days30.length - 7]
      const devs7 = new Set<string>()
      const devs30 = new Set<string>()
      const devsToday = new Set<string>()
      const platDevices: Record<string, Set<string>> = { web: new Set(), android: new Set(), windows: new Set() }
      for (const dev of Object.values(db.devices)) {
        if (dev.day >= day30Start) {
          devs30.add(dev.deviceHash)
          platDevices[dev.platform]?.add(dev.deviceHash)
        }
        if (dev.day >= day7Start) devs7.add(dev.deviceHash)
        if (dev.day === d) devsToday.add(dev.deviceHash)
      }
      const featureTotals: Record<string, number> = {}
      const series = days30.map((dayStr) => {
        const get = (m: string) => db.metrics[`${dayStr}|${m}`] ?? 0
        return {
          day: dayStr,
          dau: get('dau'),
          signups: get('signups'),
          events: get('events_total'),
          aiChat: get('ai_chat'),
          aiLexicon: get('ai_lexicon'),
        }
      })
      for (const [k, v] of Object.entries(db.metrics)) {
        const [dayStr, metric] = k.split('|')
        if (dayStr >= day30Start && metric?.startsWith('event:')) {
          const ev = metric.slice(6)
          featureTotals[ev] = (featureTotals[ev] ?? 0) + v
        }
      }
      const totals = db.users.reduce(
        (acc, u) => {
          const c = progressCounts(u.progress)
          acc.lessons += c.lessonsDone
          acc.marks += c.marksCount
          acc.notes += c.notesCount
          acc.words += c.wordsCount
          return acc
        },
        { lessons: 0, marks: 0, notes: 0, words: 0 },
      )
      const platformsUsers: Record<string, number> = { web: 0, android: 0, windows: 0 }
      for (const u of db.users) platformsUsers[u.platform] = (platformsUsers[u.platform] ?? 0) + 1
      const recentActive = Object.values(db.devices)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 15)
        .map((r) => {
          const u = r.userId ? db.users.find((x) => x.id === r.userId) : undefined
          return {
            day: r.day,
            platform: r.platform,
            lastPath: r.lastPath,
            eventsCount: r.eventsCount,
            updatedAt: r.updatedAt,
            userName: u?.name ?? null,
            contactDisplay: u?.contactDisplay ?? null,
          }
        })
      return {
        generatedAt: new Date().toISOString(),
        kpis: {
          totalUsers: db.users.length,
          phoneUsers: db.users.filter((u) => u.contactType === 'phone').length,
          emailUsers: db.users.filter((u) => u.contactType === 'email').length,
          signupsToday: db.users.filter((u) => u.createdAt.startsWith(d)).length,
          signups7d: db.users.filter((u) => u.createdAt.slice(0, 10) >= day7Start).length,
          dauToday: devsToday.size,
          active7d: devs7.size,
          active30d: devs30.size,
          eventsToday: db.metrics[`${d}|events_total`] ?? 0,
          aiChatToday: db.metrics[`${d}|ai_chat`] ?? 0,
          aiLexiconToday: db.metrics[`${d}|ai_lexicon`] ?? 0,
          totalLessonsDone: totals.lessons,
          totalMarks: totals.marks,
          totalNotes: totals.notes,
          totalWords: totals.words,
        },
        dailySeries: series,
        platforms: {
          devices30d: { web: platDevices.web.size, android: platDevices.android.size, windows: platDevices.windows.size },
          users: platformsUsers,
        },
        features30d: featureTotals,
        recentActive,
      }
    },
    adminUsers(q = '', platform = '', type = '') {
      const qn = q.trim().toLowerCase()
      const filtered = db.users
        .filter((u) => (!qn || u.name.toLowerCase().includes(qn) || u.contactDisplay.toLowerCase().includes(qn)) && (!platform || u.platform === platform) && (!type || u.contactType === type))
        .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt))
        .map(pubUser)
      return { total: filtered.length, users: filtered }
    },
  }
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return null
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  })
}

function lexiconCacheKey(ar: string, fa?: string, fullAr?: string, fullFa?: string): string {
  const normAr = ar.replace(/\s+/g, ' ').trim()
  const normFa = (fa ?? '').replace(/\s+/g, ' ').trim()
  const normFull = (fullAr ?? '').replace(/\s+/g, ' ').trim()
  const normFullFa = (fullFa ?? '').replace(/\s+/g, ' ').trim()
  const hex = crypto.createHash('sha256').update(`${normAr}\n---\n${normFa}\n---\n${normFull}\n---\n${normFullFa}`).digest('hex')
  return `lex:v3:${hex.slice(0, 24)}`
}

async function streamGeminiResponse(
  res: Response,
  systemInstruction: string,
  contents: { role: 'user' | 'model'; parts: { text: string }[] }[],
  thinkingLevel: ThinkingLevel = ThinkingLevel.LOW,
  onComplete?: (fullText: string) => void,
): Promise<void> {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Connection', 'keep-alive')
  res.flushHeaders()

  const send = (data: unknown) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`)
  }

  const ai = getAiClient()
  if (!ai) {
    send({ error: 'unset' })
    res.end()
    return
  }

  try {
    const stream = await ai.models.generateContentStream({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel },
      },
    })

    let fullText = ''
    let blocked = false

    for await (const chunk of stream) {
      const c = chunk as GenerateContentResponse
      if (c.promptFeedback?.blockReason) blocked = true
      const finish = c.candidates?.[0]?.finishReason
      if (finish === 'SAFETY' || finish === 'PROHIBITED_CONTENT') blocked = true
      const piece = c.text
      if (piece) {
        fullText += piece
        send({ t: piece })
      }
    }

    if (!blocked && onComplete) onComplete(fullText)
    send(blocked ? { error: 'refusal' } : { done: true })
  } catch (err) {
    const status = (err as { status?: number })?.status
    send({ error: status === 429 || (status && status >= 500) ? 'busy' : 'failed' })
  } finally {
    res.end()
  }
}

async function handleChat(req: Request, res: Response, backend: ReturnType<typeof createLocalBackend>): Promise<void> {
  const input = parseChatBody(req.body)
  if (!input) {
    res.status(400).json({ error: 'bad_request' })
    return
  }

  const ip = req.ip || 'local'
  const day = today()
  if (!takeQuota(`all:${day}`, Number(process.env.DAILY_TOTAL) || 400)) {
    res.status(429).json({ error: 'daily_total' })
    return
  }
  if (!takeQuota(`ip:${day}:${ip}`, Number(process.env.DAILY_PER_USER) || 20)) {
    res.status(429).json({ error: 'daily_user' })
    return
  }
  backend.bump(day, 'ai_chat', 1)

  const messages: Msg[] = input.messages.map((m) => ({ ...m }))
  if (input.context) {
    const text = contextText(input.context)
    if (text) {
      messages[0].content = `<متن و منبع>\n${text}\n</متن و منبع>\n\nپرسش خواننده:\n${messages[0].content}`
    }
  }

  const contents = messages.map((m) => ({
    role: (m.role === 'assistant' ? 'model' : 'user') as 'user' | 'model',
    parts: [{ text: m.content }],
  }))

  await streamGeminiResponse(res, SYSTEM, contents)
}

async function handleLexicon(req: Request, res: Response, backend: ReturnType<typeof createLocalBackend>): Promise<void> {
  const input = parseLexiconBody(req.body)
  if (!input) {
    res.status(400).json({ error: 'bad_request' })
    return
  }

  const cacheKey = lexiconCacheKey(input.ar, input.fa, input.fullAr, input.fullFa)
  if (!input.refresh) {
    const cached = kvGet(cacheKey)
    if (cached) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      res.send(`data: ${JSON.stringify({ t: cached })}\n\ndata: ${JSON.stringify({ done: true, cached: true })}\n\n`)
      return
    }
  }

  const ip = req.ip || 'local'
  const day = today()
  if (!takeQuota(`lex-all:${day}`, Number(process.env.DAILY_LEXICON_TOTAL) || 600)) {
    res.status(429).json({ error: 'daily_total' })
    return
  }
  if (!takeQuota(`lex-ip:${day}:${ip}`, Number(process.env.DAILY_LEXICON_PER_USER) || 30)) {
    res.status(429).json({ error: 'daily_user' })
    return
  }
  backend.bump(day, 'ai_lexicon', 1)

  const contents = [{ role: 'user' as const, parts: [{ text: lexiconPrompt(input) }] }]
  await streamGeminiResponse(res, LEXICON_SYSTEM, contents, ThinkingLevel.MEDIUM, (fullText) => {
    const trimmed = fullText.trim()
    if (trimmed.length >= 80) {
      kvPut(cacheKey, trimmed, 60 * 60 * 24 * 30)
    }
  })
}

let booksGenerating: Promise<void> | null = null
function ensureBooksGenerated(): Promise<void> {
  const booksIndex = path.join(appDir, 'public', 'books', 'index.json')
  if (fs.existsSync(booksIndex)) return Promise.resolve()
  if (booksGenerating) return booksGenerating
  booksGenerating = new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, ['--max-old-space-size=2048', path.join(rootDir, 'scripts', 'build-books.mjs')], {
      cwd: rootDir,
      stdio: 'inherit',
    })
    child.on('error', reject)
    child.on('exit', (code) => {
      booksGenerating = null
      if (code === 0) resolve()
      else reject(new Error(`build-books exited with code ${code}`))
    })
  })
  return booksGenerating
}

const STATIC_EXT_RE = /\.(?:js|mjs|css|json|png|jpg|jpeg|webp|svg|ico|woff2?|ttf|webmanifest|map|txt|xml|mp4)$/i

async function startServer(): Promise<void> {
  const isDevLifecycle = process.env.npm_lifecycle_event === 'dev' || process.env.NODE_ENV === 'development'
  const isProd = process.env.NODE_ENV === 'production' || (!isDevLifecycle && fs.existsSync(path.join(distDir, 'index.html')))
  const backend = createLocalBackend(path.join(rootDir, '.data', 'mishkat-local-db.json'))
  const adminSecret = process.env.ADMIN_SECRET || (isProd ? '' : 'mishkat-dev-admin')

  const isAdmin = (req: Request) => {
    if (!adminSecret) return false
    const auth = req.headers.authorization || ''
    if (!auth.toLowerCase().startsWith('bearer ')) return false
    return timingSafeEqualStr(auth.slice(7).trim(), adminSecret)
  }

  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1)

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    next()
  })

  app.use(express.json({ limit: '256kb' }))

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      mode: isProd ? 'production' : 'development',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    })
  })

  app.post('/api/auth/register', async (req, res) => {
    const out = await backend.register((req.body ?? {}) as Record<string, unknown>)
    res.status(out.status).json(out.body)
  })
  app.post('/api/auth/login', async (req, res) => {
    const out = await backend.login((req.body ?? {}) as Record<string, unknown>)
    res.status(out.status).json(out.body)
  })
  app.get('/api/auth/me', async (req, res) => {
    const s = await backend.findSession(req.headers.authorization)
    if (!s) return void res.status(401).json({ error: 'unauthorized' })
    res.json({ user: backend.pubUser(s.user), progress: s.user.progress })
  })
  app.post('/api/auth/sync', async (req, res) => {
    const out = await backend.sync(req.headers.authorization, (req.body ?? {}) as Record<string, unknown>)
    res.status(out.status).json(out.body)
  })
  app.post('/api/auth/logout', async (req, res) => {
    const h = req.headers.authorization || ''
    if (h.toLowerCase().startsWith('bearer ')) {
      const th = await sha256Hex(h.slice(7).trim())
      backend.db.sessions = backend.db.sessions.filter((x) => x.tokenHash !== th)
      backend.save()
    }
    res.json({ ok: true })
  })
  app.post('/api/telemetry', async (req, res) => {
    const out = await backend.telemetry(req.headers.authorization, (req.body ?? {}) as Record<string, unknown>)
    res.status(out.status).json(out.body)
  })
  app.get('/api/admin/overview', (req, res) => {
    if (!isAdmin(req)) return void res.status(401).json({ error: 'unauthorized' })
    res.json(backend.adminOverview())
  })
  app.get('/api/admin/users', (req, res) => {
    if (!isAdmin(req)) return void res.status(401).json({ error: 'unauthorized' })
    res.json(backend.adminUsers(String(req.query.q ?? ''), String(req.query.platform ?? ''), String(req.query.type ?? '')))
  })

  app.post('/api/chat', (req, res) => {
    void handleChat(req, res, backend)
  })
  app.post('/api/lexicon', (req, res) => {
    void handleLexicon(req, res, backend)
  })
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'not_found' })
  })

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite')
    const vite = await createViteServer({
      root: appDir,
      configFile: path.join(appDir, 'vite.config.ts'),
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : undefined,
      },
      appType: 'spa',
    })
    app.use(vite.middlewares)
  } else {
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('sw.js') || filePath.endsWith('index.html') || filePath.endsWith('manifest.webmanifest')) {
            res.setHeader('Cache-Control', 'no-cache')
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
          }
        },
      }),
    )
    const publicBooksDir = path.join(appDir, 'public', 'books')
    if (fs.existsSync(publicBooksDir)) {
      app.use('/books', express.static(publicBooksDir, { maxAge: '7d' }))
    }
    app.get('*splat', (req, res) => {
      if (req.path.startsWith('/books/') || req.path.startsWith('/assets/') || req.path.startsWith('/icons/') || STATIC_EXT_RE.test(req.path)) {
        res.status(404).end()
        return
      }
      res.setHeader('Cache-Control', 'no-cache')
      res.sendFile(path.join(distDir, 'index.html'))
    })
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mishkat server running on http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'})`)
    void ensureBooksGenerated().catch((err) => {
      console.error('Background book generation failed:', err)
    })
  })
}

if (!process.env.NODE_TEST_CONTEXT) {
  void startServer()
}
