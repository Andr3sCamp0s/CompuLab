import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

import { createInitialState } from '../../mocks/seed'

import type { DemoState } from '../../domain/state'

import {
  reserveMachine,
} from './reservationService'

import {
  checkInReservation,
  checkOutReservation,
  getCheckInDeadline,
  processReservationEvents,
  advanceReservationClock,
} from './reservationLifecycleService'

import type {
  ReservationActionInput,
} from './reservationLifecycleService'

import {
  getActiveReservations,
  getWeeklyReservedMinutes,
  getMachineAvailability,
} from './reservationSelectors'

describe('CU2 - Ciclo de vida de las reservas', () => {
  let state: DemoState

  const reservationId = 'RES-TEST-001'

  beforeEach(() => {
    state = createInitialState()

    const result = reserveMachine(
      state,
      {
        actorId: 'USR-001',
        actorRole: 'student',

        reservationId,
        laboratoryId: 'LAB-001',
        machineId: 'LAB-001-PC-03',

        startAt: '2026-11-28T11:00:00-06:00',
        endAt: '2026-11-28T12:00:00-06:00',
      }
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    state = result.state
  })

  function createAction(
    overrides: Partial<ReservationActionInput> = {}
  ): ReservationActionInput {
    return {
      actorId: 'USR-001',
      actorRole: 'student',
      reservationId,
      ...overrides,
    }
  }

  function getReservation(
    currentState: DemoState = state
  ) {
    const reservation = currentState.reservations.find(
      (item) =>
        item.id === reservationId
    )

    if (!reservation) {
      throw new Error(
        'No se encontró la reserva de prueba.'
      )
    }

    return reservation
  }

  function startReservation() {
    state = advanceReservationClock(
      state,
      30
    )

    const result = checkInReservation(
      state,
      createAction()
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    state = result.state
  }

  // T01 - Initial state

  it('mantiene la reserva activa antes de su inicio', () => {
    expect(
      getReservation().status
    ).toBe('ACTIVA')

    expect(
      getReservation().checkInAt
    ).toBeNull()
  })

  // T02 - Check-in deadline

  it('calcula el plazo de llegada de quince minutos', () => {
    const deadline = getCheckInDeadline(
      getReservation()
    )

    expect(deadline).toBe(
      new Date(
        '2026-11-28T11:15:00-06:00'
      ).getTime()
    )
  })

  // T03 - Early check-in

  it('impide registrar llegada antes del inicio', () => {
    const originalState = structuredClone(state)

    const result = checkInReservation(
      state,
      createAction()
    )

    expect(result.ok).toBe(false)

    if (result.ok) {
      throw new Error(
        'La llegada debía rechazarse.'
      )
    }

    expect(result.error.code).toBe(
      'TOO_EARLY'
    )

    expect(state).toEqual(originalState)
  })

  // T04 - Successful check-in

  it('registra la llegada al iniciar el horario reservado', () => {
    state = advanceReservationClock(
      state,
      30
    )

    const result = checkInReservation(
      state,
      createAction()
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.reservation.status).toBe(
      'EN_USO'
    )

    expect(result.reservation.checkInAt).toBe(
      state.now
    )

    expect(result.reservation.checkOutAt).toBeNull()

    expect(
      getReservation(result.state).status
    ).toBe('EN_USO')
  })

  // T05 - Arrival before deadline

  it('permite registrar llegada catorce minutos después del inicio', () => {
    state = advanceReservationClock(
      state,
      44
    )

    const result = checkInReservation(
      state,
      createAction()
    )

    expect(result.ok).toBe(true)
  })

  // T06 - Arrival deadline exceeded

  it('rechaza la llegada cuando vence el plazo', () => {
    state.now = '2026-11-28T11:15:00-06:00'

    const result = checkInReservation(
      state,
      createAction()
    )

    expect(result.ok).toBe(false)

    if (result.ok) {
      throw new Error(
        'La llegada debía rechazarse.'
      )
    }

    expect(result.error.code).toBe(
      'CHECK_IN_EXPIRED'
    )
  })

  // T07 - No-show release

  it('libera automáticamente una reserva por ausencia', () => {
    const result = advanceReservationClock(
      state,
      45
    )

    expect(
      getReservation(result).status
    ).toBe('LIBERADA')

    expect(
      getReservation(result).checkInAt
    ).toBeNull()

    expect(
      getActiveReservations(
        result,
        'USR-001'
      )
    ).toHaveLength(0)
  })

  // T08 - No-show boundary

  it('no libera una reserva antes de completar el plazo', () => {
    const result = advanceReservationClock(
      state,
      44
    )

    expect(
      getReservation(result).status
    ).toBe('ACTIVA')
  })

  // T09 - Arrival prevents release

  it('no libera por ausencia una reserva que ya está en uso', () => {
    startReservation()

    state = advanceReservationClock(
      state,
      20
    )

    expect(
      getReservation().status
    ).toBe('EN_USO')
  })

  // T10 - Successful checkout

  it('finaliza correctamente el uso de una máquina', () => {
    startReservation()

    state = advanceReservationClock(
      state,
      30
    )

    const result = checkOutReservation(
      state,
      createAction()
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.reservation.status).toBe(
      'COMPLETADA'
    )

    expect(result.reservation.checkOutAt).toBe(
      state.now
    )

    expect(
      getActiveReservations(
        result.state,
        'USR-001'
      )
    ).toHaveLength(0)
  })

  // T11 - Checkout before check-in

  it('impide finalizar una reserva que todavía no está en uso', () => {
    const result = checkOutReservation(
      state,
      createAction()
    )

    expect(result.ok).toBe(false)

    if (result.ok) {
      throw new Error(
        'La salida debía rechazarse.'
      )
    }

    expect(result.error.code).toBe(
      'INVALID_STATUS'
    )
  })

  // T12 - Duplicate check-in

  it('impide registrar dos veces la llegada', () => {
    startReservation()

    const result = checkInReservation(
      state,
      createAction()
    )

    expect(result.ok).toBe(false)

    if (result.ok) {
      throw new Error(
        'La llegada duplicada debía rechazarse.'
      )
    }

    expect(result.error.code).toBe(
      'INVALID_STATUS'
    )
  })

  // T13 - Unauthorized check-in

  it('impide registrar la llegada de otro estudiante', () => {
    state = advanceReservationClock(
      state,
      30
    )

    const result = checkInReservation(
      state,
      createAction({
        actorId: 'USR-999',
      })
    )

    expect(result.ok).toBe(false)

    if (result.ok) {
      throw new Error(
        'La llegada debía rechazarse.'
      )
    }

    expect(result.error.code).toBe(
      'UNAUTHORIZED'
    )
  })

  // T14 - Unauthorized checkout

  it('impide finalizar una reserva de otro estudiante', () => {
    startReservation()

    const result = checkOutReservation(
      state,
      createAction({
        actorId: 'USR-999',
      })
    )

    expect(result.ok).toBe(false)

    if (result.ok) {
      throw new Error(
        'La salida debía rechazarse.'
      )
    }

    expect(result.error.code).toBe(
      'UNAUTHORIZED'
    )
  })

  // T15 - Role restriction

  it('impide registrar llegada a usuarios con otro rol', () => {
    const result = checkInReservation(
      state,
      createAction({
        actorId: 'USR-004',
        actorRole: 'support-coordinator',
      })
    )

    expect(result.ok).toBe(false)

    if (result.ok) {
      throw new Error(
        'La operación debía rechazarse.'
      )
    }

    expect(result.error.code).toBe(
      'UNAUTHORIZED'
    )
  })

  // T16 - Missing reservation

  it('rechaza operaciones sobre reservas inexistentes', () => {
    const result = checkInReservation(
      state,
      createAction({
        reservationId: 'RES-NOT-FOUND',
      })
    )

    expect(result.ok).toBe(false)

    if (result.ok) {
      throw new Error(
        'La operación debía rechazarse.'
      )
    }

    expect(result.error.code).toBe(
      'RESERVATION_NOT_FOUND'
    )
  })

  // T17 - Cancellation due to machine failure

  it('cancela una reserva pendiente cuando la máquina presenta una avería', () => {
    state.machines = state.machines.map(
      (machine) =>
        machine.id === 'LAB-001-PC-03'
          ? {
              ...machine,
              status: 'FUERA_DE_SERVICIO',
            }
          : machine
    )

    const result = processReservationEvents(
      state
    )

    expect(
      getReservation(result).status
    ).toBe('CANCELADA')

    expect(
      getReservation(result).cancellationReason
    ).toBe('MAQUINA_FUERA_DE_SERVICIO')

    expect(
      getActiveReservations(
        result,
        'USR-001'
      )
    ).toHaveLength(0)
  })

  // T18 - Cancellation due to uncovered shift

  it('cancela reservas afectadas por un turno no cubierto', () => {
    state.shifts = state.shifts.map(
      (shift) =>
        shift.id === 'SHIFT-008'
          ? {
              ...shift,
              status: 'NO_CUBIERTO',
            }
          : shift
    )

    const result = processReservationEvents(
      state
    )

    expect(
      getReservation(result).status
    ).toBe('CANCELADA')

    expect(
      getReservation(result).cancellationReason
    ).toBe('TURNO_NO_CUBIERTO')
  })

  // T19 - Check-in on broken machine

  it('impide registrar llegada cuando la máquina no está operativa', () => {
    state.now = '2026-11-28T11:00:00-06:00'

    state.machines = state.machines.map(
      (machine) =>
        machine.id === 'LAB-001-PC-03'
          ? {
              ...machine,
              status: 'FUERA_DE_SERVICIO',
            }
          : machine
    )

    const result = checkInReservation(
      state,
      createAction()
    )

    expect(result.ok).toBe(false)

    if (result.ok) {
      throw new Error(
        'La llegada debía rechazarse.'
      )
    }

    expect(result.error.code).toBe(
      'MACHINE_UNAVAILABLE'
    )
  })

  // T20 - Check-in without coverage

  it('impide registrar llegada si el laboratorio pierde cobertura', () => {
    state.now = '2026-11-28T11:00:00-06:00'

    state.shifts = state.shifts.map(
      (shift) =>
        shift.id === 'SHIFT-008'
          ? {
              ...shift,
              status: 'NO_CUBIERTO',
            }
          : shift
    )

    const result = checkInReservation(
      state,
      createAction()
    )

    expect(result.ok).toBe(false)

    if (result.ok) {
      throw new Error(
        'La llegada debía rechazarse.'
      )
    }

    expect(result.error.code).toBe(
      'LABORATORY_WITHOUT_COVERAGE'
    )
  })

  // T21 - Cancelled reservation quota

  it('recupera la cuota semanal cuando una reserva es cancelada', () => {
    state.machines = state.machines.map(
      (machine) =>
        machine.id === 'LAB-001-PC-03'
          ? {
              ...machine,
              status: 'FUERA_DE_SERVICIO',
            }
          : machine
    )

    const result = processReservationEvents(
      state
    )

    expect(
      getWeeklyReservedMinutes(
        result,
        'USR-001',
        state.now
      )
    ).toBe(240)
  })

  // T22 - Released reservation quota

  it('conserva la cuota consumida por una reserva liberada', () => {
    const result = advanceReservationClock(
      state,
      45
    )

    expect(
      getWeeklyReservedMinutes(
        result,
        'USR-001',
        result.now
      )
    ).toBe(300)
  })

  // T23 - Released machine availability

  it('permite utilizar el tiempo restante de una máquina liberada', () => {
    state = advanceReservationClock(
      state,
      45
    )

    const machine = state.machines.find(
      (item) =>
        item.id === 'LAB-001-PC-03'
    )

    if (!machine) {
      throw new Error(
        'No se encontró la máquina.'
      )
    }

    expect(
      getMachineAvailability(
        state,
        machine,
        '2026-11-28T11:15:00-06:00',
        '2026-11-28T12:00:00-06:00'
      )
    ).toBe('LIBRE')
  })

  // T24 - Invalid clock movement

  it('impide retroceder el reloj de demostración', () => {
    const result = advanceReservationClock(
      state,
      -30
    )

    expect(result).toBe(state)
  })

  // T25 - Clock advancement

  it('avanza correctamente el reloj simulado', () => {
    const result = advanceReservationClock(
      state,
      30
    )

    expect(
      new Date(result.now).getTime()
    ).toBe(
      new Date(
        '2026-11-28T11:00:00-06:00'
      ).getTime()
    )
  })

  // T26 - Event processing immutability

  it('procesa los eventos sin modificar el estado original', () => {
    const originalState = structuredClone(state)

    const result = advanceReservationClock(
      state,
      45
    )

    expect(state).toEqual(originalState)

    expect(result).not.toBe(state)

    expect(
      getReservation(result).status
    ).toBe('LIBERADA')

    expect(
      getReservation(state).status
    ).toBe('ACTIVA')
  })

  // T27 - Idempotency

  it('procesar nuevamente los eventos no duplica ni altera reservas finalizadas', () => {
    const first = advanceReservationClock(
      state,
      45
    )

    const second = processReservationEvents(
      first
    )

    expect(second).toEqual(first)

    expect(second.reservations).toHaveLength(
      first.reservations.length
    )
  })

  // T28 - Successful operation immutability

  it('registra una llegada sin modificar el estado anterior', () => {
    state = advanceReservationClock(
      state,
      30
    )

    const originalState = structuredClone(state)

    const result = checkInReservation(
      state,
      createAction()
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(state).toEqual(originalState)

    expect(result.state).not.toBe(state)

    expect(
      getReservation(result.state).status
    ).toBe('EN_USO')

    expect(
      getReservation(state).status
    ).toBe('ACTIVA')
  })
})
