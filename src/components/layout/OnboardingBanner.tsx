'use client'

import { useAuth } from '@/providers/AuthProvider'
import Link from 'next/link'
import { ListChecks, ArrowRight } from 'lucide-react'
import { useOrganization } from '@/providers/OrganizationProvider'
import { useTranslation } from '@/i18n/I18nProvider'

export default function OnboardingBanner() {
  const { session } = useAuth()
  const { ready, organization, error } = useOrganization()
  const { t, locale } = useTranslation()
  if (!ready || error || (session?.mode === 'api' && session.user.accessRole !== 'owner') || organization.onboarded) return null

  return (
    <Link href="/onboarding" className="wc-setup">
      <ListChecks size={20} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{t('onboarding.banner')}</p>
        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
          {locale === 'fr' ? 'Renseignez vos équipes et vos objectifs pour personnaliser vos tableaux de bord.' : t('onboarding.bannerDesc')}
        </p>
      </div>
      <span className="flex items-center gap-2 font-semibold">
        <span className="hidden sm:inline">{t('common.continue')}</span>
        <ArrowRight size={16} aria-hidden />
      </span>
    </Link>
  )
}
