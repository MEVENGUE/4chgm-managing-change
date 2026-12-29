'use client'

import Link from 'next/link'
import { ArrowUpRight, Users } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'
import type { PortfolioDashboard } from '@/lib/portfolioDashboard'
import { useIntelligence } from '@/providers/IntelligenceProvider'
import ImpactDistribution from '@/components/dashboard/ImpactDistribution'
import RoadmapTimeline from '@/components/dashboard/RoadmapTimeline'
import InitiativesPanel from '@/components/dashboard/InitiativesPanel'
import CollaborationPanel from '@/components/dashboard/CollaborationPanel'
import KpiCard from '@/components/dashboard/KpiCard'

export default function TransformationView({ data, embedded = false }: { data: PortfolioDashboard; embedded?: boolean }) {
  const { copy } = useTranslation()
  const { roadmap } = useIntelligence()
  return (
    <div className="space-y-5">
      {!embedded && <Link className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--wc-accent)] hover:underline" href="/dashboard/transformation">
        <Users size={17} />{copy('Piloter l’adoption')}<ArrowUpRight size={16} />
      </Link>}
      <section className="pf-metrics">
        {data.kpis.map((kpi) => <KpiCard key={kpi.id} {...kpi} />)}
      </section>
      <section className="pf-pair">
        <RoadmapTimeline roadmap={roadmap} />
        <ImpactDistribution segments={data.overview.impactDistribution} />
      </section>
      <section className="grid gap-5 lg:grid-cols-2">
        <CollaborationPanel initiatives={data.initiatives} />
        <InitiativesPanel initiatives={data.initiatives} />
      </section>
    </div>
  )
}
