'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, BarChart3, Search } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import KpiCard from '@/components/dashboard/KpiCard'
import ImpactDistribution from '@/components/dashboard/ImpactDistribution'
import { usePortfolioDashboard } from '@/hooks/usePortfolioDashboard'
import { metrics, rankPortfolio, type AnalyticsMetricKey } from '@/lib/analyticsFromPortfolio'
import { projectLink, phaseText } from '@/lib/portfolioDerived'

const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function AnalyticsPage() {
  const { copy, locale } = useTranslation()
  const { data, initiatives, ready } = usePortfolioDashboard()
  const [metric, setMetric] = useState<AnalyticsMetricKey>('budgetSpent')
  const [query, setQuery] = useState('')
  const needle = normalize(query.trim())
  const matching = initiatives.filter((item) =>
    normalize([item.name, item.owner, item.phase, phaseText(item.phase, locale)].join(' ')).includes(needle)
  )
  const rows = rankPortfolio(matching, metric, locale)
  if (!ready) return <div role="status" className="pf-empty">{copy('Chargement du portefeuille…')}</div>
  return (
    <div className="pf-page space-y-5">
      <PageHeader icon={BarChart3} title={copy('Analyse du portefeuille')} subtitle={copy('Les indicateurs globaux incluent toutes les initiatives enregistrées.')} />
      <section className="pf-metrics" aria-label={copy('Indicateurs du portefeuille')}>
        {data.kpis.map((kpi) => <KpiCard key={kpi.id} {...kpi} />)}
      </section>
      <section className="pf-pair items-start">
        <div className="pf-card">
          <div className="pf-card-head">
            <h2 className="pf-title">{copy('Classement')} <span className="pf-note ml-1 font-normal" aria-live="polite">{rows.length} / {initiatives.length}</span></h2>
            <div className="relative w-full sm:max-w-60">
              <Search size={16} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
              <input type="search" aria-label={copy('Filtrer le classement')} value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder={copy('Nom, responsable ou phase')} />
            </div>
          </div>
          <div className="pf-tabs my-4 w-fit" role="group" aria-label={copy('Critère du classement')}>
            {(Object.keys(metrics) as AnalyticsMetricKey[]).map((key) => (
              <button key={key} type="button" aria-pressed={metric === key} onClick={() => setMetric(key)}>
                {copy(metrics[key].label)}
              </button>
            ))}
          </div>
          <p className="pf-note mb-3">
            {metric === 'budgetSpent' ? copy('Les dépenses sont comparées au montant le plus élevé de la sélection.') : copy('Échelle commune de 0 à 100.')}
          </p>
          <div className="max-h-[34rem] overflow-auto">
            {rows.map(({ item, width, value }, i) => (
              <Link key={item.id} href={projectLink(item.id)} className="pf-row">
                <span className="pf-note w-5 shrink-0">{String(i + 1).padStart(2, '0')}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-semibold">{item.name}</span>
                    <strong>{value}</strong>
                  </div>
                  <p className="pf-note mt-0.5">{item.owner} · {phaseText(item.phase, locale)}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                    <div className="h-full rounded-full transition-[width]" style={{ width: `${width}%`, background: metrics[metric].tone }} />
                  </div>
                </div>
                <ArrowUpRight size={15} className="shrink-0 text-[var(--text-muted)]" aria-hidden />
              </Link>
            ))}
            {!rows.length && <div className="pf-empty">
              {initiatives.length ? copy('Aucune initiative ne correspond à la sélection.') : copy('Aucune initiative enregistrée.')}
              {needle && <button className="pf-link" onClick={() => setQuery('')}>{copy('Effacer la recherche')}</button>}
            </div>}
          </div>
        </div>
        <ImpactDistribution segments={data.overview.impactDistribution} />
      </section>
    </div>
  )
}
