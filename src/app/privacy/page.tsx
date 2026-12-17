'use client'

import LegalPage from '@/components/legal/LegalPage'
import { useTranslation } from '@/i18n/I18nProvider'
import { consent } from '@/i18n/legal/consent'
import { privacy } from '@/i18n/legal/privacy'

export default function PrivacyPage() {
  const { t, locale } = useTranslation()
  const copy = privacy[locale]
  const policy = consent[locale]
  return (
    <LegalPage title={t('legal.privacy')}>
      <p>{copy.introduction}</p>
      <h2>{copy.collection}</h2>
      <p>{copy.collectionDetails}</p>
      <h2>{copy.use}</h2>
      <p>{copy.useDetails}</p>

      <h2>{policy.policyTitle}</h2>
      <p>{copy.aiDetails}</p>
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">{copy.purposes}</h3>
      <ul className="list-disc space-y-1 pl-5">
        {policy.purposes.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">{copy.processed}</h3>
      <ul className="list-disc space-y-1 pl-5">
        {copy.dataProcessed.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-[var(--text-secondary)]">{copy.retention}</p>
      <p className="text-sm text-[var(--text-secondary)]">{copy.thirdParties}</p>

      <h2>{copy.rights}</h2>
      <p>{copy.rightsDetails}</p>
      <ul className="list-disc space-y-1 pl-5">
        {copy.actions.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      <h2>{copy.security}</h2>
      <p>{copy.securityDetails}</p>
    </LegalPage>
  )
}
