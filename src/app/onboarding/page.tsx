'use client'

import { useAuth } from '@/providers/AuthProvider'
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, ArrowLeft, Check, Building2, Rocket } from 'lucide-react'
import AmbientBackground from '@/components/layout/AmbientBackground'
import LogoFull from '@/components/brand/LogoFull'
import { useOrganization } from '@/providers/OrganizationProvider'
import { useTranslation } from '@/i18n/I18nProvider'

const INDUSTRIES = ['Finance', 'Healthcare', 'Technology', 'Retail', 'Manufacturing', 'Energy', 'Public Sector', 'Telecom']
const SIZES = ['1–50', '51–250', '251–1,000', '1,001–5,000', '5,000+']
const DEPARTMENTS = ['Engineering', 'Product', 'Finance', 'Operations', 'HR', 'Marketing', 'Security', 'Data & AI', 'Transformation Office']
const TOOLS = ['Jira', 'Azure DevOps', 'GitHub', 'GitLab', 'SAP', 'ServiceNow', 'Notion', 'Slack', 'Teams', 'Confluence']
const CLOUDS = ['AWS', 'Azure', 'Google Cloud', 'On-premise', 'Hybrid']
const METHODOLOGIES = ['Scrum', 'SAFe', 'Kanban', 'Waterfall', 'Hybrid']
const GOALS = ['Reduce cost', 'Accelerate delivery', 'Cloud migration', 'AI adoption', 'Risk reduction', 'Team enablement', 'Data governance']

type StepKey = 'company' | 'size' | 'departments' | 'tools' | 'cloud' | 'methodology' | 'goals' | 'review'

// The API expects the original option values, even when the interface is in French.
const FRENCH_LABELS = new Map<string, string>([
  ['Healthcare', 'Santé'],
  ['Technology', 'Technologies'],
  ['Retail', 'Commerce de détail'],
  ['Manufacturing', 'Industrie'],
  ['Energy', 'Énergie'],
  ['Public Sector', 'Secteur public'],
  ['Telecom', 'Télécommunications'],
  ['Engineering', 'Ingénierie'],
  ['Product', 'Produit'],
  ['Operations', 'Opérations'],
  ['HR', 'Ressources humaines'],
  ['Security', 'Sécurité'],
  ['Data & AI', 'Données et IA'],
  ['Transformation Office', 'Direction de la transformation'],
  ['On-premise', 'Sur site'],
  ['Hybrid', 'Hybride'],
  ['Waterfall', 'Cycle en cascade'],
  ['Reduce cost', 'Réduire les coûts'],
  ['Accelerate delivery', 'Accélérer les livraisons'],
  ['Cloud migration', 'Migrer vers le cloud'],
  ['AI adoption', 'Adopter l’IA'],
  ['Risk reduction', 'Réduire les risques'],
  ['Team enablement', 'Renforcer les compétences des équipes'],
  ['Data governance', 'Améliorer la gouvernance des données'],
])

function getSteps(fr: boolean, departmentsSubtitle: string): { key: StepKey; title: string; subtitle: string }[] {
  return [
    { key: 'company', title: fr ? 'Votre organisation' : 'Your organization',
      subtitle: fr ? 'Indiquez le nom et le secteur d’activité de votre organisation.' : 'Enter your organization’s name and industry.' },
    { key: 'size', title: fr ? 'Effectif' : 'Company size',
      subtitle: fr ? 'Combien de personnes travaillent dans votre organisation ?' : 'How many people work at your organization?' },
    { key: 'departments', title: fr ? 'Équipes' : 'Departments', subtitle: departmentsSubtitle },
    { key: 'tools', title: fr ? 'Outils utilisés' : 'Existing tools',
      subtitle: fr ? 'Quels outils utilisez-vous ? Cette sélection ne les connecte pas à 4CHGM.' : 'Which tools do you use? Selecting them does not connect them to 4CHGM.' },
    { key: 'cloud', title: fr ? 'Hébergement' : 'Hosting',
      subtitle: fr ? 'Où hébergez-vous vos applications et vos données ?' : 'Where do you host your applications and data?' },
    { key: 'methodology', title: fr ? 'Méthode de travail' : 'Methodology',
      subtitle: fr ? 'Quelle méthode vos équipes utilisent-elles le plus souvent ?' : 'Which method do your teams use most often?' },
    { key: 'goals', title: fr ? 'Objectifs de transformation' : 'Transformation goals',
      subtitle: fr ? 'Quels résultats souhaitez-vous obtenir en priorité ?' : 'Which outcomes matter most to you?' },
    { key: 'review', title: fr ? 'Récapitulatif' : 'Review',
      subtitle: fr ? 'Vérifiez vos réponses avant d’enregistrer la configuration.' : 'Review your answers before saving your configuration.' },
  ]
}

