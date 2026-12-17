'use client'

import LegalPage from '@/components/legal/LegalPage'
import { useTranslation } from '@/i18n/I18nProvider'
import { terms } from '@/i18n/legal/terms'

export default function TermsPage() {
  const { t, locale } = useTranslation()
  const copy = terms[locale]
  return (
    <LegalPage title={t('legal.terms')}>
      <p>{copy.introduction}</p>
      <h2>{copy.service}</h2>
      <p>{copy.serviceDetails}</p>
      <h2>{copy.use}</h2>
      <p>{copy.useDetails}</p>
      <h2>{copy.ai}</h2>
      <p>{copy.aiDetails}</p>
      <h2>{copy.liability}</h2>
      <p>{copy.liabilityDetails}</p>
    </LegalPage>
  )
}
