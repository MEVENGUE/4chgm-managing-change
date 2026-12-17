'use client'

import { useAuth } from '@/providers/AuthProvider'
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, ArrowLeft, Check, Building2, Rocket } from 'lucide-react'
import LogoFull from '@/components/brand/LogoFull'
import { useOrganization } from '@/providers/OrganizationProvider'
import { useTranslation } from '@/i18n/I18nProvider'
import LanguageSwitcher from '@/components/layout/LanguageSwitcher'
import { setupText, type SetupKey } from '@/i18n/settings/setup'

const INDUSTRIES = ['Finance', 'Healthcare', 'Technology', 'Retail', 'Manufacturing', 'Energy', 'Public Sector', 'Telecom']
const SIZES = ['1–50', '51–250', '251–1,000', '1,001–5,000', '5,000+']
const DEPARTMENTS = ['Engineering', 'Product', 'Finance', 'Operations', 'HR', 'Marketing', 'Security', 'Data & AI', 'Transformation Office']
const TOOLS = ['Jira', 'Azure DevOps', 'GitHub', 'GitLab', 'SAP', 'ServiceNow', 'Notion', 'Slack', 'Teams', 'Confluence']
const CLOUDS = ['AWS', 'Azure', 'Google Cloud', 'On-premise', 'Hybrid']
const METHODOLOGIES = ['Scrum', 'SAFe', 'Kanban', 'Waterfall', 'Hybrid']
const GOALS = ['Reduce cost', 'Accelerate delivery', 'Cloud migration', 'AI adoption', 'Risk reduction', 'Team enablement', 'Data governance']

const stepKeys = ['company', 'size', 'departments', 'tools', 'cloud', 'methodology', 'goals', 'review'] as const
const options = new Set([...INDUSTRIES, ...DEPARTMENTS, ...CLOUDS, ...METHODOLOGIES, ...GOALS])

function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className="max-w-full rounded-2xl border px-4 py-2.5 text-sm font-medium transition"
      style={{
        borderColor: active ? 'var(--primary)' : 'var(--border-subtle)',
        background: active ? 'color-mix(in srgb, var(--primary) 14%, transparent)' : 'var(--bg-surface)',
        color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
        boxShadow: active ? '0 0 24px -10px var(--glow-primary)' : 'none',
      }}
    >
      {label}
    </button>
  )
}

export default function OnboardingPage() {
  const { session } = useAuth()
  const { ready, error } = useOrganization()
  const { t, locale } = useTranslation()
  const text = setupText[locale]
  if (!ready) return <p className="p-8">{t('common.loading')}</p>
  if (error || (session?.mode === 'api' && session.user.accessRole !== 'owner')) return (
    <main className="mx-auto max-w-lg space-y-6 p-8">
      <div className="flex justify-end"><LanguageSwitcher /></div>
      <p>{error ? text.loadError : text.ownerOnly}</p>
      <a href="/dashboard" className="underline">{text.back}</a>
    </main>
  )
  return <OnboardingForm />
}

