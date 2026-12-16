'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useProjects } from '@/providers/ProjectsProvider'
import { useIntelligence } from '@/providers/IntelligenceProvider'
import { forecastMethod, projectCost } from '@/lib/insights'
import { dollars, projectLink } from '@/lib/portfolioDerived'

export default function FinanceView() {
  const { initiatives } = useProjects()
  const { forecast } = useIntelligence()
  const [overOnly, setOverOnly] = useState(false)
  const { totalSpent, totalPlanned, projectedTotal } = forecast
  const gap = projectedTotal - totalPlanned
  const sorted = initiatives
    .filter((item) => !overOnly || item.budgetSpent > item.budgetPlanned)
    .sort((a, b) => (b.budgetSpent - b.budgetPlanned) - (a.budgetSpent - a.budgetPlanned))
  const stats = [
    { label: 'Budget prévu', amount: totalPlanned },
    { label: 'Dépenses enregistrées', amount: totalSpent },
    { label: 'Coût final estimé', amount: projectedTotal },
    { label: 'Écart prévisionnel', amount: gap, tone: gap > 0 ? 'var(--danger)' : 'var(--text-primary)' },
  ]
  return (
    <div className="space-y-5">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="glass-panel-strong rounded-3xl p-5">
            <p className="kpi-label">{s.label}</p>
            <p className="mt-2 break-words text-xl font-bold tabular-nums" style={{ color: s.tone }}>
              {initiatives.length ? dollars(s.amount) : '—'}
            </p>
          </div>
        ))}
      </section>
      <section className="glass-panel-strong rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="section-title">Suivi des dépenses · USD</h2>
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <input type="checkbox" checked={overOnly} onChange={(e) => setOverOnly(e.target.checked)} />
            Dépassements constatés seulement
          </label>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">{forecastMethod}</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[630px] text-right text-xs tabular-nums">
            <caption className="sr-only">Dépenses et prévisions par initiative, en dollars américains</caption>
            <thead className="text-[var(--text-muted)]">
              <tr>
                <th scope="col" className="py-3 text-left">Initiative</th>
                {['Budget', 'Dépensé', 'Solde', 'Coût final estimé'].map((title) => <th scope="col" key={title} className="px-2">{title}</th>)}
              </tr>
            </thead>
            <tbody>
              {sorted.map((item) => {
                const remaining = item.budgetPlanned - item.budgetSpent
                const ratio = item.budgetPlanned > 0 ? item.budgetSpent / item.budgetPlanned : null
                return (
                  <tr key={item.id} className="border-t border-[var(--border-subtle)]">
                    <th scope="row" className="max-w-[230px] py-4 pr-3 text-left">
                      <Link href={projectLink(item.id)} className="break-words hover:underline">{item.name} ↗</Link>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-[var(--bg-surface-strong)]">
                        <div className="h-full" style={{
                          width: `${ratio === null ? (item.budgetSpent ? 100 : 0) : Math.min(100, ratio * 100)}%`,
                          background: remaining < 0 ? 'var(--danger)' : 'var(--primary)',
                        }} />
                      </div>
                    </th>
                    <td className="px-2">{dollars(item.budgetPlanned)}</td>
                    <td className="px-2">{dollars(item.budgetSpent)}</td>
                    <td className="px-2 font-semibold" style={{ color: remaining < 0 ? 'var(--danger)' : undefined }}>{dollars(remaining)}</td>
                    <td className="px-2">{dollars(projectCost(item))}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!sorted.length && <p className="py-8 text-center text-sm text-[var(--text-muted)]">{initiatives.length ? 'Aucun dépassement constaté.' : 'Aucune initiative enregistrée.'}</p>}
      </section>
    </div>
  )
}