function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className="rounded-2xl border px-4 py-2.5 text-sm font-medium transition"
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
  const fr = locale === 'fr'
  if (!ready) return <p className="p-8">{t('common.loading')}</p>
  if (error || (session?.mode === 'api' && session.user.accessRole !== 'owner')) return (
    <main className="mx-auto max-w-lg space-y-6 p-8">
      <p>{error
        ? (fr ? error : 'Could not load your organization’s configuration.')
        : (fr ? 'Le propriétaire de votre organisation gère cette configuration.' : 'Your organization’s owner manages this configuration.')}</p>
      <a href="/dashboard" className="underline">{fr ? 'Retour au tableau de bord' : 'Back to dashboard'}</a>
    </main>
  )
  return <OnboardingForm />
}

function OnboardingForm() {
  const router = useRouter()
  const { completeOnboarding, organization } = useOrganization()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const { t, locale } = useTranslation()
  const fr = locale === 'fr'
  const steps = getSteps(fr, t('onboarding.departmentsSubtitle'))
  const label = (code: string) => fr ? FRENCH_LABELS.get(code) ?? code : code
  const sizeLabel = (code: string) => fr ? `${code.replace(/,/g, ' ')} personnes` : `${code} employees`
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
    setError('')
    setSaving(true)
    try {
      await completeOnboarding({ name: name.trim(), industry, size, departments, tools, cloud, methodology, goals, maturityScore })
      router.push('/dashboard')
    } catch {
      setError(fr ? 'Impossible d’enregistrer la configuration. Vérifiez vos droits et réessayez.' : 'Could not save your configuration. Check your permissions and try again.')
      setSaving(false)
    }
  }

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden p-4 text-[var(--text-primary)] md:p-8">
      <AmbientBackground />
      {error && <p role="alert" className="fixed top-3 z-50 rounded-xl bg-[var(--bg-surface)] p-3 text-[var(--danger)]">{error}</p>}
      <div className="relative z-10 grid w-full max-w-5xl gap-6 lg:grid-cols-[300px_1fr]">
        {/* Brand / progress rail */}
        <div className="glass-panel-strong glass-elevated hidden flex-col justify-between rounded-3xl p-7 lg:flex">
          <div>
            <LogoFull />
            <p className="mt-2 text-xs text-[var(--text-muted)]">{fr ? 'Configuration de l’organisation' : 'Enterprise setup'}</p>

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
              {fr ? 'Vous pouvez revenir aux étapes précédentes pour modifier vos réponses avant de les enregistrer.' : 'You can go back to previous steps to change your answers before saving.'}
            </p>
          </div>
        </div>

        {/* Step content */}
        <div className="glass-panel-strong flex min-h-[560px] flex-col rounded-3xl p-7 md:p-10">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--primary)]">
              {fr ? 'Étape' : 'Step'} {step + 1} / {steps.length}
            </span>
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
                      <label htmlFor="organization-name" className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">{fr ? 'Nom de l’organisation' : 'Company name'}</label>
                      <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 focus-within:border-[var(--primary)]">
                        <Building2 className="h-4 w-4 text-[var(--text-muted)]" />
                        <input
                          id="organization-name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={fr ? 'Ex. Groupe Horizon' : 'Acme Corporation'}
                          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--text-muted)]"
                        />
                      </div>
                    </div>
                    <div>
                      <p id="industry-label" className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">{fr ? 'Secteur d’activité' : 'Industry'}</p>
                      <div role="group" aria-labelledby="industry-label" className="flex flex-wrap gap-2">
                        {INDUSTRIES.map((opt) => (
                          <Chip key={opt} label={label(opt)} active={industry === opt} onClick={() => setIndustry(opt)} />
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
                        <p className="text-sm font-semibold text-[var(--text-primary)]">{fr ? 'Score de configuration sur 100' : 'Configuration score out of 100'}</p>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                          {fr ? 'Ce score dépend du nombre d’équipes, d’outils, d’hébergements et d’objectifs sélectionnés, ainsi que de la présence d’une méthode de travail. Il ne mesure pas vos performances.'
                            : 'This score counts the teams, tools, hosting options and goals selected, plus whether a methodology is specified. It does not measure performance.'}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      {[
                        [fr ? 'Organisation' : 'Organization', name.trim() || '—'],
                        [fr ? 'Secteur d’activité' : 'Industry', label(industry) || '—'],
                        [fr ? 'Effectif' : 'Size', size ? sizeLabel(size) : '—'],
                        [fr ? 'Équipes' : 'Departments', departments.map(label).join(', ') || '—'],
                        [fr ? 'Outils' : 'Tools', tools.join(', ') || '—'],
                        [fr ? 'Hébergement' : 'Hosting', cloud.map(label).join(', ') || '—'],
                        [fr ? 'Méthode de travail' : 'Methodology', label(methodology) || '—'],
                        [fr ? 'Objectifs' : 'Goals', goals.map(label).join(', ') || '—'],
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

          <div className="mt-8 flex items-center justify-between">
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
                <>{saving ? (fr ? 'Enregistrement…' : 'Saving…') : t('onboarding.launch')} <Rocket className="h-4 w-4" /></>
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
