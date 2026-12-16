'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import AuthLayout from '@/components/auth/AuthLayout'
import AuthInput from '@/components/auth/AuthInput'
import Sandbox from '@/components/auth/Sandbox'
import { isApiEnabled, ApiError } from '@/lib/apiClient'
import PasswordStrength from '@/components/auth/PasswordStrength'
import { useAuth } from '@/providers/AuthProvider'
import { useTranslation } from '@/i18n/I18nProvider'

export default function RegisterPage() {
  const { t } = useTranslation()
  const { register } = useAuth()
  const [form, setForm] = useState({ firstName: '', lastName: '', username: '', company: '', role: '', email: '', password: '', confirm: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [invitation, setInvitation] = useState<string | null>(null)
  useEffect(() => {
    const params = new URLSearchParams(location.hash.slice(1))
    setInvitation((prev) => prev ?? params.get('invitation') ?? '')
    if (params.has('invitation')) history.replaceState(history.state, '', location.pathname + location.search)
  }, [])

  function set(k: keyof typeof form, v: string) {
    setForm((s) => ({ ...s, [k]: v }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!form.password.trim() || form.password.length < 12 || form.password.length > 512) {
      setError('Choisissez un mot de passe de 12 à 512 caractères.')
      return
    }
    if (form.password !== form.confirm) {
      setError(t('auth.passwordMismatch'))
      return
    }
    setLoading(true)
    try {
      await register({
        invitationToken: invitation || undefined,
        firstName: form.firstName,
        lastName: form.lastName,
        username: form.username,
        company: form.company,
        role: form.role,
        email: form.email,
        password: form.password,
      })
    } catch (e) {
      setError(e instanceof ApiError && e.status === 409 ? 'Cette adresse est déjà utilisée. Connectez-vous ou réinitialisez votre mot de passe.' :
        e instanceof Error ? e.message : 'Inscription indisponible.')
    } finally {
      setLoading(false)
    }
  }

  if (!isApiEnabled()) return <Sandbox />

  return (
    <AuthLayout title={t('auth.registerTitle')} subtitle={t('auth.registerSubtitle')}>
      <form onSubmit={handleSubmit} className="space-y-3">
        {!!invitation && <p className="rounded-xl bg-[var(--bg-surface)] p-3 text-sm">Invitation à une équipe · Utilisez l’adresse indiquée par votre responsable.</p>}
        <div className="grid grid-cols-2 gap-3">
          <AuthInput label={t('auth.firstName')} value={form.firstName} onChange={(v) => set('firstName', v)} />
          <AuthInput label={t('auth.lastName')} value={form.lastName} onChange={(v) => set('lastName', v)} />
        </div>
        <AuthInput label={t('auth.username')} value={form.username} onChange={(v) => set('username', v)} />
        {!invitation && <AuthInput label={t('auth.company')} value={form.company} onChange={(v) => set('company', v)} />}
        <AuthInput label={t('auth.role')} value={form.role} onChange={(v) => set('role', v)} />
        <AuthInput label={t('auth.email')} type="email" value={form.email} onChange={(v) => set('email', v)} />
        <AuthInput label={t('auth.password')} type="password" value={form.password} onChange={(v) => set('password', v)} />
        <p className="text-xs text-[var(--text-muted)]">12 caractères minimum</p>
        <PasswordStrength password={form.password} />
        <AuthInput label={t('auth.confirmPassword')} type="password" value={form.confirm} onChange={(v) => set('confirm', v)} error={error} />
        <button type="submit" disabled={loading || invitation === null} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)] py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50">
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {t('auth.signUp')}
        </button>
        <p className="text-center text-xs text-[var(--text-muted)]">
          {t('auth.hasAccount')}{' '}
          <Link href="/login" className="font-semibold text-[var(--primary)] hover:underline">{t('auth.signIn')}</Link>
        </p>
        
      </form>
    </AuthLayout>
  )
}
