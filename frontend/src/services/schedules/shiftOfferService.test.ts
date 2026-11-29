import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

import type { DemoState } from '../../domain/state'

import { createInitialState } from '../../mocks/seed'

import {
  createShiftOffer,
  takeShiftOffer,
  withdrawShiftOffer,
  approveShiftOffer,
  rejectShiftOffer,
  processExpiredOffers,
} from './shiftOfferService'

import {
  advanceDemoClock,
} from '../clock/demoClockService'

describe('Ofertas y cambios de turno', () => {
  let state: DemoState

  beforeEach(() => {
    state = createInitialState()
  })

  const ana = {
    actorId: 'USR-002',
    actorRole: 'assistant' as const,
  }

  const luis = {
    actorId: 'USR-008',
    actorRole: 'assistant' as const,
  }

  const coordinator = {
    actorId: 'USR-003',
    actorRole: 'lab-coordinator' as const,
  }

  const support = {
    actorId: 'USR-004',
    actorRole: 'support-coordinator' as const,
  }

  function takeAnaOffer() {
    const result = takeShiftOffer(
      state,
      {
        ...luis,
        offerId: 'OFFER-001',
        acceptedOutsideAvailability: true,
      }
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    state = result.state
  }

  // T01

  it('permite publicar una oferta sobre un turno propio', () => {
    state.shiftOffers = []

    const result = createShiftOffer(
      state,
      {
        ...ana,
        offerId: 'OFFER-TEST-001',
        shiftId: 'SHIFT-011',
      }
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.offer).toMatchObject({
      shiftId: 'SHIFT-011',
      offeredByAssistantId: 'AST-001',
      takenByAssistantId: null,
      status: 'ABIERTA',
    })
  })

  // T02

  it('impide ofrecer turnos de otros asistentes', () => {
    const result = createShiftOffer(
      state,
      {
        ...luis,
        offerId: 'OFFER-TEST-001',
        shiftId: 'SHIFT-011',
      }
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'UNAUTHORIZED'
      )
    }
  })

  // T03

  it('impide publicar dos ofertas pendientes para un mismo turno', () => {
    const result = createShiftOffer(
      state,
      {
        ...ana,
        offerId: 'OFFER-TEST-001',
        shiftId: 'SHIFT-011',
      }
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'PENDING_OFFER_EXISTS'
      )
    }
  })

  // T04

  it('impide ofrecer un turno con menos de 24 horas de anticipación', () => {
    state.shiftOffers = []

    state.now =
      '2026-11-29T09:00:00-06:00'

    const result = createShiftOffer(
      state,
      {
        ...ana,
        offerId: 'OFFER-TEST-001',
        shiftId: 'SHIFT-011',
      }
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'OFFER_DEADLINE_REACHED'
      )
    }
  })

  // T05

  it('permite tomar una oferta sin reasignar todavía el turno', () => {
    takeAnaOffer()

    expect(
      state.shiftOffers.find(
        (offer) =>
          offer.id === 'OFFER-001'
      )
    ).toMatchObject({
      status: 'TOMADA',
      takenByAssistantId: 'AST-002',
      acceptedOutsideAvailability: true,
    })

    expect(
      state.shifts.find(
        (shift) =>
          shift.id === 'SHIFT-011'
      )?.assistantId
    ).toBe('AST-001')
  })

  // T06

  it('impide tomar una oferta propia', () => {
    const result = takeShiftOffer(
      state,
      {
        ...ana,
        offerId: 'OFFER-001',
        acceptedOutsideAvailability: true,
      }
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'OWN_OFFER'
      )
    }
  })

  // T07

  it('exige aceptación explícita fuera de disponibilidad', () => {
    const result = takeShiftOffer(
      state,
      {
        ...luis,
        offerId: 'OFFER-001',
        acceptedOutsideAvailability: false,
      }
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'OUTSIDE_AVAILABILITY'
      )
    }
  })

  // T08

  it('impide tomar una oferta de un laboratorio no asociado', () => {
    const result = takeShiftOffer(
      state,
      {
        actorId: 'USR-009',
        actorRole: 'assistant',
        offerId: 'OFFER-001',
        acceptedOutsideAvailability: true,
      }
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'ASSISTANT_NOT_ASSOCIATED'
      )
    }
  })

  // T09

  it('solo permite que un asistente tome una oferta', () => {
    takeAnaOffer()

    const result = takeShiftOffer(
      state,
      {
        actorId: 'USR-011',
        actorRole: 'assistant',
        offerId: 'OFFER-001',
        acceptedOutsideAvailability: true,
      }
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'OFFER_NOT_OPEN'
      )
    }
  })

  // T10

  it('permite retirar una oferta que nadie ha tomado', () => {
    const result = withdrawShiftOffer(
      state,
      {
        ...ana,
        offerId: 'OFFER-001',
      }
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.offer.status).toBe(
      'RETIRADA'
    )
  })

  // T11

  it('impide retirar una oferta que ya fue tomada', () => {
    takeAnaOffer()

    const result = withdrawShiftOffer(
      state,
      {
        ...ana,
        offerId: 'OFFER-001',
      }
    )

    expect(result.ok).toBe(false)
  })

  // T12

  it('aprueba y reasigna el turno al asistente interesado', () => {
    takeAnaOffer()

    const result = approveShiftOffer(
      state,
      {
        ...coordinator,
        offerId: 'OFFER-001',
      }
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.offer).toMatchObject({
      status: 'APROBADA',
      decidedBy: 'USR-003',
    })

    expect(
      result.state.shifts.find(
        (shift) =>
          shift.id === 'SHIFT-011'
      )
    ).toMatchObject({
      assistantId: 'AST-002',
      status: 'ASIGNADO',
      acceptedOutsideAvailability: true,
    })
  })

  // T13

  it('impide aprobar cambios de laboratorios no autorizados', () => {
    takeAnaOffer()

    const result = approveShiftOffer(
      state,
      {
        actorId: 'USR-005',
        actorRole: 'lab-coordinator',
        offerId: 'OFFER-001',
      }
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'UNAUTHORIZED'
      )
    }
  })

  // T14

  it('permite rechazar una solicitud sin cambiar el turno original', () => {
    takeAnaOffer()

    const result = rejectShiftOffer(
      state,
      {
        ...coordinator,
        offerId: 'OFFER-001',
      }
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.offer.status).toBe(
      'RECHAZADA'
    )

    expect(
      result.state.shifts.find(
        (shift) =>
          shift.id === 'SHIFT-011'
      )?.assistantId
    ).toBe('AST-001')
  })

  // T15

  it('revalida el límite semanal al aprobar el cambio', () => {
    takeAnaOffer()

    state.assistants = state.assistants.map(
      (assistant) =>
        assistant.id === 'AST-002'
          ? {
              ...assistant,
              weeklyHourLimit: 4,
            }
          : assistant
    )

    const original = structuredClone(state)

    const result = approveShiftOffer(
      state,
      {
        ...support,
        offerId: 'OFFER-001',
      }
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'WEEKLY_LIMIT_EXCEEDED'
      )
    }

    expect(state).toEqual(original)

    expect(
      state.shiftOffers.find(
        (offer) =>
          offer.id === 'OFFER-001'
      )?.status
    ).toBe('TOMADA')
  })

  // T16

  it('revalida los traslapes al aprobar el cambio', () => {
    takeAnaOffer()

    state.shifts.push({
      id: 'SHIFT-OVERLAP-TEST',
      laboratoryId: 'LAB-003',
      assistantId: 'AST-002',
      startAt: '2026-11-30T09:00:00-06:00',
      endAt: '2026-11-30T10:00:00-06:00',
      status: 'ASIGNADO',
      acceptedOutsideAvailability: true,
    })

    const result = approveShiftOffer(
      state,
      {
        ...support,
        offerId: 'OFFER-001',
      }
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'SHIFT_OVERLAP'
      )
    }

    expect(
      state.shifts.find(
        (shift) =>
          shift.id === 'SHIFT-011'
      )?.assistantId
    ).toBe('AST-001')
  })

  // T17

  it('vence las ofertas abiertas exactamente 24 horas antes del turno', () => {
    state.now =
      '2026-11-29T08:00:00-06:00'

    const result = processExpiredOffers(
      state
    )

    expect(
      result.shiftOffers.find(
        (offer) =>
          offer.id === 'OFFER-001'
      )?.status
    ).toBe('VENCIDA')
  })

  // T18

  it('procesa automáticamente los vencimientos al avanzar el reloj', () => {
    const result = advanceDemoClock(
      state,
      24 * 60
    )

    expect(
      result.shiftOffers.find(
        (offer) =>
          offer.id === 'OFFER-001'
      )?.status
    ).toBe('VENCIDA')
  })

  // T19

  it('no vence a las 24 horas una oferta que ya fue tomada', () => {
    takeAnaOffer()

    state.now =
      '2026-11-29T08:00:00-06:00'

    const result = processExpiredOffers(
      state
    )

    expect(
      result.shiftOffers.find(
        (offer) =>
          offer.id === 'OFFER-001'
      )?.status
    ).toBe('TOMADA')
  })

  // T20

  it('vence solicitudes no aprobadas cuando comienza el turno', () => {
    takeAnaOffer()

    state.now =
      '2026-11-30T08:00:00-06:00'

    const result = processExpiredOffers(
      state
    )

    expect(
      result.shiftOffers.find(
        (offer) =>
          offer.id === 'OFFER-001'
      )?.status
    ).toBe('VENCIDA')

    expect(
      result.shifts.find(
        (shift) =>
          shift.id === 'SHIFT-011'
      )?.assistantId
    ).toBe('AST-001')
  })

  // T21

  it('aprueba un cambio sin modificar el estado original', () => {
    takeAnaOffer()

    const original = structuredClone(state)

    const result = approveShiftOffer(
      state,
      {
        ...support,
        offerId: 'OFFER-001',
      }
    )

    expect(result.ok).toBe(true)

    expect(state).toEqual(original)
  })
})
