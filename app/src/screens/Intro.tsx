import { m } from 'framer-motion'
import { useEffect } from 'react'
import { heroSanctuary, MishkatEmblem, MishkatLockup } from '../BrandLogo'
import { NUR } from '../data/verses'
import { LightDust, Rays } from '../fx'

/** صحنهٔ آغاز: محراب زمردین و کتابِ گشوده روشن می‌شوند و آیهٔ نور کلمه‌به‌کلمه ظاهر می‌شود */
export function Intro({ onDone, short }: { onDone: () => void; short?: boolean }) {
  const words = NUR.arabic.split(' ')
  const verseStart = 0.85
  const total = short ? 0.9 : verseStart + words.length * 0.16 + 2.2

  useEffect(() => {
    const t = setTimeout(onDone, total * 1000)
    return () => clearTimeout(t)
  }, [onDone, total])

  if (short)
    return (
      <m.div className="intro intro-brand" onClick={onDone} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
        <div className="intro-sanctuary-img" style={{ backgroundImage: `url(${heroSanctuary})` }} />
        <div className="intro-emerald-bg" />
        <m.div className="intro-center-short" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }}>
          <MishkatLockup variant="vertical" tone="gold" size="md" />
        </m.div>
      </m.div>
    )

  return (
    <m.div className="intro intro-brand" onClick={onDone} exit={{ opacity: 0, scale: 1.03 }} transition={{ duration: 0.7 }}>
      <div className="intro-sanctuary-img" style={{ backgroundImage: `url(${heroSanctuary})` }} />
      <div className="intro-emerald-bg" />
      <Rays />
      <LightDust density={60} />

      <div className="intro-stage">
        <m.div
          className="intro-emblem-wrap"
          initial={{ opacity: 0, scale: 0.88, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 1.05, ease: [0.2, 0.7, 0.2, 1] }}
        >
          <MishkatEmblem tone="gold" size={146} />
        </m.div>

        <div className="intro-verse quran" lang="ar">
          {words.map((w, i) => (
            <m.span
              key={i}
              initial={{ opacity: 0, y: 8, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ delay: verseStart + i * 0.16, duration: 0.6 }}
            >
              {w}&nbsp;
            </m.span>
          ))}
        </div>

        <m.div
          className="intro-title-brand"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: verseStart + words.length * 0.16 + 0.15, duration: 0.85 }}
        >
          <MishkatLockup variant="wordmark" tone="gold" size="lg" />
          <small>نورِ کلام، برای زندگی</small>
        </m.div>
      </div>

      <m.span className="intro-skip" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.0 }}>
        برای ورود ضربه بزن
      </m.span>
    </m.div>
  )
}
