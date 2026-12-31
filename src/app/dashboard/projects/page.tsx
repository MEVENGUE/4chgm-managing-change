'use client'

import { useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Activity, ArrowDownWideNarrow, CalendarClock, CheckCircle2, Download, FolderKanban, Layers,
  LayoutGrid, Link2, List, ListFilter, Plus, RefreshCw, Search, SearchX, TriangleAlert, Wallet, X,
} from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import InitiativeCard from '@/components/projects/InitiativeCard'
import InitiativeForm from '@/components/projects/InitiativeForm'
import InitiativeDrawer from '@/components/projects/InitiativeDrawer'
import { useProjectText } from '@/components/projects/projectText'
import { selectInitiatives, type Signal } from '@/components/projects/initiativeSelection'
import { localToday } from '@/lib/portfolioDerived'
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
  const { t, money, statusLabel, locale } = useProjectText()
  const { initiatives, ready, loading, saving, error, reload, mode, canEdit, getById } = useProjects()
  const [formOpen, setFormOpen] = useState(newProject)
  const [editing, setEditing] = useState<Initiative>()
  const [selectedId, setSelectedId] = useState(projectId)
  const [filter, setFilter] = useState<'all' | InitiativeStatus>('all')
  const [signal, setSignal] = useState<Signal | null>(null)
  const [search, setSearch] = useState('')
  const [compact, setCompact] = useState(false)
  const [sort, setSort] = useState('recent')
  const [notice, setNotice] = useState('')
  const selected = selectedId ? getById(selectedId) : undefined

  const today = localToday()
  const { filtered, counts, signals, stats } = useMemo(
    () => selectInitiatives(initiatives, { search, status: filter, signal, sort }, locale, today),
    [initiatives, search, sort, filter, signal, locale, today],
  )
  const hasSelection = !!search.trim() || filter !== 'all' || !!signal
  const alerts = [
    { key: 'late', label: t('En retard'), icon: CalendarClock },
    { key: 'overBudget', label: t('Dépassements de budget'), icon: Wallet },
    { key: 'waiting', label: t('Avec prérequis ouverts'), icon: Link2 },
  ] as const

  const summary = [
    { icon: Layers, label: t('Initiatives'), value: filtered.length, total: hasSelection ? String(initiatives.length) : undefined, color: 'var(--primary)' },
    { icon: TriangleAlert, label: t('À risque'), value: stats.atRisk, color: stats.atRisk ? 'var(--danger)' : undefined },
    { icon: Wallet, label: t('Dépenses / budget'), value: filtered.length ? money(stats.spent, true) : '—', total: filtered.length ? money(stats.planned, true) : undefined, detail: filtered.length ? money(stats.spent) + ' / ' + money(stats.planned) : undefined, color: stats.spent > stats.planned ? 'var(--danger)' : undefined },
    { icon: Activity, label: t('Santé moyenne'), value: stats.health ?? '—', total: stats.health === null ? undefined : '100', color: stats.health === null ? undefined : stats.health > 60 ? 'var(--success)' : 'var(--warning)' },
  ]

  function clearFilters() {
    setSearch('')
    setFilter('all')
    setSignal(null)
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
        title={t('Portefeuille de projets')}
        subtitle={[
          mode === 'api' ? t('Espace partagé') : t('Démo · Données locales sur cet appareil'),
          !canEdit && t('Lecture seule'),
        ].filter(Boolean).join(' · ')}
        actions={
          <div className="flex flex-wrap gap-2">
            <button disabled={loading || saving} className="ip-btn" onClick={() => { setNotice(''); void reload() }}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              {t('Actualiser')}
            </button>
            {canEdit && (
              <button
                disabled={!ready || saving}
                onClick={() => { setFormOpen(true); setNotice('') }}
                className="ip-btn ip-primary"
              >
                <Plus className="h-4 w-4" /> {t('Nouvelle initiative')}
              </button>
            )}
          </div>
        }
      />
      {loading && <p role="status" className="text-sm text-[var(--text-secondary)]">{t('Chargement du portefeuille…')}</p>}
      {error && (
        <div role="alert" className="glass-panel-strong flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 text-sm">
          {error}
          <button onClick={() => void reload()} className="ip-btn">{t('Réessayer')}</button>
        </div>
      )}
      {ready && (
        <>
          {notice && <p role="status" className="flex items-center gap-2 text-sm text-[var(--success)]"><CheckCircle2 size={16} aria-hidden />{notice}</p>}
          {selectedId && !selected && !editing && (
            <div role="alert" className="flex items-center gap-3 text-sm text-[var(--warning)]">
              {t('Initiative introuvable dans cet espace.')}
              <button className="ip-btn" onClick={close}>{t('Fermer')}</button>
            </div>
          )}
          {initiatives.length > 0 && (
            <>
              <dl className="ip-summary">
                {summary.map(({ icon: Icon, label, value, total, color, detail }) => (
                  <div key={label}>
                    <dt><Icon aria-hidden size={16} style={{ color }} />{label}</dt>
                    <dd title={detail} aria-label={detail}>{value}{total && <span> / {total}</span>}</dd>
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
                      aria-label={t('Rechercher une initiative')}
                      placeholder={t('Projet, responsable, étiquette…')}
                    />
                    {search && (
                      <button
                        type="button"
                        aria-label={t('Effacer la recherche')}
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
                      aria-label={t('Filtrer par statut')}
                      onChange={(e) => setFilter(e.target.value as typeof filter)}
                    >
                      {FILTERS.map((f) => (
                        <option key={f} value={f}>{f === 'all' ? t('Tous les statuts') : statusLabel(f)} ({counts.get(f) ?? 0})</option>
                      ))}
                    </select>
                  </label>
                  <label className="ip-btn ip-select ip-sort">
                    <ArrowDownWideNarrow aria-hidden size={16} />
                    <select
                      aria-label={t('Trier les initiatives')}
                      value={sort}
                      onChange={(event) => setSort(event.target.value)}
                    >
                      <option value="recent">{t('Ajout récent')}</option>
                      <option value="date">{t('Échéance proche')}</option>
                      <option value="risk">{t('Risque décroissant')}</option>
                      <option value="budget">{t('Budget décroissant')}</option>
                    </select>
                  </label>
                  <button disabled={!filtered.length} onClick={() => exportCsv(filtered)} className="ip-btn ip-export">
                    <Download size={15} aria-hidden /> CSV ({filtered.length})
                  </button>
                  <div role="group" aria-label={t('Affichage')} className="ip-toggle">
                    <button aria-pressed={!compact} aria-label={t('Vue en cartes')} title={t('Vue en cartes')} onClick={() => setCompact(false)}>
                      <LayoutGrid size={16} aria-hidden />
                    </button>
                    <button aria-pressed={compact} aria-label={t('Vue en liste')} title={t('Vue en liste')} onClick={() => setCompact(true)}>
                      <List size={17} aria-hidden />
                    </button>
                  </div>
                </div>
                <div role="group" aria-label={t('Filtrer par statut')} className="ip-tabs">
                  {FILTERS.map((f) => (
                    <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                      {f === 'all' ? t('Toutes') : statusLabel(f)}
                      <span>{counts.get(f) ?? 0}</span>
                    </button>
                  ))}
                </div>
                <div role="group" aria-label={t('Filtrer par alerte')} className="ip-signals">
                  {alerts.map(({ key, label, icon: Icon }) => (
                    <button
                      key={key}
                      aria-pressed={signal === key}
                      onClick={() => setSignal(signal === key ? null : key)}
                    >
                      <Icon size={15} aria-hidden />{label}<strong>{signals[key]}</strong>
                    </button>
                  ))}
                  {hasSelection && filtered.length > 0 && (
                    <button onClick={clearFilters}><X size={14} aria-hidden />{t('Effacer les filtres')}</button>
                  )}
                </div>
                <p className="sr-only" role="status">{t('Résultats')} · {filtered.length}</p>
              </div>
            </>
          )}
          {filtered.length ? (
            <section aria-label={t('Initiatives du portefeuille')} className={compact ? 'ip-list' : 'ip-grid'}>
              {filtered.map((item) => (
                <InitiativeCard key={item.id} initiative={item} compact={compact} onClick={() => { setSelectedId(item.id); setNotice('') }} />
              ))}
            </section>
          ) : (
            <div className="ip-blank">
              {initiatives.length ? <SearchX size={28} aria-hidden /> : <FolderKanban size={28} aria-hidden />}
              <h2>{initiatives.length
                ? t('Aucune initiative trouvée')
                : t('Aucune initiative dans cet espace')}</h2>
              {initiatives.length ? (
                <button className="ip-btn" onClick={clearFilters}>{t('Effacer les filtres')}</button>
              ) : canEdit ? (
                <>
                  <p>{t('Renseignez le nom du premier projet. Vous pourrez préciser le budget et les échéances ensuite.')}</p>
                  <button className="ip-btn ip-primary" onClick={() => { setFormOpen(true); setNotice('') }}>
                    <Plus size={16} aria-hidden />{t('Créer une initiative')}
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
                setNotice(t('Initiative enregistrée.'))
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
              onDeleted={() => { setNotice(t('Initiative supprimée.')); close() }}
            />
          ) : null}
        </>
      )}
    </div>
  )
}
