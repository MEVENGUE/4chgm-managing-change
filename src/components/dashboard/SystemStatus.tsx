'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import Link from 'next/link'
import { ArrowUpRight, CircleCheck, Clock3, Gauge, OctagonAlert, Wallet } from 'lucide-react'
import type { PortfolioDashboard } from '@/lib/portfolioDashboard'

export default function SystemStatus({ data }: { data: PortfolioDashboard }) {
  const { copy } = useTranslation()
  const { healthScore, overview, initiatives } = data
  const { projectsTotal, projectsOnTrack, late, atRisk } = overview
  const overBudget = initiatives.filter((item) => item.budgetSpent > item.budgetPlanned).length
  const tone = healthScore < 60 ? 'var(--danger)' : healthScore < 80 ? 'var(--warning)' : 'var(--success)'
  const breakdown = [
    { label: copy('En bonne voie'), value: projectsOnTrack, icon: CircleCheck, href: '/dashboard/projects' },
    { label: copy('Déclarées à risque'), value: atRisk, icon: OctagonAlert, href: '/dashboard/risks' },
    { label: copy('Échéances dépassées'), value: late, icon: Clock3, href: '/dashboard/roadmap' },
    { label: copy('Dépassements de budget'), value: overBudget, icon: Wallet, href: '/dashboard/cost' },
  ]

  return (
    <section className="pf-card">
      <div className="pf-card-head">
        <h2 className="pf-title">{copy('Santé du portefeuille')}</h2>
        <Link href="/dashboard/analytics" className="pf-link">{copy('Analyse')} <ArrowUpRight size={14} aria-hidden /></Link>
      </div>
      <div className="my-5 flex flex-wrap items-center gap-5">
        <div className="pf-ring h-24 w-24">
          <svg width="96" height="96" aria-hidden="true">
            <circle cx="48" cy="48" r="42" strokeWidth="9" stroke="var(--border-subtle)" fill="none" />
            {projectsTotal > 0 && healthScore > 0 && (
              <circle cx="48" cy="48" r="42" strokeWidth="9" fill="none" stroke={tone}
                pathLength="100" strokeDasharray={`${healthScore} 100`} strokeLinecap="round" transform="rotate(-90 48 48)" />
            )}
          </svg>
          <div className="pf-center">
            <strong>{projectsTotal ? healthScore : '—'}</strong>
            <span>{copy('sur 100')}</span>
          </div>
        </div>
        <div className="min-w-[140px] flex-1">
          <p className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
            <Gauge size={16} aria-hidden /> {copy('Indice moyen')}
          </p>
          <p className="pf-note">{copy('Calculé à partir de l’avancement, de l’impact, du risque et des dépassements de budget.')}</p>
        </div>
      </div>
      {breakdown.map(({ icon: Icon, label, value, href }) => (
        <Link className="pf-row" key={label} href={href}>
          <Icon className="shrink-0 text-[var(--text-secondary)]" size={16} aria-hidden />
          {label}
          <strong className="ml-auto">{value}</strong>
          <ArrowUpRight size={15} className="text-[var(--text-muted)]" aria-hidden />
        </Link>
      ))}
    </section>
  )
}
