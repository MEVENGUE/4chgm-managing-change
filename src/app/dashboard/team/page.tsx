'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Clock, Copy, RefreshCw, Shield, UserPlus, Users } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import CollaborationPanel from '@/components/dashboard/CollaborationPanel'
import { useAuth } from '@/providers/AuthProvider'
import { useProjects } from '@/providers/ProjectsProvider'
import { apiDelete, apiGet, apiPatch, apiPost, ApiError } from '@/lib/apiClient'

type Grant = 'viewer' | 'editor'
type Role = Grant | 'owner'
type Member = { id: string; name: string; email: string; role: Role; active: boolean }
type Invitation = { id: string; email: string; role: Grant; expiresAt: string }
type Team = { organizationId: string; name: string; role: Role; members: Member[]; invitations: Invitation[] }
type Entry = { id: string; actor: string; action: string; at: string; project: string }
type PrivateLink = { email: string; url: string; expiresAt: string }

const endpoint = '/api/v1/team'
const roles = { owner: 'Propriétaire', editor: 'Éditeur', viewer: 'Lecteur' }
const actions: Record<string, string> = {
  'team.invitation.create': 'Invitation créée',
  'team.invitation.revoke': 'Invitation révoquée',
  'team.invitation.accept': 'Invitation acceptée',
  'team.member.update': 'Accès mis à jour',
  'team.member.revoke': 'Accès désactivé',
  'project.created': 'Initiative créée',
  'project.updated': 'Initiative modifiée',
  'project.deleted': 'Initiative supprimée',
  'organization.create': 'Organisation créée',
  'oauth.link': 'Compte externe lié',
  'oauth.unlink': 'Compte externe dissocié',
  'oauth.login': 'Connexion externe',
  'profile.update': 'Profil mis à jour',
  'organization.updated': 'Organisation modifiée',
  'document.upload': 'Document importé',
  'document.delete': 'Document supprimé',
}
const panel = 'glass-panel-strong min-w-0 rounded-3xl p-5 md:p-6'
const control = 'rounded-xl border border-[var(--border-medium)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary)] disabled:opacity-50'
const button = control + ' inline-flex items-center justify-center gap-2 font-semibold transition hover:border-[var(--primary)]'
const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50'

function dateLabel(value: string) {
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? new Date(ms).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : 'Date inconnue'
}

function RoleOptions() {
  return <><option value="viewer">Lecteur</option><option value="editor">Éditeur</option></>
}

function ActivityLog() {
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [more, setMore] = useState(false)

  useEffect(() => {
    let current = true
    apiGet<Entry[]>('/api/v1/projects/activity').then((rows) => {
      if (!Array.isArray(rows)) throw new Error()
      if (current) setEntries(rows)
    }).catch(() => { if (current) setFailed(true) })
    return () => { current = false }
  }, [])

  return (
    <section className={panel} aria-labelledby="history-heading">
      <h2 id="history-heading" className="section-title flex items-center gap-2"><Clock size={17} /> Journal de l’organisation</h2>
      <p className="my-3 text-xs text-[var(--text-muted)]">Les 50 derniers événements enregistrés, visibles uniquement par le propriétaire.</p>
      {failed ? <p role="alert" className="text-sm text-[var(--danger)]">Journal indisponible. Actualisez pour réessayer.</p>
        : !entries ? <p role="status" className="text-sm">Chargement du journal…</p>
        : !entries.length ? <p className="text-sm">Aucun événement enregistré.</p>
        : (
          <ol className="divide-y divide-[var(--border-subtle)]">
            {entries.slice(0, more ? entries.length : 6).map((entry) => (
              <li key={entry.id} className="grid items-center gap-1 py-3 text-xs md:grid-cols-[1fr_2fr_auto] md:gap-4">
                <strong className="break-words">{entry.actor}</strong>
                <span className="break-words text-[var(--text-secondary)]">
                  {Object.prototype.hasOwnProperty.call(actions, entry.action) ? actions[entry.action] : 'Activité enregistrée'}
                  {entry.project && ` · ${entry.project}`}
                </span>
                <time dateTime={entry.at} className="text-[var(--text-muted)]">{dateLabel(entry.at)}</time>
              </li>
            ))}
          </ol>
        )}
      {entries && entries.length > 6 && (
        <button className={button + ' mt-3'} aria-expanded={more} onClick={() => setMore(!more)}>
          {more ? 'Réduire le journal' : `Afficher les ${entries.length} événements`}
        </button>
      )}
    </section>
  )
}

