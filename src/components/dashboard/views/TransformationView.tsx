'use client'

import type { PortfolioDashboard } from '@/lib/portfolioDashboard'
import { useIntelligence } from '@/providers/IntelligenceProvider'
import ImpactDistribution from '@/components/dashboard/ImpactDistribution'
import RoadmapTimeline from '@/components/dashboard/RoadmapTimeline'
import InitiativesPanel from '@/components/dashboard/InitiativesPanel'
import CollaborationPanel from '@/components/dashboard/CollaborationPanel'
import KpiCard from '@/components/dashboard/KpiCard'

export default function TransformationView({ data }: { data: PortfolioDashboard }) {
  const { roadmap } = useIntelligence()
  return (
    <div className="space-y-5">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data.kpis.map((kpi) => <KpiCard key={kpi.id} {...kpi} />)}
      </section>
      <section className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2"><RoadmapTimeline roadmap={roadmap} /></div>
        <ImpactDistribution segments={data.overview.impactDistribution} />
      </section>
      <section className="grid gap-5 lg:grid-cols-2">
        <CollaborationPanel initiatives={data.initiatives} />
        <InitiativesPanel initiatives={data.initiatives} />
      </section>
    </div>
  )
}
