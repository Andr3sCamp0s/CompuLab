import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

type AppModalProps = {
  title: string
  onClose: () => void
  children: ReactNode
  size?: 'sm' | 'lg' | 'xl'
}

const widths = { sm: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-5xl' }

export default function AppModal({ title, onClose, children, size = 'lg' }: AppModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    const previousFocus = document.activeElement
    dialog?.showModal()
    return () => {
      dialog?.close()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus()
      }
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      className={`app-modal fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] ${widths[size]} overflow-hidden rounded-2xl border border-border bg-surface p-0 text-foreground shadow-xl backdrop:bg-black/40`}
    >
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
          <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
          <button type="button" aria-label="Cerrar ventana" onClick={onClose} className="flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-muted hover:bg-background focus-visible:outline-2 focus-visible:outline-accent">
            <X size={20} />
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-5">{children}</div>
      </div>
    </dialog>
  )
}
