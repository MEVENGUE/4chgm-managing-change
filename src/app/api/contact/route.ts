import { NextResponse } from 'next/server'

export type ContactPayload = {
  name: string
  email: string
  inquiryType: string
  message: string
}

const INQUIRY_TYPES = ['Enterprise Demo', 'Support', 'Partnership', 'Recruitment', 'Technical Question']

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null)
    const { name, email, inquiryType, message } = body ?? {}
    if (typeof name !== 'string' || typeof email !== 'string' || typeof message !== 'string' ||
      !name.trim() || name.length > 120 || /[\r\n]/.test(name) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      !message.trim() || message.length > 5000) {
      return NextResponse.json({ ok: false, error: 'Invalid contact details' }, { status: 400 })
    }
    if (!INQUIRY_TYPES.includes(inquiryType)) {
      return NextResponse.json({ ok: false, error: 'Invalid inquiry type' }, { status: 400 })
    }

    const resendKey = process.env.VERCEL_ENV === 'preview' ? undefined : process.env.RESEND_API_KEY
    const to = process.env.CONTACT_TO_EMAIL ?? 'mevengueengofranck@gmail.com'

    if (!resendKey) return NextResponse.json({ ok: false }, { status: 503 })

    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(10000),
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM_EMAIL ?? '4CHGM <onboarding@resend.dev>',
        to: [to],
        reply_to: email,
        subject: `[4CHGM] ${inquiryType} — ${name}`,
        text: `From: ${name} <${email}>\nType: ${inquiryType}\n\n${message}`,
      }),
    })
    if (!sent.ok) return NextResponse.json({ ok: false }, { status: 502 })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ ok: false, error: 'Server error' }, { status: 500 })
  }
}