function TeamDirectory({ organizationId }: { organizationId?: string }) {
  const [team, setTeam] = useState<Team | null>(null)
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Grant>('viewer')
  const [link, setLink] = useState<PrivateLink | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const owner = team?.role === 'owner'

  useEffect(() => {
    let current = true
    setBusy(true)
    apiGet<Team>(endpoint).then((result) => {
      if (!result.organizationId || (organizationId && result.organizationId !== organizationId) ||
        !Array.isArray(result.members) || !Array.isArray(result.invitations)) throw new Error()
      if (!current) return
      setTeam(result)
      if (result.role !== 'owner') setLink(null)
      else setLink((previous) => previous && result.invitations.some((invite) =>
        invite.email.toLowerCase() === previous.email && Date.parse(invite.expiresAt) === Date.parse(previous.expiresAt)
      ) ? previous : null)
    }).catch(() => {
      if (!current) return
      setTeam(null)
      setError('Impossible de charger l’équipe. Actualisez pour vérifier les accès.')
    }).finally(() => { if (current) setBusy(false) })
    return () => { current = false }
  }, [revision, organizationId])

  useEffect(() => {
    if (!link) return
    const handle = window.setTimeout(() => setLink(null), Math.max(0, Date.parse(link.expiresAt) - Date.now()))
    return () => window.clearTimeout(handle)
  }, [link])

  function refresh() {
    setError('')
    setBusy(true)
    setRevision((value) => value + 1)
  }

  async function change(operation: () => Promise<void>, success: string) {
    if (!owner || busy) return
    setBusy(true)
    setNotice('')
    setError('')
    try {
      await operation()
      setNotice(success)
      refresh()
    } catch (reason) {
      setError(reason instanceof ApiError && [403, 404, 409].includes(reason.status)
        ? reason.message
        : 'Modification non confirmée. Actualisez avant de réessayer.')
      setBusy(false)
    }
  }

  function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const address = email.trim().toLowerCase()
    if (!address || link) return
    void change(async () => {
      const result = await apiPost<{ token: string; expiresAt: string }>(endpoint + '/invitations', { email: address, role })
      if (!result.token || !Number.isFinite(Date.parse(result.expiresAt))) throw new Error()
      setLink({
        email: address,
        expiresAt: result.expiresAt,
        url: window.location.origin + '/register#invitation=' + encodeURIComponent(result.token),
      })
      setEmail('')
      setRole('viewer')
    }, 'Invitation créée. Aucun e-mail envoyé.')
  }

  async function copyLink() {
    if (!link || busy) return
    try {
      await navigator.clipboard.writeText(link.url)
      setLink(null)
      setNotice('Lien copié et masqué. Partagez-le uniquement avec le destinataire.')
    } catch {
      input.current?.select()
      setNotice('Copie automatique indisponible. Copiez le lien sélectionné puis masquez-le.')
    }
  }

  function updateMember(member: Member, grant: Grant) {
    const question = member.active
      ? `Attribuer le rôle « ${roles[grant]} » à ${member.email} ?`
      : `Réactiver l’accès de ${member.email} avec le rôle « ${roles[grant]} » ?`
    if (!window.confirm(question)) return
    void change(async () => {
      const result = await apiPatch<{ ok: boolean }>(`${endpoint}/members/${encodeURIComponent(member.id)}`,
        member.active ? { role: grant } : { role: grant, active: true })
      if (!result.ok) throw new Error()
    }, member.active ? 'Rôle mis à jour.' : 'Accès réactivé.')
  }

  function disable(member: Member) {
    if (!window.confirm(`Désactiver l’accès de ${member.email} à cet espace ? Ses contributions seront conservées.`)) return
    void change(() => apiDelete(`${endpoint}/members/${encodeURIComponent(member.id)}`), 'Accès désactivé.')
  }

  function revoke(invitation: Invitation) {
    if (!window.confirm(`Révoquer le lien destiné à ${invitation.email} ? Il deviendra inutilisable.`)) return
    void change(async () => {
      await apiDelete(`${endpoint}/invitations/${encodeURIComponent(invitation.id)}`)
      if (invitation.email.toLowerCase() === link?.email) setLink(null)
    }, 'Invitation révoquée.')
  }

  const search = query.trim().toLowerCase()
  const members = team?.members.filter((m) => `${m.name} ${m.email}`.toLowerCase().includes(search)) ?? []
  const active = team?.members.filter((m) => m.active).length ?? 0

  return (
    <div className="space-y-5">
      <PageHeader title="Équipe et accès" icon={Users} subtitle={team?.name || 'Annuaire de votre organisation'}
        actions={<button disabled={busy} className={button} onClick={() => { setNotice(''); refresh() }}>
          <RefreshCw size={14} className={busy ? 'animate-spin' : ''} /> Actualiser
        </button>} />
      <div aria-live="polite" className="space-y-1 text-sm empty:hidden">
        {busy && <p className="text-[var(--text-muted)]">Mise à jour des accès…</p>}
        {notice && <p>{notice}</p>}
        {error && <p role="alert" className="text-[var(--danger)]">{error}</p>}
      </div>
      {link && (
        <section className={panel + ' space-y-3 border border-[var(--primary)]'}>
          <h2 className="section-title break-words">Lien privé pour {link.email}</h2>
          <p className="text-xs text-[var(--text-secondary)]">Valable jusqu’au {dateLabel(link.expiresAt)}. Le lien ne sera plus visible après la copie ou la fermeture de cette page.</p>
          <div className="flex flex-wrap gap-2">
            <input ref={input} readOnly aria-label="Lien privé d’invitation" value={link.url} onFocus={(e) => e.target.select()} className={control + ' min-w-0 flex-1 basis-60'} />
            <button disabled={busy} onClick={copyLink} className={primary}><Copy size={15} /> Copier et masquer</button>
            <button onClick={() => { setLink(null); setNotice('Lien masqué. L’invitation reste active.') }} className={button}>Masquer</button>
          </div>
        </section>
      )}
      {team && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-surface-strong)] px-3 py-2 font-semibold"><Shield size={14} />{roles[team.role]}</span>
            <span className="px-2">Actifs · <strong>{active}</strong></span>
            {owner ? <>
              <span className="px-2">Désactivés · <strong>{team.members.length - active}</strong></span>
              <span className="px-2">En attente · <strong>{team.invitations.length}</strong></span>
            </> : <span className="text-[var(--text-muted)]">Seul le propriétaire peut modifier les accès.</span>}
          </div>
          <div className={owner ? 'grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]' : ''}>
            <section className={panel}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="section-title">Membres · {members.length}</h2>
                <input type="search" aria-label="Rechercher un membre" placeholder="Nom ou e-mail" className={control + ' w-full sm:w-56'} value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              {!members.length && <p className="py-6 text-sm text-[var(--text-muted)]">Aucun membre ne correspond à la recherche.</p>}
              <ul className="divide-y divide-[var(--border-subtle)]">
                {members.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div className="flex min-w-0 flex-1 basis-48 items-center gap-3">
                      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface-strong)] text-sm font-bold text-[var(--primary)]">{(m.name || m.email).charAt(0).toUpperCase()}</span>
                      <div className="min-w-0 break-words">
                        <p className="text-sm font-semibold">{m.name || m.email}</p>
                        {m.name && <p className="text-xs text-[var(--text-secondary)]">{m.email}</p>}
                        {!m.active && <p className="mt-1 text-xs text-[var(--warning)]">Accès désactivé</p>}
                      </div>
                    </div>
                    {owner && m.role !== 'owner' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {m.active ? <>
                          <select disabled={busy} className={control} aria-label={`Rôle de ${m.email}`} value={m.role}
                            onChange={(e) => updateMember(m, e.target.value as Grant)}><RoleOptions /></select>
                          <button disabled={busy} className={button} aria-label={`Désactiver ${m.email}`} onClick={() => disable(m)}>Désactiver</button>
                        </> : (
                          <button disabled={busy} className={button} aria-label={`Réactiver ${m.email} comme ${roles[m.role]}`} onClick={() => updateMember(m, m.role as Grant)}>
                            Réactiver · {roles[m.role]}
                          </button>
                        )}
                      </div>
                    ) : <span className="rounded-full bg-[var(--bg-surface-strong)] px-3 py-1.5 text-xs font-medium">{roles[m.role]}</span>}
                  </li>
                ))}
              </ul>
            </section>
            {owner && (
              <aside className="min-w-0 space-y-5">
                <form className={panel + ' space-y-4'} onSubmit={invite}>
                  <h2 className="section-title flex items-center gap-2"><UserPlus size={17} /> Inviter un membre</h2>
                  <label className="block text-xs font-medium">E-mail professionnel
                    <input type="email" autoComplete="off" required maxLength={254} disabled={busy || !!link} className={control + ' mt-2 w-full'} placeholder="prenom@entreprise.fr" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </label>
                  <label className="block text-xs font-medium">Rôle à attribuer
                    <select className={control + ' mt-2 w-full'} disabled={busy || !!link} value={role} onChange={(e) => setRole(e.target.value as Grant)}><RoleOptions /></select>
                  </label>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {role === 'viewer' ? 'Le lecteur consulte le portefeuille.' : 'L’éditeur peut créer, modifier et supprimer des initiatives et des documents.'}
                    {' '}Lien valable 48 h pour un nouveau compte. Vous le partagez vous-même.
                  </p>
                  <button disabled={busy || !!link || !email.trim()} className={primary + ' w-full'}>Créer le lien privé</button>
                </form>
                <section className={panel}>
                  <h2 className="section-title mb-3">Invitations en attente</h2>
                  {!team.invitations.length && <p className="text-xs text-[var(--text-muted)]">Aucune invitation en cours.</p>}
                  {team.invitations.map((invite) => (
                    <div key={invite.id} className="space-y-2 border-t border-[var(--border-subtle)] py-3 text-xs">
                      <p className="break-words font-bold">{invite.email}</p>
                      <p className="text-[var(--text-secondary)]">{roles[invite.role]} · Expire le {dateLabel(invite.expiresAt)}</p>
                      <button disabled={busy} aria-label={`Révoquer l’invitation de ${invite.email}`} className={button} onClick={() => revoke(invite)}>Révoquer</button>
                    </div>
                  ))}
                </section>
              </aside>
            )}
          </div>
          {owner && !busy && <ActivityLog key={revision} />}
        </>
      )}
    </div>
  )
}

export default function TeamPage() {
  const { session } = useAuth()
  const { initiatives } = useProjects()
  if (!session) return null
  if (session.mode === 'demo') return (
    <div className="space-y-6">
      <PageHeader icon={Users} title="Équipe" subtitle="Démonstration locale · les responsables proviennent des initiatives. Les comptes et invitations nécessitent un espace connecté." />
      <CollaborationPanel initiatives={initiatives} />
    </div>
  )
  return <TeamDirectory key={session.user.id + ':' + session.organizationId} organizationId={session.organizationId} />
}
