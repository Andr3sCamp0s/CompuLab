import type { DemoState } from '../../domain/state'
import type { Role } from '../../domain/roles'

import type {
  Reservation,
  CancellationReason,
} from '../../domain/reservations'

import {
  RESERVATION_RULES,
} from '../../domain/reservations'

import {
  intervalsOverlap,
} from '../../utils/dates'

import {
  hasLaboratoryCoverage,
} from './reservationSelectors'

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

    state: {
      ...state,
      reservations: state.reservations.map(
        (item) =>
          item.id === reservation.id
            ? reservation
            : item
      ),
    },

    reservation,
  }
}

export function getCheckInDeadline(
  reservation: Reservation
): number {
  const start = new Date(
    reservation.startAt
  ).getTime()

  const end = new Date(
    reservation.endAt
  ).getTime()

  const tolerance =
    RESERVATION_RULES.NO_SHOW_TOLERANCE_MINUTES *
    60000

  return Math.min(
    start + tolerance,
    end
  )
}

// Cancel reservations affected by operational incidents.

function getCancellationReason(
  state: DemoState,
  reservation: Reservation
): CancellationReason | null {
  const machine = state.machines.find(
    (item) =>
      item.id === reservation.machineId
  )

  if (!machine) {
    return null
  }

  if (machine.status === 'FUERA_DE_SERVICIO') {
    return 'MAQUINA_FUERA_DE_SERVICIO'
  }

  const now = new Date(state.now).getTime()

  const reservationStart = new Date(
    reservation.startAt
  ).getTime()

  const reservationEnd = new Date(
    reservation.endAt
  ).getTime()

  if (reservationEnd <= now) {
    return null
  }

  const remainingStart = new Date(
    Math.max(now, reservationStart)
  ).toISOString()

  const uncoveredShift = state.shifts.some(
    (shift) =>
      shift.laboratoryId === machine.laboratoryId &&
      shift.status === 'NO_CUBIERTO' &&
      intervalsOverlap(
        shift.startAt,
        shift.endAt,
        remainingStart,
        reservation.endAt
      )
  )

  if (
    uncoveredShift &&
    !hasLaboratoryCoverage(
      state,
      machine.laboratoryId,
      remainingStart,
      reservation.endAt
    )
  ) {
    return 'TURNO_NO_CUBIERTO'
  }

  return null
}

// Process cancellations and reservations with no check-in.

export function processReservationEvents(
  state: DemoState
): DemoState {
  const now = new Date(state.now).getTime()

  let changed = false

  const reservations = state.reservations.map(
    (reservation): Reservation => {
      if (reservation.status !== 'ACTIVA') {
        return reservation
      }

      const reservationEnd = new Date(
        reservation.endAt
      ).getTime()

      const cancellationReason =
        reservationEnd > now
          ? getCancellationReason(
              state,
              reservation
            )
          : null

      if (cancellationReason) {
        changed = true

        return {
          ...reservation,
          status: 'CANCELADA',
          cancellationReason,
        }
      }

      if (
        now >= getCheckInDeadline(reservation)
      ) {
        changed = true

        return {
          ...reservation,
          status: 'LIBERADA',
        }
      }

      return reservation
    }
  )

  return changed
    ? {
        ...state,
        reservations,
      }
    : state
}

// Register the student's arrival.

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

  if (
    now >= getCheckInDeadline(reservation)
  ) {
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
    !hasLaboratoryCoverage(
      state,
      machine.laboratoryId,
      state.now,
      reservation.endAt
    )
  ) {
    return failure(
      'LABORATORY_WITHOUT_COVERAGE',
      'El laboratorio no cuenta con cobertura efectiva para el resto de la reserva.'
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

// Register the end of machine usage.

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

// Advance the demonstration clock and process
// pending reservation events.

export function advanceReservationClock(
  state: DemoState,
  minutes: number
): DemoState {
  if (
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    return state
  }

  const nextTime =
    new Date(state.now).getTime() +
    minutes * 60000

  if (
    !Number.isFinite(nextTime) ||
    Math.abs(nextTime) > 8640000000000000
  ) {
    return state
  }

  return processReservationEvents({
    ...state,
    now: new Date(nextTime).toISOString(),
  })
}
