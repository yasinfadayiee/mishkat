import { m } from 'framer-motion'
import { bgTrustSeal, MishkatEmblem, TazhibCorner } from '../BrandLogo'
import { lessons } from '../data/lessons'
import { fa } from '../store'
import { Icon } from '../ui'

export function Trust({ back }: { back: () => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header className="mk-section-hero emerald-veil" style={{ backgroundImage: `url(${bgTrustSeal})`, marginBottom: 0 }}>
        <TazhibCorner className="tc-tr" />
        <TazhibCorner className="tc-bl" />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ maxWidth: 680 }}>
            <button className="btn btn-gold" style={{ marginBottom: 12, padding: '6px 14px' }} onClick={back}>
              {Icon.back} بازگشت
            </button>
            <div className="eyebrow">زنجیرهٔ اعتبار · منشور اصالت</div>
            <h1 className="h1" style={{ marginTop: 4 }}>
              هر کلمه، با سند
            </h1>
            <p>کسی که بر اساس این متن‌ها زندگی‌اش را تغییر می‌دهد، حق دارد بداند هر جمله از کجا آمده است. مشکات بر چهار اصل استوار است:</p>
          </div>
          <MishkatEmblem tone="gold" size={76} />
        </div>
      </header>

      <div className="trust-grid">
        {[
          ['متن اصلی دست نمی‌خورد', 'متن آیات عیناً از نسخهٔ عثمانی «تنزیل» آورده می‌شود. متن ۳۹ کتاب حدیث شیعه (کتب اربعه، نهج‌البلاغه، آثار شیخ صدوق و دیگران) عیناً از پایگاه «ثقلین»، صحیفهٔ سجادیه از ویکی‌نبشتهٔ عربی، و صحیح بخاری و مسلم از نسخهٔ عمومی آن‌ها آمده است. فایل کتاب‌ها مستقیم از همین منابع ساخته می‌شود و متن عربی هرگز دستی ویرایش نمی‌شود.'],
          ['درجهٔ سند پنهان نمی‌شود', 'برای احادیث کافی، نظر علامه مجلسی در «مرآة العقول» دربارهٔ سند (صحیح، حسن، مجهول، ضعیف) کنار حدیث نمایش داده می‌شود؛ حتی وقتی ضعیف است. حدیث ضعیف‌السند فقط به‌عنوان شاهد کنار آیه یا روایت معتبر می‌آید.'],
          ['ترجمه و توضیح از هم جدا هستند', 'ترجمهٔ قرآن از آیت‌الله مکارم شیرازی است. ترجمهٔ فارسی احادیث، «توضیح ساده»، شرح جمله‌به‌جمله و پرسش‌های «آینه» برداشت و توضیح است، نه متن معصوم، و جدا از متن اصلی نشان داده می‌شود. همچنین کنار ترجمهٔ هر بخش و جمله، گزینهٔ مستقل «واکاوی لغوی و بازترجمهٔ عمیق» قرار دارد تا خواننده بتواند ترجمهٔ رایج را مستقیم با ریشه و دایرهٔ لغات عربی بسنجد و دچار برداشت اشتباه نشود.'],
          ['هر توضیح، پیش از انتشار عمومی بازبینی می‌شود', 'توضیحات و مثال‌ها پیش‌نویس تیم مشکات است و پیش از انتشار عمومی باید به تأیید کارشناس دینی برسد. هر کس می‌تواند با دکمهٔ «تطبیق با منبع» متن را خودش ببیند.'],
        ].map(([t, b], k) => (
          <m.div key={k} className="card point" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: k * 0.05 }}>
            <div className="num">{fa(k + 1)}</div>
            <div>
              <h4>{t}</h4>
              <p>{b}</p>
            </div>
          </m.div>
        ))}
      </div>

      <section>
        <div className="mk-sec-head">
          <h2>وضعیت بازبینی درس‌نامه‌ها</h2>
        </div>
        <div className="card" style={{ padding: 6 }}>
          {lessons.map((l) => (
            <div key={l.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '12px 16px', borderBottom: '1px dashed var(--line)', flexWrap: 'wrap' }}>
              <b style={{ flex: 1, minWidth: 160 }}>{l.title}</b>
              <span className="trust-status-meta">
                <em className="ok">✓ متن تطبیق‌شده با منبع</em>
                {' · '}
                <em className={l.review.explanation === 'verified' ? 'ok' : 'warn'}>
                  {l.review.explanation === 'verified' ? '✓ توضیح تأییدشده' : 'توضیح در انتظار بازبینی کارشناس'}
                </em>
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="card" style={{ padding: 22, lineHeight: 2.2, fontSize: 14.5 }}>
        <h2 className="h2" style={{ marginBottom: 10 }}>
          منابع رسمی
        </h2>
        <div>
          متن قرآن: <a href="https://tanzil.net" target="_blank" rel="noreferrer">Tanzil.net</a> (نسخهٔ عثمانی، بدون تغییر)، ترجمه: آیت‌الله ناصر مکارم شیرازی
        </div>
        <div>
          احادیث شیعه: <a href="https://thaqalayn.net" target="_blank" rel="noreferrer">Thaqalayn.net</a>، درجهٔ سند: علامه محمدباقر مجلسی، مرآة العقول
        </div>
        <div>
          احادیث اهل سنت: صحیح بخاری و صحیح مسلم (<a href="https://sunnah.com" target="_blank" rel="noreferrer">Sunnah.com</a>)
        </div>
        <div>
          تلاوت: مشاری راشد العفاسی، شهریار پرهیزگار، محمدصدیق منشاوی، عبدالباسط عبدالصمد و محمود خلیل حصری، از <a href="https://everyayah.com" target="_blank" rel="noreferrer">EveryAyah.com</a>
        </div>
        <div>
          غررالحکم و تحف‌العقول: پیکرهٔ آزاد <a href="https://github.com/OpenITI" target="_blank" rel="noreferrer">OpenITI</a>، صحیفهٔ سجادیه: <a href="https://ar.wikisource.org/wiki/الصحيفة_السجادية" target="_blank" rel="noreferrer">ویکی‌نبشتهٔ عربی</a>
        </div>
        <div dir="ltr" style={{ textAlign: 'left', fontSize: 12.5, color: 'var(--muted)', marginTop: 8 }}>
          Quran text: Tanzil Quran Text (Uthmani, Version 1.1). Copyright (C) 2007-2021 Tanzil Project. License: Creative Commons Attribution 3.0. Translation: Naser Makarem Shirazi, via tanzil.net (non-commercial use).
        </div>
      </section>
    </div>
  )
}
