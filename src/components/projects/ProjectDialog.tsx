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
      className={`w-full overflow-y-auto border border-[var(--border-medium)] bg-[var(--bg-base)] p-5 text-[var(--text-primary)] shadow-2xl backdrop:bg-[var(--bg-overlay)] backdrop:backdrop-blur-sm sm:p-6 ${
        drawer
          ? 'm-0 ml-auto h-[100dvh] max-h-none max-w-md'
          : 'm-auto max-h-[90dvh] max-w-[min(42rem,94vw)] rounded-3xl'
      }`}
    >
      {children}
    </dialog>
  )
}
