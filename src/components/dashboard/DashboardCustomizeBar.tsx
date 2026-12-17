'use client'

import { useTranslation } from '@/i18n/I18nProvider'
import { SlidersHorizontal, RotateCcw, Check } from 'lucide-react'
import { useDashboardLayout } from '@/providers/DashboardLayoutProvider'
import type { WidgetId } from '@/lib/dashboardWidgets'

const labels: Record<WidgetId, [string, string]> = {
  kpis: ['Indicateurs', 'Indicators'],
  globe: ['Calendrier et répartition', 'Schedule and distribution'],
  'ai-assistant': ['Copilote IA', 'AI copilot'],
  'system-status': ['Santé du portefeuille', 'Portfolio health'],
  insights: ['Points à examiner', 'Insights'],
  initiatives: ['Initiatives', 'Initiatives'],
  roadmap: ['Avancement par phase', 'Phase progress'],
  collaboration: ['Responsables', 'Owners'],
}

export default function DashboardCustomizeBar() {
  const fr = useTranslation().locale === 'fr'
  const { editMode, setEditMode, layout, toggleWidget, resetLayout } = useDashboardLayout()

  if (!editMode) {
    return (
      <button onClick={() => setEditMode(true)}>
        <SlidersHorizontal size={15} aria-hidden />
        {fr ? 'Personnaliser' : 'Customize'}
      </button>
    )
  }

  return (
    <div className="pf-card pf-editor">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="pf-title">{fr ? 'Personnaliser la vue' : 'Customize view'}</p>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={resetLayout}>
            <RotateCcw size={14} aria-hidden /> {fr ? 'Réinitialiser' : 'Reset'}
          </button>
          <button onClick={() => setEditMode(false)} className="pf-primary">
            <Check size={15} aria-hidden /> {fr ? 'Terminer' : 'Done'}
          </button>
        </div>
      </div>
      <p className="my-3 text-[13px] text-[var(--text-secondary)]">
        {fr ? 'Choisissez les éléments à afficher. Déplacez-les avec leur poignée pour modifier l’ordre.' : 'Select the widgets to display. Use their handles to reorder them.'}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {layout.order.map((id) => {
          const shown = !layout.hidden.includes(id)
          return (
            <button key={id} onClick={() => toggleWidget(id)} aria-pressed={shown}>
              <Check size={14} className={shown ? '' : 'invisible'} aria-hidden />
              {labels[id]?.[fr ? 0 : 1] ?? id}
            </button>
          )
        })}
      </div>
    </div>
  )
}
