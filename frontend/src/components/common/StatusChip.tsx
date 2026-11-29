import { Chip } from '@heroui/react'

type StatusTone =
  | 'default'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'

type StatusConfig = {
  label: string
  color: StatusTone
}

const statusConfig: Record<string, StatusConfig> = {
  ACTIVO: {
    label: 'Activo',
    color: 'success',
  },
  INACTIVO: {
    label: 'Inactivo',
    color: 'default',
  },
  DISPONIBLE: {
    label: 'Disponible',
    color: 'success',
  },
  FUERA_DE_SERVICIO: {
    label: 'Fuera de servicio',
    color: 'danger',
  },
  ASIGNADO: {
    label: 'Asignado',
    color: 'accent',
  },
  SIN_ASIGNAR: {
    label: 'Sin asignar',
    color: 'warning',
  },
  EN_CURSO: {
    label: 'En curso',
    color: 'success',
  },
  COMPLETADO: {
    label: 'Completado',
    color: 'default',
  },
  NO_CUBIERTO: {
    label: 'No cubierto',
    color: 'danger',
  },
  ACTIVA: {
    label: 'Activa',
    color: 'accent',
  },
  EN_USO: {
    label: 'En uso',
    color: 'accent',
  },
  COMPLETADA: {
    label: 'Completada',
    color: 'success',
  },
  LIBERADA: {
    label: 'Liberada',
    color: 'warning',
  },
  CANCELADA: {
    label: 'Cancelada',
    color: 'danger',
  },
  ABIERTA: {
    label: 'Abierta',
    color: 'success',
  },
  TOMADA: {
    label: 'Por aprobar',
    color: 'warning',
  },
  APROBADA: {
    label: 'Aprobada',
    color: 'success',
  },
  RECHAZADA: {
    label: 'Rechazada',
    color: 'danger',
  },
  VENCIDA: {
    label: 'Vencida',
    color: 'default',
  },
  RETIRADA: {
    label: 'Retirada',
    color: 'default',
  },
  PENDIENTE: {
    label: 'Pendiente',
    color: 'warning',
  },
  ENTREVISTA_PROGRAMADA: {
    label: 'Entrevista programada',
    color: 'accent',
  },
  ENTREVISTADA: {
    label: 'Entrevistada',
    color: 'accent',
  },
  ADMITIDA: {
    label: 'Admitida',
    color: 'success',
  },
  CERRADA: {
    label: 'Cerrada',
    color: 'default',
  },
}

type StatusChipProps = {
  status: string
}

export default function StatusChip({
  status,
}: StatusChipProps) {
  const config = statusConfig[status] ?? {
    label: status.replaceAll('_', ' '),
    color: 'default' as const,
  }

  return (
    <Chip color={config.color} variant="soft" size="sm">
      <Chip.Label>{config.label}</Chip.Label>
    </Chip>
  )
}
