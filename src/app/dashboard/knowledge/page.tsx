'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { BookOpen, FileText, Search, Upload, Brain, Layers, RefreshCw, Trash2 } from 'lucide-react'
import {
  deleteKnowledgeSource, getLibrary, refreshKnowledgeSources,
  PLAYBOOKS, KNOWLEDGE_UPDATED_EVENT, type KnowledgeSource, type Playbook,
} from '@/services/knowledge'
import { isApiEnabled } from '@/lib/apiClient'
import { useAuth } from '@/providers/AuthProvider'
import PageHeader from '@/components/layout/PageHeader'
import IngestDocumentModal from '@/components/knowledge/IngestDocumentModal'

const secondary = 'flex items-center justify-center gap-2 rounded-full border border-[var(--border-medium)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-50'
const statuses = {
  pending: 'En attente',
  processing: 'Traitement',
  parsed: 'Texte extrait',
  indexed: 'Indexé',
  failed: 'Échec',
}

function DocCard({ doc, canEdit }: { doc: KnowledgeSource; canEdit: boolean }) {
  const { copy, locale } = useTranslation()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function remove() {
    setBusy(true)
    setError('')
    try {
      await deleteKnowledgeSource(doc.id)
    } catch (reason) {
      setError((reason as { status?: number })?.status === 403
        ? copy('Votre rôle ne permet pas cette suppression.')
        : copy('Suppression non confirmée. Actualisez la liste avant de réessayer.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="glass-panel-strong flex min-w-0 flex-col gap-3 rounded-2xl p-5">
      <div className="flex items-start gap-2">
        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
        <h3 className="min-w-0 flex-1 break-words text-sm font-semibold">{doc.title}</h3>
        <span className="pill shrink-0 text-[10px]" style={{ color: doc.status === 'failed' ? 'var(--danger)' : undefined }}>
          {doc.status ? copy(statuses[doc.status]) : doc.canDelete ? copy('Local') : copy('Exemple')}
        </span>
      </div>
      {doc.content ? (
        <details className="text-xs leading-relaxed text-[var(--text-secondary)]">
          <summary className="cursor-pointer break-words">{doc.content.slice(0, 130)}{doc.content.length > 130 ? '…' : ''}</summary>
          <p className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-[var(--bg-surface)] p-3">
            {doc.status ? copy('Extrait fourni par le serveur') : copy('Aperçu')}{'\n'}{doc.content.slice(0, 4000)}{doc.content.length > 4000 ? '…' : ''}
          </p>
        </details>
      ) : (
        <p className="text-xs text-[var(--text-secondary)]">
          {doc.status === 'failed' ? copy('Le traitement a échoué. Vérifiez le format et le contenu du fichier.') :
            doc.status === 'processing' || doc.status === 'pending' ? copy('Actualisez la liste pour suivre le traitement.') : copy('Aucun extrait disponible.')}
        </p>
      )}
      <div className="mt-auto flex flex-wrap gap-1">
        {doc.tags.slice(0, 4).map((tag) => (
          <span key={tag} className="max-w-full truncate rounded-full bg-[var(--accent-violet)] px-2 py-1 text-[10px] text-[var(--text-secondary)]">{doc.status || doc.canDelete ? tag : copy(tag)}</span>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <span>{doc.origin === 'Upload' ? copy('Upload') : doc.origin} · {/^\d{4}-\d{2}-\d{2}$/.test(doc.ingestedAt) ? new Date(doc.ingestedAt).toLocaleDateString(locale, { timeZone: 'UTC', dateStyle: 'medium' }) : doc.ingestedAt}</span>
        {canEdit && doc.canDelete && !confirm && (
          <button onClick={() => setConfirm(true)} className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--danger)]">
            <Trash2 className="h-3.5 w-3.5" /> {copy('Supprimer')}
          </button>
        )}
      </div>
      {canEdit && confirm && (
        <div className="space-y-2 border-t border-[var(--border-medium)] pt-3 text-xs">
          <p role="alert">{doc.status ? copy('Supprimer ce document pour tout l’espace ?') : copy('Supprimer cette copie locale ?')}</p>
          {error && <p role="alert" className="text-[var(--danger)]">{error}</p>}
          <div className="flex gap-2">
            <button disabled={busy} className={secondary} onClick={() => { setConfirm(false); setError('') }}>{copy('Annuler')}</button>
            <button disabled={busy} onClick={remove} className="rounded-full bg-red-700 px-3 py-2 font-semibold text-white">{busy ? copy('Suppression…') : copy('Confirmer')}</button>
          </div>
        </div>
      )}
    </article>
  )
}

function PlaybookCard({ pb }: { pb: Playbook }) {
  const { copy } = useTranslation()
  return (
    <motion.div layout className="glass-panel-strong hover-lift rounded-2xl p-5">
      <div className="flex items-center gap-2">
        <BookOpen className="h-4 w-4 text-[var(--secondary)]" />
        <p className="text-sm font-semibold text-[var(--text-primary)]">{copy(pb.title)}</p>
      </div>
      <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">{copy(pb.category)}</p>
      <ol className="mt-3 space-y-1.5">
        {pb.steps.map((s, i) => (
          <li key={s} className="flex gap-2 text-xs text-[var(--text-secondary)]">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[9px] font-bold text-[var(--primary)]">{i + 1}</span>
            {copy(s)}
          </li>
        ))}
      </ol>
    </motion.div>
  )
}

const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export default function KnowledgeCenterPage() {
  const { copy } = useTranslation()
  const api = isApiEnabled()
  const { session } = useAuth()
  const role = session?.user.accessRole
  const canEdit = !api || role === 'owner' || role === 'editor'
  const workspaceId = session?.workspaceId
  const [query, setQuery] = useState('')
  const [activeTag, setActiveTag] = useState('')
  const [rawSources, setSources] = useState<KnowledgeSource[]>([])
  const sources = useMemo(() => rawSources.map(doc => !api && !doc.canDelete ? {
    ...doc, title: copy(doc.title), content: copy(doc.content),
  } : doc), [rawSources, api, copy])
  const [ingestOpen, setIngestOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [notice, setNotice] = useState('')
  const generation = useRef(0)

  const load = useCallback(async () => {
    const id = ++generation.current
    setLoading(true)
    setError(false)
    try {
      const rows = await refreshKnowledgeSources(workspaceId)
      if (id === generation.current) setSources(rows)
    } catch {
      if (id === generation.current) setError(true)
    } finally {
      if (id === generation.current) setLoading(false)
    }
  }, [workspaceId])

  useEffect(() => {
    const refresh = () => {
      try {
        setSources(getLibrary())
        setError(false)
      } catch {
        setError(true)
      }
    }
    void load()
    window.addEventListener(KNOWLEDGE_UPDATED_EVENT, refresh)
    return () => {
      generation.current++
      window.removeEventListener(KNOWLEDGE_UPDATED_EVENT, refresh)
    }
  }, [load])

  const tags = useMemo(() => Array.from(new Set([
    ...sources.flatMap((s) => s.tags), ...PLAYBOOKS.flatMap((pb) => pb.tags),
  ])).sort(), [sources])
  const tag = tags.includes(activeTag) ? activeTag : ''
  const { filteredDocs, filteredPlaybooks } = useMemo(() => {
    const terms = normalize(query).trim().split(/\s+/).filter(Boolean)
    function match(text: string, labels: string[]) {
      if (tag && !labels.includes(tag)) return false
      if (!terms.length) return true
      const hay = normalize(text + ' ' + labels.map(label => api ? label : copy(label)).join(' '))
      return terms.every((term) => hay.includes(term))
    }
    return {
      filteredDocs: sources.filter((s) => match(s.title + ' ' + s.content, s.tags)),
      filteredPlaybooks: PLAYBOOKS.filter((p) => match([p.title, p.category, ...p.steps].map(entry => copy(entry)).join(' '), p.tags)),
    }
  }, [query, tag, sources, copy, api])

  return (
    <div className="space-y-5">
      <PageHeader
        icon={Brain}
        title={copy('Centre de connaissances')}
        subtitle={(api ? copy('Documents de l’espace partagé') : copy('Démo · Données locales sur cet appareil')) + (canEdit ? '' : ' ' + copy('· Lecture seule'))}
        actions={
          <div className="flex flex-wrap gap-2">
            <button disabled={loading} onClick={() => { setNotice(''); void load() }} className={secondary}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> {copy('Actualiser')}
            </button>
            {canEdit && (
              <button disabled={loading || error} onClick={() => setIngestOpen(true)} className="flex items-center gap-2 rounded-full bg-[var(--brand-indigo)] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">
                <Upload className="h-4 w-4" /> {copy('Importer un document')}
              </button>
            )}
          </div>
        }
      />
      {notice && <p role="status" className="text-sm text-[var(--success)]">{notice}</p>}
      {loading && <p role="status" className="text-sm">{copy('Chargement des documents…')}</p>}
      {error && (
        <div role="alert" className="glass-panel-strong flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 text-sm">
          {api ? copy('Impossible de charger les documents de cet espace.') : copy('Impossible de lire les documents enregistrés sur cet appareil.')}
          <button className={secondary} onClick={() => void load()}>{copy('Réessayer')}</button>
        </div>
      )}
      {!loading && !error && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: copy('Documents'), value: sources.length },
              { label: api ? copy('Indexés') : copy('Vos imports'), value: sources.filter((s) => api ? s.status === 'indexed' : s.canDelete).length },
              { label: copy('Guides pratiques'), value: PLAYBOOKS.length },
            ].map((s) => (
              <div key={s.label} className="glass-panel rounded-2xl p-4">
                <p className="kpi-label">{s.label}</p>
                <p className="mt-2 text-xl font-semibold">{s.value}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-[var(--border-medium)] bg-[var(--bg-surface)] px-4 py-2.5 focus-within:border-[var(--primary)] max-sm:basis-full">
              <Search className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={copy('Recherche dans les documents et guides')}
                placeholder={api ? copy('Titre, extrait, étiquette…') : copy('Titre, contenu, étiquette…')}
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
            </label>
            <select aria-label={copy('Étiquette')} className={secondary + ' max-w-full bg-[var(--bg-base)]'} value={tag} onChange={(e) => setActiveTag(e.target.value)}>
              <option value="">{copy('Toutes les étiquettes')}</option>
              {tags.map((t) => <option key={t} value={t}>{api ? t : copy(t)}</option>)}
            </select>
          </div>
          <section id="documents">
            <h2 className="section-title mb-4 flex items-center gap-2">
              <Layers className="h-4 w-4" /> {copy('Documents ({count})', { count: filteredDocs.length })}
            </h2>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredDocs.map((doc) => <DocCard key={doc.id} doc={doc} canEdit={canEdit} />)}
            </div>
            {!filteredDocs.length && (
              <p className="rounded-xl border border-dashed border-[var(--border-medium)] p-6 text-sm text-[var(--text-secondary)]">
                {sources.length ? copy('Aucun document ne correspond à ces critères.') : copy('Aucun document dans cet espace.')}
              </p>
            )}
          </section>
        </>
      )}
      <section id="playbooks">
        <h2 className="section-title mb-4 flex items-center gap-2"><BookOpen className="h-4 w-4" /> {copy('Guides pratiques')}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {filteredPlaybooks.map((pb) => <PlaybookCard key={pb.id} pb={pb} />)}
        </div>
        {!filteredPlaybooks.length && <p className="text-sm text-[var(--text-secondary)]">{copy('Aucun guide ne correspond à ces critères.')}</p>}
      </section>
      <IngestDocumentModal
        open={ingestOpen}
        onClose={() => setIngestOpen(false)}
        onIngested={() => {
          setQuery('')
          setActiveTag('')
          setNotice(api ? copy('Document reçu. Son état de traitement figure dans la liste.') : copy('Document enregistré sur cet appareil.'))
          if (api) void load()
        }}
      />
    </div>
  )
}
