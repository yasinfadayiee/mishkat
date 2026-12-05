import { clearReadingSpot, returnToReadingSpot, useReadingSpot } from './reading-spot'
import { go, previousPath } from './router'
import { Icon } from './ui'

export interface ReturnSpotBarProps {
  /** نشانی جایگزین اگر از تاریخچهٔ گفت‌وگوی ذخیره‌شدهٔ قدیمی باز شده باشد */
  fallbackPath?: string
  fallbackLabel?: string
}

/**
 * نوار برجستهٔ «بازگشت به محل مطالعه» در بالای هم‌صحبت هوش مصنوعی و منشور واژگان:
 * خواننده را با یک کلیک دقیقاً روی همان جمله و جایگاه اسکرول قبلی برمی‌گرداند.
 */
export function ReturnSpotBar({ fallbackPath, fallbackLabel }: ReturnSpotBarProps) {
  const spot = useReadingSpot()
  const activePath = spot?.path ?? fallbackPath
  const activeLabel = spot?.label ?? fallbackLabel

  if (!activePath) return null

  const handleReturn = () => {
    if (spot) {
      returnToReadingSpot(previousPath(), spot.path)
    } else if (fallbackPath) {
      go(fallbackPath)
    }
  }

  return (
    <div className="mk-return-spot-bar" role="region" aria-label="بازگشت به متن در حال مطالعه">
      <div className="mk-rsb-info">
        <span className="mk-rsb-kicker">در حال مطالعه بودی:</span>
        <b className="mk-rsb-title">{activeLabel || 'متن قبلی'}</b>
      </div>
      <div className="mk-rsb-actions">
        <button type="button" className="mk-rsb-btn" onClick={handleReturn}>
          <span>بازگشت به همان متن و جایگاه قبلی</span>
          <span aria-hidden="true">←</span>
        </button>
        {spot && (
          <button
            type="button"
            className="mk-rsb-dismiss"
            onClick={clearReadingSpot}
            aria-label="بستن یادآور بازگشت به متن"
            title="بستن این نوار"
          >
            {Icon.close}
          </button>
        )}
      </div>
    </div>
  )
}
