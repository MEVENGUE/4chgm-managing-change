'use client'

import Link from 'next/link'
import type { PortfolioDashboard } from '@/lib/portfolioDashboard'
import { displayDate, openDependencies, overdue, projectLink, statuses } from '@/lib/portfolioDerived'
import KpiCard from '@/components/dashboard/KpiCard'
import InsightFeed from '@/components/dashboard/InsightFeed'

export default function EngineeringView({ data }: { data: PortfolioDashboard }) {
  const { initiatives, overview } = data
  const dependencies = openDependencies(initiatives)
  const open = initiatives
    .filter((item) => item.status !== 'completed')
    .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
  return (
    <div className="space-y-5">
      <section className="pf-metrics">
        <KpiCard id="open" title="Ouvertes" value={open.length} />
        <KpiCard id="paused" title="En pause" value={overview.paused} />
        <KpiCard id="late" title="Échéances dépassées" value={overview.late} />
        <KpiCard id="dependencies" title="Avec prérequis ouverts" value={dependencies.length} />
      </section>
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="glass-panel-strong rounded-3xl p-6">
          <h2 className="section-title">Échéances de livraison</h2>
          <div className="mt-4 max-h-96 space-y-3 overflow-auto">
            {!open.length && <p className="text-sm text-[var(--text-muted)]">Aucune livraison en attente.</p>}
            {open.map((item) => (
              <Link key={item.id} href={projectLink(item.id)} className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-surface)] p-3 text-xs hover:bg-[var(--bg-surface-hover)]">
                <div className="min-w-0">
                  <p className="break-words font-bold">{item.name}</p>
                  <span className="text-[var(--text-muted)]">{item.owner} · {statuses[item.status]}</span>
                </div>
                <span className="shrink-0 text-right" style={{ color: overdue(item) ? 'var(--danger)' : undefined }}>
                  {overdue(item) && <>En retard<br /></>}{displayDate(item.dueDate)}
                </span>
              </Link>
            ))}
          </div>
        </div>
        <div className="glass-panel-strong rounded-3xl p-6">
          <h2 className="section-title">Dépendances à vérifier</h2>
          <div className="mt-4 max-h-96 space-y-4 overflow-auto text-xs">
            {!dependencies.length && <p className="text-[var(--text-muted)]">Aucun prérequis ouvert enregistré.</p>}
            {dependencies.map(({ item, pending }) => (
              <div key={item.id}>
                <Link href={projectLink(item.id)} className="font-bold hover:underline">{item.name}</Link>
                <ul className="mt-1 space-y-2 border-l border-[var(--border-medium)] pl-3 text-[var(--text-secondary)]">
                  {pending.map((dep, i) => <li key={dep?.id ?? i}>{dep
                    ? <Link href={projectLink(dep.id)} className="hover:underline">{dep.name} · {statuses[dep.status]} · {dep.progress} %</Link>
                    : 'Référence introuvable'}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>
      <p className="text-xs text-[var(--text-secondary)]">Les dates proviennent des initiatives. Les événements de déploiement et les incidents de production ne sont pas collectés ici.</p>
      <InsightFeed title="Alertes du portefeuille" limit={4} />
    </div>
  )
}
