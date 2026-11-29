import type { DemoState } from '../../domain/state'
import type { Role } from '../../domain/roles'
import type { Reservation } from '../../domain/reservations'

import {
  RESERVATION_RULES,
} from '../../domain/reservations'

import {
  durationInMinutes,
  getLocalDateKey,
} from '../../utils/dates'

import {
  getActiveReservations,
  getWeeklyReservedMinutes,
  hasLaboratoryCoverage,
  findConflictingReservation,
} from './reservationSelectors'

export type ReserveMachineInput = {
  actorId: string
  actorRole: Role

  reservationId: string
  laboratoryId: string
  machineId: string

  startAt: string
  endAt: string
}

export type ReservationErrorCode =
  | 'UNAUTHORIZED'
  | 'LABORATORY_NOT_FOUND'
  | 'MACHINE_NOT_FOUND'
  | 'MACHINE_NOT_ASSOCIATED'
  | 'MACHINE_UNAVAILABLE'
  | 'INVALID_SCHEDULE'
  | 'PAST_RESERVATION'
  | 'MAX_DURATION_EXCEEDED'
  | 'ACTIVE_RESERVATION_EXISTS'
  | 'WEEKLY_LIMIT_EXCEEDED'
  | 'LABORATORY_WITHOUT_COVERAGE'
  | 'MACHINE_ALREADY_RESERVED'
  | 'RESERVATION_ALREADY_EXISTS'
  | 'INVALID_RESERVATION_ID'

export type ReservationError = {
  code: ReservationErrorCode
  message: string
}

export type ReservationResult =
  | {
      ok: true
      state: DemoState
      reservation: Reservation
    }
  | {
      ok: false
      error: ReservationError
    }

function failure(
  code: ReservationErrorCode,
  message: string
): ReservationResult {
  return {
    ok: false,
    error: {
      code,
      message,
    },
  }
}

export function reserveMachine(
  state: DemoState,
  input: ReserveMachineInput
): ReservationResult {
  // 1. Validate actor role.

  if (input.actorRole !== 'student') {
    return failure(
      'UNAUTHORIZED',
      'Solo los estudiantes pueden reservar máquinas.'
    )
  }

  // 2. Validate reservation identifier.

  if (!input.reservationId.trim()) {
    return failure(
      'INVALID_RESERVATION_ID',
      'El identificador de la reserva no es válido.'
    )
  }

  const existingReservation = state.reservations.some(
    (reservation) =>
      reservation.id === input.reservationId
  )

  if (existingReservation) {
    return failure(
      'RESERVATION_ALREADY_EXISTS',
      'Ya existe una reserva con este identificador.'
    )
  }

  // 3. Validate laboratory.

  const laboratory = state.laboratories.find(
    (item) =>
      item.id === input.laboratoryId
  )

  if (!laboratory) {
    return failure(
      'LABORATORY_NOT_FOUND',
      'El laboratorio seleccionado no existe.'
    )
  }

  // 4. Validate machine.

  const machine = state.machines.find(
    (item) =>
      item.id === input.machineId
  )

  if (!machine) {
    return failure(
      'MACHINE_NOT_FOUND',
      'La máquina seleccionada no existe.'
    )
  }

  if (
    machine.laboratoryId !== laboratory.id
  ) {
    return failure(
      'MACHINE_NOT_ASSOCIATED',
      'La máquina no pertenece al laboratorio seleccionado.'
    )
  }

  if (
    machine.status === 'FUERA_DE_SERVICIO'
  ) {
    return failure(
      'MACHINE_UNAVAILABLE',
      'La máquina seleccionada se encuentra fuera de servicio.'
    )
  }

  // 5. Validate the requested interval.

  const start = new Date(
    input.startAt
  ).getTime()

  const end = new Date(
    input.endAt
  ).getTime()

  const now = new Date(
    state.now
  ).getTime()

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start
  ) {
    return failure(
      'INVALID_SCHEDULE',
      'La hora de finalización debe ser posterior al inicio.'
    )
  }

  if (
    getLocalDateKey(input.startAt) !==
    getLocalDateKey(input.endAt)
  ) {
    return failure(
      'INVALID_SCHEDULE',
      'La reserva debe realizarse dentro de un mismo día.'
    )
  }

  if (start < now) {
    return failure(
      'PAST_RESERVATION',
      'No se pueden realizar reservas en el pasado.'
    )
  }

  // 6. Validate maximum reservation duration.

  const requestedMinutes = durationInMinutes(
    input.startAt,
    input.endAt
  )

  if (
    requestedMinutes >
    RESERVATION_RULES.MAX_DURATION_MINUTES
  ) {
    return failure(
      'MAX_DURATION_EXCEEDED',
      'Una reserva no puede superar las 2 horas.'
    )
  }

  // 7. Validate active reservations.

  const activeReservations = getActiveReservations(
    state,
    input.actorId
  )

  if (
    activeReservations.length >=
    RESERVATION_RULES.MAX_ACTIVE_RESERVATIONS
  ) {
    return failure(
      'ACTIVE_RESERVATION_EXISTS',
      'Ya tenés una reserva activa. Debés finalizarla o cancelarla antes de realizar otra.'
    )
  }

  // 8. Validate weekly reservation quota.

  const weeklyReservedMinutes =
    getWeeklyReservedMinutes(
      state,
      input.actorId,
      input.startAt
    )

  const projectedMinutes =
    weeklyReservedMinutes +
    requestedMinutes

  if (
    projectedMinutes >
    RESERVATION_RULES.MAX_WEEKLY_MINUTES
  ) {
    const remainingMinutes = Math.max(
      0,
      RESERVATION_RULES.MAX_WEEKLY_MINUTES -
        weeklyReservedMinutes
    )

    return failure(
      'WEEKLY_LIMIT_EXCEEDED',
      `La reserva supera el tope semanal de 6 horas. Tenés ${remainingMinutes} minutos disponibles.`
    )
  }

  // 9. Validate continuous laboratory coverage.

  const hasCoverage = hasLaboratoryCoverage(
    state,
    laboratory.id,
    input.startAt,
    input.endAt
  )

  if (!hasCoverage) {
    return failure(
      'LABORATORY_WITHOUT_COVERAGE',
      'El laboratorio no cuenta con cobertura de asistentes durante todo el horario seleccionado.'
    )
  }

  // 10. Validate machine occupancy.

  const conflictingReservation =
    findConflictingReservation(
      state,
      machine.id,
      input.startAt,
      input.endAt
    )

  if (conflictingReservation) {
    return failure(
      'MACHINE_ALREADY_RESERVED',
      'La máquina ya se encuentra reservada durante este horario.'
    )
  }

  // 11. Create the reservation.

  const reservation: Reservation = {
    id: input.reservationId,

    studentId: input.actorId,
    machineId: machine.id,

    startAt: input.startAt,
    endAt: input.endAt,

    createdAt: state.now,

    status: 'ACTIVA',

    checkInAt: null,
    checkOutAt: null,

    cancellationReason: null,
  }

  // 12. Return the updated state.

  return {
    ok: true,

    state: {
      ...state,
      reservations: [
        ...state.reservations,
        reservation,
      ],
    },

    reservation,
  }
}
