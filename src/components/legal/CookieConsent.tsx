'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { Check } from 'lucide-react'
import { BRAND } from '@/lib/brand'
import { useTranslation } from '@/i18n/I18nProvider'
import { cookieBanner } from '@/i18n/legal/cookieBanner'

const KEY = `${BRAND.storagePrefix}-cookies`
type Choice = 'essential' | 'accepted'

export default function CookieConsent({ inWorkspace = false }: { inWorkspace?: boolean }) {
  const path = usePathname()
  // The policy has its own controls. Elsewhere only mount in the active scroll container.
  if (path === '/cookies' || path.startsWith('/dashboard') !== inWorkspace) return null
  return <CookiePreferences banner />
}

export function CookiePreferences({ banner = false }: { banner?: boolean }) {
  const { t, locale } = useTranslation()
  const copy = cookieBanner[locale]
  const [choice, setChoice] = useState<Choice | null>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    function sync(event?: StorageEvent) {
      if (event?.key && event.key !== KEY) return
      let saved: string | null = null
      try { saved = localStorage.getItem(KEY) } catch { /* Storage may be disabled. */ }
      setChoice(saved === 'accepted' || saved === 'essential' ? saved : null)
      setFailed(false)
    }
    sync()
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function choose(value: Choice) {
    try {
      localStorage.setItem(KEY, value)
      setFailed(false)
    } catch {
      setFailed(true)
    }
    setChoice(value)
  }

  const controls = (
    <div role="group" aria-label={t('legal.manageCookies')} className="flex max-w-full flex-wrap items-center gap-2">
      {(['essential', 'accepted'] as const).map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => choose(value)}
          aria-pressed={banner ? undefined : choice === value}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-medium)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--primary)] aria-pressed:bg-[var(--primary)] aria-pressed:text-white"
        >
          {!banner && choice === value && <Check size={14} aria-hidden />}
          {value === 'essential' ? copy.essentialOnly : t('legal.acceptCookies')}
        </button>
      ))}
      {failed && <span role="alert" className="text-xs text-[var(--danger)]">{copy.storageError}</span>}
    </div>
  )

  if (!banner) return <div className="mt-4">{controls}</div>
  return (
    <AnimatePresence>
      {choice === null && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="cookie-notice" role="region" aria-label={t('legal.cookies')}
        >
          <div className="site-bound">
            <div className="flex flex-wrap items-center justify-between gap-3 py-3">
              <p className="min-w-0 flex-[1_1_26rem] text-xs leading-relaxed text-[var(--text-secondary)]">
                {copy.notice}{' '}
                <Link href="/cookies" className="text-[var(--primary)] hover:underline">{t('legal.cookies')}</Link>
              </p>
              {controls}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
