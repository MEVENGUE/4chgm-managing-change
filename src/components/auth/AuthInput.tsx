'use client'

import { useId, useState } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import { publicCopy } from '@/i18n/public'
import { Eye, EyeOff } from 'lucide-react'

type Props = {
  label: string
  type?: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  error?: string
  autoComplete?: string
  required?: boolean
}

export default function AuthInput({ label, type = 'text', value, onChange, placeholder, error, autoComplete, required = true }: Props) {
  const id = useId()
  const { auth } = publicCopy[useTranslation().locale]
  const [show, setShow] = useState(false)
  const isPassword = type === 'password'

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-xs font-medium text-[var(--text-secondary)]">{label}</label>
      <div className="relative">
        <input
          id={id}
          required={required}
          style={isPassword ? { paddingRight: '3rem' } : undefined}
          aria-invalid={!!error}
          aria-describedby={error ? id + '-error' : undefined}
          type={isPassword && show ? 'text' : type}
          value={value}
          onInvalid={({ currentTarget: field }) => {
            if (field.validity.valueMissing) field.setCustomValidity(auth.required)
            else if (field.validity.typeMismatch) field.setCustomValidity(auth.invalidEmail)
          }}
          onChange={({ currentTarget: field }) => {
            field.setCustomValidity('')
            onChange(field.value)
          }}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--primary)]"
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow(!show)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] transition hover:text-[var(--text-secondary)]"
            aria-pressed={show}
            aria-label={auth.showPassword}
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
      {error && <p id={id + '-error'} role="alert" className="text-[11px] text-[var(--danger)]">{error}</p>}
    </div>
  )
}
