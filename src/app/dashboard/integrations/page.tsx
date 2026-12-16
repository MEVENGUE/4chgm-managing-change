'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Plug, RefreshCw } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import { useAuth } from '@/providers/AuthProvider'
import { isApiEnabled } from '@/lib/apiClient'
import { disconnectIntegration, fetchIntegrationsFromApi, type ApiIntegration } from '@/services/integrationsApi'
import { listDemoIntegrations, simulateIntegration } from '@/services/integrationsStore'
import { CONNECTORS } from '@/services/connectors'
import { formatTimestamp } from '@/services/pipelines'

const descriptor = new Map(CONNECTORS.map((item) => [item.id, item]))
const chip = 'rounded-full border border-[var(--border-medium)] px-3 py-1.5 text-xs font-medium hover:border-[var(--primary)] disabled:opacity-50'

function statusOf(status: string, remote: boolean) {
  switch (status) {
    case 'available': return remote ? 'Non configuré' : 'Simulation disponible'
    case 'connected': return remote ? 'Configuration de test' : 'Simulation active'
    case 'syncing': return 'Traitement signalé par le serveur'
    case 'unavailable': return 'Indisponible'
    case 'error': return 'Erreur'
    default: return 'État inconnu'
  }
}

export default function IntegrationsPage() {
  const { user } = useAuth()
  if (!user) return null
  return <Catalog key={user.id} owner={user.accessRole === 'owner'} />
}

function Catalog({ owner }: { owner: boolean }) {
  const remote = isApiEnabled()
  const [rows, setRows] = useState<ApiIntegration[] | null>(null)
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let current = true
    async function read() {
      setBusy(true)
      setError('')
      try {
        const list = remote ? await fetchIntegrationsFromApi() : listDemoIntegrations()
        if (current) setRows(list)
      } catch {
        if (!current) return
        setRows(null)
        setError(remote ? 'Impossible de charger le catalogue du serveur.' : 'Impossible de lire la démonstration dans ce navigateur.')
      } finally {
        if (current) setBusy(false)
      }
    }
    void read()
    return () => { current = false }
  }, [remote, revision])

  async function act(row: ApiIntegration, action: 'connect' | 'run' | 'disconnect') {
    if (busy || (remote && (!owner || action !== 'disconnect'))) return
    const name = descriptor.get(row.provider)?.name ?? row.provider
    if (action === 'disconnect' && !window.confirm(remote
      ? `Supprimer la configuration ${name} de cet espace ? Les documents déjà importés seront conservés.`
      : `Retirer la simulation ${name} et ses compteurs locaux ?`)) return
    setBusy(true)
    setError('')
    try {
      if (remote) await disconnectIntegration(row.provider)
      else simulateIntegration(row.provider, action)
      setRevision((value) => value + 1)
    } catch {
      setError(remote ? 'Modification non confirmée. Actualisez le catalogue pour contrôler la configuration.' : 'Enregistrement local impossible. Vérifiez le stockage du navigateur.')
      setBusy(false)
    }
  }

  const categoryOf = (entry: ApiIntegration): string => descriptor.get(entry.provider)?.category ?? 'Autres'
  const categories = Array.from(new Set(rows?.map(categoryOf) ?? []))
  const active = categories.includes(filter) ? filter : ''
  const visible = rows?.filter((row) => !active || categoryOf(row) === active)

  return (
    <div className="space-y-6">
      <PageHeader icon={Plug} title="Connecteurs de données"
        subtitle={remote ? 'Catalogue renvoyé par le serveur de votre espace.' : 'Démonstration locale · aucune connexion à un compte externe.'}
        actions={<button type="button" disabled={busy} onClick={() => setRevision((n) => n + 1)}
          className="flex items-center gap-2 rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">
          <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} /> Actualiser
        </button>} />

      <section className="glass-panel-strong flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5">
        <div className="max-w-2xl">
          <h2 className="section-title">{remote ? 'Importer un fichier' : 'Tester une intégration'}</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            {remote
              ? 'Les services listés ne proposent pas encore de connexion OAuth ni de synchronisation externe opérationnelle. Les imports de fichiers passent par le centre de connaissances.'
              : 'Activez une simulation et lancez des essais. Seuls le compteur et la date du dernier essai sont conservés dans ce navigateur. Aucun document n’est créé.'}
          </p>
        </div>
        <Link href={remote ? '/dashboard/knowledge' : '/dashboard/pipelines'} className={chip}>
          {remote ? 'Centre de connaissances →' : 'Voir les simulations →'}
        </Link>
      </section>
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      {busy && <p role="status" className="text-xs text-[var(--text-secondary)]">Actualisation du catalogue…</p>}

      {!!categories.length && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Catégorie de connecteur">
          {['', ...categories].map((category) => (
            <button type="button" key={category} aria-pressed={active === category} onClick={() => setFilter(category)}
              className={chip + ' aria-pressed:bg-[var(--primary)] aria-pressed:text-white'}>
              {category || 'Tous'}
            </button>
          ))}
        </div>
      )}
      {rows?.length === 0 && <p className="text-sm text-[var(--text-secondary)]">Aucun connecteur dans ce catalogue.</p>}
      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-busy={busy}>
        {visible?.map((row) => {
          const meta = descriptor.get(row.provider)
          const accent = meta?.accent ?? 'var(--primary)'
          const name = meta?.name ?? row.provider
          const configured = remote ? row.id !== `pending-${row.provider}` : row.status === 'connected'
          return (
            <article key={row.id} className="glass-panel-strong flex min-w-0 flex-col rounded-3xl p-5">
              <div className="flex items-center gap-3">
                <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-bold text-white"
                  style={{ background: `linear-gradient(135deg, ${accent}, color-mix(in srgb, ${accent} 40%, #000))` }}>{name.slice(0, 2)}</span>
                <div>
                  <h3 className="break-words text-sm font-semibold">{name}</h3>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{statusOf(row.status, remote)}</p>
                </div>
              </div>
              <p className="mt-4 flex-1 text-xs text-[var(--text-muted)]">{meta?.description ?? categoryOf(row)}</p>
              {configured && (
                <div className="mt-4 space-y-1 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)]">
                  <p>{remote ? 'Enregistrements signalés' : 'Essais locaux'} · {row.records.toLocaleString('fr-FR')}</p>
                  <p>{remote ? 'Dernier traitement' : 'Dernier essai'} · {formatTimestamp(row.lastSync)}</p>
                </div>
              )}
              {(!remote || (owner && configured)) && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {!remote && <button className={chip} disabled={busy} onClick={() => act(row, configured ? 'run' : 'connect')}>
                    {configured ? 'Simuler un import' : 'Activer la simulation'}
                  </button>}
                  {configured && <button disabled={busy} className={chip} onClick={() => act(row, 'disconnect')}>
                    {remote ? 'Supprimer la configuration' : 'Retirer'}
                  </button>}
                </div>
              )}
            </article>
          )
        })}
      </section>
    </div>
  )
}
