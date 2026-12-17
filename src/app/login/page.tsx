'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import AuthLayout from '@/components/auth/AuthLayout'
import AuthInput from '@/components/auth/AuthInput'
import Sandbox from '@/components/auth/Sandbox'
import { apiGet, apiPost, isApiEnabled } from '@/lib/apiClient'
import { useAuth } from '@/providers/AuthProvider'
import { useTranslation } from '@/i18n/I18nProvider'
import { publicCopy } from '@/i18n/public'
import useAuthError from '@/components/auth/useAuthError'

export default function LoginPage() {
  const { t, locale } = useTranslation()
  const { auth } = publicCopy[locale]
  const [providers, setProviders] = useState<{ google: boolean; microsoft: boolean }>()
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [loading, setLoading] = useState(false)
  const { error, setError, report } = useAuthError()

  useEffect(() => {
    if (!isApiEnabled()) return
    if (new URLSearchParams(location.search).get('oauth') === 'failed') {
      setError('oauth')
      history.replaceState(history.state, '', location.pathname)
    }
    void apiGet<{ google: boolean; microsoft: boolean }>('/api/v1/auth/oauth/providers').then(setProviders).catch(() => {})
  }, [setError])

  async function signIn(provider: 'google' | 'microsoft') {
    setLoading(true)
    setError(null)
    try {
      const result = await apiPost<{ authorizationUrl: string }>('/api/v1/auth/oauth/' + provider + '/start', { mode: 'login', remember })
      const expected = provider === 'google' ? 'https://accounts.google.com' : 'https://login.microsoftonline.com'
      if (new URL(result.authorizationUrl).origin !== expected) throw new Error()
      location.assign(result.authorizationUrl)
    } catch {
      setError('provider')
      setLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await login({ email, password, remember })
    } catch (e) {
      report(e, 'login')
    } finally {
      setLoading(false)
    }
  }

  if (!isApiEnabled()) return <Sandbox />

  return (
    <AuthLayout title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthInput label={t('auth.email')} type="email" value={email} onChange={setEmail} autoComplete="email" />
        <AuthInput label={t('auth.password')} type="password" value={password} onChange={setPassword} autoComplete="current-password" error={error} />
        <div className="flex items-center justify-between text-xs">
          <label className="flex items-center gap-2 text-[var(--text-secondary)]">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="rounded" />
            {t('auth.rememberMe')}
          </label>
          <Link href="/forgot-password" className="text-[var(--primary)] transition hover:underline">{t('auth.forgotPassword')}</Link>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)] py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {t('auth.signIn')}
        </button>
        {(providers?.google || providers?.microsoft) && (
          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <p className="text-center text-xs text-[var(--text-muted)]">{auth.linked}</p>
            {(['google', 'microsoft'] as const).map(provider => providers[provider] === true && (
              <button type="button" key={provider} disabled={loading} onClick={() => signIn(provider)}
                className="w-full rounded-xl border border-[var(--border-medium)] py-2.5 text-sm font-medium hover:bg-[var(--bg-surface-hover)]">
                {auth.continueWith.replace('{provider}', t(`auth.${provider}`))}
              </button>
            ))}
          </div>
        )}
        <p className="text-center text-xs text-[var(--text-muted)]">
          {t('auth.noAccount')}{' '}
          <Link href="/register" className="font-semibold text-[var(--primary)] hover:underline">{t('auth.signUp')}</Link>
        </p>
        
      </form>
    </AuthLayout>
  )
}
