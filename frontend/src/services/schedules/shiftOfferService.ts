import type { DemoState } from '../../domain/state'
import type { Role } from '../../domain/roles'

import type {
  Shift,
  ShiftOffer,
} from '../../domain/schedules'

import {
  getAssistantByUserId,
} from '../attendance/attendanceSelectors'

import {
  getAccessibleLaboratories,
} from './scheduleSelectors'

import { assignShift } from './assignmentService'

const OFFER_DEADLINE_MS =
  24 * 60 * 60 * 1000

export type OfferActor = {
  actorId: string
  actorRole: Role
}

export type CreateOfferInput = OfferActor & {
  offerId: string
  shiftId: string
}

export type OfferActionInput = OfferActor & {
  offerId: string
}

export type TakeOfferInput = OfferActionInput & {
  acceptedOutsideAvailability: boolean
}

export type OfferResult =
  | {
      ok: true
      state: DemoState
      offer: ShiftOffer
    }
  | {
      ok: false
      error: {
        code: string
        message: string
      }
    }

function failure(
  code: string,
  message: string
): OfferResult {
  return {
    ok: false,
    error: {
      code,
      message,
    },
  }
}

function success(
  state: DemoState,
  offer: ShiftOffer
): OfferResult {
  const exists = state.shiftOffers.some(
    (item) => item.id === offer.id
  )

  return {
    ok: true,
    offer,

    state: {
      ...state,

      shiftOffers: exists
        ? state.shiftOffers.map(
            (item) =>
              item.id === offer.id
                ? offer
                : item
          )
        : [
            ...state.shiftOffers,
            offer,
          ],
    },
  }
}

export function getOfferDeadline(
  shift: Shift
): number {
  return (
    new Date(shift.startAt).getTime() -
    OFFER_DEADLINE_MS
  )
}

export function isPendingOffer(
  offer: ShiftOffer
): boolean {
  return (
    offer.status === 'ABIERTA' ||
    offer.status === 'TOMADA'
  )
}

// Expire offers using the simulated clock.

export function processExpiredOffers(
  state: DemoState
): DemoState {
  const now = new Date(state.now).getTime()

  if (!Number.isFinite(now)) {
    return state
  }

  let changed = false

  const shiftOffers = state.shiftOffers.map(
    (offer): ShiftOffer => {
      if (!isPendingOffer(offer)) {
        return offer
      }

      const shift = state.shifts.find(
        (item) => item.id === offer.shiftId
      )

      const invalidShift =
        !shift ||
        shift.status !== 'ASIGNADO' ||
        shift.assistantId !==
          offer.offeredByAssistantId

      const deadlineReached =
        shift &&
        (
          offer.status === 'ABIERTA'
            ? now >= getOfferDeadline(shift)
            : now >= new Date(
                shift.startAt
              ).getTime()
        )

      if (invalidShift || deadlineReached) {
        changed = true

        return {
          ...offer,
          status: 'VENCIDA',
          decidedAt: state.now,
        }
      }

      return offer
    }
  )

  return changed
    ? {
        ...state,
        shiftOffers,
      }
    : state
}

// Publish a shift offer.

export function createShiftOffer(
  originalState: DemoState,
  input: CreateOfferInput
): OfferResult {
  const state = processExpiredOffers(
    originalState
  )

  if (input.actorRole !== 'assistant') {
    return failure(
      'UNAUTHORIZED',
      'Solo los asistentes pueden ofrecer turnos.'
    )
  }

  const assistant = getAssistantByUserId(
    state,
    input.actorId
  )

  if (!assistant || assistant.status !== 'ACTIVO') {
    return failure(
      'INVALID_ASSISTANT',
      'El asistente debe encontrarse activo.'
    )
  }

  const shift = state.shifts.find(
    (item) => item.id === input.shiftId
  )

  if (!shift) {
    return failure(
      'SHIFT_NOT_FOUND',
      'El turno seleccionado no existe.'
    )
  }

  if (shift.assistantId !== assistant.id) {
    return failure(
      'UNAUTHORIZED',
      'Solo podés ofrecer tus propios turnos.'
    )
  }

  if (shift.status !== 'ASIGNADO') {
    return failure(
      'INVALID_SHIFT_STATUS',
      'Solo se pueden ofrecer turnos asignados.'
    )
  }

  const now = new Date(state.now).getTime()

  const deadline = getOfferDeadline(shift)

  if (
    !Number.isFinite(now) ||
    !Number.isFinite(deadline)
  ) {
    return failure(
      'INVALID_CLOCK',
      'La fecha del turno o del sistema no es válida.'
    )
  }

  if (now >= deadline) {
    return failure(
      'OFFER_DEADLINE_REACHED',
      'Las ofertas deben publicarse con más de 24 horas de anticipación.'
    )
  }

  if (!input.offerId.trim()) {
    return failure(
      'INVALID_OFFER_ID',
      'El identificador de la oferta no es válido.'
    )
  }

  if (
    state.shiftOffers.some(
      (offer) => offer.id === input.offerId
    )
  ) {
    return failure(
      'DUPLICATE_OFFER_ID',
      'Ya existe una oferta con este identificador.'
    )
  }

  if (
    state.shiftOffers.some(
      (offer) =>
        offer.shiftId === shift.id &&
        isPendingOffer(offer)
    )
  ) {
    return failure(
      'PENDING_OFFER_EXISTS',
      'Este turno ya tiene una oferta pendiente.'
    )
  }

  return success(
    state,
    {
      id: input.offerId,
      shiftId: shift.id,

      offeredByAssistantId: assistant.id,
      takenByAssistantId: null,

      createdAt: state.now,

      status: 'ABIERTA',
    }
  )
}

