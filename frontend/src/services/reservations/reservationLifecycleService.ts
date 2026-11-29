import type { DemoState } from '../../domain/state'
import type { Role } from '../../domain/roles'
import type { Reservation } from '../../domain/reservations'

import {
  hasLaboratoryCoverage,
} from './reservationSelectors'

import {
  getCheckInDeadline,
  advanceDemoClock,
} from '../clock/demoClockService'

export {
  getCheckInDeadline,
  processReservationEvents,
} from '../clock/demoClockService'

export type ReservationActionInput = {
  actorId: string
  actorRole: Role
  reservationId: string
}

export type LifecycleErrorCode =
  | 'UNAUTHORIZED'
  | 'RESERVATION_NOT_FOUND'
  | 'INVALID_STATUS'
  | 'TOO_EARLY'
  | 'CHECK_IN_EXPIRED'
  | 'MACHINE_UNAVAILABLE'
  | 'LABORATORY_WITHOUT_COVERAGE'
  | 'INVALID_CLOCK'

export type LifecycleResult =
  | {
      ok: true
      state: DemoState
      reservation: Reservation
    }
  | {
      ok: false
      error: {
        code: LifecycleErrorCode
        message: string
      }
    }

function failure(
  code: LifecycleErrorCode,
  message: string
): LifecycleResult {
  return {
    ok: false,
    error: {
      code,
      message,
    },
  }
}

function updateReservation(
  state: DemoState,
  reservation: Reservation
): LifecycleResult {
  return {
    ok: true,

    reservation,

    state: {
      ...state,
      reservations: state.reservations.map(
        (item) =>
          item.id === reservation.id
            ? reservation
            : item
      ),
    },
  }
}

function hasEffectiveCoverage(
  state: DemoState,
  laboratoryId: string
): boolean {
  const now = new Date(state.now).getTime()

  return state.shifts.some(
    (shift) => {
      if (
        shift.laboratoryId !== laboratoryId ||
        shift.status !== 'EN_CURSO' ||
        shift.assistantId === null ||
        new Date(shift.startAt).getTime() > now ||
        new Date(shift.endAt).getTime() <= now
      ) {
        return false
      }

      const assistant = state.assistants.find(
        (item) =>
          item.id === shift.assistantId
      )

      if (assistant?.status !== 'ACTIVO') {
        return false
      }

      return state.attendance.some(
        (record) =>
          record.shiftId === shift.id &&
          record.assistantId === shift.assistantId &&
          record.checkOut === null &&
          new Date(record.checkIn).getTime() <= now
      )
    }
  )
}

export function checkInReservation(
  state: DemoState,
  input: ReservationActionInput
): LifecycleResult {
  if (input.actorRole !== 'student') {
    return failure(
      'UNAUTHORIZED',
      'Solo los estudiantes pueden registrar su llegada.'
    )
  }

  const reservation = state.reservations.find(
    (item) =>
      item.id === input.reservationId
  )

  if (!reservation) {
    return failure(
      'RESERVATION_NOT_FOUND',
      'La reserva seleccionada no existe.'
    )
  }

  if (reservation.studentId !== input.actorId) {
    return failure(
      'UNAUTHORIZED',
      'No podés administrar reservas de otros estudiantes.'
    )
  }

  if (reservation.status !== 'ACTIVA') {
    return failure(
      'INVALID_STATUS',
      'Esta reserva no permite registrar una llegada.'
    )
  }

  const now = new Date(state.now).getTime()

  const start = new Date(
    reservation.startAt
  ).getTime()

  if (!Number.isFinite(now)) {
    return failure(
      'INVALID_CLOCK',
      'La fecha del sistema no es válida.'
    )
  }

  if (now < start) {
    return failure(
      'TOO_EARLY',
      'Todavía no comienza el horario de tu reserva.'
    )
  }

  if (now >= getCheckInDeadline(reservation)) {
    return failure(
      'CHECK_IN_EXPIRED',
      'El plazo para registrar tu llegada finalizó.'
    )
  }

  const machine = state.machines.find(
    (item) =>
      item.id === reservation.machineId
  )

  if (
    !machine ||
    machine.status !== 'DISPONIBLE'
  ) {
    return failure(
      'MACHINE_UNAVAILABLE',
      'La máquina ya no se encuentra operativa.'
    )
  }

  if (
    !hasEffectiveCoverage(
      state,
      machine.laboratoryId
    ) ||
    !hasLaboratoryCoverage(
      state,
      machine.laboratoryId,
      state.now,
      reservation.endAt
    )
  ) {
    return failure(
      'LABORATORY_WITHOUT_COVERAGE',
      'El laboratorio no cuenta con cobertura efectiva para la reserva.'
    )
  }

  return updateReservation(
    state,
    {
      ...reservation,
      status: 'EN_USO',
      checkInAt: state.now,
    }
  )
}

export function checkOutReservation(
  state: DemoState,
  input: ReservationActionInput
): LifecycleResult {
  if (input.actorRole !== 'student') {
    return failure(
      'UNAUTHORIZED',
      'Solo los estudiantes pueden finalizar sus reservas.'
    )
  }

  const reservation = state.reservations.find(
    (item) =>
      item.id === input.reservationId
  )

  if (!reservation) {
    return failure(
      'RESERVATION_NOT_FOUND',
      'La reserva seleccionada no existe.'
    )
  }

  if (reservation.studentId !== input.actorId) {
    return failure(
      'UNAUTHORIZED',
      'No podés administrar reservas de otros estudiantes.'
    )
  }

  if (
    reservation.status !== 'EN_USO' ||
    reservation.checkInAt === null
  ) {
    return failure(
      'INVALID_STATUS',
      'La reserva debe estar en uso para poder finalizarla.'
    )
  }

  const now = new Date(state.now).getTime()

  const checkIn = new Date(
    reservation.checkInAt
  ).getTime()

  if (
    !Number.isFinite(now) ||
    !Number.isFinite(checkIn) ||
    now < checkIn
  ) {
    return failure(
      'INVALID_CLOCK',
      'La hora de salida no puede preceder a la entrada.'
    )
  }

  return updateReservation(
    state,
    {
      ...reservation,
      status: 'COMPLETADA',
      checkOutAt: state.now,
    }
  )
}

// Compatibility with existing pages and tests.

export function advanceReservationClock(
  state: DemoState,
  minutes: number
): DemoState {
  return advanceDemoClock(
    state,
    minutes
  )
}
