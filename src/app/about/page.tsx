'use client'

import Link from 'next/link'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import MarketingShell from '@/components/layout/MarketingShell'
import { FOUNDER } from '@/data/founder'
import { useTranslation } from '@/i18n/I18nProvider'
import { publicCopy } from '@/i18n/public'

export default function AboutPage() {
  const { locale } = useTranslation()
  const { about, nav } = publicCopy[locale]
  return (
    <MarketingShell>
      <div className="site-bound about-page">
        <div className="contact-grid">
          <div>
            <p className="site-eyebrow"><span />{about.label}</p>
            <h1 className="site-title">{about.title[0]}<br/><em>{about.title[1]}</em></h1>
            <p className="max-w-md leading-relaxed text-[var(--text-secondary)]">
              {about.intro}
            </p>
            <Link href="/#platform" className="site-btn site-btn-blue mt-7">{nav.explore} <ArrowUpRight size={17} /></Link>
          </div>
          <div className="border-t border-[var(--border-subtle)]">
            {about.topics.map(([title, content], i) => <details key={i} open={i === 0} className="group border-b border-[var(--border-subtle)] py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold tracking-tight">{title}<ChevronDown size={18} className="transition group-open:rotate-180"/></summary>
              <p className="mt-4 leading-relaxed text-[var(--text-secondary)]">{content}</p>
            </details>)}
          </div>
        </div>
        <section className="pb-16">
          <h2 className="site-eyebrow mb-6"><span />{about.founder}</h2>
          <div className="glass-panel-strong glass-elevated overflow-hidden rounded-3xl">
              <div className="grid md:grid-cols-[1fr_2fr]">
                <div className="flex flex-col items-center justify-center bg-gradient-to-br from-[var(--bg-base)] to-[var(--info-muted)] p-8">
                  <div className="flex h-24 w-24 items-center justify-center rounded-3xl border border-[var(--border-medium)] bg-[var(--bg-surface)] text-2xl font-bold text-[var(--primary)]">FM</div>
                  <p className="mt-4 text-center text-sm font-bold tracking-wide">{FOUNDER.name}</p>
                  <p className="mt-1 text-center text-sm text-[var(--text-muted)]">{about.headline} · {FOUNDER.education[0].school}</p>
                </div>
                <div className="space-y-4 p-8">
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{about.bio}</p>
                  <div className="flex flex-wrap gap-2">
                    {about.specializations.map((s) => (
                      <span key={s} className="rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)]">{s}</span>
                    ))}
                  </div>
                  {about.education.map((e, i) => (
                    <div key={e.degree} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">{e.degree}</p>
                      <p className="text-xs text-[var(--text-muted)]">{FOUNDER.education[i].school} · {FOUNDER.education[i].period}</p>
                      <p className="mt-1 text-sm text-[var(--text-secondary)]">{e.detail}</p>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-3 pt-2">
                    <a href={FOUNDER.links.linkedin} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[var(--primary)] hover:underline">LinkedIn</a>
                    <a href={FOUNDER.links.github} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[var(--primary)] hover:underline">GitHub</a>
                    <a href={`mailto:${FOUNDER.links.email}`} className="text-xs font-semibold text-[var(--primary)] hover:underline">{nav.email}</a>
                  </div>
                </div>
              </div>
            </div>
        </section>
      </div>
    </MarketingShell>
  )
}
