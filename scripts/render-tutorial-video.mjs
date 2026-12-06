// تولید خودکار ویدیوی آموزشی فارسی مِشکات (1280x720 MP4 همراه با گویندگی فارسی و زیرنویس هماهنگ)
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const distDir = path.join(root, 'app', 'dist')
const outDir = path.join(distDir, 'tutorial')
fs.mkdirSync(outDir, { recursive: true })

const SCENES = [
  {
    id: 'home',
    title: 'نگارستان خانه و آیهٔ امروز',
    narration: 'به مِشکات خوش آمدید؛ نگارستانِ آرامِ مطالعهٔ قرآن، نهج‌البلاغه و احادیث. در صفحهٔ خانه، آیه و حکمت روز، جست‌وجوی فوری و قطب‌نمای حال‌وهوا همیشه در دسترس شماست.',
    subtitle: 'معرفی میز مطالعهٔ مِشکات: آیه و حکمت روز، جست‌وجوی فوری و دسترسی سریع به کتب اصلی',
  },
  {
    id: 'account',
    title: 'ثبت‌نام با موبایل یا ایمیل و حفظ دفتر',
    narration: 'با ثبت‌نام رایگان از طریق شمارهٔ موبایل یا ایمیل، تمام نشان‌ها، یادداشت‌ها و واژه‌نامهٔ شخصی شما در وب، اندروید و ویندوز همگام و همیشگی می‌شود.',
    subtitle: 'ثبت‌نام سریع با شماره تلفن همراه یا ایمیل + همگام‌سازی ابری بین همهٔ دستگاه‌ها',
  },
  {
    id: 'quran',
    title: 'قرآن کریم و پخش تلاوت ۵ قاری',
    narration: 'در بخش قرآن کریم، ۱۱۴ سوره با خط خوانا، ترجمهٔ روان و تلاوت آیه‌به‌آیه با صدای پنج قاری برجسته، تنظیم سرعت، تکرار برای حفظ و حالت خواندنِ ساده یا کامل آماده است.',
    subtitle: '۱۱۴ سورهٔ قرآن کریم · پخش تلاوت با ۵ قاری، تنظیم سرعت، تکرار آیات و حالت ساده/کامل',
  },
  {
    id: 'lexicon',
    title: 'کارگاه بازترجمهٔ عمیق و دام‌های ترجمه',
    narration: 'در کنار هر آیه و حکمت، کارگاه بازترجمه از دایرهٔ لغات کهن عربی، ریشهٔ واژگان و جدول پنج‌ستونهٔ دام‌های ترجمه را نشان می‌دهد تا دچار برداشت اشتباه نشوید.',
    subtitle: 'واکاوی لغوی عمیق: جدول ۵ستونهٔ ریشه، معنای نخستین، بافت جمله و هشدار دام ترجمه',
  },
  {
    id: 'prism',
    title: 'آزمایشگاه منشور واژگان',
    narration: 'در منشور واژگان می‌توانید ریشه‌های پُرچالشی مثل فتنه، قاسط، ظن و صبر را در سه لایهٔ معنایی ببینید، برداشتتان را بسنجید و کاربردشان را در سه کتاب مقایسه کنید.',
    subtitle: 'منشور واژگان: تحلیل سه‌لایهٔ معنا + ترازوی سنجش برداشت + هم‌آوایی در قرآن و حدیث',
  },
  {
    id: 'library',
    title: 'کتابخانهٔ ۴۵ جلدی و زنجیرهٔ اعتبار',
    narration: 'کتابخانهٔ جامع مِشکات ۴۵ جلد کتاب شامل نهج‌البلاغه، غررالحکم، صحیفهٔ سجادیه و کتب اربعه را با متن عربی دست‌نخورده و شناسنامهٔ دقیق سند در اختیار شما می‌گذارد.',
    subtitle: 'کتابخانهٔ ۴۵ جلدی با متن اصلی دست‌نخورده، درجه‌بندی سند و منشور اصالت',
  },
  {
    id: 'lessons',
    title: 'درس‌نامه‌های گام‌به‌گام زندگی',
    narration: 'چهل درس‌نامهٔ کاربردی برای آرامش دل، مدیریت خشم و تصمیم‌گیریِ روزمره، همراه با تمرین عملی و پرسشِ آینه برای ثبت تأملات شخصی شما طراحی شده است.',
    subtitle: '۴۰ درس‌نامهٔ گام‌به‌گام بر پایهٔ آیه و روایت با تمرین عملی و دفترچهٔ تأمل',
  },
  {
    id: 'chat',
    title: 'هم‌صحبت هوشمند و نوار بازگشت دقیق',
    narration: 'هر جا پرسشی داشتید از هم‌صحبت هوشمند بپرسید و با نوار طلایی بازگشت، تنها با یک کلیک دقیقاً روی همان سطر و جایگاه مطالعه‌تان برگردید.',
    subtitle: 'هم‌صحبت هوشمند متنی + نوار بازگشت دقیق به همان جمله و اسکرول قبلی',
  },
  {
    id: 'poster',
    title: 'نگارخانهٔ پوستر تذهیب و ۴ پوستهٔ چشم‌نواز',
    narration: 'آیات و حکمت‌های روز را در سه طرحِ تذهیب به‌صورت پوستر باکیفیت ذخیره کنید و در تنظیمات میان چهار پوستهٔ سمرقند، مرمر، باغ یشم و شبستان لاجورد جابه‌جا شوید.',
    subtitle: 'ساخت و دانلود پوستر تذهیب (PNG) · مدیریت یادداشت‌ها و ۴ پوستهٔ شب و روز',
  },
]

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.webmanifest': 'application/manifest+json',
}

function startStaticServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0]
      let filePath = path.join(distDir, cleanUrl === '/' ? 'index.html' : decodeURIComponent(cleanUrl))
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, 'index.html')
      }
      const ext = path.extname(filePath).toLowerCase()
      res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' })
      fs.createReadStream(filePath).pipe(res)
    })
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address()
      resolve({ srv, port: addr.port })
    })
  })
}

function synthesizeAudio(text, outMp3) {
  for (const voice of ['fa-IR-FaridNeural', 'fa-IR-DilaraNeural']) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        execFileSync('edge-tts', ['--voice', voice, '--rate=+4%', '--text', text, '--write-media', outMp3], {
          stdio: 'pipe',
          timeout: 30000,
        })
        if (fs.existsSync(outMp3) && fs.statSync(outMp3).size > 2000) return voice
      } catch {
        /* try next */
      }
    }
  }
  try {
    execFileSync('gtts-cli', [text, '-l', 'fa', '-o', outMp3], { stdio: 'pipe', timeout: 30000 })
    if (fs.existsSync(outMp3) && fs.statSync(outMp3).size > 2000) return 'gTTS-fa'
  } catch {
    /* fallback silence */
  }
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', '10', '-q:a', '5', outMp3], {
    stdio: 'pipe',
  })
  return 'silence'
}

function probeDurationMs(mp3Path) {
  try {
    const raw = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', mp3Path], {
      encoding: 'utf8',
    }).trim()
    const sec = Number(raw)
    return Number.isFinite(sec) && sec > 1 ? Math.ceil(sec * 1000) : 10000
  } catch {
    return 10000
  }
}

