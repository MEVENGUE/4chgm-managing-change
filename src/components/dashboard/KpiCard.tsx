'use client'

import Link from 'next/link'
import {
  ArrowUpRight, CircleGauge, CirclePause, Clock3, FolderKanban, GitBranch,
  Layers3, TriangleAlert, Wallet, type LucideIcon,
} from 'lucide-react'
import Sparkline from '@/components/charts/Sparkline'
import { useChartColors } from '@/components/charts/useChartColors'

type Props = {
  id?: string
  title: string
  value: string | number
  change?: string
  suffix?: string
  trend?: number[]
  trendTone?: 'primary' | 'secondary' | 'success' | 'warning'
}

const metrics: Record<string, { icon: LucideIcon; tone: string; href?: string }> = {
  projects: { icon: Layers3, tone: 'var(--primary)', href: '/dashboard/projects' },
  progress: { icon: CircleGauge, tone: 'var(--success)', href: '/dashboard/roadmap' },
  risk: { icon: TriangleAlert, tone: 'var(--danger)', href: '/dashboard/risks' },
  budget: { icon: Wallet, tone: 'var(--secondary)', href: '/dashboard/cost' },
  open: { icon: FolderKanban, tone: 'var(--primary)', href: '/dashboard/projects' },
  paused: { icon: CirclePause, tone: 'var(--warning)' },
  late: { icon: Clock3, tone: 'var(--danger)', href: '/dashboard/roadmap' },
  dependencies: { icon: GitBranch, tone: 'var(--secondary)' },
}

export default function KpiCard({ id, title, value, change, suffix, trend, trendTone = 'secondary' }: Props) {
  const colors = useChartColors()
  const { icon: Icon, tone, href } = metrics[id ?? ''] ?? { icon: CircleGauge, tone: 'var(--primary)' }
  const content = (
    <>
      <div className="flex items-center gap-2.5">
        <span className="pf-icon" style={{ color: tone }}><Icon size={17} aria-hidden /></span>
        <p className="pf-metric-label">{title}</p>
        {href && <ArrowUpRight size={15} className="pf-jump" aria-hidden />}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <p className="pf-value">{value}{suffix && <span className="ml-1 text-base">{suffix}</span>}</p>
        {trend && trend.length > 1 && <div className="w-16 shrink-0">
          <Sparkline data={trend} color={colors[trendTone]} height={34} />
        </div>}
      </div>
      {change && <p className="pf-note mt-1.5">{change}</p>}
    </>
  )
  return href
    ? <Link href={href} className="pf-card pf-metric">{content}</Link>
    : <article className="pf-card pf-metric">{content}</article>
}
