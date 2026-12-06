import test from 'node:test'
import assert from 'node:assert/strict'
import { norm } from '../app/src/books'
import { parse, href } from '../app/src/router'
import { formatLexiconPlain, getBuiltinLexicon, parseLexicon, segmentTarget, splitArabicSentences, type LexiconTarget } from '../app/src/lexicon'
import { findRootEntry, scanSemanticTraps, SEMANTIC_ATLAS } from '../app/src/data/semantic-atlas'
import { migrateTheme, dayKey } from '../app/src/store'
import { ensureWritableFetch } from '../app/src/fetch-guard'
import { CHAPTERS, LESSONS } from '../app/src/data/lesson-index'
import { chapterArtKeyOf, LESSON_ART_KEYS, lessonArtKeyOf } from '../app/src/data/lesson-art'
import {
  captureActiveReadingSpot,
  clearReadingSpot,
  computeEffectiveShown,
  consumeMatchingSpot,
  getReadingSpot,
  getViewState,
  isDetourRoute,
  normalizeBasePath,
  resolveReturnAction,
  saveViewState,
  setReadingSpot,
} from '../app/src/reading-spot'
import { isNativeApp, safeExternalUrl } from '../app/src/url-safety'
import { resolveChatUrl } from '../app/src/chat'
import { createLocalBackend, parseChatBody, parseLexiconBody, sanitizeChatContext } from '../server'
import { hashPassword, mergeProgress, normalizeContact, verifyPassword } from '../worker/src/shared'

test('ensureWritableFetch upgrades getter-only fetch on object and prototype so extension assignment succeeds', () => {
  const baseFetch = () => 'base'
  const proto: Record<string, unknown> = {}
  Object.defineProperty(proto, 'fetch', {
    configurable: true,
    get() {
      return baseFetch
    },
  })
  const win = Object.create(proto) as { fetch: () => string }

  assert.throws(() => {
    win.fetch = () => 'wrapped'
  }, TypeError)

  ensureWritableFetch(win)
  assert.equal(win.fetch(), 'base')

  const orig = win.fetch
  win.fetch = () => `${orig()}+ext`
  assert.equal(win.fetch(), 'base+ext')
})

test('norm strips Arabic diacritics and normalizes Persian/Arabic letters', () => {
  assert.equal(norm('بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ'), 'بسم الله الرحمن الرحیم')
  assert.equal(norm('الصَّلاةُ كَالصِّيامِ'), 'الصلاه کالصیام')
})

test('router parse resolves tabs, surahs, book chapters, prism routes, and query params', () => {
  const home = parse('#/')
  assert.equal(home.tab, 'home')
  assert.equal(home.view, null)

  const surah = parse('#/quran/24/35')
  assert.equal(surah.tab, null)
  assert.deepEqual(surah.view, { kind: 'surah', n: 24, ayah: 35 })

  const outOfRangeSurah = parse('#/quran/999')
  assert.equal(outOfRangeSurah.tab, 'quran')
  assert.equal(outOfRangeSurah.view, null)

  const zeroSurah = parse('#/quran/0')
  assert.equal(zeroSurah.tab, 'quran')
  assert.equal(zeroSurah.view, null)

  const chapter = parse('#/book/ghurar/9/3?i=1519')
  assert.deepEqual(chapter.view, { kind: 'chapter', book: 'ghurar', sec: 9, ch: 3, focus: 1519 })

  const search = parse('#/search?q=%D8%B5%D8%A8%D8%B1')
  assert.equal(search.tab, 'search')
  assert.equal(search.q.get('q'), 'صبر')

  const prism = parse('#/prism?r=qst')
  assert.equal(prism.tab, 'prism')
  assert.equal(prism.q.get('r'), 'qst')
  assert.equal(href.prism('ftn'), '/prism?r=ftn')
  assert.equal(href.prism(undefined, 'صبر'), '/prism?q=%D8%B5%D8%A8%D8%B1')

  const adminRoute = parse('#/admin')
  assert.equal(adminRoute.tab, 'admin')
  assert.equal(adminRoute.view, null)

  assert.equal(href.chapter('Nahj-al-Balagha-Radi', 2, 0, 1), '/book/Nahj-al-Balagha-Radi/2/0?i=1')
})

