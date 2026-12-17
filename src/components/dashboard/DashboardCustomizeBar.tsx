'use client'

import { useTranslation } from '@/i18n/I18nProvider'
import { SlidersHorizontal, RotateCcw, Check } from 'lucide-react'
import { useDashboardLayout } from '@/providers/DashboardLayoutProvider'
import type { WidgetId } from '@/lib/dashboardWidgets'

const labels: Record<WidgetId, string> = {
  kpis: 'Indicateurs',
  globe: 'Calendrier et répartition',
  'ai-assistant': 'Copilote IA',
  'system-status': 'Santé du portefeuille',
  insights: 'Points à examiner',
  initiatives: 'Initiatives',
  roadmap: 'Avancement par phase',
  collaboration: 'Responsables',
}

export default function DashboardCustomizeBar() {
  const { copy } = useTranslation()
  const { editMode, setEditMode, layout, toggleWidget, resetLayout } = useDashboardLayout()

  if (!editMode) {
    return (
      <button onClick={() => setEditMode(true)}>
        <SlidersHorizontal size={15} aria-hidden />
        {copy('Personnaliser')}
      </button>
    )
  }

  return (
    <div className="pf-card pf-editor">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="pf-title">{copy('Personnaliser la vue')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={resetLayout}>
            <RotateCcw size={14} aria-hidden /> {copy('Réinitialiser')}
          </button>
          <button onClick={() => setEditMode(false)} className="pf-primary">
            <Check size={15} aria-hidden /> {copy('Terminer')}
          </button>
        </div>
      </div>
      <p className="my-3 text-[13px] text-[var(--text-secondary)]">
        {copy('Choisissez les éléments à afficher. Déplacez-les avec leur poignée pour modifier l’ordre.')}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {layout.order.map((id) => {
          const shown = !layout.hidden.includes(id)
          return (
            <button key={id} onClick={() => toggleWidget(id)} aria-pressed={shown}>
              <Check size={14} className={shown ? '' : 'invisible'} aria-hidden />
              {copy(labels[id])}
            </button>
          )
        })}
      </div>
    </div>
  )
}
