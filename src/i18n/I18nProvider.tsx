'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { usePathname } from 'next/navigation'
import { localize, type Copy } from './messages'
import { BRAND } from '@/lib/brand'
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale } from './config'
import { getDictionary, translate, type Dictionary } from './dictionaries'

type I18nContextValue = {
  locale: Locale
  copy: Copy
  dict: Dictionary
  setLocale: (locale: Locale) => void
  t: (key: string, params?: Record<string, string>) => string
  ready: boolean
}

const I18nContext = createContext<I18nContextValue | null>(null)
const STORAGE_KEY = `${BRAND.storagePrefix}-locale`
const LEGACY_KEY = 'nexora-locale'

function rememberLocale(locale: Locale) {
  try {
    const secure = location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = LOCALE_COOKIE + '=' + locale + '; Path=/; Max-Age=31536000; SameSite=Lax' + secure
  } catch { /* Local storage still works if cookies are disabled. */ }
}

export function I18nProvider({ children, initialLocale = DEFAULT_LOCALE }: { children: React.ReactNode; initialLocale?: Locale }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale)
  const [ready, setReady] = useState(false)
  const path = usePathname()

  useEffect(() => {
    function restore() {
      let saved: string | null = null
      try { saved = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY) } catch { /* optional */ }
      if (saved && isLocale(saved)) {
        setLocaleState(saved)
        if (saved !== initialLocale) rememberLocale(saved)
      }
    }
    function sync(event: StorageEvent) {
      if (event.key === STORAGE_KEY && event.newValue && isLocale(event.newValue)) setLocaleState(event.newValue)
    }
    restore()
    setReady(true)
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [initialLocale])

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next)
    rememberLocale(next)
    try { localStorage.setItem(STORAGE_KEY, next) } catch { /* Keep in memory. */ }
  }, [])

  const copy = useMemo<Copy>(() => (source, values) => localize(locale, source, values), [locale])
  const dict = useMemo(() => getDictionary(locale), [locale])
  const t = useCallback((key: string, params?: Record<string, string>) => translate(dict, key, params), [dict])

  useEffect(() => {
    document.documentElement.lang = locale
    const routes: Record<string, string> = {
      '/terms': 'legal.terms', '/privacy': 'legal.privacy', '/cookies': 'legal.cookies',
      '/login': 'auth.loginTitle', '/register': 'auth.registerTitle',
      '/forgot-password': 'auth.forgotTitle', '/reset-password': 'auth.resetTitle',
      '/dashboard': 'nav.dashboard', '/onboarding': 'onboarding.banner',
    }
    const label = routes[path] ? t(routes[path]) : path === '/about' ? copy('À propos') : path === '/contact' ? copy('Contact') : ''
    document.title = (label ? label + ' · ' : '') + '4CHGM — Managing Change'
    document.querySelector('meta[name="description"]')?.setAttribute('content', t('brand.description'))
  }, [locale, path, copy, t])

  const value = useMemo(() => ({ locale, dict, copy, setLocale, t, ready }), [locale, dict, copy, setLocale, t, ready])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used within I18nProvider')
  return ctx
}

/** Shorthand for `t(key)` */
export function useTranslation() {
  return useI18n()
}

export function useCopy() {
  return useI18n().copy
}
