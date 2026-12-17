'use client'

import { useTranslation } from '@/i18n/I18nProvider'
import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Loader2, CheckCircle, Send, Mail } from 'lucide-react'
import MarketingShell from '@/components/layout/MarketingShell'
import AuthInput from '@/components/auth/AuthInput'

const INQUIRY_TYPES = ['Enterprise Demo', 'Support', 'Partnership', 'Recruitment', 'Technical Question'] as const

export default function ContactPage() {
  const { locale } = useTranslation()
  const fr = locale === 'fr'
  const subjects = ['Démonstration', 'Assistance', 'Partenariat', 'Recrutement', 'Question technique']
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [inquiryType, setInquiryType] = useState<string>(INQUIRY_TYPES[0])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, inquiryType, message }),
      })
      const data = await res.json()
      if (res.status === 503) {
        setError(fr ? 'Envoi indisponible. Utilisez le lien de messagerie de cette page.' : 'The contact form is unavailable. Please use the email link on this page.')
        return
      }
      if (!data.ok) throw new Error(data.error ?? 'Failed')
      setSuccess(true)
    } catch {
      setError(fr ? 'Envoi impossible. Vérifiez vos coordonnées ou écrivez-nous directement.' : 'Unable to send message. Please try again or email directly.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <MarketingShell>
      <div className="site-bound contact-grid">
        <div>
          <div className="site-eyebrow"><span />Contact</div>
          <h1 className="site-title">{fr ? 'Parlons de' : 'Tell us about'}<br/><em>{fr ? 'votre projet.' : 'your project.'}</em></h1>
          <p className="max-w-md leading-relaxed text-[var(--text-secondary)]">
            {fr ? 'Une question sur 4CHGM, un besoin d’assistance ou une demande de démonstration ? Écrivez-nous directement ou utilisez le formulaire.' : 'Questions about 4CHGM, support or a demo? Email us directly or use the form.'}
          </p>
          <div className="mt-8 space-y-3 text-xs text-[var(--text-secondary)]">
            <a className="inline-flex items-center gap-2 text-sm text-[var(--primary)] hover:underline" href="mailto:mevengueengofranck@gmail.com"><Mail size={17} />mevengueengofranck@gmail.com</a>
          </div>
        </div>

        <div className="contact-form">
          <AnimatePresence mode="wait">
            {success ? (
              <motion.div key="ok" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center py-12 text-center">
                <CheckCircle className="h-12 w-12 text-[var(--success)]" />
                <p className="mt-4 text-lg font-semibold">{fr ? 'Message envoyé' : 'Message sent'}</p>
                <p className="mt-2 text-sm text-[var(--text-muted)]">{fr ? 'Merci pour votre message.' : 'Thank you for your message.'}</p>
              </motion.div>
            ) : (
              <motion.form key="form" onSubmit={handleSubmit} className="space-y-4">
                <AuthInput required label={fr ? 'Nom' : 'Name'} autoComplete="name" value={name} onChange={setName} />
                <AuthInput label={fr ? 'Adresse e-mail' : 'Email'} autoComplete="email" type="email" value={email} onChange={setEmail} />
                <div className="space-y-1.5">
                  <label htmlFor="subject" className="text-xs font-medium text-[var(--text-secondary)]">{fr ? 'Objet' : 'Inquiry type'}</label>
                  <select id="subject"
                    value={inquiryType}
                    onChange={(e) => setInquiryType(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                  >
                    {INQUIRY_TYPES.map((t, i) => <option key={t} value={t}>{fr ? subjects[i] : t}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="message" className="text-xs font-medium text-[var(--text-secondary)]">Message</label>
                  <textarea id="message" maxLength={5000} required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={5}
                    className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                    placeholder={fr ? 'Décrivez votre besoin…' : 'Tell us about your goals…'}
                  />
                </div>
                {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)] py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {fr ? 'Envoyer le message' : 'Send message'}
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MarketingShell>
  )
}
