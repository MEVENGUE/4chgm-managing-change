'use client'

import MarketingShell from '@/components/layout/MarketingShell'
import { useTranslation } from '@/i18n/I18nProvider'

export default function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  const { t, locale } = useTranslation()
  const updated = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date('2026-06-01T00:00:00Z'))
  return (
    <MarketingShell>
      <article className="site-legal [overflow-wrap:anywhere]">
        <p className="site-eyebrow">{t('legal.lastUpdated')} · <time dateTime="2026-06">{updated}</time></p>
        <h1>{title}</h1>
        <div className="prose-legal">{children}</div>
      </article>
    </MarketingShell>
  )
}
