import { CHAPTERS } from './lesson-index'

export type GalleryArtKey =
  | 'calm-sanctuary'
  | 'awake-dawn'
  | 'tongue-measure'
  | 'people-courtyard'
  | 'wisdom-hearth'
  | 'hope-horizon'
  | 'mihrab-hero'
  | 'quran-pavilion'
  | 'library-hall'
  | 'companion-study'
  | 'root-prism'
  | 'daily-ayah'
  | 'surah-sarlawh'
  | 'nahj-alcove'
  | 'me-desk'
  | 'search-astrolabe'
  | 'trust-seal'
  | 'topics-garden'

export const CHAPTER_ART_KEYS: Record<string, GalleryArtKey> = {
  awake: 'awake-dawn',
  calm: 'calm-sanctuary',
  tongue: 'tongue-measure',
  people: 'people-courtyard',
  wisdom: 'wisdom-hearth',
}

export const LESSON_ART_KEYS: Record<string, GalleryArtKey> = {
  // ۱. بیداری — عادت، تغییر درونی، فرصت، محاسبهٔ نفس
  consistency: 'awake-dawn',
  'change-within': 'mihrab-hero',
  opportunity: 'hope-horizon',
  'hearts-tire': 'me-desk',
  'two-patience': 'calm-sanctuary',
  'small-sins': 'tongue-measure',
  capacity: 'topics-garden',
  'self-account': 'search-astrolabe',

  // ۲. آرامش — مهار خشم، گذشت، ذکر، امید و گشایش
  'anger-key': 'calm-sanctuary',
  forgive: 'topics-garden',
  'forgive-power': 'nahj-alcove',
  'answer-peace': 'companion-study',
  'heart-rest': 'quran-pavilion',
  ease: 'hope-horizon',
  'hope-relapse': 'hope-horizon',
  'reason-desire': 'root-prism',

  // ۳. زبان — سنجیده‌گویی، سکوت، راستی و بررسی خبر
  tongue: 'tongue-measure',
  'think-speak': 'me-desk',
  'word-chain': 'tongue-measure',
  silence: 'calm-sanctuary',
  lying: 'trust-seal',
  'verify-news': 'trust-seal',
  'say-do': 'nahj-alcove',
  dignity: 'mihrab-hero',

  // ۴. مردم — انصاف، دوستی، خوش‌خویی، فروتنی و امانت
  'golden-rule': 'people-courtyard',
  friends: 'people-courtyard',
  'among-people': 'companion-study',
  'good-character': 'topics-garden',
  humility: 'calm-sanctuary',
  envy: 'awake-dawn',
  'own-faults': 'root-prism',
  'truth-trust': 'trust-seal',

  // ۵. خرد و خانواده — مشورت، شکر، دانش، مدیریت زمان و خانواده
  consult: 'search-astrolabe',
  gratitude: 'daily-ayah',
  'knowledge-wealth': 'library-hall',
  'say-idk': 'me-desk',
  'lessons-life': 'hope-horizon',
  'three-hours': 'awake-dawn',
  parents: 'wisdom-hearth',
  'young-heart': 'wisdom-hearth',
}

export function chapterArtKeyOf(chapterId: string): GalleryArtKey {
  return CHAPTER_ART_KEYS[chapterId] ?? 'awake-dawn'
}

export function lessonArtKeyOf(lessonId: string): GalleryArtKey {
  const direct = LESSON_ART_KEYS[lessonId]
  if (direct) return direct
  const ch = CHAPTERS.find((c) => c.lessons.includes(lessonId))
  return ch ? chapterArtKeyOf(ch.id) : 'calm-sanctuary'
}
