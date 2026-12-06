import { useState } from 'react'
import { artTazhibFolio, heroSanctuary, OrnamentDivider, ShamsaMedallion, TazhibCorner } from './BrandLogo'
import { copyText, toast } from './share'
import { Icon, Sheet } from './ui'

export interface PosterPiece {
  id: string
  kicker: string
  ar: string
  fa: string
  gist?: string
  source: string
  kind: 'quran' | 'nahj'
}

type PosterEdition = 'tazhib' | 'mihrab' | 'samarkand'

const EDITIONS: { id: PosterEdition; label: string; desc: string }[] = [
  { id: 'tazhib', label: 'تذهیب لاجورد و زر', desc: 'حاشیهٔ شمسه‌دار صفوی روی لاجورد و زمرد' },
  { id: 'mihrab', label: 'محراب مشکات', desc: 'پرتو چراغ در طاق مقرنص و کاشی لاجوردی' },
  { id: 'samarkand', label: 'کاغذ سمرقند', desc: 'نسخهٔ روشنِ موزه‌ای روی کاغذ دست‌ساز' },
]

function wrapCanvasLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  let cur = ''
  for (const word of text.trim().split(/\s+/)) {
    const candidate = cur ? `${cur} ${word}` : word
    if (ctx.measureText(candidate).width > maxWidth && cur) {
      lines.push(cur)
      cur = word
    } else {
      cur = candidate
    }
  }
  if (cur) lines.push(cur)
  return lines
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

