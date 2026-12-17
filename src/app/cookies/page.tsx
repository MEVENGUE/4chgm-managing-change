'use client'

import LegalPage from '@/components/legal/LegalPage'
import { CookiePreferences } from '@/components/legal/CookieConsent'
import { useTranslation } from '@/i18n/I18nProvider'
import { cookies } from '@/i18n/legal/cookies'

export default function CookiesPage() {
  const { t, locale } = useTranslation()
  const copy = cookies[locale]
  return (
    <LegalPage title={t('legal.cookies')}>
      <p>{copy.introduction}</p>
      <h2>{copy.essential}</h2>
      <p>{copy.essentialDetails}</p>
      <p>{copy.language}</p>
      <h2>{copy.analytics}</h2>
      <p>{copy.analyticsDetails}</p>
      <h2>{copy.managing}</h2>
      <p>{copy.managingDetails}</p>
      <CookiePreferences />
    </LegalPage>
  )
}
