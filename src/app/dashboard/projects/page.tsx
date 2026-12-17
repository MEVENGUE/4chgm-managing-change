'use client'

import { useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Download, FolderKanban, Plus, RefreshCw, Search } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import InitiativeCard from '@/components/projects/InitiativeCard'
import InitiativeForm from '@/components/projects/InitiativeForm'
import InitiativeDrawer from '@/components/projects/InitiativeDrawer'
import { useProjectText } from '@/components/projects/projectText'
import { useProjects } from '@/providers/ProjectsProvider'
import { healthScore, type Initiative, type InitiativeStatus } from '@/types/projects'

const FILTERS: ('all' | InitiativeStatus)[] = ['all', 'on-track', 'at-risk', 'planning', 'completed', 'on-hold']
const secondary = 'flex items-center justify-center gap-2 rounded-full border border-[var(--border-medium)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-hover)] disabled:opacity-50'

function exportCsv(projects: Initiative[]) {
  // Quote delimiters and escape formula prefixes before opening CSV in a spreadsheet.
  function cell(value: string | number) {
    const safe = typeof value === 'string' && /^[\s\uFEFF]*[=+@-]/.test(value) ? "'" + value : String(value)
    return '"' + safe.replace(/"/g, '""') + '"'
  }
  const lines = [
    ['id', 'name', 'owner', 'status', 'phase', 'progress', 'start_date', 'due_date', 'budget_planned_usd', 'budget_spent_usd', 'risk', 'impact', 'health', 'description', 'tags', 'dependencies'],
    ...projects.map((p) => [
      p.id, p.name, p.owner, p.status, p.phase, p.progress, p.startDate, p.dueDate, p.budgetPlanned,
      p.budgetSpent, p.riskScore, p.impactScore, healthScore(p), p.description, p.tags.join(', '), p.dependencies.join(', '),
    ]),
  ]
  const csv = lines.map((row) => row.map(cell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.download = '4CHGM-' + new Date().toISOString().slice(0, 10) + '.csv'
  link.href = url
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function ProjectsPage() {
  const params = useSearchParams()
  return <Portfolio key={params.toString()} projectId={params.get('project')} newProject={params.get('new') === '1'} />
}

function Portfolio({ projectId, newProject }: { projectId: string | null; newProject: boolean }) {
  const router = useRouter()
  const { t, money, statusLabel } = useProjectText()
  const { initiatives, ready, loading, saving, error, reload, mode, canEdit, getById } = useProjects()
  const [formOpen, setFormOpen] = useState(newProject)
  const [editing, setEditing] = useState<Initiative>()
  const [selectedId, setSelectedId] = useState(projectId)
  const [filter, setFilter] = useState<'all' | InitiativeStatus>('all')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('recent')
  const [notice, setNotice] = useState('')
  const selected = selectedId ? getById(selectedId) : undefined

  const stats = useMemo(() => {
    const planned = initiatives.reduce((s, i) => s + i.budgetPlanned, 0)
    const spent = initiatives.reduce((s, i) => s + i.budgetSpent, 0)
    const health = initiatives.length ? Math.round(initiatives.reduce((s, i) => s + healthScore(i), 0) / initiatives.length) : 0
    const atRisk = initiatives.filter((i) => i.status === 'at-risk').length
    return { planned, spent, health, atRisk }
  }, [initiatives])

  const filtered = useMemo(() => {
    const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    const q = normalize(search.trim())
    const rows = initiatives.filter((i) =>
      (filter === 'all' || i.status === filter) &&
      (!q || normalize([i.name, i.owner, i.phase, i.description, ...i.tags].join(' ')).includes(q))
    )
    if (sort === 'risk') rows.sort((a, b) => b.riskScore - a.riskScore)
    if (sort === 'date') rows.sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'))
    if (sort === 'budget') rows.sort((a, b) => b.budgetPlanned - a.budgetPlanned)
    return rows
  }, [initiatives, search, sort, filter])

  const summary = [
    { label: 'Initiatives', value: initiatives.length },
    { label: t('À risque', 'At risk'), value: stats.atRisk, color: stats.atRisk ? 'var(--danger)' : undefined },
    { label: t('Dépenses / budget', 'Spent / planned'), value: money(stats.spent, true) + ' / ' + money(stats.planned, true), color: stats.spent > stats.planned ? 'var(--warning)' : undefined },
    { label: t('Santé moyenne', 'Average health'), value: stats.health + ' / 100', color: stats.health > 60 ? 'var(--success)' : 'var(--warning)' },
  ]

  function close() {
    setSelectedId(null)
    setEditing(undefined)
    setFormOpen(false)
    if (projectId || newProject) router.replace('/dashboard/projects', { scroll: false })
  }

  return (
    <div className="space-y-5">
      <PageHeader
        icon={FolderKanban}
        title={t('Portefeuille de projets', 'Project portfolio')}
        subtitle={[
          mode === 'api' ? t('Espace partagé', 'Shared workspace') : t('Démo · Données locales sur cet appareil', 'Demo · Local data on this device'),
          !canEdit && t('Lecture seule', 'Read only'),
        ].filter(Boolean).join(' · ')}
        actions={
          <div className="flex flex-wrap gap-2">
            <button disabled={loading || saving} className={secondary} onClick={() => { setNotice(''); void reload() }}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              {t('Actualiser', 'Refresh')}
            </button>
            {canEdit && (
              <button
                disabled={!ready || saving}
                onClick={() => { setFormOpen(true); setNotice('') }}
                className="flex items-center gap-2 rounded-full bg-[var(--brand-indigo)] px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" /> {t('Nouvelle initiative', 'New initiative')}
              </button>
            )}
          </div>
        }
      />
      {loading && <p role="status" className="text-sm text-[var(--text-secondary)]">{t('Chargement du portefeuille…', 'Loading portfolio…')}</p>}
      {error && (
        <div role="alert" className="glass-panel-strong flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 text-sm">
          {error}
          <button onClick={() => void reload()} className={secondary}>{t('Réessayer', 'Retry')}</button>
        </div>
      )}
      {ready && (
        <>
          {notice && <p role="status" className="text-sm text-[var(--success)]">{notice}</p>}
          {selectedId && !selected && !editing && (
            <div role="alert" className="flex items-center gap-3 text-sm text-[var(--warning)]">
              {t('Initiative introuvable dans cet espace.', 'Initiative unavailable in this workspace.')}
              <button className={secondary} onClick={close}>{t('Fermer', 'Close')}</button>
            </div>
          )}
          {initiatives.length > 0 && (
            <>
              <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {summary.map((s) => (
                  <div key={s.label} className="glass-panel-strong min-w-0 rounded-2xl p-4">
                    <p className="kpi-label">{s.label}</p>
                    <p className="mt-2 break-words text-lg font-semibold tabular-nums" style={{ color: s.color }}>{s.value}</p>
                  </div>
                ))}
              </section>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-[var(--border-medium)] bg-[var(--bg-surface)] px-4 py-2.5 focus-within:border-[var(--primary)] max-sm:basis-full">
                  <Search className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    aria-label={t('Rechercher une initiative', 'Search initiatives')}
                    placeholder={t('Projet, responsable, étiquette…', 'Project, owner, tag…')}
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                  />
                </label>
                <select
                  aria-label={t('Trier les initiatives', 'Sort initiatives')}
                  className={secondary + ' bg-[var(--bg-base)]'}
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                >
                  <option value="recent">{t('Ajout récent', 'Newest first')}</option>
                  <option value="date">{t('Échéance proche', 'Earliest due date')}</option>
                  <option value="risk">{t('Risque décroissant', 'Highest risk')}</option>
                  <option value="budget">{t('Budget décroissant', 'Largest budget')}</option>
                </select>
                <button disabled={!filtered.length} onClick={() => exportCsv(filtered)} className={secondary}>
                  <Download className="h-3.5 w-3.5" /> CSV ({filtered.length})
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {FILTERS.map((f) => (
                  <button
                    key={f}
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                    className="rounded-full border border-[var(--border-medium)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-hover)] aria-pressed:border-[var(--primary)] aria-pressed:bg-[var(--accent-violet)] aria-pressed:text-[var(--text-primary)]"
                  >
                    {f === 'all' ? t('Toutes', 'All') : statusLabel(f)}
                  </button>
                ))}
              </div>
            </>
          )}
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item, index) => (
              <InitiativeCard key={item.id} initiative={item} index={index} onClick={() => { setSelectedId(item.id); setNotice('') }} />
            ))}
            {!filtered.length && (
              <div className="col-span-full rounded-3xl border border-dashed border-[var(--border-medium)] p-10 text-center text-sm text-[var(--text-secondary)]">
                {initiatives.length === 0
                  ? t('Aucune initiative dans cet espace.', 'No initiatives in this workspace.')
                  : t('Aucun projet ne correspond à ces critères.', 'No projects match your criteria.')}
                {initiatives.length > 0 && (
                  <button className={secondary + ' mx-auto mt-4'} onClick={() => { setSearch(''); setFilter('all') }}>
                    {t('Effacer les filtres', 'Clear filters')}
                  </button>
                )}
              </div>
            )}
          </section>
          {canEdit && (formOpen || editing) ? (
            <InitiativeForm
              initial={editing}
              onClose={() => editing ? setEditing(undefined) : close()}
              onSaved={() => {
                if (!editing) { setSearch(''); setFilter('all'); setSort('recent') }
                setNotice(t('Initiative enregistrée.', 'Initiative saved.'))
                close()
              }}
            />
          ) : selected ? (
            <InitiativeDrawer
              key={selected.id}
              initiative={selected}
              onClose={close}
              onEdit={() => setEditing(selected)}
              onDeleted={() => { setNotice(t('Initiative supprimée.', 'Initiative deleted.')); close() }}
            />
          ) : null}
        </>
      )}
    </div>
  )
}
