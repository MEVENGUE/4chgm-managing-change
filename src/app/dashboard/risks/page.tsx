'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import Link from 'next/link'
import { useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import { usePortfolioDashboard } from '@/hooks/usePortfolioDashboard'
import { displayDate, projectLink, riskBand, statuses } from '@/lib/portfolioDerived'

const bands = {
  high: { label: 'Élevé · 70 à 100', color: 'var(--danger)' },
  medium: { label: 'Modéré · 45 à 69', color: 'var(--warning)' },
  low: { label: 'Faible · 0 à 44', color: 'var(--success)' },
}

export default function RisksPage() {
  const { copy, locale } = useTranslation()
  const { intel, initiatives } = usePortfolioDashboard()
  const [filter, setFilter] = useState<keyof typeof bands | null>(null)
  const rows = initiatives.filter((item) => item.status !== 'completed' && (!filter || riskBand(item.riskScore) === filter))
    .sort((a, b) => b.riskScore - a.riskScore || b.impactScore - a.impactScore)
  return (
    <div className="space-y-6">
      <PageHeader icon={ShieldAlert} title={copy('Risques et impact')} subtitle={copy('Les scores couvrent les initiatives ouvertes. Le statut reste celui déclaré par le responsable.')} />
      <section className="grid gap-4 sm:grid-cols-3">
        {(Object.keys(bands) as Array<keyof typeof bands>).map((key) => (
          <button key={key} aria-pressed={filter === key} onClick={() => setFilter(filter === key ? null : key)}
            style={{ borderTop: '3px solid ' + bands[key].color }}
            className="glass-panel-strong rounded-3xl p-5 text-left aria-pressed:ring-2 aria-pressed:ring-[var(--primary)]">
            <span className="kpi-label">{copy(bands[key].label)}</span>
            <span className="mt-2 block text-2xl font-bold" style={{ color: bands[key].color }}>{intel.risks[key]}</span>
          </button>
        ))}
      </section>
      <section className="glass-panel-strong rounded-3xl p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="section-title" aria-live="polite">{copy('Registre ·')} {rows.length}</h2>
          {filter && <button className="text-xs underline" onClick={() => setFilter(null)}>{copy('Tout afficher')}</button>}
        </div>
        {!rows.length && <p className="mt-4 text-sm text-[var(--text-muted)]">{copy('Aucune initiative ouverte pour ce niveau.')}</p>}
        {rows.map((item) => (
          <Link href={projectLink(item.id)} key={item.id} className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-sm hover:bg-[var(--bg-surface-hover)]">
            <div className="min-w-0">
              <strong className="break-words text-sm">{item.name} ↗</strong>
              <p className="mt-1 text-[var(--text-secondary)]">{item.owner} · {copy(statuses[item.status])} · {displayDate(item.dueDate, locale)}</p>
            </div>
            <div className="flex flex-wrap gap-3 text-xs tabular-nums">
              <strong style={{ color: bands[riskBand(item.riskScore)].color }}>{copy('Risque')} {item.riskScore}/100</strong>
              <span>{copy('Impact')} {item.impactScore}/100</span>
            </div>
          </Link>
        ))}
      </section>
    </div>
  )
}