// Build a temporary assignment for validation.
// No change is committed until approval succeeds.

function validateTransfer(
  state: DemoState,
  offer: ShiftOffer,
  assistantId: string,
  acceptedOutsideAvailability: boolean,
  actor: OfferActor
) {
  const shift = state.shifts.find(
    (item) => item.id === offer.shiftId
  )

  if (!shift) {
    return {
      ok: false as const,

      error: {
        code: 'SHIFT_NOT_FOUND',
        message: 'El turno asociado no existe.',
      },
    }
  }

  const temporaryState: DemoState = {
    ...state,

    shiftOffers: state.shiftOffers.map(
      (item): ShiftOffer =>
        item.id === offer.id
          ? {
              ...item,
              status: 'APROBADA',
            }
          : item
    ),
  }

  return assignShift(
    temporaryState,
    {
      actorId: actor.actorId,
      actorRole: actor.actorRole,

      shiftId: shift.id,
      laboratoryId: shift.laboratoryId,

      assistantId,

      startAt: shift.startAt,
      endAt: shift.endAt,

      acceptedOutsideAvailability,
    }
  )
}

// Take an available offer.

export function takeShiftOffer(
  originalState: DemoState,
  input: TakeOfferInput
): OfferResult {
  const state = processExpiredOffers(
    originalState
  )

  if (input.actorRole !== 'assistant') {
    return failure(
      'UNAUTHORIZED',
      'Solo los asistentes pueden tomar ofertas.'
    )
  }

  const assistant = getAssistantByUserId(
    state,
    input.actorId
  )

  if (!assistant || assistant.status !== 'ACTIVO') {
    return failure(
      'INVALID_ASSISTANT',
      'El asistente debe encontrarse activo.'
    )
  }

  const offer = state.shiftOffers.find(
    (item) => item.id === input.offerId
  )

  if (!offer) {
    return failure(
      'OFFER_NOT_FOUND',
      'La oferta seleccionada no existe.'
    )
  }

  if (offer.status !== 'ABIERTA') {
    return failure(
      'OFFER_NOT_OPEN',
      'La oferta ya no se encuentra disponible.'
    )
  }

  if (
    offer.offeredByAssistantId === assistant.id
  ) {
    return failure(
      'OWN_OFFER',
      'No podés tomar una oferta propia.'
    )
  }

  const shift = state.shifts.find(
    (item) => item.id === offer.shiftId
  )

  const laboratory = state.laboratories.find(
    (item) => item.id === shift?.laboratoryId
  )

  if (!shift || !laboratory) {
    return failure(
      'SHIFT_NOT_FOUND',
      'No se encontró el turno o laboratorio asociado.'
    )
  }

  // Reuse the assignment rules for a dry-run.
  // The coordinator identity here is only used
  // to validate the candidate assignment.

  const validation = validateTransfer(
    state,
    offer,
    assistant.id,
    input.acceptedOutsideAvailability,
    {
      actorId: laboratory.coordinatorId,
      actorRole: 'lab-coordinator',
    }
  )

  if (!validation.ok) {
    return failure(
      validation.error.code,
      validation.error.message
    )
  }

  // Do not commit the proposed assignment.

  return success(
    state,
    {
      ...offer,

      status: 'TOMADA',

      takenByAssistantId: assistant.id,

      acceptedOutsideAvailability:
        input.acceptedOutsideAvailability,

      takenAt: state.now,
    }
  )
}

