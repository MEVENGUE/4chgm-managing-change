'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import { RefreshCw } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import TransformationView from '@/components/dashboard/views/TransformationView'
import { usePortfolioDashboard } from '@/hooks/usePortfolioDashboard'

export default function TransformationPage() {
  const { copy } = useTranslation()
  const { data } = usePortfolioDashboard()
  return (
    <div className="space-y-6">
      <PageHeader icon={RefreshCw} title={copy('Pilotage de la transformation')} subtitle={copy('Avancement, impact et responsabilités dans le portefeuille.')} />
      <TransformationView data={data} />
    </div>
  )
}
