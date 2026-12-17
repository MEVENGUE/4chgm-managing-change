'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { isApiEnabled } from '@/lib/apiClient'
import { Shield, Check } from 'lucide-react'
import { acceptDataConsent, hasDataConsent } from '@/lib/dataPolicy'
import { useTranslation } from '@/i18n/I18nProvider'
import { consent } from '@/i18n/legal/consent'

type Props = {
  onAccepted?: () => void
  compact?: boolean
}

export default function DataProcessingConsent({ onAccepted, compact = false }: Props) {
  const { locale } = useTranslation()
  const copy = consent[locale]
  const [accepted, setAccepted] = useState(hasDataConsent)
  const [failed, setFailed] = useState(false)
  const connected = isApiEnabled()

  useEffect(() => {
    const sync = () => setAccepted(hasDataConsent())
    window.addEventListener('storage', sync)
    window.addEventListener('4chgm:consent', sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('4chgm:consent', sync)
    }
  }, [])

  function handleAccept() {
    try {
      acceptDataConsent()
      if (!hasDataConsent()) throw new Error()
      setFailed(false)
    } catch {
      setFailed(true)
      return
    }
    onAccepted?.()
  }

  if (accepted) {
    return (
      <div className={`flex items-center gap-2 rounded-xl border border-[var(--success)]/30 bg-[var(--success-muted)] px-3 py-2 text-[10px] text-[var(--success)] ${compact ? '' : 'mt-2'}`}>
        <Check aria-hidden className="h-3.5 w-3.5 shrink-0" />
        <span>
          {connected ? copy.acceptedConnected : copy.acceptedLocal}{' '}
          <Link href="/dashboard/settings" className="underline">{copy.manage}</Link>
        </span>
      </div>
    )
  }

  return (
    <div className={`rounded-2xl border border-[var(--border-medium)] bg-[var(--bg-surface)] p-4 ${compact ? '' : 'mt-2'}`}>
      <div className="flex items-center gap-2">
        <Shield aria-hidden className="h-4 w-4 shrink-0 text-[var(--primary)]" />
        <p className="text-xs font-semibold text-[var(--text-primary)]">{connected ? copy.policyTitle : copy.demoTitle}</p>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
        {connected ? copy.connectedNotice : copy.demoNotice}{' '}
        <Link href="/privacy" className="underline">{copy.details}</Link>
      </p>
      {connected && !compact && <ul className="mt-2 space-y-1 text-[10px] text-[var(--text-secondary)]">
        {copy.purposes.slice(0, 2).map((p) => (
          <li key={p}>• {p}</li>
        ))}
      </ul>}
      {failed && <p role="alert" className="mt-2 text-xs text-[var(--danger)]">{copy.failed}</p>}
      <button
        type="button" onClick={handleAccept}
        className="mt-3 rounded-full bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)] px-4 py-1.5 text-[11px] font-semibold text-white transition hover:opacity-90"
      >
        {connected ? copy.acceptConnected : copy.acceptLocal}
      </button>
    </div>
  )
}