function OnboardingForm() {
  const router = useRouter()
  const { completeOnboarding, organization } = useOrganization()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const { t, locale } = useTranslation()
  const text = setupText[locale]
  const steps = stepKeys.map((key) => ({
    key,
    title: text[key],
    subtitle: key === 'departments' ? t('onboarding.departmentsSubtitle') : text[`${key}Help`],
  }))

  // Localize display labels only. The API and saved selections use the original codes.
  const label = (code: string) => options.has(code) && Object.prototype.hasOwnProperty.call(text, code)
    ? text[code as SetupKey] : code
  const industryLabel = (code: string) => code === 'Finance' ? text.financeSector : label(code)
  const numbers = new Intl.NumberFormat(locale)
  const sizeLabel = (code: string) => {
    if (!SIZES.includes(code)) return code
    const count = code.replace(/[\d,]+/g, (n) => numbers.format(Number(n.replace(/,/g, ''))))
    return text.people.replace('{count}', count)
  }
  const separator = locale === 'zh' || locale === 'ja' ? '、' : ', '
  const [step, setStep] = useState(0)
  const [name, setName] = useState(organization.name)
  const [industry, setIndustry] = useState(organization.industry)
  const [size, setSize] = useState(organization.size)
  const [departments, setDepartments] = useState(organization.departments)
  const [tools, setTools] = useState(organization.tools)
  const [cloud, setCloud] = useState(organization.cloud)
  const [methodology, setMethodology] = useState(organization.methodology)
  const [goals, setGoals] = useState(organization.goals)

  const toggle = (list: string[], set: (v: string[]) => void, value: string) =>
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value])

  const maturityScore = useMemo(() => {
    const raw = 38 + tools.length * 3 + cloud.length * 4 + goals.length * 4 + departments.length * 1.5 + (methodology ? 10 : 0)
    return Math.min(99, Math.round(raw))
  }, [tools, cloud, goals, departments, methodology])

  const current = steps[step]
  const canNext = (() => {
    switch (current.key) {
      case 'company': return name.trim().length > 1 && industry !== ''
      case 'size': return size !== ''
      case 'departments': return departments.length > 0
      case 'methodology': return methodology !== ''
      default: return true
    }
  })()

  const next = () => {
    if (step < steps.length - 1) setStep((s) => s + 1)
    else finish()
  }
  const back = () => setStep((s) => Math.max(0, s - 1))

  const finish = async () => {
    setSaveError(false)
    setSaving(true)
    try {
      await completeOnboarding({ name: name.trim(), industry, size, departments, tools, cloud, methodology, goals, maturityScore })
      router.push('/dashboard')
    } catch {
      setSaveError(true)
      setSaving(false)
    }
  }

  return (
    <div className="setup-screen relative flex min-h-screen w-full items-center justify-center overflow-hidden p-4 text-[var(--text-primary)] md:p-8">

      {saveError && <p role="alert" className="fixed top-3 z-50 rounded-xl bg-[var(--bg-surface)] p-3 text-[var(--danger)]">{text.saveError}</p>}
      <div className="relative z-10 grid w-full max-w-5xl gap-6 lg:grid-cols-[300px_1fr]">
        {/* Brand / progress rail */}
        <div className="glass-panel-strong glass-elevated hidden flex-col justify-between rounded-3xl p-7 lg:flex">
          <div>
            <LogoFull />
            <p className="mt-2 text-xs text-[var(--text-muted)]">{text.setup}</p>

            <div className="mt-8 space-y-1">
              {steps.map((s, i) => {
                const done = i < step
                const active = i === step
                return (
                  <div key={s.key} className="flex items-center gap-3 py-1.5">
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold transition"
                      style={{
                        background: done ? 'var(--success)' : active ? 'var(--primary)' : 'var(--bg-surface)',
                        color: done || active ? '#fff' : 'var(--text-muted)',
                        border: done || active ? 'none' : '1px solid var(--border-subtle)',
                      }}
                    >
                      {done ? <Check className="h-3 w-3" /> : i + 1}
                    </span>
                    <span className={`text-xs ${active ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}>
                      {s.title}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
            <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
              {text.hint}
            </p>
          </div>
        </div>

        {/* Step content */}
        <div className="glass-panel-strong flex min-h-[560px] min-w-0 flex-col rounded-3xl p-5 [overflow-wrap:anywhere] sm:p-7 md:p-10">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--primary)]">
              {text.step} {step + 1} / {steps.length}
            </span>
            <LanguageSwitcher />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{current.title}</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{current.subtitle}</p>

          <div className="mt-7 flex-1">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.key}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.25 }}
              >
                {current.key === 'company' && (
                  <div className="space-y-5">
                    <div>
                      <label htmlFor="organization-name" className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">{text.name}</label>
                      <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 focus-within:border-[var(--primary)]">
                        <Building2 className="h-4 w-4 text-[var(--text-muted)]" />
                        <input
                          id="organization-name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={text.example}
                          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--text-muted)]"
                        />
                      </div>
                    </div>
                    <div>
                      <p id="industry-label" className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">{text.industry}</p>
                      <div role="group" aria-labelledby="industry-label" className="flex flex-wrap gap-2">
                        {INDUSTRIES.map((opt) => (
                          <Chip key={opt} label={industryLabel(opt)} active={industry === opt} onClick={() => setIndustry(opt)} />
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {current.key === 'size' && (
                  <div className="flex flex-wrap gap-3">
                    {SIZES.map((opt) => (
                      <Chip key={opt} label={sizeLabel(opt)} active={size === opt} onClick={() => setSize(opt)} />
                    ))}
                  </div>
                )}

                {current.key === 'departments' && (
                  <div className="flex flex-wrap gap-2.5">
                    {DEPARTMENTS.map((opt) => (
                      <Chip key={opt} label={label(opt)} active={departments.includes(opt)} onClick={() => toggle(departments, setDepartments, opt)} />
                    ))}
                  </div>
                )}

                {current.key === 'tools' && (
                  <div className="flex flex-wrap gap-2.5">
                    {TOOLS.map((opt) => (
                      <Chip key={opt} label={opt} active={tools.includes(opt)} onClick={() => toggle(tools, setTools, opt)} />
                    ))}
                  </div>
                )}

                {current.key === 'cloud' && (
                  <div className="flex flex-wrap gap-3">
                    {CLOUDS.map((opt) => (
                      <Chip key={opt} label={label(opt)} active={cloud.includes(opt)} onClick={() => toggle(cloud, setCloud, opt)} />
                    ))}
                  </div>
                )}

                {current.key === 'methodology' && (
                  <div className="flex flex-wrap gap-3">
                    {METHODOLOGIES.map((opt) => (
                      <Chip key={opt} label={label(opt)} active={methodology === opt} onClick={() => setMethodology(opt)} />
                    ))}
                  </div>
                )}

                {current.key === 'goals' && (
                  <div className="flex flex-wrap gap-2.5">
                    {GOALS.map((opt) => (
                      <Chip key={opt} label={label(opt)} active={goals.includes(opt)} onClick={() => toggle(goals, setGoals, opt)} />
                    ))}
                  </div>
                )}

                {current.key === 'review' && (
                  <div className="space-y-6">
                    <div className="flex flex-col items-center gap-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:flex-row">
                      <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
                        <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100">
                          <circle cx="50" cy="50" r="42" fill="none" stroke="var(--border-subtle)" strokeWidth="8" />
                          <circle
                            cx="50" cy="50" r="42" fill="none" stroke="var(--primary)" strokeWidth="8" strokeLinecap="round"
                            strokeDasharray={`${(maturityScore / 100) * 264} 264`}
                          />
                        </svg>
                        <span className="absolute text-xl font-bold">{maturityScore}</span>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[var(--text-primary)]">{text.score}</p>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                          {text.scoreHelp}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                      {[
                        [text.organization, name.trim() || '—'],
                        [text.industry, industryLabel(industry) || '—'],
                        [text.size, size ? sizeLabel(size) : '—'],
                        [text.departments, departments.map(label).join(separator) || '—'],
                        [text.toolsLabel, tools.join(separator) || '—'],
                        [text.cloud, cloud.map(label).join(separator) || '—'],
                        [text.methodology, label(methodology) || '—'],
                        [text.goalsLabel, goals.map(label).join(separator) || '—'],
                      ].map(([k, v]) => (
                        <div key={k} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                          <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">{k}</p>
                          <p className="mt-1 break-words font-medium text-[var(--text-primary)]">{v}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-2">
            <button
              onClick={back}
              disabled={saving || step === 0}
              className="flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)] disabled:opacity-0"
            >
              <ArrowLeft className="h-4 w-4" /> {t('common.back')}
            </button>
            <button
              onClick={next}
              disabled={!canNext || saving}
              className="flex items-center gap-2 rounded-full bg-gradient-to-br from-[var(--primary)] to-[var(--secondary)] px-6 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {current.key === 'review' ? (
                <>{saving ? text.saving : t('onboarding.launch')} <Rocket className="h-4 w-4" /></>
              ) : (
                <>{t('common.continue')} <ArrowRight className="h-4 w-4" /></>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
