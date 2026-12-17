'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import Link from 'next/link'
import { Map } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import { useProjects } from '@/providers/ProjectsProvider'
import { buildSchedule, displayDate, localToday, overdue, projectLink } from '@/lib/portfolioDerived'

export default function RoadmapPage() {
  const { copy, locale } = useTranslation()
  const { initiatives } = useProjects()
  const { scheduled, undated, span, first, last } = buildSchedule(initiatives)
  const today = localToday()
  const date = (day: number) => displayDate(new Date(day * 86_400_000).toISOString().slice(0, 10), locale)
  return (
    <div className="space-y-6">
      <PageHeader icon={Map} title={copy('Feuille de route')} subtitle={copy('La barre indique la période prévue. Sa partie pleine représente l’avancement déclaré.')} />
      <section className="glass-panel-strong rounded-3xl p-6">
        {!scheduled.length && <p className="text-sm text-[var(--text-muted)]">{copy('Aucune période complète à afficher.')}</p>}
        {!!scheduled.length && (
          <div className="mb-6 flex justify-between gap-2 text-xs font-semibold text-[var(--text-secondary)]">
            <span>{date(first)}</span>
            {today >= first && today <= last && <span className="text-[var(--warning)]">{copy('Aujourd’hui ·')} {date(today)}</span>}
            <span>{date(last)}</span>
          </div>
        )}
        <div className="space-y-5">
          {scheduled.map(({ item, start, end }) => (
            <Link href={projectLink(item.id)} key={item.id} className="block rounded-xl hover:bg-[var(--bg-surface-hover)]">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <strong className="break-words text-sm">{item.name}</strong> · {item.phase} · {item.progress} %
                </div>
                <span style={{ color: overdue(item, today) ? 'var(--danger)' : 'var(--text-secondary)' }}>
                  {overdue(item, today) && copy('En retard ·') + ' '}{displayDate(item.startDate, locale)} → {displayDate(item.dueDate, locale)}
                </span>
              </div>
              <div className="relative h-4 overflow-hidden rounded-full bg-[var(--bg-surface-hover)]">
                <div className="absolute h-full min-w-px overflow-hidden rounded-full bg-[var(--primary)]/30"
                  style={{ left: `${100 * (start - first) / span}%`, width: `${100 * (end - start + 1) / span}%`, background: 'color-mix(in srgb, var(--primary) 30%, transparent)' }}>
                  <div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${item.progress}%` }} />
                </div>
                {today >= first && today <= last && (
                  <span className="absolute h-full w-0.5 bg-[var(--warning)]" style={{ left: `${100 * (today - first + 0.5) / span}%` }} />
                )}
              </div>
            </Link>
          ))}
        </div>
        {!!undated.length && (
          <div className="mt-6 space-y-3 border-t border-[var(--border-medium)] pt-4 text-sm">
            <h2 className="font-bold">{copy('Dates à compléter ou à corriger')}</h2>
            {undated.map((item) => <Link className="block underline" key={item.id} href={projectLink(item.id)}>{item.name}</Link>)}
          </div>
        )}
      </section>
    </div>
  )
}
