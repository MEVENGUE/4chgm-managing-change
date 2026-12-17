'use client'

import { useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Activity, ArrowDownWideNarrow, CheckCircle2, Download, FolderKanban, Layers,
  LayoutGrid, List, ListFilter, Plus, RefreshCw, Search, SearchX, TriangleAlert, Wallet, X,
} from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import InitiativeCard from '@/components/projects/InitiativeCard'
import InitiativeForm from '@/components/projects/InitiativeForm'
import InitiativeDrawer from '@/components/projects/InitiativeDrawer'
import { useProjectText } from '@/components/projects/projectText'
import { useProjects } from '@/providers/ProjectsProvider'
import { healthScore, type Initiative, type InitiativeStatus } from '@/types/projects'

const FILTERS: ('all' | InitiativeStatus)[] = ['all', 'on-track', 'at-risk', 'planning', 'completed', 'on-hold']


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
  const { t, money, statusLabel, phaseLabel } = useProjectText()
  const { initiatives, ready, loading, saving, error, reload, mode, canEdit, getById } = useProjects()
  const [formOpen, setFormOpen] = useState(newProject)
  const [editing, setEditing] = useState<Initiative>()
  const [selectedId, setSelectedId] = useState(projectId)
  const [filter, setFilter] = useState<'all' | InitiativeStatus>('all')
  const [search, setSearch] = useState('')
  const [compact, setCompact] = useState(false)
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

  const { filtered, counts } = useMemo(() => {
    const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    const terms = normalize(search.trim()).split(/\s+/).filter(Boolean)
    const matches = !terms.length ? initiatives : initiatives.filter((i) => {
      const corpus = normalize([i.name, i.owner, i.phase, phaseLabel(i.phase), i.description, ...i.tags].join(' '))
      return terms.every((term) => corpus.includes(term))
    })
    const counts = new Map<string, number>([['all', matches.length]])
    for (const { status } of matches) counts.set(status, (counts.get(status) ?? 0) + 1)
    const rows = matches.filter((i) => filter === 'all' || i.status === filter)
    if (sort === 'risk') rows.sort((a, b) => b.riskScore - a.riskScore)
    if (sort === 'date') rows.sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'))
    if (sort === 'budget') rows.sort((a, b) => b.budgetPlanned - a.budgetPlanned)
    return { filtered: rows, counts }
  }, [initiatives, search, sort, filter, phaseLabel])

  const summary = [
    { icon: Layers, label: 'Initiatives', value: initiatives.length, color: 'var(--primary)' },
    { icon: TriangleAlert, label: t('À risque', 'At risk'), value: stats.atRisk, color: stats.atRisk ? 'var(--danger)' : undefined },
    { icon: Wallet, label: t('Dépenses / budget', 'Spent / planned'), value: money(stats.spent, true), total: money(stats.planned, true), color: stats.spent > stats.planned ? 'var(--danger)' : undefined },
    { icon: Activity, label: t('Santé moyenne', 'Average health'), value: stats.health, total: '100', color: stats.health > 60 ? 'var(--success)' : 'var(--warning)' },
  ]

  function clearFilters() {
    setSearch('')
    setFilter('all')
  }

  function close() {
    setSelectedId(null)
    setEditing(undefined)
    setFormOpen(false)
    if (projectId || newProject) router.replace('/dashboard/projects', { scroll: false })
  }

  return (
    <div className="initiative-space flex flex-col gap-5">
      <PageHeader
        icon={FolderKanban}
        title={t('Portefeuille de projets', 'Project portfolio')}
        subtitle={[
          mode === 'api' ? t('Espace partagé', 'Shared workspace') : t('Démo · Données locales sur cet appareil', 'Demo · Local data on this device'),
          !canEdit && t('Lecture seule', 'Read only'),
        ].filter(Boolean).join(' · ')}
        actions={
          <div className="flex flex-wrap gap-2">
            <button disabled={loading || saving} className="ip-btn" onClick={() => { setNotice(''); void reload() }}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              {t('Actualiser', 'Refresh')}
            </button>
            {canEdit && (
              <button
                disabled={!ready || saving}
                onClick={() => { setFormOpen(true); setNotice('') }}
                className="ip-btn ip-primary"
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
          <button onClick={() => void reload()} className="ip-btn">{t('Réessayer', 'Retry')}</button>
        </div>
      )}
      {ready && (
        <>
          {notice && <p role="status" className="flex items-center gap-2 text-sm text-[var(--success)]"><CheckCircle2 size={16} aria-hidden />{notice}</p>}
          {selectedId && !selected && !editing && (
            <div role="alert" className="flex items-center gap-3 text-sm text-[var(--warning)]">
              {t('Initiative introuvable dans cet espace.', 'Initiative unavailable in this workspace.')}
              <button className="ip-btn" onClick={close}>{t('Fermer', 'Close')}</button>
            </div>
          )}
          {initiatives.length > 0 && (
            <>
              <dl className="ip-summary">
                {summary.map(({ icon: Icon, label, value, total, color }) => (
                  <div key={label}>
                    <dt><Icon aria-hidden size={16} style={{ color }} />{label}</dt>
                    <dd>{value}{total && <span> / {total}</span>}</dd>
                  </div>
                ))}
              </dl>
              <div className="ip-controls">
                <div className="ip-toolbar">
                  <div className="ip-search">
                    <Search size={16} aria-hidden />
                    <input
                      type="search"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      aria-label={t('Rechercher une initiative', 'Search initiatives')}
                      placeholder={t('Projet, responsable, étiquette…', 'Project, owner, tag…')}
                    />
                    {search && (
                      <button
                        type="button"
                        aria-label={t('Effacer la recherche', 'Clear search')}
                        onClick={(event) => {
                          event.currentTarget.parentElement?.querySelector('input')?.focus()
                          setSearch('')
                        }}
                      ><X size={15} aria-hidden /></button>
                    )}
                  </div>
                  <label className="ip-btn ip-select ip-status-select">
                    <ListFilter aria-hidden size={16} />
                    <select
                      value={filter}
                      aria-label={t('Filtrer par statut', 'Filter by status')}
                      onChange={(e) => setFilter(e.target.value as typeof filter)}
                    >
                      {FILTERS.map((f) => (
                        <option key={f} value={f}>{f === 'all' ? t('Tous les statuts', 'All statuses') : statusLabel(f)} ({counts.get(f) ?? 0})</option>
                      ))}
                    </select>
                  </label>
                  <label className="ip-btn ip-select ip-sort">
                    <ArrowDownWideNarrow aria-hidden size={16} />
                    <select
                      aria-label={t('Trier les initiatives', 'Sort initiatives')}
                      value={sort}
                      onChange={(event) => setSort(event.target.value)}
                    >
                      <option value="recent">{t('Ajout récent', 'Newest first')}</option>
                      <option value="date">{t('Échéance proche', 'Earliest due date')}</option>
                      <option value="risk">{t('Risque décroissant', 'Highest risk')}</option>
                      <option value="budget">{t('Budget décroissant', 'Largest budget')}</option>
                    </select>
                  </label>
                  <button disabled={!filtered.length} onClick={() => exportCsv(filtered)} className="ip-btn ip-export">
                    <Download size={15} aria-hidden /> CSV ({filtered.length})
                  </button>
                  <div role="group" aria-label={t('Affichage', 'View')} className="ip-toggle">
                    <button aria-pressed={!compact} aria-label={t('Vue en cartes', 'Card view')} title={t('Vue en cartes', 'Card view')} onClick={() => setCompact(false)}>
                      <LayoutGrid size={16} aria-hidden />
                    </button>
                    <button aria-pressed={compact} aria-label={t('Vue en liste', 'List view')} title={t('Vue en liste', 'List view')} onClick={() => setCompact(true)}>
                      <List size={17} aria-hidden />
                    </button>
                  </div>
                </div>
                <div role="group" aria-label={t('Filtrer par statut', 'Filter by status')} className="ip-tabs">
                  {FILTERS.map((f) => (
                    <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                      {f === 'all' ? t('Toutes', 'All') : statusLabel(f)}
                      <span>{counts.get(f) ?? 0}</span>
                    </button>
                  ))}
                </div>
                <p className="sr-only" role="status">{t('Résultats', 'Results')} · {filtered.length}</p>
              </div>
            </>
          )}
          {filtered.length ? (
            <section aria-label={t('Initiatives du portefeuille', 'Portfolio initiatives')} className={compact ? 'ip-list' : 'ip-grid'}>
              {filtered.map((item) => (
                <InitiativeCard key={item.id} initiative={item} compact={compact} onClick={() => { setSelectedId(item.id); setNotice('') }} />
              ))}
            </section>
          ) : (
            <div className="ip-blank">
              {initiatives.length ? <SearchX size={28} aria-hidden /> : <FolderKanban size={28} aria-hidden />}
              <h2>{initiatives.length
                ? t('Aucune initiative trouvée', 'No matching initiatives')
                : t('Aucune initiative dans cet espace', 'No initiatives in this workspace')}</h2>
              {initiatives.length ? (
                <button className="ip-btn" onClick={clearFilters}>{t('Effacer les filtres', 'Clear filters')}</button>
              ) : canEdit ? (
                <>
                  <p>{t('Renseignez le nom du premier projet. Vous pourrez préciser le budget et les échéances ensuite.', 'Start with a project name. You can add the budget and deadlines later.')}</p>
                  <button className="ip-btn ip-primary" onClick={() => { setFormOpen(true); setNotice('') }}>
                    <Plus size={16} aria-hidden />{t('Créer une initiative', 'Create initiative')}
                  </button>
                </>
              ) : null}
            </div>
          )}
          {canEdit && (formOpen || editing) ? (
            <InitiativeForm
              initial={editing}
              onClose={() => editing ? setEditing(undefined) : close()}
              onSaved={() => {
                if (!editing) { clearFilters(); setSort('recent') }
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
              onSelect={setSelectedId}
              onDeleted={() => { setNotice(t('Initiative supprimée.', 'Initiative deleted.')); close() }}
            />
          ) : null}
        </>
      )}
    </div>
  )
}