export function PosterStudio({
  open,
  onClose,
  pieces,
  initialIndex = 0,
}: {
  open: boolean
  onClose: () => void
  pieces: PosterPiece[]
  initialIndex?: number
}) {
  const [pieceIdx, setPieceIdx] = useState(initialIndex)
  const [prevSync, setPrevSync] = useState({ open, initialIndex })
  const [edition, setEdition] = useState<PosterEdition>('tazhib')
  const [useGist, setUseGist] = useState(false)
  const [saving, setSaving] = useState(false)

  if (prevSync.open !== open || prevSync.initialIndex !== initialIndex) {
    setPrevSync({ open, initialIndex })
    if (open) setPieceIdx(initialIndex)
  }

  const safeIdx = pieceIdx < pieces.length ? pieceIdx : 0
  const active = pieces[safeIdx]
  if (!active) return null

  const cleanAr = active.ar.replace(/^[\s۰-۹٠-٩0-9]+[.\-–]\s*/, '').trim()
  const shownFa = useGist && active.gist ? active.gist : active.fa

  const exportPosterPng = async () => {
    if (saving) return
    setSaving(true)
    try {
      await document.fonts.ready
      const W = 1080
      const H = 1440
      const cv = document.createElement('canvas')
      cv.width = W
      cv.height = H
      const ctx = cv.getContext('2d')!

      if (edition === 'samarkand') {
        const bg = ctx.createLinearGradient(0, 0, W, H)
        bg.addColorStop(0, '#faf6ec')
        bg.addColorStop(0.5, '#f4ecdc')
        bg.addColorStop(1, '#ebe0ca')
        ctx.fillStyle = bg
        ctx.fillRect(0, 0, W, H)
      } else {
        const artSrc = edition === 'tazhib' ? artTazhibFolio : heroSanctuary
        const img = await loadImage(artSrc)
        if (img) {
          const scale = Math.max(W / img.width, H / img.height)
          const dw = img.width * scale
          const dh = img.height * scale
          ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh)
        }
        const scrim = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, H * 0.68)
        if (edition === 'tazhib') {
          scrim.addColorStop(0, 'rgba(5, 22, 34, 0.78)')
          scrim.addColorStop(0.65, 'rgba(6, 20, 38, 0.82)')
          scrim.addColorStop(1, 'rgba(5, 14, 28, 0.58)')
        } else {
          scrim.addColorStop(0, 'rgba(6, 26, 22, 0.84)')
          scrim.addColorStop(0.7, 'rgba(7, 20, 38, 0.88)')
          scrim.addColorStop(1, 'rgba(4, 12, 24, 0.92)')
        }
        ctx.fillStyle = scrim
        ctx.fillRect(0, 0, W, H)
      }

      const isLight = edition === 'samarkand'
      const gold = isLight ? '#966d12' : '#e8cb76'
      const arColor = isLight ? '#0a3b2c' : '#fffaf0'
      const faColor = isLight ? '#1c2421' : '#f2ead9'
      const subColor = isLight ? '#55605c' : 'rgba(241, 217, 140, 0.88)'

      // کادر ظریف دوخطی موزه‌ای
      ctx.strokeStyle = gold
      ctx.globalAlpha = isLight ? 0.55 : 0.72
      ctx.lineWidth = 2.5
      ctx.strokeRect(64, 64, W - 128, H - 128)
      ctx.globalAlpha = isLight ? 0.3 : 0.4
      ctx.lineWidth = 1.2
      ctx.strokeRect(80, 80, W - 160, H - 160)
      ctx.globalAlpha = 1

      ctx.direction = 'rtl'
      ctx.textAlign = 'center'

      // سرلوحه
      ctx.fillStyle = gold
      ctx.font = '700 28px "Vazirmatn", sans-serif'
      ctx.fillText(active.kicker, W / 2, 185)

      // محاسبهٔ پویای اندازهٔ قلم برای جلوگیری از هم‌پوشانی با پاورقی پوستر در متون بلند
      const arText = active.kind === 'quran' ? `﴿ ${cleanAr} ﴾` : cleanAr
      let arSize = 52
      ctx.font = `${arSize}px "ArParen", "Amiri Quran", "Amiri", serif`
      let arWrapped = wrapCanvasLines(ctx, arText, W - 240)
      while (arWrapped.length > 5 && arSize > 36) {
        arSize -= 4
        ctx.font = `${arSize}px "ArParen", "Amiri Quran", "Amiri", serif`
        arWrapped = wrapCanvasLines(ctx, arText, W - 220)
      }
      arWrapped = arWrapped.slice(0, 6)

      let faSize = 36
      ctx.font = `700 ${faSize}px "Vazirmatn", sans-serif`
      let faWrapped = wrapCanvasLines(ctx, shownFa, W - 240)
      while (arWrapped.length * (arSize * 1.65) + faWrapped.length * (faSize * 1.65) > H - 560 && faSize > 26) {
        faSize -= 2
        ctx.font = `700 ${faSize}px "Vazirmatn", sans-serif`
        faWrapped = wrapCanvasLines(ctx, shownFa, W - 220)
      }
      const faStep = Math.round(faSize * 1.66)
      const maxFaLines = Math.max(3, Math.floor((H - 220 - (290 + arWrapped.length * Math.round(arSize * 1.68) + 86)) / faStep))
      faWrapped = faWrapped.slice(0, maxFaLines)

      // متن عربی
      ctx.fillStyle = arColor
      ctx.font = `${arSize}px "ArParen", "Amiri Quran", "Amiri", serif`
      let y = 300
      const arStep = Math.round(arSize * 1.68)
      for (const line of arWrapped) {
        ctx.fillText(line, W / 2, y)
        y += arStep
      }

      // خط جداکنندهٔ زرین
      y += 20
      ctx.strokeStyle = gold
      ctx.globalAlpha = 0.55
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(W / 2 - 140, y)
      ctx.lineTo(W / 2 + 140, y)
      ctx.stroke()
      ctx.globalAlpha = 1
      y += 60

      // ترجمه یا جان کلام فارسی
      ctx.fillStyle = faColor
      ctx.font = `700 ${faSize}px "Vazirmatn", sans-serif`
      for (const line of faWrapped) {
        ctx.fillText(line, W / 2, y)
        y += faStep
      }

      // منبع و نشان مشکات در پایین پوستر
      ctx.fillStyle = subColor
      ctx.font = '600 28px "Vazirmatn", sans-serif'
      ctx.fillText(active.source, W / 2, H - 155)

      ctx.fillStyle = gold
      ctx.font = '800 26px "Vazirmatn", sans-serif'
      ctx.fillText('مِشکات · نگارستان کلام و خرد', W / 2, H - 108)

      const blob: Blob | null = await new Promise((r) => cv.toBlob((b) => r(b), 'image/png'))
      if (!blob) throw new Error('canvas failed')
      const file = new File([blob], `mishkat-poster-${edition}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: active.source })
          return
        } catch {
          /* fallback to download */
        }
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `mishkat-poster-${edition}.png`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 4000)
      toast('پوستر با کیفیت بالا ذخیره شد')
    } catch {
      toast('ساخت پوستر با خطا روبه‌رو شد')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} label="نگارخانهٔ پوستر مِشکات">
      <div className="ps-studio">
        <header className="ps-head">
          <div>
            <span className="eyebrow">نگارخانهٔ پوستر نور</span>
            <h3 className="h2" style={{ marginTop: 4 }}>
              طراحی پوستر تذهیب برای ذخیره یا هم‌رسانی
            </h3>
          </div>
        </header>

        {pieces.length > 1 && (
          <div className="ps-source-tabs" role="tablist" aria-label="انتخاب متن پوستر">
            {pieces.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={safeIdx === idx}
                className={`ps-tab-btn ${safeIdx === idx ? 'on' : ''}`}
                onClick={() => setPieceIdx(idx)}
              >
                {item.kind === 'quran' ? 'آیهٔ امروز' : 'حکمت نهج‌البلاغه'}
              </button>
            ))}
          </div>
        )}

        <div className="ps-editions" role="radiogroup" aria-label="سبک هنری پوستر">
          {EDITIONS.map((ed) => (
            <button
              key={ed.id}
              type="button"
              role="radio"
              aria-checked={edition === ed.id}
              className={`ps-ed-card ${edition === ed.id ? 'on' : ''}`}
              onClick={() => setEdition(ed.id)}
            >
              <b>{ed.label}</b>
              <small>{ed.desc}</small>
            </button>
          ))}
        </div>

        {/* پیش‌نمایش زندهٔ بوم پوستر با نسبت ۳:۴ موزه‌ای در قاب مخملی */}
        <div className="ps-stage-mat">
          <div
            className={`ps-canvas-preview ed-${edition}`}
            style={
              edition === 'tazhib'
                ? { backgroundImage: `url(${artTazhibFolio})` }
                : edition === 'mihrab'
                  ? { backgroundImage: `url(${heroSanctuary})` }
                  : undefined
            }
          >
            <div className="ps-canvas-scrim" />
            <div className="ps-canvas-frame">
              <TazhibCorner className="tc-tr" />
              <TazhibCorner className="tc-tl" />
              <TazhibCorner className="tc-br" />
              <TazhibCorner className="tc-bl" />

              <div className="ps-top-seal">
                <ShamsaMedallion size={34} />
                <span>{active.kicker}</span>
              </div>

              <p className={active.kind === 'quran' ? 'quran ps-ar' : 'arabic ps-ar'} lang="ar" dir="rtl">
                {active.kind === 'quran' ? `﴿ ${cleanAr} ﴾` : cleanAr}
              </p>

              <OrnamentDivider className="ps-divider" />

              <p className="ps-fa">{shownFa}</p>

              <footer className="ps-foot">
                <span>{active.source}</span>
                <span aria-hidden>·</span>
                <b>مِشکات</b>
              </footer>
            </div>
          </div>
        </div>

        {active.gist && (
          <div className="ps-caption-toggle">
            <span>متن فارسی روی پوستر:</span>
            <div className="ps-mini-seg" role="group" aria-label="نوع متن فارسی">
              <button type="button" className={!useGist ? 'on' : ''} onClick={() => setUseGist(false)}>
                ترجمهٔ کامل
              </button>
              <button type="button" className={useGist ? 'on' : ''} onClick={() => setUseGist(true)}>
                جانِ کلام کوتاه
              </button>
            </div>
          </div>
        )}

        <div className="ps-actions">
          <button type="button" className="btn btn-gold" onClick={() => void exportPosterPng()} disabled={saving}>
            {Icon.download} {saving ? 'در حال نگارگری پوستر…' : 'دریافت پوستر با کیفیت بالا (PNG)'}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => void copyText(`${cleanAr}\n\n${shownFa}\n— ${active.source}`, 'متن پوستر رونوشت شد')}
          >
            رونوشت متن
          </button>
        </div>
      </div>
    </Sheet>
  )
}
