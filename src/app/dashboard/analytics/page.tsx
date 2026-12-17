'use client'

import { useState } from 'react'
import Link from 'next/link'
import { BarChart3 } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import KpiCard from '@/components/dashboard/KpiCard'
import ImpactDistribution from '@/components/dashboard/ImpactDistribution'
import { usePortfolioDashboard } from '@/hooks/usePortfolioDashboard'
import { metrics, rankPortfolio, type AnalyticsMetricKey } from '@/lib/analyticsFromPortfolio'
import { projectLink } from '@/lib/portfolioDerived'

export default function AnalyticsPage() {
  const { data, initiatives } = usePortfolioDashboard()
  const [metric, setMetric] = useState<AnalyticsMetricKey>('budgetSpent')
  const [query, setQuery] = useState('')
  const matching = initiatives.filter((item) =>
    [item.name, item.owner, item.phase].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  )
  const rows = rankPortfolio(matching, metric)
  return (
    <div className="space-y-6">
      <PageHeader icon={BarChart3} title="Analyse du portefeuille" subtitle="Les indicateurs globaux incluent toutes les initiatives enregistrées." />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data.kpis.map((kpi) => <KpiCard key={kpi.id} {...kpi} />)}
      </section>
      <section className="grid items-start gap-6 lg:grid-cols-3">
        <div className="glass-panel-strong rounded-3xl p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="section-title" aria-live="polite">Classement · {rows.length} / {initiatives.length}</h2>
            <input type="search" aria-label="Filtrer le classement" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Nom, responsable ou phase" className="w-full rounded-xl border border-[var(--border-medium)] bg-[var(--bg-surface)] px-3 py-2 text-xs sm:w-56" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Critère du classement">
            {(Object.keys(metrics) as AnalyticsMetricKey[]).map((key) => (
              <button key={key} type="button" aria-pressed={metric === key} onClick={() => setMetric(key)}
                className="rounded-full border border-[var(--border-medium)] px-3 py-1.5 text-xs aria-pressed:bg-[var(--primary)] aria-pressed:text-white">
                {metrics[key].label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-[var(--text-muted)]">
            {metric === 'budgetSpent' ? 'Barres rapportées à la dépense la plus élevée du classement.' : 'Échelle commune de 0 à 100.'}
          </p>
          <div className="mt-5 max-h-[34rem] space-y-4 overflow-auto">
            {rows.map(({ item, width, value }) => (
              <Link key={item.id} href={projectLink(item.id)} className="block text-xs hover:underline">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate">{item.name} · {item.owner}</span>
                  <strong className="shrink-0 tabular-nums">{value}</strong>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--bg-surface-strong)]">
                  <div className="h-full rounded-full transition-all" style={{ width: `${width}%`, background: metrics[metric].tone }} />
                </div>
              </Link>
            ))}
            {!rows.length && <p className="py-5 text-sm text-[var(--text-muted)]">Aucune initiative ne correspond à la sélection.</p>}
          </div>
        </div>
        <ImpactDistribution segments={data.overview.impactDistribution} />
      </section>
    </div>
  )
}
