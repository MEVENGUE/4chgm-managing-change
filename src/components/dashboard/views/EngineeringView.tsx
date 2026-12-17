'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import Link from 'next/link'
import type { PortfolioDashboard } from '@/lib/portfolioDashboard'
import { displayDate, openDependencies, overdue, projectLink, statuses } from '@/lib/portfolioDerived'
import KpiCard from '@/components/dashboard/KpiCard'
import InsightFeed from '@/components/dashboard/InsightFeed'

export default function EngineeringView({ data }: { data: PortfolioDashboard }) {
  const { copy, locale } = useTranslation()
  const { initiatives, overview } = data
  const dependencies = openDependencies(initiatives)
  const open = initiatives
    .filter((item) => item.status !== 'completed')
    .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
  return (
    <div className="space-y-5">
      <section className="pf-metrics">
        <KpiCard id="open" title={copy('Ouvertes')} value={open.length} />
        <KpiCard id="paused" title={copy('En pause')} value={overview.paused} />
        <KpiCard id="late" title={copy('Échéances dépassées')} value={overview.late} />
        <KpiCard id="dependencies" title={copy('Avec prérequis ouverts')} value={dependencies.length} />
      </section>
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="glass-panel-strong rounded-3xl p-6">
          <h2 className="section-title">{copy('Échéances de livraison')}</h2>
          <div className="mt-4 max-h-96 space-y-3 overflow-auto">
            {!open.length && <p className="text-sm text-[var(--text-muted)]">{copy('Aucune livraison en attente.')}</p>}
            {open.map((item) => (
              <Link key={item.id} href={projectLink(item.id)} className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-surface)] p-3 text-xs hover:bg-[var(--bg-surface-hover)]">
                <div className="min-w-0">
                  <p className="break-words font-bold">{item.name}</p>
                  <span className="text-[var(--text-muted)]">{item.owner} · {copy(statuses[item.status])}</span>
                </div>
                <span className="shrink-0 text-right" style={{ color: overdue(item) ? 'var(--danger)' : undefined }}>
                  {overdue(item) && <>{copy('En retard')}<br /></>}{displayDate(item.dueDate, locale)}
                </span>
              </Link>
            ))}
          </div>
        </div>
        <div className="glass-panel-strong rounded-3xl p-6">
          <h2 className="section-title">{copy('Dépendances à vérifier')}</h2>
          <div className="mt-4 max-h-96 space-y-4 overflow-auto text-xs">
            {!dependencies.length && <p className="text-[var(--text-muted)]">{copy('Aucun prérequis ouvert enregistré.')}</p>}
            {dependencies.map(({ item, pending }) => (
              <div key={item.id}>
                <Link href={projectLink(item.id)} className="font-bold hover:underline">{item.name}</Link>
                <ul className="mt-1 space-y-2 border-l border-[var(--border-medium)] pl-3 text-[var(--text-secondary)]">
                  {pending.map((dep, i) => <li key={dep?.id ?? i}>{dep
                    ? <Link href={projectLink(dep.id)} className="hover:underline">{dep.name} · {copy(statuses[dep.status])} · {dep.progress} %</Link>
                    : copy('Référence introuvable')}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>
      <p className="text-xs text-[var(--text-secondary)]">{copy('Les dates proviennent des initiatives. Les événements de déploiement et les incidents de production ne sont pas collectés ici.')}</p>
      <InsightFeed title={copy('Alertes du portefeuille')} limit={4} />
    </div>
  )
}
