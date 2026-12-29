'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, ChartNoAxesCombined, ChartNoAxesGantt, Layers, Play, Sparkles, X } from 'lucide-react'
import MarketingShell from '@/components/layout/MarketingShell'
import { useTranslation } from '@/i18n/I18nProvider'
import { publicCopy } from '@/i18n/public'
import { useAuth } from '@/providers/AuthProvider'

export default function Home() {
  const { locale } = useTranslation()
  const { home, nav } = publicCopy[locale]
  const { features, roles, demo } = home
  const percent = new Intl.NumberFormat(locale, { style: 'percent' })
  const { session, ready } = useAuth()
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const [feature, setFeature] = useState(0)
  const [role, setRole] = useState(0)

  useEffect(() => {
    if (ready && session && !location.hash) router.replace('/dashboard')
  }, [ready, session, router])

  const icons = [Layers, ChartNoAxesGantt, ChartNoAxesCombined, Sparkles]
  const current = features[feature]
  const sample = [
    { progress: 82, start: 0, duration: 65, cost: 72, budget: 90 },
    { progress: 54, start: 33, duration: 42, cost: 12, budget: 10 },
    { progress: 38, start: 58, duration: 42, cost: 16, budget: 40 },
  ]

  function preview(index: number) {
    setFeature(index)
    dialog.current?.showModal()
  }

  return (
    <MarketingShell>
      <section className="ascent">
        <div className="ascent-art" aria-hidden="true">
          <Image src="/ascent-team.webp" width={1536} height={1024} alt="" unoptimized priority />
        </div>
        <div className="site-bound ascent-copy">
          <div className="site-eyebrow"><span />{home.category}</div>
          <h1>{home.title[0]}<br/><em>{home.title[1]}</em></h1>
          <p>{home.intro}</p>
          <div className="ascent-actions flex-wrap">
            <Link href={session ? '/dashboard' : '/register'} className="site-btn site-btn-blue">
              {session ? nav.dashboard : nav.start} <ArrowRight size={18} />
            </Link>
            <button type="button" className="site-btn site-btn-line" onClick={() => preview(0)}>
              <Play size={15} fill="currentColor" /> {home.viewDemo}
            </button>
          </div>
        </div>
        <div className="ascent-foot site-bound">
          <a href="#platform"><ArrowDown size={16}/>{nav.explore}</a>
        </div>
      </section>

      <section id="platform" className="module-strip site-bound" aria-label={nav.platform}>
        {features.map(({ title, detail }, index) => {
          const Icon = icons[index]
          return (
            <button key={title} onClick={() => preview(index)} aria-haspopup="dialog">
              <Icon className="module-icon" size={28} strokeWidth={1.65} />
              <strong>{title}<ArrowUpRight size={17} /></strong>
              <span>{detail}</span>
            </button>
          )
        })}
      </section>

      <section id="roles" className="role-showcase">
        <div className="site-bound">
          <div>
            <p className="site-eyebrow"><span />{nav.workspaces}</p>
            <h2>{home.rolesTitle[0]}<br/><em>{home.rolesTitle[1]}</em></h2>
            <div className="role-list">
              {roles.map(({ name }, index) => <button key={name} onClick={() => setRole(index)} aria-pressed={index === role}>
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
              <h3>{roles[role].title}</h3>
              <p>{roles[role].copy}</p>
              <Link className="site-btn" href={session ? '/dashboard' : '/register'}>{session ? nav.dashboard : nav.create}<ArrowUpRight size={17}/></Link>
            </div>
          </article>
        </div>
      </section>

      <dialog className="guide-modal" ref={dialog} aria-labelledby="demo-heading" onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
        <div className="guide-body">
          <div className="guide-head">
            <span className="site-eyebrow">{demo.title}</span>
            <button autoFocus onClick={() => dialog.current?.close()} aria-label={demo.close}><X size={21}/></button>
          </div>
          <div aria-live="polite">
            <h2 id="demo-heading">{current.title}</h2>
            <p>{current.copy}</p>
            <div className="guide-data">
              {feature === 3 ? <>
                <strong>{demo.question}</strong>
                <p><Sparkles size={18} />{demo.answer}</p>
              </> : <>
                <div className="guide-label">{demo.labels[feature]}</div>
                {sample.map((item, index) => (
                  <div key={demo.projects[index]} className="guide-row">
                    <span>{demo.projects[index]}</span>
                    <div><i style={{
                      background: feature === 2 && item.cost > item.budget ? 'var(--danger)' : 'var(--primary)',
                      marginLeft: (feature === 1 ? item.start : 0) + '%',
                      width: [item.progress, item.duration, Math.min(100, item.cost / item.budget * 100)][feature] + '%',
                    }}/></div>
                    {feature !== 1 && <b>{feature === 0 ? percent.format(item.progress / 100) : item.cost + ' / ' + item.budget}</b>}
                  </div>
                ))}
              </>}
            </div>
          </div>
          <div className="guide-steps">
            <button disabled={!feature} onClick={() => setFeature(feature - 1)} aria-label={demo.previous}><ArrowLeft size={18}/></button>
            <span>0{feature + 1} / 04</span>
            {feature < 3 ? <button className="site-btn site-btn-blue" onClick={() => setFeature(feature + 1)}>{demo.next} <ArrowRight size={16}/></button> :
              <Link className="site-btn site-btn-blue" href={session ? '/dashboard' : '/register'}>{nav.start} <ArrowUpRight size={16}/></Link>}
          </div>
        </div>
      </dialog>
    </MarketingShell>
  )
}
