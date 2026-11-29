import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

import { createInitialState } from '../../mocks/seed'

import type { DemoState } from '../../domain/state'

import { assignShift } from './assignmentService'

import type {
  AssignShiftInput,
  AssignmentErrorCode,
} from './assignmentService'

import {
  getAssignedMinutes,
} from './scheduleSelectors'

describe('CU1 - Asignación de turnos', () => {
  let state: DemoState

  beforeEach(() => {
    state = createInitialState()
  })

  function createInput(
    overrides: Partial<AssignShiftInput> = {}
  ): AssignShiftInput {
    return {
      actorId: 'USR-004',
      actorRole: 'support-coordinator',

      shiftId: 'SHIFT-TEST-001',
      laboratoryId: 'LAB-002',
      assistantId: 'AST-003',

      startAt: '2026-11-30T12:00:00-06:00',
      endAt: '2026-11-30T14:00:00-06:00',

      acceptedOutsideAvailability: false,

      ...overrides,
    }
  }

  function expectFailure(
    input: AssignShiftInput,
    expectedCode: AssignmentErrorCode
  ) {
    const originalState = structuredClone(state)

    const result = assignShift(state, input)

    expect(result.ok).toBe(false)

    if (result.ok) {
      throw new Error(
        'Se esperaba una asignación inválida.'
      )
    }

    expect(result.error.code).toBe(expectedCode)

    expect(state).toEqual(originalState)
  }

  // T01

  it('crea un turno cuando cumple todas las reglas', () => {
    const input = createInput()

    const result = assignShift(state, input)

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.shift).toMatchObject({
      id: input.shiftId,
      laboratoryId: input.laboratoryId,
      assistantId: input.assistantId,
      startAt: input.startAt,
      endAt: input.endAt,
      status: 'ASIGNADO',
      acceptedOutsideAvailability: false,
    })

    expect(result.state.shifts).toHaveLength(
      state.shifts.length + 1
    )

    expect(result.state.shifts).toContainEqual(
      result.shift
    )
  })

  // T02

  it('asigna un turno existente sin duplicarlo', () => {
    const input = createInput({
      shiftId: 'SHIFT-009',
      startAt: '2026-11-28T13:00:00-06:00',
      endAt: '2026-11-28T15:00:00-06:00',
      acceptedOutsideAvailability: true,
    })

    const result = assignShift(state, input)

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.state.shifts).toHaveLength(
      state.shifts.length
    )

    const matchingShifts = result.state.shifts.filter(
      (shift) => shift.id === 'SHIFT-009'
    )

    expect(matchingShifts).toHaveLength(1)

    expect(matchingShifts[0]).toMatchObject({
      assistantId: 'AST-003',
      status: 'ASIGNADO',
      acceptedOutsideAvailability: true,
    })
  })

  // T03

  it('rechaza asistentes inactivos', () => {
    expectFailure(
      createInput({
        assistantId: 'AST-006',
        acceptedOutsideAvailability: true,
      }),
      'ASSISTANT_INACTIVE'
    )
  })

  // T04

  it('rechaza traslapes entre diferentes campus', () => {
    expectFailure(
      createInput({
        shiftId: 'SHIFT-013',
        laboratoryId: 'LAB-003',
        assistantId: 'AST-002',
        startAt: '2026-11-30T14:00:00-06:00',
        endAt: '2026-11-30T16:00:00-06:00',
      }),
      'SHIFT_OVERLAP'
    )
  })

  // T05

  it('rechaza una asignación que supera el tope semanal', () => {
    expectFailure(
      createInput({
        shiftId: 'SHIFT-009',
        assistantId: 'AST-001',
        startAt: '2026-11-28T13:00:00-06:00',
        endAt: '2026-11-28T15:00:00-06:00',
        acceptedOutsideAvailability: true,
      }),
      'WEEKLY_LIMIT_EXCEEDED'
    )
  })

  // T06

  it('permite alcanzar exactamente el tope semanal', () => {
    const input = createInput({
      laboratoryId: 'LAB-001',
      assistantId: 'AST-002',
      startAt: '2026-11-28T13:00:00-06:00',
      endAt: '2026-11-28T15:00:00-06:00',
      acceptedOutsideAvailability: true,
    })

    const result = assignShift(state, input)

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    const assignedMinutes = getAssignedMinutes(
      result.state,
      'AST-002',
      input.startAt
    )

    expect(assignedMinutes).toBe(600)
  })

  // T07

  it('rechaza horarios fuera de disponibilidad sin aceptación', () => {
    expectFailure(
      createInput({
        shiftId: 'SHIFT-009',
        startAt: '2026-11-28T13:00:00-06:00',
        endAt: '2026-11-28T15:00:00-06:00',
      }),
      'OUTSIDE_AVAILABILITY'
    )
  })

  // T08

  it('permite horarios excepcionales con aceptación explícita', () => {
    const result = assignShift(
      state,
      createInput({
        shiftId: 'SHIFT-009',
        startAt: '2026-11-28T13:00:00-06:00',
        endAt: '2026-11-28T15:00:00-06:00',
        acceptedOutsideAvailability: true,
      })
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(
      result.shift.acceptedOutsideAvailability
    ).toBe(true)

    expect(result.shift.status).toBe('ASIGNADO')
  })

  // T09

  it('impide que un coordinador administre otro laboratorio', () => {
    expectFailure(
      createInput({
        actorId: 'USR-003',
        actorRole: 'lab-coordinator',
        laboratoryId: 'LAB-002',
      }),
      'UNAUTHORIZED'
    )
  })

  // T10

  it('rechaza operaciones de usuarios sin permisos', () => {
    expectFailure(
      createInput({
        actorId: 'USR-001',
        actorRole: 'student',
      }),
      'UNAUTHORIZED'
    )
  })

  // T11

  it('rechaza un horario cuya finalización precede al inicio', () => {
    expectFailure(
      createInput({
        startAt: '2026-11-30T14:00:00-06:00',
        endAt: '2026-11-30T12:00:00-06:00',
      }),
      'INVALID_SCHEDULE'
    )
  })

  // T12

  it('rechaza asignaciones en el pasado', () => {
    expectFailure(
      createInput({
        startAt: '2026-11-25T16:00:00-06:00',
        endAt: '2026-11-25T18:00:00-06:00',
      }),
      'PAST_SHIFT'
    )
  })

  // T13

  it('permite turnos consecutivos sin traslape', () => {
    const result = assignShift(
      state,
      createInput({
        assistantId: 'AST-003',
        startAt: '2026-12-02T16:00:00-06:00',
        endAt: '2026-12-02T18:00:00-06:00',
      })
    )

    expect(result.ok).toBe(true)
  })

  // T14

  it('impide modificar un turno completado en el pasado', () => {
    expectFailure(
      createInput({
        shiftId: 'SHIFT-002',
        assistantId: 'AST-003',
        startAt: '2026-11-25T08:00:00-06:00',
        endAt: '2026-11-25T12:00:00-06:00',
      }),
      'PAST_SHIFT'
    )
  })

  // T15

  it('impide reasignar turnos con ofertas pendientes', () => {
    expectFailure(
      createInput({
        shiftId: 'SHIFT-011',
        laboratoryId: 'LAB-001',
        assistantId: 'AST-001',
        startAt: '2026-11-30T08:00:00-06:00',
        endAt: '2026-11-30T12:00:00-06:00',
      }),
      'SHIFT_NOT_EDITABLE'
    )
  })

  // T16

  it('conserva intacto el estado ante una operación inválida', () => {
    const originalState = structuredClone(state)

    const result = assignShift(
      state,
      createInput({
        assistantId: 'AST-NOT-FOUND',
      })
    )

    expect(result.ok).toBe(false)

    expect(state).toEqual(originalState)
  })

  // T17

  it('retorna un nuevo estado sin modificar el original', () => {
    const originalState = structuredClone(state)

    const result = assignShift(
      state,
      createInput()
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(state).toEqual(originalState)

    expect(result.state).not.toBe(state)

    expect(result.state.shifts).not.toBe(
      state.shifts
    )

    expect(result.state.shifts).toHaveLength(
      state.shifts.length + 1
    )

    expect(result.state.reservations).toEqual(
      originalState.reservations
    )

    expect(result.state.assistants).toEqual(
      originalState.assistants
    )
  })

  // T18

  it('impide cambiar el horario durante una reasignación', () => {
    expectFailure(
      createInput({
        shiftId: 'SHIFT-009',
        startAt: '2026-11-28T14:00:00-06:00',
        endAt: '2026-11-28T16:00:00-06:00',
        acceptedOutsideAvailability: true,
      }),
      'SHIFT_NOT_EDITABLE'
    )
  })

  // T19

  it('permite al coordinador asignar turnos en su laboratorio', () => {
    const result = assignShift(
      state,
      createInput({
        actorId: 'USR-003',
        actorRole: 'lab-coordinator',
        laboratoryId: 'LAB-001',
        assistantId: 'AST-001',
        startAt: '2026-12-02T08:00:00-06:00',
        endAt: '2026-12-02T10:00:00-06:00',
      })
    )

    expect(result.ok).toBe(true)
  })

  // T20

  it('impide modificar un turno completado por su estado', () => {
    // Artificial clock to isolate the status validation.
    state.now = '2026-11-25T07:00:00-06:00'

    expectFailure(
      createInput({
        shiftId: 'SHIFT-002',
        assistantId: 'AST-003',
        startAt: '2026-11-25T08:00:00-06:00',
        endAt: '2026-11-25T12:00:00-06:00',
      }),
      'SHIFT_NOT_EDITABLE'
    )
  })

  // T21

  it('rechaza asignaciones en laboratorios inexistentes', () => {
    expectFailure(
      createInput({
        laboratoryId: 'LAB-NOT-FOUND',
      }),
      'LABORATORY_NOT_FOUND'
    )
  })

  // T22

  it('rechaza asignaciones de asistentes inexistentes', () => {
    expectFailure(
      createInput({
        assistantId: 'AST-NOT-FOUND',
      }),
      'ASSISTANT_NOT_FOUND'
    )
  })

  // T23

  it('rechaza asistentes no asociados al laboratorio', () => {
    expectFailure(
      createInput({
        laboratoryId: 'LAB-004',
        assistantId: 'AST-001',
      }),
      'ASSISTANT_NOT_ASSOCIATED'
    )
  })

  // T24

  it('rechaza fechas inválidas', () => {
    expectFailure(
      createInput({
        startAt: 'invalid-date',
      }),
      'INVALID_SCHEDULE'
    )
  })

  // T25

  it('rechaza turnos que atraviesan dos días', () => {
    expectFailure(
      createInput({
        startAt: '2026-11-30T23:00:00-06:00',
        endAt: '2026-12-01T01:00:00-06:00',
        acceptedOutsideAvailability: true,
      }),
      'INVALID_SCHEDULE'
    )
  })

  // T26

  it('impide trasladar un turno existente a otro laboratorio', () => {
    expectFailure(
      createInput({
        shiftId: 'SHIFT-014',
        laboratoryId: 'LAB-003',
        assistantId: 'AST-003',
        startAt: '2026-12-02T12:00:00-06:00',
        endAt: '2026-12-02T16:00:00-06:00',
      }),
      'SHIFT_NOT_EDITABLE'
    )
  })

  // T27

  it('no registra una excepción cuando el horario está dentro de la disponibilidad', () => {
    const result = assignShift(
      state,
      createInput({
        acceptedOutsideAvailability: true,
      })
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(
      result.shift.acceptedOutsideAvailability
    ).toBe(false)
  })
})