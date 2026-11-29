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

import type {
  ReserveMachineInput,
  ReservationErrorCode,
} from './reservationService'

import {
  getWeeklyReservedMinutes,
  getRemainingReservationMinutes,
  getActiveReservations,
  getLaboratoryMachinesAvailability,
  hasLaboratoryCoverage,
} from './reservationSelectors'

import {
  assignShift,
} from '../schedules/assignmentService'

describe('CU2 - Reserva de máquinas', () => {
  let state: DemoState

  beforeEach(() => {
    state = createInitialState()
  })

  function createInput(
    overrides: Partial<ReserveMachineInput> = {}
  ): ReserveMachineInput {
    return {
      actorId: 'USR-001',
      actorRole: 'student',

      reservationId: 'RES-TEST-001',
      laboratoryId: 'LAB-001',
      machineId: 'LAB-001-PC-03',

      startAt: '2026-11-28T11:00:00-06:00',
      endAt: '2026-11-28T12:00:00-06:00',

      ...overrides,
    }
  }

  function expectFailure(
    input: ReserveMachineInput,
    expectedCode: ReservationErrorCode
  ) {
    const originalState = structuredClone(state)

    const result = reserveMachine(state, input)

    expect(result.ok).toBe(false)

    if (result.ok) {
      throw new Error(
        'Se esperaba una reserva inválida.'
      )
    }

    expect(result.error.code).toBe(expectedCode)

    expect(state).toEqual(originalState)
  }

  // T01 - Successful reservation

  it('registra una reserva válida', () => {
    const input = createInput()

    const result = reserveMachine(state, input)

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.reservation).toMatchObject({
      id: input.reservationId,
      studentId: input.actorId,
      machineId: input.machineId,
      startAt: input.startAt,
      endAt: input.endAt,
      createdAt: state.now,
      status: 'ACTIVA',
      checkInAt: null,
      checkOutAt: null,
      cancellationReason: null,
    })

    expect(result.state.reservations).toHaveLength(
      state.reservations.length + 1
    )

    expect(result.state.reservations).toContainEqual(
      result.reservation
    )
  })

  // T02 - Role authorization

  it('rechaza reservas realizadas por usuarios sin permisos', () => {
    expectFailure(
      createInput({
        actorId: 'USR-004',
        actorRole: 'support-coordinator',
      }),
      'UNAUTHORIZED'
    )
  })

  // T03 - Invalid identifier

  it('rechaza identificadores de reserva vacíos', () => {
    expectFailure(
      createInput({
        reservationId: ' ',
      }),
      'INVALID_RESERVATION_ID'
    )
  })

  // T04 - Duplicate identifier

  it('rechaza identificadores de reserva duplicados', () => {
    expectFailure(
      createInput({
        reservationId: 'RES-001',
      }),
      'RESERVATION_ALREADY_EXISTS'
    )
  })

  // T05 - Missing laboratory

  it('rechaza reservas en laboratorios inexistentes', () => {
    expectFailure(
      createInput({
        laboratoryId: 'LAB-NOT-FOUND',
      }),
      'LABORATORY_NOT_FOUND'
    )
  })

  // T06 - Missing machine

  it('rechaza reservas de máquinas inexistentes', () => {
    expectFailure(
      createInput({
        machineId: 'PC-NOT-FOUND',
      }),
      'MACHINE_NOT_FOUND'
    )
  })

  // T07 - Machine and laboratory relationship

  it('rechaza máquinas que pertenecen a otro laboratorio', () => {
    expectFailure(
      createInput({
        machineId: 'LAB-002-PC-01',
      }),
      'MACHINE_NOT_ASSOCIATED'
    )
  })

  // T08 - Broken machine

  it('rechaza máquinas fuera de servicio', () => {
    expectFailure(
      createInput({
        machineId: 'LAB-001-PC-10',
      }),
      'MACHINE_UNAVAILABLE'
    )
  })

  // T09 - Invalid interval

  it('rechaza horarios cuya finalización precede al inicio', () => {
    expectFailure(
      createInput({
        startAt: '2026-11-28T12:00:00-06:00',
        endAt: '2026-11-28T11:00:00-06:00',
      }),
      'INVALID_SCHEDULE'
    )
  })

  // T10 - Zero duration

  it('rechaza reservas con duración igual a cero', () => {
    expectFailure(
      createInput({
        endAt: '2026-11-28T11:00:00-06:00',
      }),
      'INVALID_SCHEDULE'
    )
  })

  // T11 - Invalid date

  it('rechaza fechas inválidas', () => {
    expectFailure(
      createInput({
        startAt: 'invalid-date',
      }),
      'INVALID_SCHEDULE'
    )
  })

  // T12 - Cross-day reservation

  it('rechaza reservas que atraviesan dos días', () => {
    expectFailure(
      createInput({
        startAt: '2026-11-28T23:00:00-06:00',
        endAt: '2026-11-29T01:00:00-06:00',
      }),
      'INVALID_SCHEDULE'
    )
  })

  // T13 - Past reservation

  it('rechaza reservas en el pasado', () => {
    expectFailure(
      createInput({
        startAt: '2026-11-28T09:00:00-06:00',
        endAt: '2026-11-28T10:00:00-06:00',
      }),
      'PAST_RESERVATION'
    )
  })

  // T14 - Maximum duration

  it('rechaza reservas que superan las dos horas', () => {
    expectFailure(
      createInput({
        startAt: '2026-11-28T11:00:00-06:00',
        endAt: '2026-11-28T14:00:00-06:00',
      }),
      'MAX_DURATION_EXCEEDED'
    )
  })

  // T15 - Exact maximum duration

  it('permite una reserva de exactamente dos horas', () => {
    const result = reserveMachine(
      state,
      createInput({
        startAt: '2026-11-30T08:00:00-06:00',
        endAt: '2026-11-30T10:00:00-06:00',
        machineId: 'LAB-001-PC-01',
      })
    )

    expect(result.ok).toBe(true)
  })

  // T16 - Maximum active reservations

  it('rechaza una segunda reserva activa del mismo estudiante', () => {
    const first = reserveMachine(
      state,
      createInput()
    )

    if (!first.ok) {
      throw new Error(first.error.message)
    }

    state = first.state

    expectFailure(
      createInput({
        reservationId: 'RES-TEST-002',
        machineId: 'LAB-001-PC-05',
      }),
      'ACTIVE_RESERVATION_EXISTS'
    )
  })

  // T17 - Reservation in use

  it('considera una reserva en uso como una reserva activa', () => {
    state.reservations = state.reservations.map(
      (reservation) =>
        reservation.id === 'RES-003'
          ? {
              ...reservation,
              studentId: 'USR-001',
            }
          : reservation
    )

    expectFailure(
      createInput(),
      'ACTIVE_RESERVATION_EXISTS'
    )
  })

  // T18 - Initial weekly quota

  it('calcula correctamente la cuota semanal inicial', () => {
    const minutes = getWeeklyReservedMinutes(
      state,
      'USR-001',
      state.now
    )

    expect(minutes).toBe(240)

    expect(
      getRemainingReservationMinutes(
        state,
        'USR-001',
        state.now
      )
    ).toBe(120)
  })

  // T19 - Weekly quota after reservation

  it('actualiza la cuota semanal al realizar una reserva', () => {
    const result = reserveMachine(
      state,
      createInput()
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(
      getWeeklyReservedMinutes(
        result.state,
        'USR-001',
        state.now
      )
    ).toBe(300)

    expect(
      getRemainingReservationMinutes(
        result.state,
        'USR-001',
        state.now
      )
    ).toBe(60)
  })

  // T20 - Weekly quota exceeded

  it('rechaza reservas que superan la cuota semanal', () => {
    const first = reserveMachine(
      state,
      createInput()
    )

    if (!first.ok) {
      throw new Error(first.error.message)
    }

    state = {
      ...first.state,

      reservations: first.state.reservations.map(
        (reservation) =>
          reservation.id === first.reservation.id
            ? {
                ...reservation,
                status: 'COMPLETADA',
                checkInAt: reservation.startAt,
                checkOutAt: reservation.endAt,
              }
            : reservation
      ),
    }

    state.now = '2026-11-28T12:00:00-06:00'

    expectFailure(
      createInput({
        reservationId: 'RES-TEST-002',
        startAt: '2026-11-28T13:00:00-06:00',
        endAt: '2026-11-28T15:00:00-06:00',
      }),
      'WEEKLY_LIMIT_EXCEEDED'
    )
  })

  // T21 - Weekly quota reset

  it('calcula independientemente la cuota de otra semana', () => {
    expect(
      getWeeklyReservedMinutes(
        state,
        'USR-001',
        '2026-11-30T08:00:00-06:00'
      )
    ).toBe(0)

    expect(
      getRemainingReservationMinutes(
        state,
        'USR-001',
        '2026-11-30T08:00:00-06:00'
      )
    ).toBe(360)
  })

  // T22 - Missing coverage

  it('rechaza reservas cuando el laboratorio no tiene cobertura', () => {
    expectFailure(
      createInput({
        laboratoryId: 'LAB-002',
        machineId: 'LAB-002-PC-01',
        startAt: '2026-11-28T13:00:00-06:00',
        endAt: '2026-11-28T15:00:00-06:00',
      }),
      'LABORATORY_WITHOUT_COVERAGE'
    )
  })

  // T23 - Partial coverage

  it('rechaza reservas cubiertas solamente de forma parcial', () => {
    expectFailure(
      createInput({
        startAt: '2026-11-28T11:00:00-06:00',
        endAt: '2026-11-28T13:00:00-06:00',
      }),
      'LABORATORY_WITHOUT_COVERAGE'
    )
  })

  // T24 - Machine occupancy

  it('rechaza reservas sobre una máquina ocupada', () => {
    expectFailure(
      createInput({
        machineId: 'LAB-001-PC-04',
      }),
      'MACHINE_ALREADY_RESERVED'
    )
  })

  // T25 - Consecutive reservations

  it('permite reservar una máquina al finalizar otra reserva', () => {
    const result = reserveMachine(
      state,
      createInput({
        machineId: 'LAB-001-PC-02',
      })
    )

    expect(result.ok).toBe(true)
  })

  // T26 - Released reservation

  it('permite reservar una máquina liberada por ausencia', () => {
    const result = reserveMachine(
      state,
      createInput({
        machineId: 'LAB-001-PC-05',
      })
    )

    expect(result.ok).toBe(true)
  })

  // T27 - Cancelled reservations and quota

  it('excluye las reservas canceladas de la cuota semanal', () => {
    state.reservations = state.reservations.map(
      (reservation) =>
        reservation.id === 'RES-006'
          ? {
              ...reservation,
              studentId: 'USR-001',
            }
          : reservation
    )

    expect(
      getWeeklyReservedMinutes(
        state,
        'USR-001',
        state.now
      )
    ).toBe(240)
  })

  // T28 - Released reservations and quota

  it('contabiliza las reservas liberadas por ausencia en la cuota', () => {
    state.reservations = state.reservations.map(
      (reservation) =>
        reservation.id === 'RES-005'
          ? {
              ...reservation,
              studentId: 'USR-001',
            }
          : reservation
    )

    expect(
      getWeeklyReservedMinutes(
        state,
        'USR-001',
        state.now
      )
    ).toBe(300)
  })

  // T29 - Availability calculation

  it('calcula correctamente las máquinas libres y ocupadas', () => {
    const machines =
      getLaboratoryMachinesAvailability(
        state,
        'LAB-001',
        '2026-11-28T11:00:00-06:00',
        '2026-11-28T12:00:00-06:00'
      )

    expect(machines).toHaveLength(10)

    expect(
      machines.filter(
        (item) => item.availability === 'LIBRE'
      )
    ).toHaveLength(8)

    expect(
      machines.filter(
        (item) => item.availability === 'RESERVADA'
      )
    ).toHaveLength(1)

    expect(
      machines.filter(
        (item) =>
          item.availability === 'FUERA_DE_SERVICIO'
      )
    ).toHaveLength(1)
  })

  // T30 - Continuous coverage

  it('permite cobertura mediante turnos consecutivos', () => {
    state.shifts.push({
      id: 'SHIFT-COVERAGE-TEST',
      laboratoryId: 'LAB-001',
      assistantId: 'AST-002',
      startAt: '2026-11-28T12:00:00-06:00',
      endAt: '2026-11-28T14:00:00-06:00',
      status: 'ASIGNADO',
      acceptedOutsideAvailability: true,
    })

    expect(
      hasLaboratoryCoverage(
        state,
        'LAB-001',
        '2026-11-28T11:00:00-06:00',
        '2026-11-28T13:00:00-06:00'
      )
    ).toBe(true)
  })

  // T31 - Coverage gap

  it('rechaza cobertura con interrupciones entre turnos', () => {
    state.shifts.push({
      id: 'SHIFT-COVERAGE-TEST',
      laboratoryId: 'LAB-001',
      assistantId: 'AST-002',
      startAt: '2026-11-28T12:30:00-06:00',
      endAt: '2026-11-28T14:00:00-06:00',
      status: 'ASIGNADO',
      acceptedOutsideAvailability: true,
    })

    expect(
      hasLaboratoryCoverage(
        state,
        'LAB-001',
        '2026-11-28T11:00:00-06:00',
        '2026-11-28T13:00:00-06:00'
      )
    ).toBe(false)
  })

  // T32 - Effective attendance

  it('no considera cubierto un turno en curso sin entrada registrada', () => {
    state.attendance = state.attendance.filter(
      (record) =>
        record.shiftId !== 'SHIFT-008'
    )

    expect(
      hasLaboratoryCoverage(
        state,
        'LAB-001',
        '2026-11-28T11:00:00-06:00',
        '2026-11-28T12:00:00-06:00'
      )
    ).toBe(false)
  })

  // T33 - CU1 and CU2 integration

  it('permite reservar después de asignar un turno que no tenía cobertura', () => {
    const reservationInput = createInput({
      laboratoryId: 'LAB-002',
      machineId: 'LAB-002-PC-01',
      startAt: '2026-11-28T13:00:00-06:00',
      endAt: '2026-11-28T15:00:00-06:00',
    })

    expectFailure(
      reservationInput,
      'LABORATORY_WITHOUT_COVERAGE'
    )

    const assignment = assignShift(
      state,
      {
        actorId: 'USR-004',
        actorRole: 'support-coordinator',

        shiftId: 'SHIFT-009',
        laboratoryId: 'LAB-002',
        assistantId: 'AST-003',

        startAt: '2026-11-28T13:00:00-06:00',
        endAt: '2026-11-28T15:00:00-06:00',

        acceptedOutsideAvailability: true,
      }
    )

    expect(assignment.ok).toBe(true)

    if (!assignment.ok) {
      throw new Error(assignment.error.message)
    }

    const reservation = reserveMachine(
      assignment.state,
      reservationInput
    )

    expect(reservation.ok).toBe(true)

    if (!reservation.ok) {
      throw new Error(reservation.error.message)
    }

    expect(
      getWeeklyReservedMinutes(
        reservation.state,
        'USR-001',
        state.now
      )
    ).toBe(360)

    expect(
      getActiveReservations(
        reservation.state,
        'USR-001'
      )
    ).toHaveLength(1)
  })

  // T34 - State immutability

  it('crea un nuevo estado sin modificar el original', () => {
    const originalState = structuredClone(state)

    const result = reserveMachine(
      state,
      createInput()
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(state).toEqual(originalState)

    expect(result.state).not.toBe(state)

    expect(result.state.reservations).not.toBe(
      state.reservations
    )

    expect(result.state.shifts).toEqual(
      originalState.shifts
    )

    expect(result.state.machines).toEqual(
      originalState.machines
    )
  })
})
