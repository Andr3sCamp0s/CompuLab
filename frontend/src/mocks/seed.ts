import type { DemoState } from '../domain/state'

import { DEMO_NOW } from './clock'

import {
  campuses,
  laboratories,
  machines,
} from './laboratories'

import { assistants } from './assistants'

import {
  shifts,
  attendance,
  shiftOffers,
  historicalShifts,
  historicalAttendance,
} from './schedules'

import { reservations } from './reservations'

import {
  recruitmentCalls,
  applications,
  interviews,
} from './recruitment'

import {
  rates,
  surchargePolicies,
  monthlyClosures,
} from './payments'

export function createInitialState(): DemoState {
  return structuredClone({
    now: DEMO_NOW,

    campuses,
    laboratories,
    machines,
    machineIncidents: machines
      .filter(machine => machine.status === 'FUERA_DE_SERVICIO')
      .map(machine => ({
        id: `INITIAL-${machine.id}`,
        machineId: machine.id,
        reportedAt: null,
        observedAt: DEMO_NOW,
        reportedBy: null,
        repairedAt: null,
        repairedBy: null,
      })),
    notices: reservations
      .filter(reservation => reservation.status === 'CANCELADA')
      .map(reservation => ({
        id: `CANCEL-${reservation.id}`,
        recipientId: reservation.studentId,
        createdAt: null,
        readAt: null,
        kind: 'RESERVATION_CANCELLED' as const,
        subjectId: reservation.id,
        reason: reservation.cancellationReason,
      })),

    assistants,
    shifts: [...historicalShifts, ...shifts],
    attendance: [...historicalAttendance, ...attendance],
    shiftOffers,

    reservations,

    recruitmentCalls,
    applications,
    interviews,

    rates,
    surchargePolicies,
    monthlyClosures,
  })
}
