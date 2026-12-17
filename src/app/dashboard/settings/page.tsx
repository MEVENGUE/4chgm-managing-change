'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Settings, Sun, Moon, Check, User, Shield, Bell } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import MotionCard from '@/components/motion/MotionCard'
import { useTheme } from '@/providers/ThemeProvider'
import { useAuth } from '@/providers/AuthProvider'
import { useTranslation } from '@/i18n/I18nProvider'
import { apiGet, apiPost, apiResponse, ApiError } from '@/lib/apiClient'
import { hasDataConsent, revokeDataConsent } from '@/lib/dataPolicy'
import type { OAuthProvider, UserProfile } from '@/services/auth/types'
import { updateProfile } from '@/services/user/userService'
import { loadPreferences, savePreferences } from '@/services/preferences/preferencesService'

const TABS = [
  { id: 'profile', icon: User, key: 'settings.profile' },
  { id: 'security', icon: Shield, key: 'settings.security' },
  { id: 'appearance', icon: Sun, key: 'settings.appearance' },
  { id: 'notifications', icon: Bell, key: 'settings.notifications' },
] as const

const field = 'mt-1 block w-full min-w-0 rounded-xl border border-[var(--border-medium)] bg-[var(--bg-surface)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]'
const primary = 'rounded-xl bg-[var(--brand-indigo)] px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-60'
const panel = 'glass-panel-strong space-y-4 rounded-3xl p-5 sm:p-6'

function useText() {
  const { t, locale } = useTranslation()
  const text = (fr: string, en: string) => locale === 'fr' ? fr : en
  return { t, text }
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      aria-label={label}
      aria-pressed={on}
      className="relative h-6 w-11 shrink-0 rounded-full border border-[var(--border-medium)] transition"
      style={{ background: on ? 'var(--primary)' : 'var(--bg-surface-strong)' }}
    >
      <span className="absolute top-px h-5 w-5 rounded-full bg-white transition-all" style={{ left: on ? '21px' : '1px' }} />
    </button>
  )
}

function profileFields(user: UserProfile) {
  return {
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role ?? '',
    phone: user.phone ?? '',
    timezone: user.timezone ?? '',
    department: user.department ?? '',
    bio: user.bio ?? '',
  }
}

