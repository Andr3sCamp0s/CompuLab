import {
  Monitor,
  MonitorX,
  CheckCircle2,
  Clock3,
  AlertTriangle,
} from 'lucide-react'

import { Card } from '@heroui/react'

import type { Machine } from '../../domain/laboratories'

import type {
  MachineAvailability,
} from '../../services/reservations/reservationSelectors'

type MachineGridItem = {
  machine: Machine
  availability: MachineAvailability
}

type MachineGridProps = {
  machines: MachineGridItem[]
  selectedMachineId: string
  onSelect: (machineId: string) => void
}

const availabilityConfig = {
  LIBRE: {
    label: 'Libre',
    styles:
      'border-success/30 bg-success/5 text-success hover:border-success',
    icon: Monitor,
  },

  RESERVADA: {
    label: 'Reservada',
    styles:
      'border-border bg-background text-muted',
    icon: Clock3,
  },

  FUERA_DE_SERVICIO: {
    label: 'Fuera de servicio',
    styles:
      'border-danger/30 bg-danger/5 text-danger',
    icon: MonitorX,
  },

  SIN_COBERTURA: {
    label: 'Sin cobertura',
    styles:
      'border-warning/30 bg-warning/5 text-warning',
    icon: AlertTriangle,
  },

  HORARIO_INVALIDO: {
    label: 'Horario inválido',
    styles:
      'border-border bg-background text-muted',
    icon: Monitor,
  },
}

export default function MachineGrid({
  machines,
  selectedMachineId,
  onSelect,
}: MachineGridProps) {
  const availableCount = machines.filter(
    (item) => item.availability === 'LIBRE'
  ).length

  return (
    <Card className="border border-border bg-surface shadow-none">

      <Card.Content className="gap-5 p-5">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div>
            <h2 className="font-semibold text-foreground">
              2. Seleccioná una máquina
            </h2>

            <p className="mt-1 text-sm text-muted">
              Elegí un equipo disponible durante el horario seleccionado.
            </p>
          </div>

          <span className="rounded-lg bg-background px-3 py-2 text-xs font-medium text-muted">
            {availableCount} libres de {machines.length}
          </span>

        </div>

        {machines.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-10 text-muted">

            <Monitor size={32} aria-hidden="true" />

            <p className="text-sm">
              No hay máquinas para mostrar.
            </p>

          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">

            {machines.map(({ machine, availability }) => {
              const config =
                availabilityConfig[availability]

              const isAvailable =
                availability === 'LIBRE'

              const isSelected =
                isAvailable &&
                selectedMachineId === machine.id

              const MachineIcon = isSelected
                ? CheckCircle2
                : config.icon

              return (
                <button
                  key={machine.id}
                  type="button"
                  disabled={!isAvailable}
                  aria-pressed={isSelected}
                  aria-label={`${machine.identifier}: ${config.label}`}
                  onClick={() => onSelect(machine.id)}
                  className={`relative flex min-h-32 flex-col items-center justify-center gap-3 rounded-xl border p-3 transition-colors ${
                    isSelected
                      ? 'border-accent bg-accent/10 text-accent ring-1 ring-accent'
                      : config.styles
                  } ${
                    !isAvailable
                      ? 'cursor-not-allowed'
                      : 'cursor-pointer'
                  }`}
                >

                  <MachineIcon
                    size={30}
                    aria-hidden="true"
                  />

                  <div className="text-center">

                    <p className="text-sm font-semibold text-foreground">
                      {machine.identifier}
                    </p>

                    <p className="mt-1 text-xs leading-relaxed">
                      {isSelected
                        ? 'Seleccionada'
                        : config.label}
                    </p>

                  </div>

                </button>
              )
            })}

          </div>
        )}

        <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-4 text-xs text-muted">

          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-success" />
            Libre
          </div>

          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-muted" />
            Reservada
          </div>

          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-danger" />
            Fuera de servicio
          </div>

          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-warning" />
            Sin cobertura
          </div>

          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-accent" />
            Seleccionada
          </div>

        </div>

      </Card.Content>

    </Card>
  )
}
