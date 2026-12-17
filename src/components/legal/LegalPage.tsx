'use client'

import MarketingShell from '@/components/layout/MarketingShell'
import { useTranslation } from '@/i18n/I18nProvider'

export default function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  const { t, locale } = useTranslation()
  return (
    <MarketingShell>
      <article className="site-legal">
        <p className="site-eyebrow">{t('legal.lastUpdated')} · {locale === 'fr' ? 'Juin' : 'June'} 2026</p>
        <h1>{title}</h1>
        <div className="prose-legal">{children}</div>
      </article>
    </MarketingShell>
  )
}
