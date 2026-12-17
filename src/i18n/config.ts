export const LOCALES = ['en', 'fr', 'de', 'zh', 'ja', 'ru'] as const
export type Locale = (typeof LOCALES)[number]

export const LOCALE_LABELS: Record<Locale, string> = {
  en: 'English',
  fr: 'Français',
  de: 'Deutsch',
  zh: '中文',
  ja: '日本語',
  ru: 'Русский',
}

export const DEFAULT_LOCALE: Locale = 'fr'

export function isLocale(v: string): v is Locale {
  return (LOCALES as readonly string[]).includes(v)
}

export const LOCALE_COOKIE = '4chgm-locale'

/** Negotiate BCP 47 tags without accepting arbitrary values in lang or cookies. */
export function preferredLocale(header: string | null, saved?: string | null): Locale {
  if (saved && isLocale(saved)) return saved
  const preferences = (header ?? '').split(',').map(part => {
    const [tag, ...options] = part.trim().toLowerCase().split(';')
    const q = options.map(option => option.trim()).find(option => option.startsWith('q='))
    return { language: tag.trim().split('-')[0], weight: q ? Number(q.slice(2)) : 1 }
  })
  for (const { language, weight } of preferences.sort((a, b) => b.weight - a.weight)) {
    if (weight > 0 && weight <= 1 && isLocale(language)) return language
  }
  return DEFAULT_LOCALE
}
