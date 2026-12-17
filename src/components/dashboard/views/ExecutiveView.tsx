'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, rectSortingStrategy } from '@dnd-kit/sortable'
import KpiCard from '@/components/dashboard/KpiCard'
import AiAssistant from '@/components/dashboard/AiAssistant'
import SystemStatus from '@/components/dashboard/SystemStatus'
import RoadmapTimeline from '@/components/dashboard/RoadmapTimeline'
import InitiativesPanel from '@/components/dashboard/InitiativesPanel'
import CollaborationPanel from '@/components/dashboard/CollaborationPanel'
import InsightFeed from '@/components/dashboard/InsightFeed'
import ImpactDistribution from '@/components/dashboard/ImpactDistribution'
import SortableWidget from '@/components/dashboard/SortableWidget'
import PortfolioSchedule from '@/components/charts/PortfolioSchedule'
import { useDashboardLayout } from '@/providers/DashboardLayoutProvider'
import { useIntelligence } from '@/providers/IntelligenceProvider'
import type { WidgetId } from '@/lib/dashboardWidgets'
import type { PortfolioDashboard } from '@/lib/portfolioDashboard'

export default function ExecutiveView({ data }: { data: PortfolioDashboard }) {
  const { copy } = useTranslation()
  const { visibleOrder, reorder, setEditMode } = useDashboardLayout()
  const intel = useIntelligence()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (over && active.id !== over.id) reorder(active.id as WidgetId, over.id as WidgetId)
  }

  const widgets: Record<WidgetId, React.ReactNode> = {
    kpis: (
      <section className="pf-metrics" aria-label={copy('Indicateurs du portefeuille')}>
        {data.kpis.map((kpi) => <KpiCard key={kpi.id} {...kpi} />)}
      </section>
    ),
    globe: (
      <div className="pf-pair">
        <PortfolioSchedule initiatives={data.initiatives} />
        <ImpactDistribution segments={data.overview.impactDistribution} overview={data.overview} />
      </div>
    ),
    'ai-assistant': <AiAssistant />,
    'system-status': <SystemStatus data={data} />,
    insights: <InsightFeed title={copy('Points à examiner')} />,
    initiatives: <InitiativesPanel initiatives={data.initiatives} />,
    roadmap: <RoadmapTimeline roadmap={intel.roadmap} />,
    collaboration: <CollaborationPanel initiatives={data.initiatives} />,
  }

  if (!visibleOrder.length) return (
    <div className="pf-card pf-empty">
      {copy('Aucun élément affiché.')}
      <button className="pf-link" onClick={() => setEditMode(true)}>{copy('Choisir les éléments')}</button>
    </div>
  )
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={visibleOrder} strategy={rectSortingStrategy}>
        <div className="pf-widgets">
          {visibleOrder.map((id) => (
            <SortableWidget key={id} id={id} className={id === 'globe' || id === 'kpis' ? 'pf-wide' : ''}>
              {widgets[id]}
            </SortableWidget>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}
