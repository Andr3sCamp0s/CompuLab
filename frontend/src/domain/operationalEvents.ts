import type { CancellationReason } from './reservations'

export type MachineIncident = {
  id: string
  machineId: string
  reportedAt: string | null
  observedAt: string
  reportedBy: string | null
  repairedAt: string | null
  repairedBy: string | null
}

export type OperationalNotice = {
  id: string
  recipientId: string
  createdAt: string | null
  readAt: string | null
  kind: 'RESERVATION_CANCELLED' | 'SHIFT_UNCOVERED'
  subjectId: string
  reason: CancellationReason | null
}
