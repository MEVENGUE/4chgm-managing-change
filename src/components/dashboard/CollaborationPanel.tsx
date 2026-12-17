'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import type { Initiative } from '@/types/projects'
import { overdue } from '@/lib/portfolioDerived'

export default function CollaborationPanel({ initiatives }: { initiatives: Initiative[] }) {
  const { copy } = useTranslation()
  const owners = new Map<string, { count: number; late: number }>()
  for (const item of initiatives) {
    if (item.status === 'completed') continue
    const name = item.owner.trim() || copy('Non attribué')
    const row = owners.get(name) ?? { count: 0, late: 0 }
    row.count++
    if (overdue(item)) row.late++
    owners.set(name, row)
  }
  const rows = Array.from(owners).sort(([, a], [, b]) => b.late - a.late || b.count - a.count)
  return (
    <div className="glass-panel-strong h-full rounded-3xl p-6">
      <p className="section-title">{copy('Initiatives ouvertes par responsable')}</p>
      <div className="mt-4 max-h-80 space-y-2 overflow-auto text-xs">
        {!rows.length && <p className="text-[var(--text-muted)]">{copy('Aucune initiative ouverte.')}</p>}
        {rows.map(([name, row]) => (
          <div key={name} className="flex items-center gap-3 rounded-xl bg-[var(--bg-surface)] p-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface-strong)] font-bold">{row.count}</span>
            <span className="flex-1 truncate font-semibold">{name}</span>
            {!!row.late && <span className="text-[var(--danger)]">{row.late} {copy('en retard')}</span>}
          </div>
        ))}
      </div>
    </div>
  )
}
