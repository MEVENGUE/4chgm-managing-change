'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, ChartNoAxesCombined, ChartNoAxesGantt, Layers, Play, Sparkles, X } from 'lucide-react'
import MarketingShell from '@/components/layout/MarketingShell'
import { useTranslation } from '@/i18n/I18nProvider'
import { useAuth } from '@/providers/AuthProvider'

export default function Home() {
  const { locale } = useTranslation()
  const fr = locale === 'fr'
  const { session, ready } = useAuth()
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const [feature, setFeature] = useState(0)
  const [role, setRole] = useState(0)

  useEffect(() => {
    if (ready && session && !location.hash) router.replace('/dashboard')
  }, [ready, session, router])

  const modules = [
    { icon: Layers, title: fr ? 'Portefeuille' : 'Portfolio', detail: fr ? 'Priorisez les initiatives de vos équipes.' : 'Prioritize initiatives across teams.',
      copy: fr ? 'Regroupez chaque projet avec son responsable, son état et son avancement. Vous voyez immédiatement où intervenir.' : 'See ownership, health and progress for every project so you know where to intervene.' },
    { icon: ChartNoAxesGantt, title: fr ? 'Feuille de route' : 'Roadmap', detail: fr ? 'Coordonnez les étapes et les délais.' : 'Coordinate milestones and deadlines.',
      copy: fr ? 'Comparez les dates prévues pour repérer les chevauchements avant de mobiliser les mêmes équipes.' : 'Compare planned dates and catch overlaps before assigning the same team to two projects.' },
    { icon: ChartNoAxesCombined, title: fr ? 'Analyses' : 'Analytics', detail: fr ? 'Suivez les budgets et les risques.' : 'Track budgets and risks.',
      copy: fr ? 'Comparez les dépenses aux montants prévus et partagez un rapport avec votre comité de pilotage.' : 'Compare spending against the approved budget and share a report with your steering committee.' },
    { icon: Sparkles, title: fr ? 'Copilote IA' : 'AI copilot', detail: fr ? 'Interrogez vos documents de travail.' : 'Ask questions about your documents.',
      copy: fr ? 'Avec votre accord, le copilote peut exploiter les documents importés pour préparer une synthèse.' : 'With your permission, the copilot can use imported documents to prepare a summary.' },
  ]
  const roles = fr ? [
    ['Direction', 'Préparez vos arbitrages.', 'Comparez la progression des projets et les risques avant votre prochain comité. Exportez la synthèse pour la partager.'],
    ['Ingénierie', 'Anticipez les blocages.', 'Rapprochez les échéances des initiatives des travaux en cours et identifiez les dépendances à lever.'],
    ['Transformation', 'Gardez le cap entre deux comités.', 'Suivez les changements prévus dans chaque équipe et repérez les initiatives qui demandent un accompagnement.'],
    ['Finance', 'Identifiez les écarts de budget.', 'Comparez le budget engagé aux dépenses par initiative pour décider où réallouer les ressources.'],
  ] : [
    ['Executive', 'Prepare your next decision.', 'Compare delivery progress and project risks before your next review. Export a summary to share with your team.'],
    ['Engineering', 'Spot blockers early.', 'Compare deadlines with ongoing work and identify the dependencies that need action.'],
    ['Transformation', 'Keep track between reviews.', 'See what is changing across teams and which initiatives need extra support.'],
    ['Finance', 'Find budget gaps.', 'Compare spending and approved budgets across initiatives before reallocating resources.'],
  ]
  const current = modules[feature]
  const sample = [
    { name: fr ? 'Migration cloud' : 'Cloud migration', progress: 82, start: 0, duration: 65, cost: 72, budget: 90 },
    { name: fr ? 'Formation CRM' : 'CRM training', progress: 54, start: 33, duration: 42, cost: 12, budget: 10 },
    { name: fr ? 'Portail RH' : 'HR portal', progress: 38, start: 58, duration: 42, cost: 16, budget: 40 },
  ]

  function preview(index: number) {
    setFeature(index)
    dialog.current?.showModal()
  }

  return (
    <MarketingShell>
      <section className="ascent">
        <div className="ascent-art" aria-hidden="true">
          <Image src="/ascent.webp" width={1536} height={1024} alt="" unoptimized priority />
        </div>
        <div className="site-bound ascent-copy">
          <div className="site-eyebrow"><span />{fr ? 'Conduite du changement' : 'Change management'}</div>
          <h1>{fr ? 'Pilotez le' : 'Lead the'}<br/><em>{fr ? 'changement.' : 'change.'}</em></h1>
          <p>{fr ? 'Réunissez vos projets, vos budgets et vos équipes pour suivre chaque transformation, de la décision aux résultats.' : 'Bring projects, budgets and people together. Track every transformation from the first decision to the final result.'}</p>
          <div className="ascent-actions">
            <Link href={session ? '/dashboard' : '/register'} className="site-btn site-btn-blue">
              {session ? (fr ? 'Mon espace' : 'Dashboard') : (fr ? 'Commencer' : 'Get started')} <ArrowRight size={18} />
            </Link>
            <button type="button" className="site-btn site-btn-line" onClick={() => preview(0)}>
              <Play size={15} fill="currentColor" /> {fr ? 'Voir la démo' : 'View demo'}
            </button>
          </div>
        </div>
        <div className="ascent-foot site-bound">
          <a href="#platform"><ArrowDown size={16}/>{fr ? 'Explorer la plateforme' : 'Explore the platform'}</a>
        </div>
      </section>

      <section id="platform" className="module-strip site-bound" aria-label={fr ? 'Plateforme' : 'Platform'}>
        {modules.map(({ title, detail, icon: Icon }, index) => (
          <button key={title} onClick={() => preview(index)} aria-haspopup="dialog">
            <Icon className="module-icon" size={28} strokeWidth={1.65} />
            <strong>{title}<ArrowUpRight size={17} /></strong>
            <span>{detail}</span>
          </button>
        ))}
      </section>

      <section id="roles" className="role-showcase">
        <div className="site-bound">
          <div>
            <p className="site-eyebrow"><span />{fr ? 'Espaces métier' : 'Workspaces'}</p>
            <h2>{fr ? 'Un portefeuille,' : 'One portfolio,'}<br/><em>{fr ? 'quatre points de vue.' : 'four perspectives.'}</em></h2>
            <div className="role-list">
              {roles.map(([name], index) => <button key={name} onClick={() => setRole(index)} aria-pressed={index === role}>
                {name}<ArrowRight size={18} />
              </button>)}
            </div>
          </div>
          <article aria-live="polite">
            <div className="role-lines" aria-hidden="true">
              {Array.from({ length: 10 }, (_, i) => <span key={i} style={{ transform: 'rotate(' + ((i - 5) * 7 + role * 15) + 'deg)' }} />)}
            </div>
            <div className="role-content">
              <small>0{role+1} / 04</small>
              <h3>{roles[role][1]}</h3>
              <p>{roles[role][2]}</p>
              <Link className="site-btn" href={session ? '/dashboard' : '/register'}>{session ? (fr ? 'Mon espace' : 'Dashboard') : (fr ? 'Créer un espace' : 'Create workspace')}<ArrowUpRight size={17}/></Link>
            </div>
          </article>
        </div>
      </section>

      <dialog className="guide-modal" ref={dialog} aria-labelledby="demo-heading" onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
        <div className="guide-body">
          <div className="guide-head">
            <span className="site-eyebrow">{fr ? 'Démo · Données fictives' : 'Demo · Sample data'}</span>
            <button autoFocus onClick={() => dialog.current?.close()} aria-label={fr ? 'Fermer' : 'Close'}><X size={21}/></button>
          </div>
          <div aria-live="polite">
            <h2 id="demo-heading">{current.title}</h2>
            <p>{current.copy}</p>
            <div className="guide-data">
              {feature === 3 ? <>
                <strong>{fr ? 'Quel projet dépasse son budget ?' : 'Which project is over budget?'}</strong>
                <p><Sparkles size={18} />{fr ? 'La formation CRM dépasse le budget prévu de 2 000 €, soit 20 %.' : 'CRM training is €2,000 over budget, a 20% overrun.'}</p>
              </> : <>
                <div className="guide-label">{[fr ? 'Avancement' : 'Progress', fr ? 'Avril – juin' : 'April – June', fr ? 'Dépenses / budget' : 'Spend / budget'][feature]}</div>
                {sample.map(item => (
                  <div key={item.name} className="guide-row">
                    <span>{item.name}</span>
                    <div><i style={{
                      background: feature === 2 && item.cost > item.budget ? 'var(--danger)' : 'var(--primary)',
                      marginLeft: (feature === 1 ? item.start : 0) + '%',
                      width: [item.progress, item.duration, Math.min(100, item.cost / item.budget * 100)][feature] + '%',
                    }}/></div>
                    {feature !== 1 && <b>{feature === 0 ? item.progress + '%' : item.cost + ' / ' + item.budget + ' k€'}</b>}
                  </div>
                ))}
              </>}
            </div>
          </div>
          <div className="guide-steps">
            <button disabled={!feature} onClick={() => setFeature(feature - 1)} aria-label={fr ? 'Précédent' : 'Previous'}><ArrowLeft size={18}/></button>
            <span>0{feature + 1} / 04</span>
            {feature < 3 ? <button className="site-btn site-btn-blue" onClick={() => setFeature(feature + 1)}>{fr ? 'Suivant' : 'Next'} <ArrowRight size={16}/></button> :
              <Link className="site-btn site-btn-blue" href={session ? '/dashboard' : '/register'}>{fr ? 'Commencer' : 'Get started'} <ArrowUpRight size={16}/></Link>}
          </div>
        </div>
      </dialog>
    </MarketingShell>
  )
}
