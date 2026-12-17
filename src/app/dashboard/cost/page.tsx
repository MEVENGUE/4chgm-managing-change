'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import { DollarSign } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import FinanceView from '@/components/dashboard/views/FinanceView'

export default function CostPage() {
  const { copy } = useTranslation()
  return (
    <div className="space-y-6">
      <PageHeader icon={DollarSign} title={copy('Prévision budgétaire')} subtitle={copy('Dépenses constatées et scénarios à terminaison.')} />
      <FinanceView />
    </div>
  )
}
