'use client'

import { useTranslation } from '@/i18n/I18nProvider'
import FloatingInsightCard, { type InsightCardData } from '@/components/cinematic/FloatingInsightCard'

export default function FloatingInsightCards() {
  const fr = useTranslation().locale === 'fr'
  const cards: InsightCardData[] = [
    { id: '1', title: fr ? 'Portefeuille' : 'Portfolio', detail: fr ? 'Suivre les échéances' : 'Track milestones', tone: 'positive', left: '4%', top: '14%', delay: 0 },
    { id: '2', title: fr ? 'Copilote IA' : 'AI copilot', detail: fr ? 'Interroger vos documents' : 'Ask about your documents', tone: 'neutral', left: '68%', top: '8%', delay: 0.15 },
    { id: '3', title: fr ? 'Feuille de route' : 'Roadmap', detail: fr ? 'Visualiser les dépendances' : 'See dependencies', tone: 'positive', left: '76%', top: '52%', delay: 0.3 },
    { id: '4', title: fr ? 'Pilotage' : 'Progress', detail: fr ? 'Comparer vos initiatives' : 'Compare initiatives', tone: 'positive', left: '6%', top: '58%', delay: 0.45 },
    { id: '5', title: fr ? 'Alertes de budget' : 'Budget alerts', detail: fr ? 'Repérer les dépassements' : 'Identify overruns', tone: 'warning', left: '38%', top: '78%', delay: 0.6 },
  ]
  return (
    <>
      {cards.map((card, i) => (
        <FloatingInsightCard key={card.id} data={card} index={i} />
      ))}
    </>
  )
}
