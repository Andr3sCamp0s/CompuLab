export type ReservationStatus =
  | 'ACTIVA'
  | 'EN_USO'
  | 'COMPLETADA'
  | 'LIBERADA'
  | 'CANCELADA'

export type CancellationReason =
  | 'MAQUINA_FUERA_DE_SERVICIO'
  | 'TURNO_NO_CUBIERTO'

export type Reservation = {
  id: string
  studentId: string
  machineId: string
  startAt: string
  endAt: string
  createdAt: string
  status: ReservationStatus
  checkInAt: string | null
  checkOutAt: string | null
  cancellationReason: CancellationReason | null
}

export const RESERVATION_RULES = {
  MAX_DURATION_MINUTES: 120,
  MAX_WEEKLY_MINUTES: 360,
  MAX_ACTIVE_RESERVATIONS: 1,
  NO_SHOW_TOLERANCE_MINUTES: 15,
} as const