async function run() {
  const pwEntry = process.env.PW_PATH ? pathToFileURL(process.env.PW_PATH).href : 'playwright'
  const { chromium } = await import(pwEntry)
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mishkat-vid-'))
  console.log('1/3 تولید صدای گویندهٔ فارسی برای ۹ فصل...')
  const audioTracks = SCENES.map((s, idx) => {
    const mp3 = path.join(tmpDir, `scene-${idx}.mp3`)
    const engine = synthesizeAudio(s.narration, mp3)
    const durationMs = probeDurationMs(mp3)
    console.log(`  فصل ${idx + 1}: ${s.title} (${(durationMs / 1000).toFixed(1)}s, ${engine})`)
    return { ...s, mp3, durationMs }
  })

  const { srv, port } = await startStaticServer()
  const baseUrl = `http://127.0.0.1:${port}/`
  const videoDir = path.join(tmpDir, 'raw-video')
  fs.mkdirSync(videoDir, { recursive: true })

  console.log('2/3 ضبط راهنمای تعاملی از محیط واقعی برنامه...')
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
  })
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    locale: 'fa-IR',
    recordVideo: { dir: videoDir, size: { width: 1280, height: 720 } },
  })
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem('mishkat.intro', '1')
      localStorage.setItem(
        'mishkat.progress.v1',
        JSON.stringify({
          onboarded: true,
          name: 'همراه مِشکات',
          theme: 'paper',
          completed: {},
          habits: [],
          journal: [],
          programs: {},
          saved: [],
          marks: [],
          notes: {},
          savedWords: [],
          masteredRoots: [],
        }),
      )
    } catch {
      /* ignore */
    }
  })

  const page = await context.newPage()
  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)

  const setOverlay = async (stepIdx, scene) => {
    await page.evaluate(
      ({ n, total, title, sub }) => {
        let hud = document.getElementById('mk-tut-hud')
        if (!hud) {
          hud = document.createElement('div')
          hud.id = 'mk-tut-hud'
          hud.dir = 'rtl'
          Object.assign(hud.style, {
            position: 'fixed',
            bottom: '16px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: '999999',
            width: 'min(920px, calc(100vw - 48px))',
            padding: '12px 20px',
            borderRadius: '18px',
            background: 'linear-gradient(115deg, rgba(6,24,42,0.93), rgba(10,54,39,0.93))',
            border: '1px solid rgba(225,188,92,0.68)',
            boxShadow: '0 18px 40px rgba(0,0,0,0.45)',
            color: '#fffdf5',
            fontFamily: 'Vazirmatn, sans-serif',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
            pointerEvents: 'none',
          })
          document.documentElement.appendChild(hud)
        }
        const faDigits = (v) => String(v).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d])
        hud.innerHTML =
          `<div style="display:flex;align-items:center;gap:10px;">` +
          `<span style="padding:2px 10px;border-radius:999px;background:rgba(212,175,55,0.22);border:1px solid rgba(212,175,55,0.65);color:#f1d98c;font-size:12px;font-weight:800;">فصل ${faDigits(n)} از ${faDigits(total)} · ${title}</span>` +
          `</div>` +
          `<div style="font-size:15.5px;font-weight:700;line-height:1.65;color:#faf6ec;">${sub}</div>`
      },
      { n: stepIdx + 1, total: SCENES.length, title: scene.title, sub: scene.subtitle },
    )
  }

  const startMs = Date.now()
  const chaptersOut = []
  const audioEvents = []

  const runScene = async (idx, actions) => {
    const tr = audioTracks[idx]
    const delayMs = Date.now() - startMs + 350
    chaptersOut.push({ id: tr.id, title: tr.title, startSec: Number((delayMs / 1000).toFixed(2)) })
    audioEvents.push({ file: tr.mp3, delayMs })
    await setOverlay(idx, tr)
    const sceneEnd = Date.now() + tr.durationMs + 950
    await actions()
    const rem = sceneEnd - Date.now()
    if (rem > 100) await page.waitForTimeout(rem)
  }

  // فصل ۱: خانه
  await runScene(0, async () => {
    await page.waitForTimeout(1600)
    await page.evaluate(() => window.scrollTo({ top: 440, behavior: 'smooth' }))
    await page.waitForTimeout(2200)
    await page.evaluate(() => window.scrollTo({ top: 980, behavior: 'smooth' }))
    await page.waitForTimeout(2200)
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
  })

  // فصل ۲: ثبت‌نام با موبایل یا ایمیل
  await runScene(1, async () => {
    await page.click('.mk-acct-btn').catch(() => {})
    await page.waitForTimeout(1800)
    await page.fill('input[placeholder*="سارا"]', 'سارا احمدی').catch(() => {})
    await page.fill('input[aria-label="شماره تلفن یا ایمیل"]', '09123456789').catch(() => {})
    await page.waitForTimeout(2400)
    await page.click('.sheet-close').catch(() => {})
    await page.waitForTimeout(500)
  })

  // فصل ۳: قرآن و تلاوت
  await runScene(2, async () => {
    await page.evaluate(() => { location.hash = '#/quran' })
    await page.waitForTimeout(2000)
    await page.evaluate(() => { location.hash = '#/quran/94' })
    await page.waitForTimeout(2800)
    await page.evaluate(() => { location.hash = '#/' })
    await page.waitForTimeout(400)
  })

  // فصل ۴: واکاوی لغوی و دام‌های ترجمه
  await runScene(3, async () => {
    await page.evaluate(() => { location.hash = '#/book/Nahj-al-Balagha-Radi/2/0' })
    await page.waitForTimeout(2400)
    await page.locator('.tr-lens-opt.lexical').first().click({ timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(2800)
    await page.evaluate(() => { location.hash = '#/' })
    await page.waitForTimeout(400)
  })

  // فصل ۵: منشور واژگان
  await runScene(4, async () => {
    await page.evaluate(() => { location.hash = '#/prism?r=ftn' })
    await page.waitForTimeout(2400)
    await page.evaluate(() => window.scrollTo({ top: 380, behavior: 'smooth' }))
    await page.waitForTimeout(2400)
  })

  // فصل ۶: کتابخانه و زنجیره اعتبار
  await runScene(5, async () => {
    await page.evaluate(() => { location.hash = '#/library' })
    await page.waitForTimeout(2400)
    await page.evaluate(() => { location.hash = '#/trust' })
    await page.waitForTimeout(2400)
  })

  // فصل ۷: درس‌نامه‌ها
  await runScene(6, async () => {
    await page.evaluate(() => { location.hash = '#/lesson/anger-key' })
    await page.waitForTimeout(2000)
    await page.evaluate(() => document.querySelector('.study-scroll')?.scrollTo({ top: 450, behavior: 'smooth' }))
    await page.waitForTimeout(2600)
    await page.evaluate(() => { location.hash = '#/' })
    await page.waitForTimeout(400)
  })

  // فصل ۸: هم‌صحبت هوشمند و نوار بازگشت
  await runScene(7, async () => {
    await page.evaluate(() => { location.hash = '#/chat' })
    await page.waitForTimeout(2200)
    await page.fill('#chat-input', 'فرق صبر جمیل و صبر معمولی در قرآن چیست؟').catch(() => {})
    await page.waitForTimeout(2200)
  })

  // فصل ۹: نگارخانه پوستر و تنظیمات
  await runScene(8, async () => {
    await page.evaluate(() => { location.hash = '#/' })
    await page.waitForTimeout(1200)
    await page.locator('button:has-text("نگارخانهٔ پوستر امروز")').first().click({ timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(2200)
    await page.click('.sheet-close', { timeout: 3000 }).catch(() => {})
    await page.waitForTimeout(500)
    await page.evaluate(() => { location.hash = '#/settings' })
    await page.waitForTimeout(2200)
  })

  const rawVideoPath = await page.video().path()
  await context.close()
  await browser.close()
  srv.close()

  console.log('3/3 ترکیب تصویر و صدای فارسی به فایل MP4 با کیفیت بالا...')
  const outMp4 = path.join(outDir, 'mishkat-tutorial-fa.mp4')
  const ffArgs = ['-y', '-i', rawVideoPath]
  for (const ev of audioEvents) ffArgs.push('-i', ev.file)

  const filters = []
  const mixInputs = []
  audioEvents.forEach((ev, idx) => {
    const label = `a${idx}`
    filters.push(`[${idx + 1}:a]adelay=${ev.delayMs}|${ev.delayMs}[${label}]`)
    mixInputs.push(`[${label}]`)
  })
  filters.push(`${mixInputs.join('')}amix=inputs=${audioEvents.length}:normalize=0,volume=1.15[aout]`)

  ffArgs.push(
    '-filter_complex',
    filters.join(';'),
    '-map',
    '0:v',
    '-map',
    '[aout]',
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '22',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-movflags',
    '+faststart',
    '-shortest',
    outMp4,
  )

  execFileSync('ffmpeg', ffArgs, { stdio: 'inherit', timeout: 180000 })
  fs.writeFileSync(path.join(outDir, 'chapters.json'), JSON.stringify(chaptersOut, null, 2))
  fs.rmSync(tmpDir, { recursive: true, force: true })
  const sizeMb = (fs.statSync(outMp4).size / (1024 * 1024)).toFixed(2)
  console.log(`ویدیوی آموزشی آماده شد: ${outMp4} (${sizeMb} MB)`)
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
