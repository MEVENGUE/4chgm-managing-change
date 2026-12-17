'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { ChevronDown } from 'lucide-react'
import DonutChartPremium from '@/components/charts/DonutChartPremium'
import { useChartColors } from '@/components/charts/useChartColors'
import type { ImpactSegment } from '@/types/dashboard'
import type { PortfolioDashboard } from '@/lib/portfolioDashboard'

function GlobeLoading() {
  const { copy } = useTranslation()
  return <div role="status" className="pf-empty">{copy('Chargement du globe…')}</div>
}

const Globe = dynamic(() => import('@/components/three/AIGlobe'), {
  ssr: false,
  loading: GlobeLoading,
})

type Props = {
  segments: ImpactSegment[]
  overview?: PortfolioDashboard['overview']
}

export default function ImpactDistribution({ segments, overview }: Props) {
  const { copy } = useTranslation()
  const colors = useChartColors()
  const [mode, setMode] = useState(overview ? 'status' : 'impact')
  const [webgl, setWebgl] = useState(false)
  const byStatus = overview ? [
    { label: copy('En bonne voie'), value: overview.projectsOnTrack, color: colors.primary },
    { label: copy('À risque'), value: overview.atRisk, color: colors.danger },
    { label: copy('Planification'), value: overview.projectsTotal - overview.projectsOnTrack - overview.atRisk - overview.completed - overview.paused, color: colors.info },
    { label: copy('En pause'), value: overview.paused, color: colors.warning },
    { label: copy('Terminées'), value: overview.completed, color: colors.success },
  ] : []
  const byImpact = segments.map((item, index) => ({
    ...item, color: [colors.primary, colors.info, colors.success][index] ?? item.color,
  }))

  return (
    <section className="pf-card pf-breakdown">
      <div className="pf-card-head">
        <h2 className="pf-title">{overview ? copy('Répartition') : copy('Impact des initiatives')}</h2>
        {overview && (
          <div className="relative">
            <select aria-label={copy('Vue de la répartition')} value={mode} className="pf-select"
              onChange={(event) => {
                const value = event.target.value
                if (value === 'globe' && !webgl) {
                  setWebgl(!!document.createElement('canvas').getContext('webgl2'))
                }
                setMode(value)
              }}>
              <option value="status">{copy('Statuts')}</option>
              <option value="impact">{copy('Impact')}</option>
              <option value="globe">{copy('Globe 3D')}</option>
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" aria-hidden />
          </div>
        )}
      </div>
      {mode === 'globe' ? (
        <div className="my-auto">
          {webgl
            ? <div className="h-52" aria-hidden="true"><Globe /></div>
            : <p role="status" className="pf-empty">{copy('La vue 3D nécessite WebGL 2.')}</p>}
          <p className="pf-note text-center">{overview?.projectsTotal} {copy('initiatives ·')} {overview?.atRisk} {copy('à risque')}</p>
        </div>
      ) : (
        <DonutChartPremium key={mode} segments={mode === 'status' ? byStatus : byImpact} centerLabel={copy('Initiatives')} />
      )}
    </section>
  )
}
