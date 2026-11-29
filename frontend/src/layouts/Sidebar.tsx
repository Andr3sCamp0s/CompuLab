import { X, type LucideIcon } from 'lucide-react'
import Logo from '../components/branding/Logo'

export type NavigationItem = {
  id: string
  label: string
  icon: LucideIcon
}

type SidebarProps = {
  items: NavigationItem[]
  activeItem: string
  onNavigate: (id: string) => void
  onClose?: () => void
}

export default function Sidebar({
  items,
  activeItem,
  onNavigate,
  onClose,
}: SidebarProps) {
  return (
    <aside className="flex h-full w-full shrink-0 flex-col border-r border-border bg-surface">

      { /* Identidad visual */}
        <div className="flex items-center justify-between gap-2 px-5 py-7">
        <Logo />

        {onClose && (
            <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú de navegación"
            className="flex size-12 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-background"
            >
            <X size={22} aria-hidden="true" />
            </button>
        )}
        </div>


      {/* Navegación */}
      <nav
        aria-label="Navegación principal"
        className="flex-1 overflow-y-auto px-4 py-4"
      >
        <p className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted">
          Espacio de trabajo
        </p>

        <ul className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon
            const isActive = activeItem === item.id

            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`
                    flex min-h-12 w-full items-center gap-3
                    rounded-lg px-3 py-2 text-left text-sm
                    transition-colors
                    ${
                      isActive
                        ? 'bg-accent/10 font-semibold text-accent'
                        : 'font-medium text-muted hover:bg-background hover:text-foreground'
                    }
                  `}
                >
                  <Icon
                    size={19}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />

                  <span>{item.label}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Información del prototipo */}
      <div className="border-t border-border p-5">
        <div className="flex items-center gap-2">
          <span
            className="size-2 rounded-full bg-success"
            aria-hidden="true"
          />

          <span className="text-xs font-medium">
            Modo demostración
          </span>
        </div>

        <p className="mt-1 text-xs text-muted">
          Proyecto académico · CompuLab
        </p>
      </div>

    </aside>
  )
}
