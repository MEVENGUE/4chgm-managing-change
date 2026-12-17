'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Clock, Copy, RefreshCw, Shield, UserPlus, Users } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import CollaborationPanel from '@/components/dashboard/CollaborationPanel'
import { useAuth } from '@/providers/AuthProvider'
import { useProjects } from '@/providers/ProjectsProvider'
import { useTranslation } from '@/i18n/I18nProvider'
import { teamText, type TeamKey } from '@/i18n/settings/team'
import { apiDelete, apiGet, apiPatch, apiPost, ApiError } from '@/lib/apiClient'

type Grant = 'viewer' | 'editor'
type Role = Grant | 'owner'
type Member = { id: string; name: string; email: string; role: Role; active: boolean }
type Invitation = { id: string; email: string; role: Grant; expiresAt: string }
type Team = { organizationId: string; name: string; role: Role; members: Member[]; invitations: Invitation[] }
type Entry = { id: string; actor: string; action: string; at: string; project: string }
type PrivateLink = { email: string; url: string; expiresAt: string }

const endpoint = '/api/v1/team'
const invitationErrors = ['taken', 'alreadyInvited', 'inviteMissing', 'memberMissing', 'confirmRestore'] as const
function errorKey(reason: unknown): TeamKey {
  if (!(reason instanceof ApiError)) return 'changeError'
  if (reason.status === 403) return 'forbidden'
  return invitationErrors.find(key => teamText.fr[key] === reason.detail) ?? 'changeError'
}

function useTeamText() {
  const { locale } = useTranslation()
  const text = teamText[locale]
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })
  const number = new Intl.NumberFormat(locale)
  const dateLabel = (value: string) => {
    const ms = Date.parse(value)
    return Number.isFinite(ms) ? date.format(ms) : text.unknownDate
  }
  return { text, dateLabel, number }
}

function memberLabel(template: string, email: string, role = '') {
  return template.replace('{role}', role).replace('{email}', () => email)
}

const panel = 'glass-panel-strong min-w-0 rounded-3xl p-5 md:p-6'
const control = 'rounded-xl border border-[var(--border-medium)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary)] disabled:opacity-50'
const button = control + ' inline-flex items-center justify-center gap-2 font-semibold transition hover:border-[var(--primary)]'
const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50'

function RoleOptions() {
  const { locale } = useTranslation()
  const text = teamText[locale]
  return <><option value="viewer">{text.viewer}</option><option value="editor">{text.editor}</option></>
}

function ActivityLog() {
  const { text, dateLabel, number } = useTeamText()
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
      <h2 id="history-heading" className="section-title flex items-center gap-2"><Clock size={17} /> {text.history}</h2>
      <p className="my-3 text-xs text-[var(--text-muted)]">{text.historyHint}</p>
      {failed ? <p role="alert" className="text-sm text-[var(--danger)]">{text.historyError}</p>
        : !entries ? <p role="status" className="text-sm">{text.historyLoading}</p>
        : !entries.length ? <p className="text-sm">{text.historyEmpty}</p>
        : (
          <ol className="divide-y divide-[var(--border-subtle)]">
            {entries.slice(0, more ? entries.length : 6).map((entry) => (
              <li key={entry.id} className="grid items-center gap-1 py-3 text-xs md:grid-cols-[1fr_2fr_auto] md:gap-4">
                <strong className="break-words">{entry.actor}</strong>
                <span className="break-words text-[var(--text-secondary)]">
                  {entry.action.includes('.') && Object.prototype.hasOwnProperty.call(text, entry.action)
                    ? text[entry.action as TeamKey] : text.activity}
                  {entry.project && ` · ${entry.project}`}
                </span>
                <time dateTime={entry.at} className="text-[var(--text-muted)]">{dateLabel(entry.at)}</time>
              </li>
            ))}
          </ol>
        )}
      {entries && entries.length > 6 && (
        <button className={button + ' mt-3'} aria-expanded={more} onClick={() => setMore(!more)}>
          {more ? text.collapse : text.expand.replace('{count}', number.format(entries.length))}
        </button>
      )}
    </section>
  )
}

