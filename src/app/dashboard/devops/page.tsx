'use client'

import { GitBranch } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import EngineeringView from '@/components/dashboard/views/EngineeringView'
import { usePortfolioDashboard } from '@/hooks/usePortfolioDashboard'

export default function DevOpsPage() {
  const { data } = usePortfolioDashboard()
  return (
    <div className="space-y-6">
      <PageHeader icon={GitBranch} title="Suivi des livraisons" subtitle="Échéances et dépendances des initiatives en cours." />
      <EngineeringView data={data} />
    </div>
  )
}
