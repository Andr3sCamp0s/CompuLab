import { Boxes } from 'lucide-react'

export default function Logo() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
        <Boxes size={25} strokeWidth={1.8} aria-hidden="true" />
      </div>

      <div>
        <span className="block text-xl font-bold tracking-tight leading-tight">
          CompuLab<span className="text-accent">.</span>
        </span>

        <span className="block text-xs text-muted">
          Gestión de laboratorios
        </span>
      </div>
    </div>
  )
}
