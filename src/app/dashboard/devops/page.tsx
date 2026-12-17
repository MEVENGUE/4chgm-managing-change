'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import { GitBranch } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import EngineeringView from '@/components/dashboard/views/EngineeringView'
import { usePortfolioDashboard } from '@/hooks/usePortfolioDashboard'

export default function DevOpsPage() {
  const { copy } = useTranslation()
  const { data } = usePortfolioDashboard()
  return (
    <div className="space-y-6">
      <PageHeader icon={GitBranch} title={copy('Suivi des livraisons')} subtitle={copy('Échéances et dépendances des initiatives en cours.')} />
      <EngineeringView data={data} />
    </div>
  )
}
