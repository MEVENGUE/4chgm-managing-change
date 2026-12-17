'use client'

import type { LucideIcon } from 'lucide-react'

type Props = {
  title: string
  subtitle?: string
  icon?: LucideIcon
  actions?: React.ReactNode
}

export default function PageHeader({ title, subtitle, icon: Icon, actions }: Props) {
  return (
    <header className="wc-page-header">
      <div className="flex min-w-0 items-center gap-3">
        {Icon && <span className="wc-page-symbol"><Icon size={21} strokeWidth={1.8} aria-hidden /></span>}
        <div className="min-w-0">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
