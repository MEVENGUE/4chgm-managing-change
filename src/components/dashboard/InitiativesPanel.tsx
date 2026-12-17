'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import Link from 'next/link'
import { STATUS_META, type Initiative } from '@/types/projects'
import { projectLink, statuses } from '@/lib/portfolioDerived'

export default function InitiativesPanel({ initiatives }: { initiatives: Initiative[] }) {
  const { copy } = useTranslation()
  return (
    <div className="glass-panel-strong h-full rounded-3xl p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="section-title">{copy('Initiatives')}</p>
        <Link href="/dashboard/projects" className="text-xs font-semibold text-[var(--primary)]">{copy('Tout voir →')}</Link>
      </div>
      <div className="mt-4 max-h-96 space-y-3 overflow-y-auto">
        {!initiatives.length && <p className="text-xs text-[var(--text-muted)]">{copy('Aucune initiative à afficher.')}</p>}
        {initiatives.map((item) => {
          const label = copy(statuses[item.status])
          const { color } = STATUS_META[item.status]
          return (
            <Link href={projectLink(item.id)} key={item.id} className="group block rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition hover:border-[var(--border-medium)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--text-primary)] group-hover:text-[var(--secondary)] transition">{item.name} · {item.progress} %</p>
                <span
                  className="rounded-full px-2.5 py-1 text-[9px] font-bold tracking-wider"
                  style={{ backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)`, color, border: `1px solid color-mix(in srgb, ${color} 20%, transparent)` }}
                >
                  {label}
                </span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-strong)]">
                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${item.progress}%`, backgroundColor: `color-mix(in srgb, ${color} 60%, transparent)` }} />
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