// Withdraw an offer that nobody has taken.

export function withdrawShiftOffer(
  originalState: DemoState,
  input: OfferActionInput
): OfferResult {
  const state = processExpiredOffers(
    originalState
  )

  if (input.actorRole !== 'assistant') {
    return failure(
      'UNAUTHORIZED',
      'Solo el asistente propietario puede retirar la oferta.'
    )
  }

  const assistant = getAssistantByUserId(
    state,
    input.actorId
  )

  const offer = state.shiftOffers.find(
    (item) => item.id === input.offerId
  )

  if (!offer) {
    return failure(
      'OFFER_NOT_FOUND',
      'La oferta seleccionada no existe.'
    )
  }

  if (
    !assistant ||
    offer.offeredByAssistantId !== assistant.id
  ) {
    return failure(
      'UNAUTHORIZED',
      'No podés retirar ofertas de otros asistentes.'
    )
  }

  if (offer.status !== 'ABIERTA') {
    return failure(
      'OFFER_NOT_OPEN',
      'Solo se pueden retirar ofertas que nadie ha tomado.'
    )
  }

  return success(
    state,
    {
      ...offer,

      status: 'RETIRADA',

      decidedAt: state.now,
      decidedBy: input.actorId,
    }
  )
}

// Validate coordinator access to an offer.

function canDecideOffer(
  state: DemoState,
  input: OfferActionInput,
  offer: ShiftOffer
): boolean {
  if (
    input.actorRole !== 'lab-coordinator' &&
    input.actorRole !== 'support-coordinator'
  ) {
    return false
  }

  const shift = state.shifts.find(
    (item) => item.id === offer.shiftId
  )

  if (!shift) {
    return false
  }

  return getAccessibleLaboratories(
    state,
    input.actorRole,
    input.actorId
  ).some(
    (laboratory) =>
      laboratory.id === shift.laboratoryId
  )
}

// Approve and commit a shift transfer.

export function approveShiftOffer(
  originalState: DemoState,
  input: OfferActionInput
): OfferResult {
  const state = processExpiredOffers(
    originalState
  )

  const offer = state.shiftOffers.find(
    (item) => item.id === input.offerId
  )

  if (!offer) {
    return failure(
      'OFFER_NOT_FOUND',
      'La oferta seleccionada no existe.'
    )
  }

  if (!canDecideOffer(state, input, offer)) {
    return failure(
      'UNAUTHORIZED',
      'No tenés permisos para aprobar esta solicitud.'
    )
  }

  if (
    offer.status !== 'TOMADA' ||
    !offer.takenByAssistantId
  ) {
    return failure(
      'OFFER_NOT_TAKEN',
      'La oferta debe estar pendiente de aprobación.'
    )
  }

  const result = validateTransfer(
    state,
    offer,
    offer.takenByAssistantId,
    offer.acceptedOutsideAvailability === true,
    input
  )

  if (!result.ok) {
    return failure(
      result.error.code,
      result.error.message
    )
  }

  const approvedOffer: ShiftOffer = {
    ...offer,

    status: 'APROBADA',

    decidedAt: state.now,
    decidedBy: input.actorId,
  }

  return success(
    result.state,
    approvedOffer
  )
}

// Reject a pending transfer.

export function rejectShiftOffer(
  originalState: DemoState,
  input: OfferActionInput
): OfferResult {
  const state = processExpiredOffers(
    originalState
  )

  const offer = state.shiftOffers.find(
    (item) => item.id === input.offerId
  )

  if (!offer) {
    return failure(
      'OFFER_NOT_FOUND',
      'La oferta seleccionada no existe.'
    )
  }

  if (!canDecideOffer(state, input, offer)) {
    return failure(
      'UNAUTHORIZED',
      'No tenés permisos para rechazar esta solicitud.'
    )
  }

  if (offer.status !== 'TOMADA') {
    return failure(
      'OFFER_NOT_TAKEN',
      'La solicitud no está pendiente de aprobación.'
    )
  }

  return success(
    state,
    {
      ...offer,

      status: 'RECHAZADA',

      decidedAt: state.now,
      decidedBy: input.actorId,
    }
  )
}
