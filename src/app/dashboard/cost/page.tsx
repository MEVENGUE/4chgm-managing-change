'use client'

import { DollarSign } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import FinanceView from '@/components/dashboard/views/FinanceView'

export default function CostPage() {
  return (
    <div className="space-y-6">
      <PageHeader icon={DollarSign} title="Prévision budgétaire" subtitle="Dépenses constatées et scénarios à terminaison." />
      <FinanceView />
    </div>
  )
}
