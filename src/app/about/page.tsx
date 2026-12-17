'use client'

import Link from 'next/link'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import MarketingShell from '@/components/layout/MarketingShell'
import { FOUNDER } from '@/data/founder'
import { useTranslation } from '@/i18n/I18nProvider'

export default function AboutPage() {
  const { locale } = useTranslation()
  const fr = locale === 'fr'
  const topics = fr ? [
    ['Les initiatives', 'Une initiative rassemble un responsable, des dates, un budget et des dépendances. Les mises à jour alimentent ensuite la feuille de route et les rapports.'],
    ['La collaboration', 'Le propriétaire invite les membres de son équipe, choisit leurs droits de lecture ou de modification et consulte le journal des actions. Chaque membre peut adapter sa vue à son métier.'],
    ['Le copilote', 'Le copilote aide à analyser les documents que vous importez. Vous choisissez si vous autorisez le traitement par IA. Vérifiez les réponses avant toute décision.'],
    ['L’architecture', 'L’interface Next.js et TypeScript communique avec une API FastAPI. PostgreSQL conserve les données des organisations et les documents importés. Les rapports sont générés à partir des données du portefeuille.'],
  ] : [
    ['Initiatives', 'Each initiative has an owner, dates, a budget and dependencies. Updates feed the roadmap and reports.'],
    ['Collaboration', 'Owners invite team members, grant read or write access and review organization activity. Every team member can adapt their workspace.'],
    ['The copilot', 'The copilot helps analyze documents you import. You control permission to process them with AI. Review its output before making decisions.'],
    ['Architecture', 'A Next.js and TypeScript interface connects to a FastAPI service. PostgreSQL stores organization data and uploaded documents. Reports use your portfolio data.'],
  ]
  return (
    <MarketingShell>
      <div className="site-bound about-page">
        <div className="contact-grid">
          <div>
            <p className="site-eyebrow"><span />{fr ? 'À propos de 4CHGM' : 'About 4CHGM'}</p>
            <h1 className="site-title">{fr ? 'De la stratégie' : 'From strategy'}<br/><em>{fr ? 'au terrain.' : 'to delivery.'}</em></h1>
            <p className="max-w-md leading-relaxed text-[var(--text-secondary)]">
              {fr ? '4CHGM donne à la direction et aux équipes projet une vue commune des transformations. Chacun peut voir ce qui avance, ce qui bloque et qui peut agir.' : '4CHGM gives leaders and project teams a shared view of change. See what is moving, what is blocked and who can help.'}
            </p>
            <Link href="/#platform" className="site-btn site-btn-blue mt-7">{fr ? 'Explorer la plateforme' : 'Explore the platform'} <ArrowUpRight size={17} /></Link>
          </div>
          <div className="border-t border-[var(--border-subtle)]">
            {topics.map(([title, content], i) => <details key={title} open={i === 0} className="group border-b border-[var(--border-subtle)] py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold tracking-tight">{title}<ChevronDown size={18} className="transition group-open:rotate-180"/></summary>
              <p className="mt-4 leading-relaxed text-[var(--text-secondary)]">{content}</p>
            </details>)}
          </div>
        </div>
        <section className="pb-16">
          <h2 className="site-eyebrow mb-6"><span />{fr ? 'Le fondateur' : 'Founder'}</h2>
          <div className="glass-panel-strong glass-elevated overflow-hidden rounded-3xl">
              <div className="grid md:grid-cols-[1fr_2fr]">
                <div className="flex flex-col items-center justify-center bg-gradient-to-br from-[var(--bg-base)] to-[var(--info-muted)] p-8">
                  <div className="flex h-24 w-24 items-center justify-center rounded-3xl border border-[var(--border-medium)] bg-[var(--bg-surface)] text-2xl font-bold text-[var(--primary)]">FM</div>
                  <p className="mt-4 text-center text-sm font-bold tracking-wide">{FOUNDER.name}</p>
                  <p className="mt-1 text-center text-sm text-[var(--text-muted)]">{FOUNDER.headline}</p>
                </div>
                <div className="space-y-4 p-8">
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{FOUNDER.bio}</p>
                  <div className="flex flex-wrap gap-2">
                    {FOUNDER.specializations.map((s) => (
                      <span key={s} className="rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)]">{s}</span>
                    ))}
                  </div>
                  {FOUNDER.education.map((e) => (
                    <div key={e.degree} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">{e.degree}</p>
                      <p className="text-xs text-[var(--text-muted)]">{e.school} · {e.period}</p>
                      <p className="mt-1 text-sm text-[var(--text-secondary)]">{e.detail}</p>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-3 pt-2">
                    <a href={FOUNDER.links.linkedin} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[var(--primary)] hover:underline">LinkedIn</a>
                    <a href={FOUNDER.links.github} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[var(--primary)] hover:underline">GitHub</a>
                    <a href={`mailto:${FOUNDER.links.email}`} className="text-xs font-semibold text-[var(--primary)] hover:underline">Email</a>
                  </div>
                </div>
              </div>
            </div>
        </section>
      </div>
    </MarketingShell>
  )
}
