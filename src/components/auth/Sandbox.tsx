'use client'

import { ArrowRight, Monitor, ShieldCheck } from 'lucide-react'
import AuthLayout from './AuthLayout'
import { useAuth } from '@/providers/AuthProvider'

export default function Sandbox() {
  const { openDemo } = useAuth()
  return (
    <AuthLayout title="Explorer 4CHGM" subtitle="Pilotage du changement">
      <div className="space-y-5">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold"><Monitor size={17} /> Démonstration locale</div>
          <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
            Découvrez un portefeuille d’exemple, ses budgets et ses risques. Vos essais restent dans ce navigateur et sont visibles par les personnes qui l’utilisent.
          </p>
        </div>
        <button type="button" onClick={openDemo} className="flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)] py-3.5 text-sm font-semibold text-white">
          Ouvrir la démonstration <ArrowRight size={17} />
        </button>
        <p className="flex gap-2 text-xs leading-5 text-[var(--text-muted)]"><ShieldCheck size={18} className="shrink-0" />
          Le serveur d’entreprise n’est pas configuré. Utilisez uniquement des données fictives.
        </p>
      </div>
    </AuthLayout>
  )
}
