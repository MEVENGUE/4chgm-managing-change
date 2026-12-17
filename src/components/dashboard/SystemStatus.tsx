'use client'

type Props = {
  healthScore: number
  count: number
  atRiskCount?: number
}

export default function SystemStatus({ healthScore, count, atRiskCount = 0 }: Props) {
  const statusLabel =
    !count ? 'Aucune donnée' : `${atRiskCount} à risque sur ${count}`
  const statusColor = atRiskCount > 2 ? 'var(--danger)' : atRiskCount > 0 ? 'var(--warning)' : 'var(--success)'
  const ringColor = healthScore < 60 ? 'var(--danger)' : healthScore < 80 ? 'var(--warning)' : 'var(--success)'

  return (
    <div className="glass-panel-strong rounded-3xl p-6">
      <p className="section-title">Santé du portefeuille</p>
      <div className="mt-4 flex items-center gap-4">
        <div className="relative flex h-20 w-20 items-center justify-center">
          <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 36 36">
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="2" className="text-[var(--border-medium)]" />
            <circle
              cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="2"
              strokeDasharray={`${healthScore}, 100`} strokeLinecap="round"
              className="text-[var(--success)]"
              style={{ color: ringColor }}
            />
          </svg>
          <span className="text-lg font-bold" style={{ color: ringColor }}>{count ? healthScore : '—'}</span>
        </div>
        <div className="space-y-1">
          <p className="text-sm font-semibold" style={{ color: statusColor }}>{statusLabel}</p>
          <p className="text-[10px] text-[var(--text-muted)]">
            Indice moyen sur 100 selon l’avancement, l’impact, le risque et les dépassements de budget.
          </p>
        </div>
      </div>
    </div>
  )
}
