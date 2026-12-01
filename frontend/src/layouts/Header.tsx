import { useDemo } from '../context/useDemo'
import { UserRound, ChevronDown, Menu } from 'lucide-react'
import type { Role, Profile } from '../domain/roles'

type HeaderProps = {
  title: string
  role: Role
  profiles: Record<Role, Profile>
  onRoleChange: (role: Role) => void
  assistantId: string
  onAssistantChange: (id: string) => void
  onMenuOpen: () => void
}

export default function Header({
  title,
  role,
  profiles,
  onRoleChange,
  assistantId,
  onAssistantChange,
  onMenuOpen,
}: HeaderProps) {
  const profile = profiles[role]
  const { state } = useDemo()

  return (
    <header className="flex min-h-20 flex-wrap items-center justify-between gap-4 border-b border-border bg-surface px-4 py-4 lg:px-8">

      {/* Page information */}
      
<div className="flex items-center gap-3">

        <button
            type="button"
            onClick={onMenuOpen}
            aria-label="Abrir menú de navegación"
            className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-border text-foreground hover:bg-background lg:hidden"
        >
            <Menu size={22} aria-hidden="true" />
        </button>

        <div>
            <p className="text-xs text-muted">
            CompuLab / Espacio de trabajo
            </p>

            <h2 className="mt-1 text-lg font-semibold tracking-tight">
            {title}
            </h2>
        </div>

        </div>


      {/* User controls */}
      <div className="flex flex-wrap items-center gap-4">

        {/* Role selector */}
        <div>
          <label
            htmlFor="role-selector"
            className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted"
          >
            Perfil
          </label>

          <div className="relative">
            <UserRound
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />

            <select
              id="role-selector"
              value={role}
              onChange={(event) =>
                onRoleChange(event.target.value as Role)
              }
              className="min-h-12 max-w-full appearance-none rounded-lg border border-border bg-surface py-2 pl-9 pr-9 text-sm font-medium text-foreground transition-colors hover:bg-background"
            >
              {Object.entries(profiles).map(([id, item]) => (
                <option key={id} value={id}>
                  {item.label}
                </option>
              ))}
            </select>

            <ChevronDown
              size={16}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
          </div>
        </div>

        {role === 'assistant' && (
          <label className="block text-xs font-medium text-muted">
            Asistente
            <select value={assistantId} onChange={event => onAssistantChange(event.target.value)}
              className="mt-1 block min-h-12 max-w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground">
              {state.assistants.map(item => <option key={item.id} value={item.userId}>{item.name}</option>)}
            </select>
          </label>
        )}

        {/* User profile */}
        <div className="hidden items-center gap-3 border-l border-border pl-4 sm:flex">

          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent/10 text-sm font-semibold text-accent">
            {profile.initials}
          </div>

          <div>
            <p className="text-sm font-semibold">
              {profile.name}
            </p>

            <p className="text-xs text-muted">
              {profile.shortLabel}
            </p>
          </div>

        </div>

      </div>

    </header>
  )
}