function Profile({ user }: { user: UserProfile }) {
  const { refresh, session } = useAuth()
  const { t, text } = useText()
  const [values, setValues] = useState(() => profileFields(user))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const fields = [
    { key: 'firstName', label: t('auth.firstName'), max: 100 },
    { key: 'lastName', label: t('auth.lastName'), max: 100 },
    { key: 'role', label: text('Fonction', 'Job title'), max: 64 },
    { key: 'department', label: t('settings.department'), max: 120 },
    { key: 'phone', label: t('settings.phone'), max: 48 },
    { key: 'timezone', label: t('settings.timezone'), max: 64 },
  ] as const

  function edit(key: keyof typeof values, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }))
    setError('')
    setSaved(false)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setError('')
    setSaved(false)
    if (!values.firstName.trim() || !values.lastName.trim()) {
      setError(text('Le prénom et le nom sont obligatoires.', 'First and last names are required.'))
      return
    }
    setSaving(true)
    try {
      const updated = await updateProfile({
        firstName: values.firstName.trim(), lastName: values.lastName.trim(),
        department: values.department.trim(), role: values.role.trim(), phone: values.phone.trim(),
        timezone: values.timezone.trim(), bio: values.bio.trim(), language: user.language,
      })
      refresh()
      setValues(profileFields(updated))
      setSaved(true)
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : text('Enregistrement impossible. Réessayez.', 'Cannot save your profile. Try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className={panel} onSubmit={save} aria-busy={saving}>
      <div className="flex items-center gap-4">
        <div aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-violet)] text-xl font-bold uppercase">
          {user.firstName[0]}{user.lastName[0]}
        </div>
        <div className="min-w-0">
          <h2 className="break-words text-lg font-semibold">{user.firstName} {user.lastName}</h2>
          <p className="break-all text-sm text-[var(--text-secondary)]">{user.email}</p>
        </div>
      </div>
      <dl className="grid gap-3 rounded-2xl bg-[var(--bg-surface)] p-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-[var(--text-muted)]">{t('auth.username')}</dt>
          <dd className="break-words">{user.username || '—'}</dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--text-muted)]">{t('auth.company')}</dt>
          <dd className="break-words">{user.company || session?.organizationName || '—'}</dd>
        </div>
      </dl>
      <fieldset disabled={saving} className="grid min-w-0 gap-4 sm:grid-cols-2">
        {fields.map(({ key, label, max }) => (
          <label key={key} className="min-w-0 text-xs text-[var(--text-secondary)]">
            {label}
            <input
              type={key === 'phone' ? 'tel' : 'text'}
              required={key === 'firstName' || key === 'lastName'}
              maxLength={max}
              placeholder={key === 'timezone' ? 'Europe/Paris' : undefined}
              value={values[key]}
              onChange={(e) => edit(key, e.target.value)}
              className={field}
            />
          </label>
        ))}
        <label className="text-xs text-[var(--text-secondary)] sm:col-span-2">
          {t('settings.bio')}
          <textarea maxLength={2000} value={values.bio} onChange={(e) => edit('bio', e.target.value)} rows={3} className={field} />
        </label>
      </fieldset>
      {session?.mode === 'demo' && (
        <p className="text-xs text-[var(--text-secondary)]">{text('Ces modifications restent dans la démonstration locale.', 'These edits apply only to your local demo.')}</p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={saving} className={primary}>
          {saving ? text('Enregistrement…', 'Saving…') : t('common.save')}
        </button>
        {saved && <p role="status" className="text-sm text-[var(--success)]">{text('Profil enregistré.', 'Profile saved.')}</p>}
        {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      </div>
    </form>
  )
}

const providers = [
  { id: 'google', name: 'Google', origin: 'https://accounts.google.com' },
  { id: 'microsoft', name: 'Microsoft', origin: 'https://login.microsoftonline.com' },
] as const
type ProviderFlags = Record<OAuthProvider, boolean>
type OAuthResult = 'linked' | 'failed' | null
const oauthBase = '/api/v1/auth/oauth'

async function providerFlags(path: 'providers' | 'links') {
  const flags = await apiGet<ProviderFlags>(oauthBase + '/' + path)
  if (!providers.every(({ id }) => typeof flags?.[id] === 'boolean')) throw new Error()
  return flags
}

function ConnectedAccounts({ email, result }: { email: string; result: OAuthResult }) {
  const { t, text } = useText()
  const [accounts, setAccounts] = useState<{ enabled: ProviderFlags; linked: ProviderFlags } | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [selected, setSelected] = useState<OAuthProvider | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState<OAuthResult>(result)
  const [removed, setRemoved] = useState('')
  const mounted = useRef(false)

  useEffect(() => {
    let active = true
    mounted.current = true
    async function load() {
      try {
        const enabled = await providerFlags('providers')
        if (!active) return
        const linked = await providerFlags('links')
        if (active) setAccounts({ enabled, linked })
      } catch {
        if (active) setLoadError(true)
      }
    }
    void load()
    return () => { active = false; mounted.current = false }
  }, [retry])

  function choose(id: OAuthProvider | null) {
    setSelected(id)
    setNotice(null)
    setRemoved('')
    setError('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const provider = providers.find(({ id }) => id === selected)
    if (!provider || saving || !accounts?.enabled[provider.id]) return
    const form = event.currentTarget
    const currentPassword = String(new FormData(form).get('currentPassword') ?? '')
    if (!currentPassword) return
    form.reset()
    setSaving(true)
    setError('')
    const path = oauthBase + '/' + provider.id
    try {
      if (accounts.linked[provider.id]) {
        const response = await apiResponse(path + '/link', {
          method: 'DELETE', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ currentPassword }),
        })
        if (!mounted.current) return
        if (response.status !== 204) throw new Error()
        setAccounts({ ...accounts, linked: { ...accounts.linked, [provider.id]: false } })
        setSelected(null)
        setRemoved(provider.name)
      } else {
        const { authorizationUrl } = await apiPost<{ authorizationUrl: string }>(path + '/start', { mode: 'link', currentPassword })
        if (!mounted.current) return
        const destination = new URL(authorizationUrl)
        if (destination.origin !== provider.origin || destination.username || destination.password) throw new Error()
        window.location.assign(destination.href)
        return
      }
    } catch (reason) {
      if (!mounted.current) return
      const status = reason instanceof ApiError ? reason.status : 0
      if (status === 401 || status === 403) {
        setError(text('Vérifiez votre mot de passe 4CHGM ou reconnectez-vous.', 'Check your 4CHGM password or sign in again.'))
      } else if (status === 429) {
        setError(text('Trop de tentatives. Réessayez plus tard.', 'Too many attempts. Try again later.'))
      } else {
        setError(text('Action non confirmée. Actualisez la page pour vérifier vos comptes liés.', 'Could not confirm the action. Refresh to check your linked accounts.'))
      }
    }
    setSaving(false)
  }

  const enabled = providers.some(({ id }) => accounts?.enabled[id])
  const linkedNames = providers.filter(({ id }) => accounts?.linked[id]).map(({ name }) => name).join(', ')
  return (
    <div className={panel + ' lg:col-span-2'} aria-busy={saving || (!accounts && !loadError)}>
      <h2 className="section-title">{text('Comptes liés', 'Linked accounts')}</h2>
      {notice === 'failed' && <p role="alert" className="text-sm text-[var(--danger)]">
        {text('La liaison a échoué ou a été annulée. Vérifiez le compte choisi et réessayez.', 'Linking failed or was cancelled. Check the selected account and try again.')}
      </p>}
      {loadError ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <p role="alert">{text('Impossible de vérifier les comptes liés.', 'Could not verify linked accounts.')}</p>
          <button type="button" className="underline" onClick={() => { setLoadError(false); setRetry((n) => n + 1) }}>
            {text('Réessayer', 'Try again')}
          </button>
        </div>
      ) : !accounts ? <p role="status" className="text-sm">{t('common.loading')}</p> : (
        <>
          {notice === 'linked' && <p role="status" className="text-sm">
            {linkedNames
              ? text('Comptes liés confirmés par 4CHGM', 'Linked accounts confirmed by 4CHGM') + ' · ' + linkedNames
              : text('Aucune liaison confirmée par 4CHGM.', 'No linked account confirmed by 4CHGM.')}
          </p>}
          {removed && <p role="status" className="text-sm text-[var(--success)]">{text('Compte dissocié', 'Account unlinked')} · {removed}</p>}
          <p className="text-sm text-[var(--text-secondary)]">
            {enabled
              ? text('Associez un compte pour vous connecter à 4CHGM avec ce fournisseur.', 'Link an account to sign in to 4CHGM with that provider.')
              : text('La connexion via Google ou Microsoft n’est pas configurée sur ce serveur.', 'Google and Microsoft sign-in are not configured on this server.')}
          </p>
          <div className="grid items-start gap-3 md:grid-cols-2">
            {providers.map(({ id, name }) => {
              const linked = accounts.linked[id]
              const available = accounts.enabled[id]
              const action = linked ? text('Dissocier', 'Unlink') : text('Lier', 'Link')
              const open = selected === id && available
              return (
                <div key={id} className="min-w-0 space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{name}</h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {linked ? text('Compte lié', 'Linked') : text('Non lié', 'Not linked')}
                        {!available && text(' · Indisponible', ' · Unavailable')}
                      </p>
                    </div>
                    {available && (
                      <button type="button" aria-expanded={open} aria-label={action + ' ' + name} disabled={saving}
                        className="rounded-xl border border-[var(--border-medium)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-surface-hover)] disabled:opacity-60"
                        onClick={() => choose(open ? null : id)}>{action}</button>
                    )}
                  </div>
                  {open && (
                    <form onSubmit={submit} className="space-y-3">
                      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                        {linked
                          ? text(`Vous ne pourrez plus vous connecter à 4CHGM avec ${name}. Votre mot de passe 4CHGM restera valide.`, `You will no longer be able to sign in with ${name}. Your 4CHGM password will still work.`)
                          : text(`Confirmez votre identité avant de choisir votre compte chez ${name}.`, `Confirm your identity before selecting your ${name} account.`)}
                      </p>
                      <input type="text" autoComplete="username" value={email} readOnly hidden />
                      <label className="block text-xs text-[var(--text-secondary)]">
                        {text('Mot de passe actuel de 4CHGM', 'Current 4CHGM password')}
                        <input type="password" required name="currentPassword" autoComplete="current-password" maxLength={1024}
                          className={field} disabled={saving} onChange={() => setError('')} />
                      </label>
                      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
                      <div className="flex flex-wrap items-center gap-3">
                        <button type="submit" disabled={saving} className={primary}>
                          {saving ? t('common.loading') : linked ? text('Confirmer la dissociation', 'Confirm unlinking') : text('Continuer avec ', 'Continue with ') + name}
                        </button>
                        <button type="button" className="text-sm underline" disabled={saving} onClick={() => choose(null)}>{t('common.cancel')}</button>
                      </div>
                    </form>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

function AccountSecurity({ result }: { result: OAuthResult }) {
  const { session, logout } = useAuth()
  const { t, text } = useText()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [changed, setChanged] = useState(false)
  const [consent, setConsent] = useState(() => hasDataConsent())
  const [privacyError, setPrivacyError] = useState('')

  useEffect(() => {
    const sync = () => setConsent(hasDataConsent())
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function revoke() {
    setPrivacyError('')
    try {
      revokeDataConsent()
      if (hasDataConsent()) throw new Error()
      setConsent(false)
    } catch {
      setPrivacyError(text('Retrait non confirmé. Vérifiez le stockage du navigateur.', 'Unable to confirm withdrawal. Check browser storage.'))
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || session?.mode !== 'api') return
    const form = event.currentTarget
    const data = new FormData(form)
    const currentPassword = String(data.get('currentPassword') ?? '')
    const password = String(data.get('password') ?? '')
    const size = Array.from(password).length
    if (!password.trim() || size < 12 || size > 512) {
      setError(text('Utilisez entre 12 et 512 caractères.', 'Use 12 to 512 characters.'))
      return
    }
    if (password === currentPassword) {
      setError(text('Choisissez un mot de passe différent de l’actuel.', 'Choose a different password from your current one.'))
      return
    }
    if (password !== data.get('confirmPassword')) {
      setError(t('auth.passwordMismatch'))
      return
    }
    setError('')
    setSaving(true)
    try {
      const result = await apiPost<{ ok: boolean }>('/api/v1/auth/change-password', { currentPassword, password })
      if (result?.ok !== true) throw new Error()
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : text('Modification non confirmée. Réessayez.', 'Could not confirm the change. Try again.'))
      setSaving(false)
      return
    }
    form.reset()
    setChanged(true)
    await logout()
  }

  return (
    <section className="grid items-start gap-5 lg:grid-cols-2">
      {session?.mode === 'api' && <ConnectedAccounts key={session.user.id} email={session.user.email} result={result} />}
      <div className={panel}>
        <h2 className="section-title">{t('settings.changePassword')}</h2>
        {session?.mode === 'api' ? (
          <form onSubmit={changePassword} aria-busy={saving} className="space-y-4">
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {text('Choisissez entre 12 et 512 caractères. Après la modification, reconnectez-vous avec votre nouveau mot de passe.', 'Choose 12 to 512 characters. Sign in again with your new password after the change.')}
            </p>
            <input type="text" autoComplete="username" value={session.user.email} readOnly hidden />
            <fieldset disabled={saving} className="min-w-0 space-y-3">
              {([
                ['currentPassword', t('settings.currentPassword')],
                ['password', t('settings.newPassword')],
                ['confirmPassword', t('auth.confirmPassword')],
              ] as const).map(([name, label]) => (
                <label key={name} className="block text-xs text-[var(--text-secondary)]">
                  {label}
                  <input
                    name={name}
                    required
                    type="password"
                    autoComplete={name === 'currentPassword' ? 'current-password' : 'new-password'}
                    maxLength={1024}
                    onChange={() => setError('')}
                    className={field}
                  />
                </label>
              ))}
            </fieldset>
            {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
            {changed && <p role="status" className="text-sm text-[var(--success)]">{text('Mot de passe modifié. Déconnexion en cours…', 'Password changed. Signing out…')}</p>}
            <button type="submit" disabled={saving} className={primary}>
              {saving ? text('Modification…', 'Updating…') : t('settings.changePassword')}
            </button>
          </form>
        ) : (
          <p className="text-sm text-[var(--text-secondary)]">{text('La démonstration locale ne possède pas de mot de passe.', 'The local demo does not have a password.')}</p>
        )}
      </div>
      <div className={panel}>
        <h2 className="section-title">{text('Consentement au traitement IA', 'AI data processing consent')}</h2>
        <p role="status" className="text-sm text-[var(--text-secondary)]">
          {consent ? text('Consentement actif dans ce navigateur.', 'Consent is active in this browser.') : text('Aucun consentement actif dans ce navigateur.', 'Consent is inactive in this browser.')}
        </p>
        {consent && (
          <>
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              {text('Le retrait bloque les nouveaux imports IA sur cet appareil. Les documents déjà enregistrés restent disponibles dans le centre de connaissances.', 'Withdrawal blocks new AI imports on this device. Existing documents remain available in the knowledge center.')}
            </p>
            <button type="button" onClick={revoke} className="rounded-xl border border-[var(--border-medium)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-surface-hover)]">
              {text('Retirer mon consentement', 'Withdraw consent')}
            </button>
          </>
        )}
        {privacyError && <p role="alert" className="text-sm text-[var(--danger)]">{privacyError}</p>}
      </div>
    </section>
  )
}

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const { user, session } = useAuth()
  const { t, text } = useText()
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('profile')
  const [prefs, setPrefs] = useState(() => loadPreferences())
  const [prefError, setPrefError] = useState('')
  const [oauthResult, setOauthResult] = useState<OAuthResult>(null)

  useEffect(() => {
    if (session?.mode !== 'api') return
    const url = new URL(window.location.href)
    const outcome = url.searchParams.get('oauth')
    if (outcome !== 'linked' && outcome !== 'failed') return
    setTab('security')
    setOauthResult(outcome)
    url.searchParams.delete('oauth')
    window.history.replaceState(window.history.state, '', url.href)
  }, [session?.mode])

  function updatePref<K extends keyof typeof prefs>(key: K, value: (typeof prefs)[K]) {
    try {
      const next = savePreferences({ [key]: value })
      if (JSON.stringify(loadPreferences()[key]) !== JSON.stringify(value)) throw new Error()
      setPrefs(next)
      setPrefError('')
    } catch {
      setPrefError(text('Préférences non enregistrées. Vérifiez le stockage du navigateur.', 'Preferences were not saved. Check browser storage.'))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={Settings} title={t('settings.title')} subtitle={t('settings.subtitle')} />

      <div className="flex flex-wrap gap-2">
        {TABS.map(({ id, icon: Icon, key }) => (
          <button
            key={id}
            aria-pressed={tab === id}
            onClick={() => { setTab(id); setPrefError(''); setOauthResult(null) }}
            className="flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition"
            style={{
              borderColor: tab === id ? 'var(--primary)' : 'var(--border-subtle)',
              background: tab === id ? 'color-mix(in srgb, var(--primary) 12%, transparent)' : 'var(--bg-surface)',
              color: tab === id ? 'var(--text-primary)' : 'var(--text-secondary)',
            }}
          >
            <Icon className="h-3.5 w-3.5" />
            {t(key)}
          </button>
        ))}
      </div>

      {user && (
        <div hidden={tab !== 'profile'}>
          <Profile key={user.id} user={user} />
        </div>
      )}
      {tab === 'security' && <AccountSecurity result={oauthResult} />}

      {tab === 'appearance' && (
        <section className="grid gap-6 lg:grid-cols-2">
          <MotionCard delay={0.05}>
            <div className="glass-panel-strong rounded-3xl p-6">
              <p className="section-title">{t('settings.appearance')}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {(['dark', 'light'] as const).map((th) => (
                  <button key={th} aria-pressed={theme === th} onClick={() => setTheme(th)} className="relative flex items-center gap-3 rounded-2xl border p-4 text-left transition" style={{ borderColor: theme === th ? 'var(--primary)' : 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
                    {th === 'dark' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
                    <span className="text-sm font-medium capitalize pr-4">{t(`settings.${th}`)}</span>
                    {theme === th && <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--primary)]"><Check className="h-3 w-3 text-white" /></span>}
                  </button>
                ))}
              </div>
            </div>
          </MotionCard>
          <MotionCard delay={0.1}>
            <div className="glass-panel-strong rounded-3xl p-6">
              <p className="section-title">{t('settings.preferences')}</p>
              <div className="mt-4 space-y-1">
                {[
                  { key: 'animations' as const, label: t('settings.ambientMotion'), detail: t('settings.ambientMotionDesc') },
                  { key: 'density' as const, label: t('settings.density'), detail: t('settings.compactModeDesc'), toggle: prefs.density === 'compact', onToggle: (v: boolean) => updatePref('density', v ? 'compact' : 'comfortable') },
                ].map((p) => (
                  <div key={p.key} className="flex items-center justify-between gap-4 rounded-2xl px-3 py-3 transition hover:bg-[var(--bg-surface)]">
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">{p.label}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{p.detail}</p>
                    </div>
                    <Toggle label={p.label} on={p.key === 'animations' ? prefs.animations : (p.toggle ?? false)} onChange={p.onToggle ?? ((v) => updatePref('animations', v))} />
                  </div>
                ))}
              </div>
            </div>
          </MotionCard>
        </section>
      )}

      {tab === 'notifications' && (
        <MotionCard delay={0.05}>
          <div className={panel}>
            <h2 className="section-title">{t('settings.notifications')}</h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {text('Ces réglages s’appliquent aux alertes du tableau de bord dans ce navigateur uniquement.', 'These settings apply to dashboard alerts in this browser only.')}
            </p>
            <div className="space-y-1">
              {(['projectAlerts', 'riskAlerts'] as const).map((key) => (
                <div key={key} className="flex items-center justify-between gap-4 rounded-2xl px-3 py-3 hover:bg-[var(--bg-surface)]">
                  <p className="text-sm font-medium text-[var(--text-primary)]">{t('settings.' + key)}</p>
                  <Toggle
                    label={t('settings.' + key)}
                    on={prefs.notifications[key]}
                    onChange={(v) => updatePref('notifications', { ...prefs.notifications, [key]: v })}
                  />
                </div>
              ))}
            </div>
          </div>
        </MotionCard>
      )}
      {prefError && <p role="alert" className="text-sm text-[var(--danger)]">{prefError}</p>}
    </div>
  )
}
