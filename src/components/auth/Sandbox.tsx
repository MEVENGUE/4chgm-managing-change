'use client'

import { ArrowRight, Monitor, ShieldCheck } from 'lucide-react'
import AuthLayout from './AuthLayout'
import { useTranslation } from '@/i18n/I18nProvider'
import { publicCopy } from '@/i18n/public'
import { useAuth } from '@/providers/AuthProvider'

export default function Sandbox() {
  const { openDemo } = useAuth()
  const { home, auth } = publicCopy[useTranslation().locale]
  return (
    <AuthLayout title={auth.sandboxTitle} subtitle={home.category}>
      <div className="space-y-5">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold"><Monitor size={17} /> {auth.sandboxLabel}</div>
          <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
            {auth.sandboxDetails}
          </p>
        </div>
        <button type="button" onClick={openDemo} className="flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)] py-3.5 text-sm font-semibold text-white">
          {auth.sandboxEnter} <ArrowRight size={17} />
        </button>
        <p className="flex gap-2 text-xs leading-5 text-[var(--text-muted)]"><ShieldCheck size={18} className="shrink-0" />
          {auth.sandboxWarning}
        </p>
      </div>
    </AuthLayout>
  )
}
