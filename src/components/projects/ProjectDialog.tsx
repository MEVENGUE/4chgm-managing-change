'use client'

import { useEffect, useRef } from 'react'

// Fieldsets have a browser-managed inner box. Let a normal grid item own
// scrolling, and keep the fieldset solely for disabling form controls together.
export function DialogSection({ label, busy, footer, children }: {
  label: string
  busy?: boolean
  footer?: boolean
  children: React.ReactNode
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={footer ? 'ip-dialog-foot chgm-scroll' : 'ip-dialog-body chgm-scroll'}
    >
      {busy === undefined ? children : (
        <fieldset disabled={busy} className={footer ? 'min-w-0 space-y-3' : 'min-w-0 space-y-4'}>
          {children}
        </fieldset>
      )}
    </div>
  )
}

export default function ProjectDialog({ label, busy, onClose, drawer, children }: {
  label: string
  busy: boolean
  onClose: () => void
  drawer?: boolean
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={label}
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
      className={drawer ? 'ip-dialog ip-drawer' : 'ip-dialog ip-form'}
    >
      {children}
    </dialog>
  )
}