test('parseLexicon extracts summary, 5-column lexical traps, matched sentence excerpt, and fallback summary', () => {
  const raw = `[[خلاصه]]
گشایش بزرگ در دلِ همان یک دشواریِ مشخص همراه توست، نه پس از پایان کامل آن.

[[ترجمه_رایج_بخش]]
همانا با سختی آسانی است.

[[ترجمه]]
همانا به همراهِ آن دشواریِ معهود، گشایشی بزرگ هست.

[[واژگان]]
إِنَّ | حرف مبنی · حرف مشبهة بالفعل | تأکید و تحقیق خبر | تثبیت قطعی وعده | —
الْعُسْرِ | ع-س-ر · اسم معرفه به ال عهد | تنگی و دشواری | همان تنگنای شناخته‌شده | نادیده گرفتن ال عهد در ترجمه‌های رایج
فِتْنَةٌ | ف-ت-ن · اسم نکره | گداختن طلا در کوره برای عیارسنجی | آزمون خالص‌کننده | در فارسی امروز به معنای آشوب سیاسی فهمیده می‌شود

[[سنجش]]
ترجمهٔ رایج هم معیتِ «مَعَ» را کمرنگ کرده و هم تفاوت معرفه و نکره را نشان نداده است.

[[برداشت]]
آسانی پس از پایان کامل سختی می‌آید | گشایش هم‌زمان و در دلِ همان دشواری حضور دارد

[[شرح]]
در این جمله «الْعُسْر» معرفه و «يُسْرًا» نکره آمده است.`

  const parsed = parseLexicon(raw)
  assert.match(parsed.summary, /گشایش بزرگ/)
  assert.equal(parsed.matchedFa, 'همانا با سختی آسانی است.')
  assert.equal(parsed.retranslation, 'همانا به همراهِ آن دشواریِ معهود، گشایشی بزرگ هست.')
  assert.equal(parsed.words.length, 3)
  assert.equal(parsed.words[0].word, 'إِنَّ')
  assert.equal(parsed.words[0].trap, undefined)
  assert.equal(parsed.words[1].trap, 'نادیده گرفتن ال عهد در ترجمه‌های رایج')
  assert.match(parsed.words[2].trap ?? '', /آشوب/)
  assert.equal(parsed.misreads.length, 1)
  assert.match(parsed.explanation, /معرفه/)

  // Fallback summary when [[خلاصه]] is omitted in older cached entries
  const legacyParsed = parseLexicon(`[[ترجمه]]\nبازترجمهٔ دقیق.\n\n[[شرح]]\nنخستین جملهٔ روشنِ شرح برای فهم آسان. جملهٔ دوم تکمیلی.`)
  assert.match(legacyParsed.summary, /نخستین جملهٔ روشن/)

  const plain = formatLexiconPlain({ id: 'q:94:6', title: 'انشراح، آیهٔ ۶', ar: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا' }, parsed)
  assert.match(plain, /جانِ کلام به زبان روشن:/)
  assert.match(plain, /ترجمهٔ مرسوم:\nهمانا با سختی آسانی است/)
  assert.match(plain, /دام ترجمه: نادیده گرفتن ال عهد/)
})

test('scanSemanticTraps and findRootEntry detect Classical Arabic false friends and addad accurately', () => {
  assert.ok(SEMANTIC_ATLAS.length >= 18)

  const trapsHikmat1 = scanSemanticTraps('وَقَالَ عَلَيْهِ السَّلَامُ: كُنْ فِي الْفِتْنَةِ كَابْنِ اللَّبُونِ')
  assert.ok(trapsHikmat1.some((e) => e.id === 'ftn'))

  const trapsJinn15 = scanSemanticTraps('وَأَمَّا الْقَاسِطُونَ فَكَانُوا لِجَهَنَّمَ حَطَبًا')
  assert.ok(trapsJinn15.some((e) => e.id === 'qst'))

  const trapsBaqarah45 = scanSemanticTraps('وَاسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ ۚ وَإِنَّهَا لَكَبِيرَةٌ إِلَّا عَلَى الْخَاشِعِينَ الَّذِينَ يَظُنُّونَ')
  assert.ok(trapsBaqarah45.some((e) => e.id === 'sbr'))
  assert.ok(trapsBaqarah45.some((e) => e.id === 'znn'))

  assert.equal(scanSemanticTraps('').length, 0)
  assert.equal(findRootEntry('qst')?.id, 'qst')
  assert.equal(findRootEntry('الْفِتْنَةِ')?.id, 'ftn')
})

test('splitArabicSentences splits multi-clause Quranic waqf verses, medium sayings, and merges speech intros', () => {
  // Short single-clause saying stays unsplit
  assert.deepEqual(splitArabicSentences('قيمة كل امرئ ما يحسنه.'), [])

  // Quranic verse with waqf signs splits into clean clauses
  const ayah255 =
    'ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ ۚ لَا تَأْخُذُهُۥ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُۥ مَا فِى ٱلسَّمَٰوَٰتِ وَمَا فِى ٱلْأَرْضِ'
  const ayahParts = splitArabicSentences(ayah255)
  assert.equal(ayahParts.length, 3)

  // Speech intro ("وَقَالَ عَلَيْهِ السَّلَامُ:") merges into sentence 1 rather than standing alone
  const hadith =
    'وَقَالَ عَلَيْهِ السَّلَامُ: كُنْ فِي الْفِتْنَةِ كَابْنِ اللَّبُونِ، لَا ظَهْرٌ فَيُرْكَبَ، وَلَا ضَرْعٌ فَيُحْلَبَ.'
  const hadithParts = splitArabicSentences(hadith)
  assert.ok(hadithParts.length >= 2)
  assert.match(hadithParts[0], /كُنْ فِي الْفِتْنَةِ/)
})

test('segmentTarget creates per-sentence target while preserving parent fullAr and fullFa for translation critique', () => {
  const base: LexiconTarget = {
    id: 'b:Nahj-al-Balagha-Radi:1',
    title: 'نهج‌البلاغه، حکمت ۱',
    ar: 'جملة أولى طويلة في الحكمة؛ وجملة ثانية في البصيرة والتدبر.',
    fa: 'جملهٔ نخست در حکمت؛ و جملهٔ دوم در بصیرت و تدبر.',
    kind: 'nahj',
  }
  const sentences = splitArabicSentences(base.ar)
  assert.equal(sentences.length, 2)

  const seg0 = segmentTarget(base, sentences, 0)
  assert.equal(seg0.id, 'b:Nahj-al-Balagha-Radi:1:seg:0')
  assert.equal(seg0.ar, sentences[0])
  assert.equal(seg0.fullAr, base.ar)
  assert.equal(seg0.fa, undefined)
  assert.equal(seg0.fullFa, base.fa)
  assert.equal(segmentTarget(base, sentences, 'all'), base)
})

test('getBuiltinLexicon resolves curated classical Arabic entries with summary, 5-column traps, and misreads', () => {
  const raad11Raw = getBuiltinLexicon({
    id: 'home:ayah:13:11',
    title: 'رعد، آیهٔ ۱۱',
    ar: 'إِنَّ اللَّهَ لَا يُغَيِّرُ مَا بِقَوْمٍ حَتَّىٰ يُغَيِّرُوا مَا بِأَنْفُسِهِمْ',
    kind: 'quran',
  })
  assert.ok(raad11Raw)
  const raad11 = parseLexicon(raad11Raw)
  assert.ok(raad11.summary.length > 15)
  assert.ok(raad11.retranslation.length > 15)
  assert.ok(raad11.words.length >= 6)
  assert.ok(raad11.words.some((w) => w.trap && w.trap.includes('سرنوشت')))
  assert.ok(raad11.misreads.length >= 2)

  const inshirah6Raw = getBuiltinLexicon({
    id: 'q:94:6',
    title: 'انشراح، آیهٔ ۶',
    ar: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    kind: 'quran',
  })
  assert.ok(inshirah6Raw)
  assert.ok(parseLexicon(inshirah6Raw).summary.length > 15)

  const hikmat1Raw = getBuiltinLexicon({
    id: 'b:Nahj-al-Balagha-Radi:2:0:0',
    title: 'نهج‌البلاغه، حکمت ۱',
    ar: 'وَقَالَ عَلَيْهِ السَّلَامُ: كُنْ فِي الْفِتْنَةِ كَابْنِ اللَّبُونِ، لَا ظَهْرٌ فَيُرْكَبَ، وَلَا ضَرْعٌ فَيُحْلَبَ.',
    kind: 'nahj',
  })
  assert.ok(hikmat1Raw)
  const hikmat1 = parseLexicon(hikmat1Raw)
  assert.ok(hikmat1.words.some((w) => w.root.includes('ف-ت-ن')))

  const hikmat462Raw = getBuiltinLexicon({
    id: 'b:Nahj-al-Balagha-Radi:462',
    title: 'نهج‌البلاغه، حکمت ۴۶۲',
    ar: 'وَقَالَ (عليه \u200fالسلام): رُبَّ مَفْتُونٍ بِحُسْنِ الْقَوْلِ فِيهِ.',
    kind: 'nahj',
  })
  assert.ok(hikmat462Raw)
  assert.ok(parseLexicon(hikmat462Raw).words.length >= 4)
})

test('migrateTheme maps legacy theme ids and dayKey formats YYYY-MM-DD', () => {
  assert.equal(migrateTheme('parchment'), 'paper')
  assert.equal(migrateTheme('isfahan'), 'night')
  assert.equal(migrateTheme('sage'), 'sage')
  assert.equal(dayKey(new Date(2026, 11, 3)), '2026-12-03')
})

test('every lesson and chapter maps explicitly to a museum gallery artwork key without legacy covers', () => {
  assert.equal(LESSONS.length, 40)
  assert.equal(CHAPTERS.length, 5)

  const chapterKeys = new Set(CHAPTERS.map((c) => chapterArtKeyOf(c.id)))
  assert.equal(chapterKeys.size, 5)

  for (const lesson of LESSONS) {
    assert.ok(lesson.id in LESSON_ART_KEYS, `missing explicit gallery key for lesson ${lesson.id}`)
    assert.equal(typeof lesson.verified, 'boolean')
    const key = lessonArtKeyOf(lesson.id)
    assert.ok(key && !key.includes('covers/'), `invalid gallery key for ${lesson.id}: ${key}`)
  }
  assert.equal(lessonArtKeyOf('anger-key'), 'calm-sanctuary')
  assert.equal(lessonArtKeyOf('opportunity'), 'hope-horizon')
})

test('reading-spot normalizes reader base paths, computes synchronous deep-focus slices, and resolves clean return navigation', () => {
  assert.equal(normalizeBasePath('/quran/2/255'), '/quran/2')
  assert.equal(normalizeBasePath('#/book/Nahj-al-Balagha-Radi/2/0?i=45'), '/book/Nahj-al-Balagha-Radi/2/0')
  assert.equal(normalizeBasePath('/lesson/anger-key'), '/lesson/anger-key')
  assert.equal(isDetourRoute('/chat/new'), true)
  assert.equal(isDetourRoute('/prism?r=ftn'), true)
  assert.equal(isDetourRoute('/book/ghurar/0/0'), false)

  // Deep item past initial STEP=20 is synchronously included on first render!
  assert.equal(
    computeEffectiveShown({ stateShown: 20, focusIndex: 44, step: 20, total: 480 }),
    56,
  )
  assert.equal(
    computeEffectiveShown({ stateShown: 20, focusIndex: -1, restoredShown: 80, step: 20, total: 480 }),
    80,
  )
  assert.equal(
    computeEffectiveShown({ stateShown: 20, focusIndex: 475, step: 20, total: 480 }),
    480,
  )

  clearReadingSpot()
  const spot = setReadingSpot({
    path: '/book/Nahj-al-Balagha-Radi/2/0?i=45',
    label: 'نهج‌البلاغه، حکمت ۴۵',
    scrollTop: 3420,
    anchorSelector: '[data-i="45"]',
    minShown: 52,
  })
  assert.equal(spot.basePath, '/book/Nahj-al-Balagha-Radi/2/0')
  assert.equal(getReadingSpot()?.scrollTop, 3420)
  assert.equal(getViewState('/book/Nahj-al-Balagha-Radi/2/0')?.shown, 52)

  // Detour calls from inside /chat or /prism do not overwrite original reading spot
  const preserved = captureActiveReadingSpot({ path: '/chat/new', label: 'گفت‌وگو' })
  assert.equal(preserved?.path, '/book/Nahj-al-Balagha-Radi/2/0?i=45')

  assert.deepEqual(resolveReturnAction(spot, '/book/Nahj-al-Balagha-Radi/2/0?i=45'), {
    mode: 'back',
    targetPath: '/book/Nahj-al-Balagha-Radi/2/0?i=45',
  })
  assert.deepEqual(resolveReturnAction(spot, '/prism?r=ftn'), {
    mode: 'go',
    targetPath: '/book/Nahj-al-Balagha-Radi/2/0?i=45',
  })

  // Unrelated reader does not consume the saved spot
  assert.equal(consumeMatchingSpot('/quran/2'), null)
  assert.ok(getReadingSpot())

  // Matching reader consumes and clears the active ReturnSpotBar while staying StrictMode-idempotent within mount window
  const consumed = consumeMatchingSpot('/book/Nahj-al-Balagha-Radi/2/0')
  assert.equal(consumed?.scrollTop, 3420)
  assert.equal(getReadingSpot(), null)
  const strictModeSecondPass = consumeMatchingSpot('/book/Nahj-al-Balagha-Radi/2/0')
  assert.equal(strictModeSecondPass?.scrollTop, 3420)
  clearReadingSpot()
  assert.equal(consumeMatchingSpot('/book/Nahj-al-Balagha-Radi/2/0'), null)

  saveViewState('/quran/2', { scrollTop: 5890, extra: { mode: 'both' } })
  assert.equal(getViewState('/quran/2/255')?.scrollTop, 5890)
})

test('safeExternalUrl and server chat/lexicon parsers block unsafe URLs and malformed context payloads', () => {
  assert.equal(safeExternalUrl('https://tanzil.net/#2:255'), 'https://tanzil.net/#2:255')
  assert.equal(safeExternalUrl('http://thaqalayn.net/hadith/1/2/3'), 'http://thaqalayn.net/hadith/1/2/3')
  assert.equal(safeExternalUrl('javascript:alert(1)'), undefined)
  assert.equal(safeExternalUrl('data:text/html,<script>alert(1)</script>'), undefined)
  assert.equal(safeExternalUrl(''), undefined)

  // Malformed words array and javascript: url in chat context are safely sanitized without throwing
  const sanitized = sanitizeChatContext({
    title: '  نهج‌البلاغه، حکمت ۱  ',
    ar: 'كُنْ فِي الْفِتْنَةِ',
    words: ['bad-entry', [123, 456], ['الْفِتْنَةِ', 'آزمون و کورهٔ عیارسنجی']],
    url: 'javascript:evil()',
  })
  assert.ok(sanitized)
  assert.equal(sanitized.title, 'نهج‌البلاغه، حکمت ۱')
  assert.deepEqual(sanitized.words, [['الْفِتْنَةِ', 'آزمون و کورهٔ عیارسنجی']])
  assert.equal(sanitized.url, undefined)

  const parsedChat = parseChatBody({
    messages: [{ role: 'user', content: 'معنای فتنه در این حکمت چیست؟' }],
    context: {
      title: 'حکمت ۱',
      words: [null, ['فتنه', 'آزمودن طلا در آتش']],
      url: 'https://thaqalayn.net/book/1',
    },
  })
  assert.ok(parsedChat)
  assert.equal(parsedChat.messages.length, 1)
  assert.deepEqual(parsedChat.context?.words, [['فتنه', 'آزمودن طلا در آتش']])
  assert.equal(parsedChat.context?.url, 'https://thaqalayn.net/book/1')

  // Rejects assistant-first or empty messages
  assert.equal(parseChatBody({ messages: [{ role: 'assistant', content: 'سلام' }] }), null)
  assert.equal(parseLexiconBody({ ar: 'ا' }), null)
  assert.ok(parseLexiconBody({ ar: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا', kind: 'quran' }))
})

test('isNativeApp and resolveChatUrl route web, GitHub Pages, Electron app://, and Capacitor Android accurately', () => {
  const g = globalThis as unknown as { window?: unknown }
  const prevWindow = g.window
  try {
    // Node / SSR fallback -> /api
    delete g.window
    assert.equal(isNativeApp(), false)
    assert.equal(resolveChatUrl(), '/api')

    // Full-stack web origin (e.g. AI Studio / Express server) -> same-origin /api
    g.window = { location: { protocol: 'https:', hostname: 'mishkat.example.com' } }
    assert.equal(isNativeApp(), false)
    assert.equal(resolveChatUrl(), '/api')

    // GitHub Pages -> Worker URL
    g.window = { location: { protocol: 'https:', hostname: 'yasinfadayiee.github.io' } }
    assert.equal(isNativeApp(), false)
    assert.match(resolveChatUrl(), /^https:\/\/mishkat-chat\./)

    // Windows Electron app:// -> Worker URL
    g.window = { location: { protocol: 'app:', hostname: 'mishkat' } }
    assert.equal(isNativeApp(), true)
    assert.match(resolveChatUrl(), /^https:\/\/mishkat-chat\./)

    // Capacitor Android (https://localhost + Capacitor.isNativePlatform) -> Worker URL, NOT /api
    g.window = {
      location: { protocol: 'https:', hostname: 'localhost' },
      Capacitor: { isNativePlatform: () => true },
    }
    assert.equal(isNativeApp(), true)
    assert.match(resolveChatUrl(), /^https:\/\/mishkat-chat\./)
  } finally {
    if (prevWindow === undefined) delete g.window
    else g.window = prevWindow
  }
})

test('normalizeContact, password hashing, progress merge, and auth/telemetry/admin backend work cleanly', async () => {
  assert.deepEqual(normalizeContact('۰۹۱۲-۳۴۵-۶۷۸۹'), {
    type: 'phone',
    norm: '+989123456789',
    display: '09123456789',
  })
  assert.deepEqual(normalizeContact(' +989351112233 '), {
    type: 'phone',
    norm: '+989351112233',
    display: '09351112233',
  })
  assert.deepEqual(normalizeContact('User.Name@Example.COM'), {
    type: 'email',
    norm: 'user.name@example.com',
    display: 'user.name@example.com',
  })
  assert.equal(normalizeContact('not-a-contact'), null)

  const hash = await hashPassword('secret123')
  assert.equal(await verifyPassword('secret123', hash), true)
  assert.equal(await verifyPassword('wrongpass', hash), false)

  const merged = mergeProgress(
    { name: 'سارا', completed: { 'anger-key': '2026-12-01' }, marks: [{ key: 'q:1:1', title: 'حمد', text: '...', at: '2026-12-01' }] },
    { completed: { hope: '2026-12-06' }, marks: [{ key: 'q:2:255', title: 'بقره', text: '...', at: '2026-12-06' }] },
  )
  assert.equal(merged.name, 'سارا')
  assert.equal(Object.keys(merged.completed ?? {}).length, 2)
  assert.equal(merged.marks?.length, 2)

  const backend = createLocalBackend()
  const regPhone = await backend.register({
    contact: '۰۹۱۲۳۴۵۶۷۸۹',
    password: 'mishkat2026',
    name: 'کاربر موبایل',
    platform: 'android',
    progress: { completed: { 'anger-key': '2026-12-06' } },
  })
  assert.equal(regPhone.status, 200)

  const dup = await backend.register({ contact: '+989123456789', password: 'anotherpass' })
  assert.equal(dup.status, 409)

  const regEmail = await backend.register({
    contact: 'reader@mishkat.ir',
    password: 'mishkat2026',
    name: 'کاربر ایمیل',
    platform: 'web',
  })
  assert.equal(regEmail.status, 200)

  await backend.telemetry(undefined, { deviceId: 'device-abc-123', platform: 'android', event: 'quran', path: '/quran/2' })
  await backend.telemetry(undefined, { deviceId: 'device-web-999', platform: 'web', event: 'prism', path: '/prism' })

  const ov = backend.adminOverview()
  assert.equal(ov.kpis.totalUsers, 2)
  assert.equal(ov.kpis.phoneUsers, 1)
  assert.equal(ov.kpis.emailUsers, 1)
  assert.equal(ov.kpis.dauToday, 2)
  assert.equal(ov.features30d.quran, 1)
  assert.equal(ov.features30d.prism, 1)

  const usersList = backend.adminUsers('موبایل', 'android', 'phone')
  assert.equal(usersList.total, 1)
  assert.equal(usersList.users[0].contactDisplay, '09123456789')
})




