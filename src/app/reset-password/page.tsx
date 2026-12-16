'use client'

import { useEffect, useState, Suspense } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import AuthLayout from '@/components/auth/AuthLayout'
import AuthInput from '@/components/auth/AuthInput'
import PasswordStrength from '@/components/auth/PasswordStrength'
import { useAuth } from '@/providers/AuthProvider'
import { useTranslation } from '@/i18n/I18nProvider'

function ResetForm() {
  const { t } = useTranslation()
  const { doResetPassword } = useAuth()
  const [token, setToken] = useState('')
  useEffect(() => {
    const value = new URLSearchParams(location.hash.slice(1)).get('token')
    if (value) {
      setToken(value)
      history.replaceState(history.state, '', location.pathname)
    }
  }, [])
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 12 || password.length > 512) return setError('Choisissez un mot de passe de 12 à 512 caractères.')
    if (password !== confirm) {
      setError(t('auth.passwordMismatch'))
      return
    }
    setLoading(true)
    try {
      await doResetPassword(token, password)
      setDone(true)
    } catch {
      setError('Le lien est invalide, expiré ou le service est indisponible.')
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <div className="py-4 text-center">
        <p className="text-sm text-[var(--text-secondary)]">Votre mot de passe a été modifié. Reconnectez-vous.</p>
        <Link href="/login" className="mt-4 inline-block text-sm font-semibold text-[var(--primary)] hover:underline">{t('auth.signIn')}</Link>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-xs">{token ? '12 caractères minimum' : 'Ouvrez le lien reçu par e-mail pour continuer.'}</p>
      <AuthInput label={t('auth.password')} type="password" value={password} onChange={setPassword} />
      <PasswordStrength password={password} />
      <AuthInput label={t('auth.confirmPassword')} type="password" value={confirm} onChange={setConfirm} error={error} />
      <button type="submit" disabled={loading || !token} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)] py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50">
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {t('auth.resetPassword')}
      </button>
    </form>
  )
}

export default function ResetPasswordPage() {
  const { t } = useTranslation()
  return (
    <AuthLayout title={t('auth.resetTitle')} subtitle={t('auth.resetSubtitle')}>
      <Suspense fallback={<p className="text-sm text-[var(--text-muted)]">{t('common.loading')}</p>}>
        <ResetForm />
      </Suspense>
    </AuthLayout>
  )
}
