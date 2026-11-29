import type { DemoState } from '../../domain/state'
import type { Role } from '../../domain/roles'
import type { Shift } from '../../domain/schedules'

import {
  durationInMinutes,
  getLocalDateKey,
} from '../../utils/dates'

import {
  getAssignedMinutes,
  isWithinAvailability,
  findConflictingShift,
} from './scheduleSelectors'

export type AssignShiftInput = {
  actorId: string
  actorRole: Role

  shiftId: string
  laboratoryId: string
  assistantId: string

  startAt: string
  endAt: string

  acceptedOutsideAvailability: boolean
}

export type AssignmentErrorCode =
  | 'UNAUTHORIZED'
  | 'LABORATORY_NOT_FOUND'
  | 'ASSISTANT_NOT_FOUND'
  | 'ASSISTANT_INACTIVE'
  | 'ASSISTANT_NOT_ASSOCIATED'
  | 'INVALID_SCHEDULE'
  | 'PAST_SHIFT'
  | 'SHIFT_NOT_EDITABLE'
  | 'SHIFT_OVERLAP'
  | 'WEEKLY_LIMIT_EXCEEDED'
  | 'OUTSIDE_AVAILABILITY'

export type AssignmentError = {
  code: AssignmentErrorCode
  message: string
}

export type AssignmentResult =
  | {
      ok: true
      state: DemoState
      shift: Shift
    }
  | {
      ok: false
      error: AssignmentError
    }

function failure(
  code: AssignmentErrorCode,
  message: string
): AssignmentResult {
  return {
    ok: false,
    error: {
      code,
      message,
    },
  }
}

export function assignShift(
  state: DemoState,
  input: AssignShiftInput
): AssignmentResult {
  // 1. Validate actor role

  if (
    input.actorRole !== 'lab-coordinator' &&
    input.actorRole !== 'support-coordinator'
  ) {
    return failure(
      'UNAUTHORIZED',
      'No tenés permisos para asignar turnos.'
    )
  }

  // 2. Validate laboratory

  const laboratory = state.laboratories.find(
    (item) => item.id === input.laboratoryId
  )

  if (!laboratory) {
    return failure(
      'LABORATORY_NOT_FOUND',
      'El laboratorio seleccionado no existe.'
    )
  }

  // 3. Validate laboratory access

  if (
    input.actorRole === 'lab-coordinator' &&
    laboratory.coordinatorId !== input.actorId
  ) {
    return failure(
      'UNAUTHORIZED',
      'Solo podés administrar tu laboratorio.'
    )
  }

  // 4. Validate assistant

  const assistant = state.assistants.find(
    (item) => item.id === input.assistantId
  )

  if (!assistant) {
    return failure(
      'ASSISTANT_NOT_FOUND',
      'El asistente seleccionado no existe.'
    )
  }

  if (assistant.status !== 'ACTIVO') {
    return failure(
      'ASSISTANT_INACTIVE',
      'No se pueden asignar turnos a asistentes inactivos.'
    )
  }

  if (
    !assistant.laboratoryIds.includes(
      laboratory.id
    )
  ) {
    return failure(
      'ASSISTANT_NOT_ASSOCIATED',
      'El asistente no está asociado a este laboratorio.'
    )
  }

  // 5. Validate schedule

  const start = new Date(
    input.startAt
  ).getTime()

  const end = new Date(
    input.endAt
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
      'El prototipo requiere que el turno pertenezca a un mismo día.'
    )
  }

  if (
    start < new Date(state.now).getTime()
  ) {
    return failure(
      'PAST_SHIFT',
      'No se pueden asignar turnos en el pasado.'
    )
  }

  // 6. Validate existing shift

  const existingShift = state.shifts.find(
    (shift) => shift.id === input.shiftId
  )

  if (existingShift) {
    if (
      existingShift.laboratoryId !==
      input.laboratoryId
    ) {
      return failure(
        'SHIFT_NOT_EDITABLE',
        'No se puede trasladar un turno existente a otro laboratorio.'
      )
    }

    if (
      new Date(existingShift.startAt).getTime() !== start ||
      new Date(existingShift.endAt).getTime() !== end
    ) {
      return failure(
        'SHIFT_NOT_EDITABLE',
        'Una reasignación no puede modificar el horario original.'
      )
    }

    if (
      existingShift.status !== 'SIN_ASIGNAR' &&
      existingShift.status !== 'ASIGNADO'
    ) {
      return failure(
        'SHIFT_NOT_EDITABLE',
        'Este turno ya no puede modificarse.'
      )
    }

    const hasPendingOffer = state.shiftOffers.some(
      (offer) =>
        offer.shiftId === existingShift.id &&
        (
          offer.status === 'ABIERTA' ||
          offer.status === 'TOMADA'
        )
    )

    if (hasPendingOffer) {
      return failure(
        'SHIFT_NOT_EDITABLE',
        'El turno tiene una oferta de cambio pendiente.'
      )
    }
  }

  // 7. Validate overlapping shifts

  const conflictingShift = findConflictingShift(
    state,
    assistant.id,
    input.startAt,
    input.endAt,
    input.shiftId
  )

  if (conflictingShift) {
    const conflictingLab = state.laboratories.find(
      (item) =>
        item.id === conflictingShift.laboratoryId
    )

    return failure(
      'SHIFT_OVERLAP',
      `El asistente tiene otro turno en ${conflictingLab?.name ?? 'otro laboratorio'} durante este horario.`
    )
  }

  // 8. Validate weekly limit

  const assignedMinutes = getAssignedMinutes(
    state,
    assistant.id,
    input.startAt,
    input.shiftId
  )

  const requestedMinutes = durationInMinutes(
    input.startAt,
    input.endAt
  )

  const limit = assistant.weeklyHourLimit * 60

  if (
    assignedMinutes + requestedMinutes > limit
  ) {
    return failure(
      'WEEKLY_LIMIT_EXCEEDED',
      `La asignación supera el tope semanal de ${assistant.weeklyHourLimit} horas.`
    )
  }

  // 9. Validate declared availability

  const withinAvailability = isWithinAvailability(
    assistant,
    input.startAt,
    input.endAt
  )

  if (
    !withinAvailability &&
    !input.acceptedOutsideAvailability
  ) {
    return failure(
      'OUTSIDE_AVAILABILITY',
      'El turno está fuera de la disponibilidad declarada y requiere la aceptación explícita del asistente.'
    )
  }

  // 10. Create or update shift

  const shift: Shift = {
    id: input.shiftId,
    laboratoryId: laboratory.id,
    assistantId: assistant.id,
    startAt: input.startAt,
    endAt: input.endAt,
    status: 'ASIGNADO',
    acceptedOutsideAvailability:
      !withinAvailability &&
      input.acceptedOutsideAvailability,
  }

  const shifts = existingShift
    ? state.shifts.map((item) =>
        item.id === shift.id
          ? shift
          : item
      )
    : [...state.shifts, shift]

  return {
    ok: true,
    state: {
      ...state,
      shifts,
    },
    shift,
  }
}