'use client'

import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, EyeOff } from 'lucide-react'
import type { WidgetId } from '@/lib/dashboardWidgets'
import { useDashboardLayout } from '@/providers/DashboardLayoutProvider'

type Props = {
  id: WidgetId
  className?: string
  children: React.ReactNode
}

export default function SortableWidget({ id, className = '', children }: Props) {
  const { editMode, toggleWidget } = useDashboardLayout()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !editMode })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.85 : 1,
    zIndex: isDragging ? 10 : undefined,
  }

  return (
    <div ref={setNodeRef} style={style} className={`pf-widget ${className}`}>
      {editMode && (
        <div className="pf-handle">
          <button type="button" className="cursor-grab touch-none active:cursor-grabbing" {...attributes} {...listeners} aria-label="Déplacer ce bloc">
            <GripVertical size={16} aria-hidden />
            Déplacer
          </button>
          <button type="button" aria-label="Masquer ce bloc" onClick={() => toggleWidget(id)}>
            <EyeOff size={16} aria-hidden />
            Masquer
          </button>
        </div>
      )}
      {children}
    </div>
  )
}
