'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import Link from 'next/link'
import { Kanban } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import { useProjects } from '@/providers/ProjectsProvider'
import { deriveScrumBoard, projectLink, displayDate } from '@/lib/portfolioDerived'

export default function ScrumPage() {
  const { copy, locale } = useTranslation()
  const { initiatives, canEdit } = useProjects()
  const board = deriveScrumBoard(initiatives)
  return (
    <div className="space-y-6">
      <PageHeader icon={Kanban} title={copy('Tableau des initiatives')}
        subtitle={copy('Chaque carte suit le statut enregistré dans le portefeuille. Sélectionnez une carte pour ouvrir sa fiche.')}
        actions={canEdit ? <Link className="rounded-full bg-[var(--primary)] px-4 py-2 text-sm text-white" href="/dashboard/projects?new=1">{copy('Créer une initiative')}</Link> : undefined} />
      <section className="scrum-board grid gap-4 sm:grid-cols-2">
        {board.map(({ status, title, items }) => (
          <section key={status} className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-hover)] p-3">
            <div className="flex items-center justify-between gap-1">
              <h2 className="text-sm font-semibold">{copy(title)}</h2>
              <span className="rounded-full bg-[var(--bg-surface-strong)] px-2 py-1 text-xs">{items.length}</span>
            </div>
            <div className="mt-4 space-y-3">
              {!items.length && <p className="rounded-xl border border-dashed border-[var(--border-medium)] p-3 text-center text-xs text-[var(--text-muted)]">{copy('Aucune initiative')}</p>}
              {items.map((item) => (
                <Link key={item.id} href={projectLink(item.id)} className="block break-words rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs hover:border-[var(--primary)]">
                  <strong className="text-sm">{item.name}</strong>
                  <p className="mt-2 text-[var(--text-secondary)]">{item.owner}</p>
                  <p className="mt-2 text-[var(--text-muted)]">{displayDate(item.dueDate, locale)}</p>
                  <div className="mt-3 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                      <div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${item.progress}%` }} />
                    </div>
                    <span>{item.progress} %</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </section>
    </div>
  )
}
