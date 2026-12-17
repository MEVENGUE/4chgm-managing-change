'use client'

import { useEffect, useRef } from 'react'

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
