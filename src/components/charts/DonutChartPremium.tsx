'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import { useState } from 'react'

export type DonutSegment = {
  label: string
  value: number
  color: string
}

type Props = {
  segments: DonutSegment[]
  size?: number
  thickness?: number
  centerValue?: string
  centerLabel?: string
}

export default function DonutChartPremium({
  segments, size = 154, thickness = 16, centerValue, centerLabel,
}: Props) {
  const { copy } = useTranslation()
  const [picked, setPicked] = useState<number | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const index = hover ?? picked
  const active = index !== null ? segments[index] : undefined
  const total = segments.reduce((sum, item) => sum + item.value, 0)
  const sum = centerValue ?? String(total)
  const radius = (size - thickness - 6) / 2
  const count = segments.filter((item) => item.value > 0).length
  let offset = 0

  return (
    <div className="pf-distribution">
      <div className="pf-ring" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true"
          onMouseLeave={() => setHover(null)}>
          <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            {!total && <circle cx="50%" cy="50%" r={radius} fill="none" stroke="var(--border-subtle)" strokeWidth={thickness} />}
            {segments.map((item, i) => {
              if (item.value <= 0) return null
              const share = item.value / total * 100
              const gap = count === 1 ? 0 : Math.min(0.9, share / 4)
              const start = offset + gap / 2
              offset += share
              return (
                <circle key={item.label} cx="50%" cy="50%" r={radius} pathLength="100" fill="none"
                  stroke={item.color} strokeWidth={i === index ? thickness + 4 : thickness}
                  strokeDasharray={`${share - gap} 100`} strokeDashoffset={-start}
                  opacity={active && i !== index ? 0.3 : 1}
                  onMouseEnter={() => setHover(i)} onClick={() => setPicked(picked === i ? null : i)} />
              )
            })}
          </g>
        </svg>
        <div className="pf-center" aria-hidden="true">
          <strong>{active && total ? `${Math.round(active.value / total * 100)} %` : sum}</strong>
          <span>{active?.label.split(' · ')[0] ?? centerLabel ?? copy('Total')}</span>
        </div>
      </div>
      <div className="pf-legend">
        <span className="sr-only">{copy('Total')} {sum}</span>
        {segments.map((item, i) => (
          <button key={item.label} type="button" aria-pressed={picked === i}
            className={index === i ? 'is-highlighted' : ''}
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
            onClick={() => setPicked(picked === i ? null : i)}>
            <span className="pf-dot" style={{ background: item.color }} />
            {item.label}
            <strong className="ml-auto">{item.value}</strong>
            <span className="sr-only">{total ? Math.round(item.value / total * 100) : 0} %</span>
          </button>
        ))}
      </div>
    </div>
  )
}