function TeamDirectory({ organizationId }: { organizationId?: string }) {
  const { text, dateLabel, number } = useTeamText()
  const [team, setTeam] = useState<Team | null>(null)
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<TeamKey | ''>('')
  const [notice, setNotice] = useState<TeamKey | ''>('')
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
      setError('loadError')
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

  async function change(operation: () => Promise<void>, success: TeamKey) {
    if (!owner || busy) return
    setBusy(true)
    setNotice('')
    setError('')
    try {
      await operation()
      setNotice(success)
      refresh()
    } catch (reason) {
      setError(errorKey(reason))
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
    }, 'created')
  }

  async function copyLink() {
    if (!link || busy) return
    try {
      await navigator.clipboard.writeText(link.url)
      setLink(null)
      setNotice('copied')
    } catch {
      input.current?.select()
      setNotice('copyError')
    }
  }

  function updateMember(member: Member, grant: Grant) {
    const question = memberLabel(member.active ? text.grant : text.restore, member.email, text[grant])
    if (!window.confirm(question)) return
    void change(async () => {
      const result = await apiPatch<{ ok: boolean }>(`${endpoint}/members/${encodeURIComponent(member.id)}`,
        member.active ? { role: grant } : { role: grant, active: true })
      if (!result.ok) throw new Error()
    }, member.active ? 'roleChanged' : 'restored')
  }

  function disable(member: Member) {
    if (!window.confirm(memberLabel(text.confirmDisable, member.email))) return
    void change(() => apiDelete(`${endpoint}/members/${encodeURIComponent(member.id)}`), 'disabledNotice')
  }

  function revoke(invitation: Invitation) {
    if (!window.confirm(memberLabel(text.confirmRevoke, invitation.email))) return
    void change(async () => {
      await apiDelete(`${endpoint}/invitations/${encodeURIComponent(invitation.id)}`)
      if (invitation.email.toLowerCase() === link?.email) setLink(null)
    }, 'revoked')
  }

  const search = query.trim().toLowerCase()
  const members = team?.members.filter((m) => `${m.name} ${m.email}`.toLowerCase().includes(search)) ?? []
  const active = team?.members.filter((m) => m.active).length ?? 0

  return (
    <div className="space-y-5 [overflow-wrap:anywhere]">
      <PageHeader title={text.title} icon={Users} subtitle={team?.name || text.directory}
        actions={<button disabled={busy} className={button} onClick={() => { setNotice(''); refresh() }}>
          <RefreshCw size={14} className={busy ? 'animate-spin' : ''} /> {text.refresh}
        </button>} />
      <div aria-live="polite" className="space-y-1 text-sm empty:hidden">
        {busy && <p className="text-[var(--text-muted)]">{text.updating}</p>}
        {notice && <p>{text[notice]}</p>}
        {error && <p role="alert" className="text-[var(--danger)]">{text[error]}</p>}
      </div>
      {link && (
        <section className={panel + ' space-y-3 border border-[var(--primary)]'}>
          <h2 className="section-title break-words">{memberLabel(text.privateLink, link.email)}</h2>
          <p className="text-xs text-[var(--text-secondary)]">{text.linkHint.replace('{date}', dateLabel(link.expiresAt))}</p>
          <div className="flex flex-wrap gap-2">
            <input ref={input} readOnly aria-label={text.inviteLink} value={link.url} onFocus={(e) => e.target.select()} className={control + ' min-w-0 flex-1 basis-60'} />
            <button disabled={busy} onClick={copyLink} className={primary}><Copy size={15} /> {text.copy}</button>
            <button onClick={() => { setLink(null); setNotice('hidden') }} className={button}>{text.hide}</button>
          </div>
        </section>
      )}
      {team && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-surface-strong)] px-3 py-2 font-semibold"><Shield size={14} />{text[team.role]}</span>
            <span className="px-2">{text.active} · <strong>{number.format(active)}</strong></span>
            {owner ? <>
              <span className="px-2">{text.disabled} · <strong>{number.format(team.members.length - active)}</strong></span>
              <span className="px-2">{text.pending} · <strong>{number.format(team.invitations.length)}</strong></span>
            </> : <span className="text-[var(--text-muted)]">{text.ownerOnly}</span>}
          </div>
          <div className={owner ? 'grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]' : ''}>
            <section className={panel}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="section-title">{text.members} · {number.format(members.length)}</h2>
                <input type="search" aria-label={text.search} placeholder={text.searchHint} className={control + ' w-full sm:w-56'} value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              {!members.length && <p className="py-6 text-sm text-[var(--text-muted)]">{text.noMatches}</p>}
              <ul className="divide-y divide-[var(--border-subtle)]">
                {members.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div className="flex min-w-0 flex-1 basis-48 items-center gap-3">
                      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface-strong)] text-sm font-bold text-[var(--primary)]">{(m.name || m.email).charAt(0).toUpperCase()}</span>
                      <div className="min-w-0 break-words">
                        <p className="text-sm font-semibold">{m.name || m.email}</p>
                        {m.name && <p className="text-xs text-[var(--text-secondary)]">{m.email}</p>}
                        {!m.active && <p className="mt-1 text-xs text-[var(--warning)]">{text.noAccess}</p>}
                      </div>
                    </div>
                    {owner && m.role !== 'owner' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {m.active ? <>
                          <select disabled={busy} className={control} aria-label={memberLabel(text.memberRole, m.email)} value={m.role}
                            onChange={(e) => updateMember(m, e.target.value as Grant)}><RoleOptions /></select>
                          <button disabled={busy} className={button} aria-label={memberLabel(text.disableMember, m.email)} onClick={() => disable(m)}>{text.disable}</button>
                        </> : (
                          <button disabled={busy} className={button} aria-label={memberLabel(text.enableMember, m.email, text[m.role])} onClick={() => updateMember(m, m.role as Grant)}>
                            {text.enable} · {text[m.role]}
                          </button>
                        )}
                      </div>
                    ) : <span className="rounded-full bg-[var(--bg-surface-strong)] px-3 py-1.5 text-xs font-medium">{text[m.role]}</span>}
                  </li>
                ))}
              </ul>
            </section>
            {owner && (
              <aside className="min-w-0 space-y-5">
                <form className={panel + ' space-y-4'} onSubmit={invite}>
                  <h2 className="section-title flex items-center gap-2"><UserPlus size={17} /> {text.invite}</h2>
                  <label className="block text-xs font-medium">{text.email}
                    <input type="email" autoComplete="off" required maxLength={254} disabled={busy || !!link} className={control + ' mt-2 w-full'} placeholder={text.emailExample} value={email} onChange={(e) => setEmail(e.target.value)} />
                  </label>
                  <label className="block text-xs font-medium">{text.assign}
                    <select className={control + ' mt-2 w-full'} disabled={busy || !!link} value={role} onChange={(e) => setRole(e.target.value as Grant)}><RoleOptions /></select>
                  </label>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {role === 'viewer' ? text.viewerHelp : text.editorHelp}
                    {' '}{text.inviteHint}
                  </p>
                  <button disabled={busy || !!link || !email.trim()} className={primary + ' w-full'}>{text.create}</button>
                </form>
                <section className={panel}>
                  <h2 className="section-title mb-3">{text.invitations}</h2>
                  {!team.invitations.length && <p className="text-xs text-[var(--text-muted)]">{text.empty}</p>}
                  {team.invitations.map((invite) => (
                    <div key={invite.id} className="space-y-2 border-t border-[var(--border-subtle)] py-3 text-xs">
                      <p className="break-words font-bold">{invite.email}</p>
                      <p className="text-[var(--text-secondary)]">{text[invite.role]} · {text.expires.replace('{date}', dateLabel(invite.expiresAt))}</p>
                      <button disabled={busy} aria-label={memberLabel(text.revokeMember, invite.email)} className={button} onClick={() => revoke(invite)}>{text.revoke}</button>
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
  const { locale } = useTranslation()
  const text = teamText[locale]
  if (!session) return null
  if (session.mode === 'demo') return (
    <div className="space-y-6">
      <PageHeader icon={Users} title={text.team} subtitle={text.demo} />
      <CollaborationPanel initiatives={initiatives} />
    </div>
  )
  return <TeamDirectory key={session.user.id + ':' + session.organizationId} organizationId={session.organizationId} />
}
