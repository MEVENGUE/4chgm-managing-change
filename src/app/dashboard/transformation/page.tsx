'use client'

import { RefreshCw } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import TransformationView from '@/components/dashboard/views/TransformationView'
import { usePortfolioDashboard } from '@/hooks/usePortfolioDashboard'

export default function TransformationPage() {
  const { data } = usePortfolioDashboard()
  return (
    <div className="space-y-6">
      <PageHeader icon={RefreshCw} title="Pilotage de la transformation" subtitle="Avancement, impact et responsabilités dans le portefeuille." />
      <TransformationView data={data} />
    </div>
  )
}
