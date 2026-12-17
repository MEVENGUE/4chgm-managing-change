'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { BRAND } from '@/lib/brand'
import { useTranslation } from '@/i18n/I18nProvider'

const KEY = `${BRAND.storagePrefix}-cookies`

export default function CookieConsent({ inWorkspace = false }: { inWorkspace?: boolean }) {
  const dashboard = usePathname().startsWith('/dashboard')
  const { t } = useTranslation()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    try {
      if (!localStorage.getItem(KEY)) setVisible(true)
    } catch {
      setVisible(true)
    }
  }, [])

  function accept() {
    try { localStorage.setItem(KEY, 'accepted') } catch { /* ignore */ }
    setVisible(false)
  }

  // Keep the notice within the active scroll container.
  if (dashboard !== inWorkspace) return null
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="cookie-notice" role="region" aria-label={t('legal.cookies')}
        >
          <div className="site-bound flex flex-wrap items-center justify-between gap-3 py-3">
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {t('legal.cookieBanner')}{' '}
              <Link href="/cookies" className="text-[var(--primary)] hover:underline">{t('legal.cookies')}</Link>
            </p>
            <div className="flex shrink-0 gap-2">
              <button onClick={accept} className="rounded-full bg-[var(--primary)] px-4 py-1.5 text-[11px] font-semibold text-white transition hover:opacity-90">
                {t('legal.acceptCookies')}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
