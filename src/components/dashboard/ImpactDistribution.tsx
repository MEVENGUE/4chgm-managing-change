'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { ChevronDown } from 'lucide-react'
import DonutChartPremium from '@/components/charts/DonutChartPremium'
import { useChartColors } from '@/components/charts/useChartColors'
import type { ImpactSegment } from '@/types/dashboard'
import type { PortfolioDashboard } from '@/lib/portfolioDashboard'

const Globe = dynamic(() => import('@/components/three/AIGlobe'), {
  ssr: false,
  loading: () => <div role="status" className="pf-empty">Chargement du globe…</div>,
})

type Props = {
  segments: ImpactSegment[]
  overview?: PortfolioDashboard['overview']
}

export default function ImpactDistribution({ segments, overview }: Props) {
  const colors = useChartColors()
  const [mode, setMode] = useState(overview ? 'status' : 'impact')
  const [webgl, setWebgl] = useState(false)
  const byStatus = overview ? [
    { label: 'En bonne voie', value: overview.projectsOnTrack, color: colors.primary },
    { label: 'À risque', value: overview.atRisk, color: colors.danger },
    { label: 'Planification', value: overview.projectsTotal - overview.projectsOnTrack - overview.atRisk - overview.completed - overview.paused, color: colors.info },
    { label: 'En pause', value: overview.paused, color: colors.warning },
    { label: 'Terminées', value: overview.completed, color: colors.success },
  ] : []
  const byImpact = segments.map((item, index) => ({
    ...item, color: [colors.primary, colors.info, colors.success][index] ?? item.color,
  }))

  return (
    <section className="pf-card pf-breakdown">
      <div className="pf-card-head">
        <h2 className="pf-title">{overview ? 'Répartition' : 'Impact des initiatives'}</h2>
        {overview && (
          <div className="relative">
            <select aria-label="Vue de la répartition" value={mode} className="pf-select"
              onChange={(event) => {
                const value = event.target.value
                if (value === 'globe' && !webgl) {
                  setWebgl(!!document.createElement('canvas').getContext('webgl2'))
                }
                setMode(value)
              }}>
              <option value="status">Statuts</option>
              <option value="impact">Impact</option>
              <option value="globe">Globe 3D</option>
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" aria-hidden />
          </div>
        )}
      </div>
      {mode === 'globe' ? (
        <div className="my-auto">
          {webgl
            ? <div className="h-52" aria-hidden="true"><Globe /></div>
            : <p role="status" className="pf-empty">La vue 3D nécessite WebGL 2.</p>}
          <p className="pf-note text-center">{overview?.projectsTotal} initiatives · {overview?.atRisk} à risque</p>
        </div>
      ) : (
        <DonutChartPremium key={mode} segments={mode === 'status' ? byStatus : byImpact} centerLabel="Initiatives" />
      )}
    </section>
  )
}
