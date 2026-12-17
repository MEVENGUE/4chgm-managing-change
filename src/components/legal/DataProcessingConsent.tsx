'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { isApiEnabled } from '@/lib/apiClient'
import { Shield, Check } from 'lucide-react'
import { DATA_POLICY_SUMMARY, acceptDataConsent, hasDataConsent } from '@/lib/dataPolicy'

type Props = {
  onAccepted?: () => void
  compact?: boolean
}

export default function DataProcessingConsent({ onAccepted, compact = false }: Props) {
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
        <Check className="h-3.5 w-3.5" /> {connected ? 'Accord IA enregistré.' : 'Traitement local autorisé.'} <Link href="/dashboard/settings" className="underline">Gérer mon accord</Link>
      </div>
    )
  }

  return (
    <div className={`rounded-2xl border border-[var(--border-medium)] bg-[var(--bg-surface)] p-4 ${compact ? '' : 'mt-2'}`}>
      <div className="flex items-center gap-2">
        <Shield className="h-4 w-4 text-[var(--primary)]" />
        <p className="text-xs font-semibold text-[var(--text-primary)]">{connected ? DATA_POLICY_SUMMARY.title : 'Documents de démonstration'}</p>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
        {connected
          ? 'Les documents importés sont partagés avec les membres de votre espace. Le serveur conserve vos conversations. Si OpenAI est activé, vos messages, le contexte du portefeuille et des extraits de documents peuvent lui être transmis.'
          : 'Le copilote simule ses réponses dans ce navigateur. Utilisez uniquement des documents fictifs. Toute personne utilisant ce profil de navigateur peut les retrouver.'}
        {' '}<Link href="/privacy" className="underline">Détails du traitement</Link>
      </p>
      {connected && !compact && <ul className="mt-2 space-y-1 text-[10px] text-[var(--text-secondary)]">
        {DATA_POLICY_SUMMARY.purposes.slice(0, 2).map((p) => (
          <li key={p}>• {p}</li>
        ))}
      </ul>}
      {failed && <p role="alert" className="mt-2 text-xs text-[var(--danger)]">Accord non enregistré. Vérifiez le stockage du navigateur.</p>}
      <button
        type="button" onClick={handleAccept}
        className="mt-3 rounded-full bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)] px-4 py-1.5 text-[11px] font-semibold text-white transition hover:opacity-90"
      >
        {connected ? 'J’accepte le traitement IA de mes données' : 'Autoriser le traitement local'}
      </button>
    </div>
  )
}
