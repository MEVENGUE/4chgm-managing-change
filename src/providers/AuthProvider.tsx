'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import { Suspense, createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import * as auth from '@/services/auth'
import { isApiEnabled } from '@/lib/apiClient'

type AuthContextValue = {
  ready: boolean
  session: auth.AuthSession | null
  user: auth.UserProfile | null
  login: (c: auth.LoginCredentials) => Promise<void>
  openDemo: () => void
  register: (p: auth.RegisterPayload) => Promise<void>
  logout: () => Promise<void>
  forgotPassword: typeof auth.requestPasswordReset
  doResetPassword: typeof auth.resetPassword
  refresh: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function AuthProviderInner({ children }: { children: React.ReactNode }) {
  const { copy } = useTranslation()
  const router = useRouter()
  const path = usePathname()
  const protectedPage = /^\/(dashboard|onboarding)(\/|$)/.test(path)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [session, setCurrent] = useState<auth.AuthSession | null>(null)
  const generation = useRef(0)

  const accept = useCallback((next: auth.AuthSession | null) => {
    generation.current++
    auth.setSession(next)
    setCurrent(next)
    setError('')
    setReady(true)
  }, [])

  const validate = useCallback(async () => {
    const pending = ++generation.current
    setReady(false)
    setError('')
    try {
      const next = await auth.restoreSession()
      if (pending === generation.current) accept(next)
    } catch (e) {
      if (pending !== generation.current) return
      setError(e instanceof Error ? e.message : 'Service indisponible.')
    }
  }, [accept])

  useEffect(() => {
    if (isApiEnabled() && window.location.pathname === '/dashboard' && new URLSearchParams(window.location.search).get('oauth') === 'login') {
      try { localStorage.setItem('4chgm:account', crypto.randomUUID()) } catch { /* optional */ }
      history.replaceState(history.state, '', '/dashboard')
    }
    const expired = () => accept(null)
    const changed = (event: StorageEvent) => {
      if (event.key === '4chgm:account' && isApiEnabled()) {
        auth.setSession(null)
        setCurrent(null)
        void validate()
      }
    }
    void validate()
    window.addEventListener('4chgm:expired', expired)
    window.addEventListener('storage', changed)
    return () => {
      generation.current++
      window.removeEventListener('4chgm:expired', expired)
      window.removeEventListener('storage', changed)
    }
  }, [accept, validate])

  useEffect(() => {
    if (protectedPage && ready && !session) {
      router.replace('/login?redirect=' + encodeURIComponent(path + window.location.search))
    }
  }, [ready, session, protectedPage, router, path])

  function publish(next: auth.AuthSession | null) {
    accept(next)
    if (isApiEnabled()) {
      try { localStorage.setItem('4chgm:account', crypto.randomUUID()) } catch { /* optional tab notification */ }
    }
  }

  function go(next: auth.AuthSession, fallback: string) {
    publish(next)
    const dest = new URLSearchParams(location.search).get('redirect') ?? ''
    router.replace(/^\/(dashboard|onboarding)([/?]|$)/.test(dest) && !dest.includes('\\') ? dest : fallback)
  }

  async function logout() {
    try {
      await auth.logout()
      publish(null)
      router.replace('/login')
    } catch {
      setError('Déconnexion non confirmée. Vérifiez le réseau et réessayez.')
    }
  }

  if (protectedPage && error) return (
    <main role="alert" className="mx-auto mt-24 max-w-md space-y-4 rounded-3xl border border-[var(--border-subtle)] p-8">
      <h1 className="text-xl font-semibold">{copy('Espace indisponible')}</h1><p>{copy(error)}</p>
      <button onClick={validate} className="rounded-xl bg-[var(--primary)] px-4 py-2 text-white">{copy('Réessayer')}</button>
      <button onClick={logout} className="ml-4 underline">{copy('Se déconnecter')}</button>
    </main>
  )
  if (protectedPage && (!ready || !session)) return <main className="p-8" role="status">{copy('Ouverture de l’espace…')}</main>

  return (
    <AuthContext.Provider value={{
      ready, session, user: session?.user ?? null, logout,
      login: async (c) => go(await auth.login(c), '/dashboard'),
      register: async (payload) => go(await auth.register(payload), payload.invitationToken ? '/dashboard' : '/onboarding'),
      openDemo: () => go(auth.demoSession(), '/dashboard'),
      forgotPassword: auth.requestPasswordReset,
      doResetPassword: async (token, password) => { await auth.resetPassword(token, password); publish(null) },
      refresh: () => {
        const updated = auth.getSession()
        if (updated && updated.user.id === session?.user.id) accept(updated)
      },
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={null}><AuthProviderInner>{children}</AuthProviderInner></Suspense>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
