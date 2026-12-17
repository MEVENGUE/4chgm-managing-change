'use client'

import { useTranslation } from '@/i18n/I18nProvider'
import { publicCopy } from '@/i18n/public'
import FloatingInsightCard, { type InsightCardData } from '@/components/cinematic/FloatingInsightCard'

export default function FloatingInsightCards() {
  const { auth, home } = publicCopy[useTranslation().locale]
  const cards: InsightCardData[] = [
    { id: '1', title: home.features[0].title, detail: auth.insights[0], tone: 'positive', left: '4%', top: '14%', delay: 0 },
    { id: '2', title: home.features[3].title, detail: auth.insights[1], tone: 'neutral', left: '68%', top: '8%', delay: 0.15 },
    { id: '3', title: home.features[1].title, detail: auth.insights[2], tone: 'positive', left: '76%', top: '52%', delay: 0.3 },
    { id: '4', title: auth.progress, detail: auth.insights[3], tone: 'positive', left: '6%', top: '58%', delay: 0.45 },
    { id: '5', title: auth.alerts, detail: auth.insights[4], tone: 'warning', left: '38%', top: '78%', delay: 0.6 },
  ]
  return (
    <>
      {cards.map((card, i) => (
        <FloatingInsightCard key={card.id} data={card} index={i} />
      ))}
    </>
  )
}
