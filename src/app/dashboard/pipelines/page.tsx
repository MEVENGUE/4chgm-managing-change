'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { RefreshCw, Workflow } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import DataProcessingConsent from '@/components/legal/DataProcessingConsent'
import { useAuth } from '@/providers/AuthProvider'
import { isApiEnabled } from '@/lib/apiClient'
import { hasDataConsent } from '@/lib/dataPolicy'
import { CONNECTORS } from '@/services/connectors'
import { listDemoIntegrations } from '@/services/integrationsStore'
import type { ApiIntegration } from '@/services/integrationsApi'
import {
  CANONICAL_FIELDS, SAMPLE_MAPPING, canRetry, fetchJobs, formatTimestamp, retryJob, type Job,
} from '@/services/pipelines'

const pill = 'rounded-full border border-[var(--border-medium)] px-3 py-1.5 text-xs font-medium hover:border-[var(--primary)] disabled:opacity-50'

function DemoPipelines() {
  const { copy, locale } = useTranslation()
  const [rows, setRows] = useState<ApiIntegration[] | null>(null)
  const [error, setError] = useState(false)
  const [mapping, setMapping] = useState(SAMPLE_MAPPING)
  useEffect(() => {
    try {
      setRows(listDemoIntegrations().filter((row) => row.status === 'connected'))
    } catch {
      setError(true)
    }
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader icon={Workflow} title={copy('Simulations locales')}
        subtitle={copy('Démonstration · aucun import ni traitement serveur.')}
        actions={<Link href="/dashboard/integrations" className={pill}>{copy('Choisir un connecteur →')}</Link>} />
      <section className="glass-panel-strong space-y-3 rounded-3xl p-5">
        <h2 className="section-title">{copy('Connecteurs de démonstration')}</h2>
        {error && <p role="alert" className="text-sm text-[var(--danger)]">{copy('Stockage local inaccessible.')}</p>}
        {rows?.length === 0 && <p className="text-sm text-[var(--text-secondary)]">{copy('Activez une simulation dans les intégrations pour suivre les essais ici.')}</p>}
        {rows?.map((row) => (
          <div className="flex flex-wrap justify-between gap-3 rounded-xl bg-[var(--bg-surface)] p-3 text-xs" key={row.id}>
            <strong>{CONNECTORS.find((c) => c.id === row.provider)?.name}</strong>
            <span>{copy('Essais ·')} {row.records}</span>
            <span>{copy('Dernier essai ·')} {formatTimestamp(row.lastSync, locale)}</span>
          </div>
        ))}
      </section>
      <section className="glass-panel-strong rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="section-title">{copy('Exemple de correspondance · Jira')}</h2>
          <button className={pill} onClick={() => setMapping(SAMPLE_MAPPING)}>{copy('Réinitialiser')}</button>
        </div>
        <p className="mt-2 text-xs text-[var(--text-muted)]">{copy('Cet aperçu est temporaire. Aucun changement ne sera appliqué à vos données.')}</p>
        <div className="mt-4 space-y-3">
          {mapping.map((row) => (
            <label key={row.id} className="grid gap-2 rounded-xl bg-[var(--bg-surface)] p-3 text-xs sm:grid-cols-3 sm:items-center">
              <code>{row.source}</code><span>{copy(row.sample)}</span>
              <select className="rounded-lg border border-[var(--border-medium)] bg-[var(--bg-surface-strong)] p-2"
                value={row.target} onChange={(event) => {
                  const target = event.target.value
                  setMapping((prev) => prev.map((value) => value.id === row.id ? { ...value, target } : value))
                }}>
                {CANONICAL_FIELDS.map((field) => <option key={field} value={field}>{copy(field)}</option>)}
              </select>
            </label>
          ))}
        </div>
      </section>
    </div>
  )
}

const labels = {
  pending: 'En attente',
  processing: 'En traitement',
  parsed: 'Texte extrait',
  indexed: 'Indexé',
  failed: 'Échec',
}

function running(job: Job) {
  return job.status === 'pending' || job.status === 'processing'
}

function DocumentJobs({ canEdit }: { canEdit: boolean }) {
  const { copy, locale } = useTranslation()
  const [jobs, setJobs] = useState<Job[] | null>(null)
  const [revision, setRevision] = useState(0)
  const [polls, setPolls] = useState(0)
  const [busy, setBusy] = useState(true)
  const [retrying, setRetrying] = useState<string | null>(null)
  const [approval, setApproval] = useState<Job | null>(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('')
  const [query, setQuery] = useState('')
  const active = jobs?.some(running)
  const locked = busy || !!retrying

  useEffect(() => {
    let current = true
    setBusy(true)
    setError('')
    fetchJobs().then((items) => {
      if (current) setJobs(items)
    }).catch(() => {
      if (current) {
        setJobs(null)
        setError(copy('Impossible de charger les traitements de cet espace. Réessayez.'))
      }
    }).finally(() => {
      if (current) setBusy(false)
    })
    return () => { current = false }
  }, [revision, polls])

  useEffect(() => {
    if (!active || locked || approval || error || polls >= 6) return
    const handle = window.setTimeout(() => setPolls((n) => n + 1), 10_000)
    return () => window.clearTimeout(handle)
  }, [active, locked, approval, error, polls])

  async function retry(job: Job) {
    if (locked || !canEdit || !canRetry(job)) return
    if (!hasDataConsent()) {
      setApproval(job)
      return
    }
    setApproval(null)
    setError('')
    setRetrying(job.id)
    try {
      const updated = await retryJob(job)
      setJobs((items) => items?.map((item) => item.id === job.id ? updated : item) ?? null)
      if (updated.status === 'failed') setError(copy('Nouvel échec. Vérifiez le contenu et le format du document avant de réessayer.'))
    } catch {
      setError(copy('Relance non confirmée. Actualisez la liste pour connaître le dernier état.'))
    } finally {
      setRetrying(null)
    }
  }

  const visible = jobs?.filter((item) => (!filter || item.status === filter)
    && item.file_name.toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <div className="space-y-6">
      <PageHeader icon={Workflow} title={copy('Traitements documentaires')}
        subtitle={copy('Import, extraction du texte et indexation des documents de votre espace.')}
        actions={<button disabled={locked} onClick={() => { setApproval(null); setPolls(0); setRevision((n) => n + 1) }}
          className={pill + ' flex items-center gap-2'}>
          <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} /> {copy('Actualiser')}
        </button>} />
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      {busy && <p role="status" className="text-xs text-[var(--text-secondary)]">{copy('Actualisation des traitements…')}</p>}
      {jobs && (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              [copy('En attente ou en cours'), jobs.filter(running).length],
              [copy('Texte extrait seul'), jobs.filter((j) => j.status === 'parsed').length],
              [copy('Indexés'), jobs.filter((j) => j.status === 'indexed').length],
              [copy('En échec'), jobs.filter((j) => j.status === 'failed').length],
            ].map(([label, count]) => (
              <div key={label} className="glass-panel-strong rounded-3xl p-5">
                <p className="kpi-label">{label}</p>
                <p className="kpi-value mt-2">{count}</p>
              </div>
            ))}
          </section>

          {active && <p className="text-xs text-[var(--text-secondary)]">{polls >= 6
            ? copy('Suivi automatique suspendu. Actualisez pour suivre les traitements plus longs.')
            : copy('Suivi automatique toutes les 10 secondes pendant une minute.')}</p>}

          {approval && canEdit && (
            <section className="glass-panel-strong space-y-3 rounded-3xl p-5">
              <h2 className="section-title">{copy('Relancer le traitement de {file} ?', { file: approval.file_name })}</h2>
              <p className="text-xs">{copy('Une fois le consentement enregistré, le traitement sera relancé sur ce document.')}</p>
              <DataProcessingConsent onAccepted={() => { void retry(approval) }} />
              <button onClick={() => setApproval(null)} className={pill}>{copy('Annuler')}</button>
            </section>
          )}

          <section aria-busy={locked} className="glass-panel-strong space-y-4 rounded-3xl p-5">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="section-title mr-auto">{copy('Fichiers ·')} {visible?.length} / {jobs.length}</h2>
              <input aria-label={copy('Rechercher un fichier')} className="max-w-full rounded-xl border border-[var(--border-medium)] bg-[var(--bg-surface)] p-2 text-xs"
                type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={copy('Nom du fichier')} />
              <select aria-label={copy('État du traitement')} value={filter} onChange={(e) => setFilter(e.target.value)}
                className="rounded-xl border border-[var(--border-medium)] bg-[var(--bg-surface)] p-2 text-xs">
                <option value="">{copy('Tous les états')}</option>
                {Object.entries(labels).map(([id, label]) => <option key={id} value={id}>{copy(label)}</option>)}
              </select>
              <Link className={pill} href="/dashboard/knowledge">{copy('Documents →')}</Link>
            </div>

            {!visible?.length && <p className="py-6 text-center text-sm text-[var(--text-muted)]">
              {jobs.length ? copy('Aucun résultat pour cette sélection.') : copy('Aucun document enregistré dans cet espace.')}
            </p>}
            {visible?.map((job) => (
              <article key={job.id} className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4 text-xs">
                <div className="min-w-0 flex-1 basis-52">
                  <h3 className="break-words font-bold">{job.file_name}</h3>
                  <p className="mt-1 text-[var(--text-muted)]">{job.source_type} · {formatTimestamp(job.created_at, locale)}</p>
                  {job.status === 'parsed' && <p className="mt-1 text-[var(--text-secondary)]">{copy('Recherche par mots-clés disponible. Indexation vectorielle indisponible.')}</p>}
                  {job.issue === 'parse_failed' && <p className="mt-1 text-[var(--danger)]">{copy('Aucun texte exploitable. Vérifiez le fichier.')}</p>}
                </div>
                <span style={{ color: job.status === 'failed' ? 'var(--danger)' : job.status === 'indexed' ? 'var(--success)' : 'var(--text-secondary)' }}>
                  {Object.prototype.hasOwnProperty.call(labels, job.status) ? copy(labels[job.status]) : copy('État inconnu')}
                </span>
                {canEdit && canRetry(job) && <button className={pill} disabled={locked || !!approval} onClick={() => retry(job)}>
                  {retrying === job.id ? copy('Relance en cours…') : copy('Relancer le traitement')}
                </button>}
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  )
}

export default function PipelinesPage() {
  const { user } = useAuth()
  if (!user) return null
  return isApiEnabled()
    ? <DocumentJobs key={user.id} canEdit={user.accessRole === 'owner' || user.accessRole === 'editor'} />
    : <DemoPipelines key={user.id} />
}
