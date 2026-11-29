import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

import type { DemoState } from '../../domain/state'

import { createInitialState } from '../../mocks/seed'

import {
  checkInShift,
  checkOutShift,
  advanceAttendanceClock,
  processUncoveredShifts,
} from './attendanceService'

import {
  getWeeklyWorkedMinutes,
  getOpenAttendance,
} from './attendanceSelectors'

import {
  closeMonth,
} from '../payments/paymentService'

describe('Registro de asistencia', () => {
  let state: DemoState

  beforeEach(() => {
    state = createInitialState()
  })

  const anaInput = {
    actorId: 'USR-002',
    actorRole: 'assistant' as const,
    shiftId: 'SHIFT-011',
    attendanceId: 'ATT-TEST-001',
  }

  const valeriaInput = {
    actorId: 'USR-011',
    actorRole: 'assistant' as const,
    shiftId: 'SHIFT-008',
  }

  it('impide registrar entrada antes del turno', () => {
    const result = checkInShift(
      state,
      anaInput
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'SHIFT_NOT_STARTED'
      )
    }
  })

  it('registra una entrada válida y cambia el turno a EN_CURSO', () => {
    state.now =
      '2026-11-30T08:00:00-06:00'

    const result = checkInShift(
      state,
      anaInput
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.shift.status).toBe(
      'EN_CURSO'
    )

    expect(result.attendance.checkIn).toBe(
      state.now
    )

    expect(result.attendance.checkOut).toBeNull()

    expect(result.state.attendance).toHaveLength(
      state.attendance.length + 1
    )
  })

  it('impide registrar asistencia en turnos de otros asistentes', () => {
    state.now =
      '2026-11-30T08:00:00-06:00'

    const result = checkInShift(
      state,
      {
        ...anaInput,
        actorId: 'USR-011',
      }
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'UNAUTHORIZED'
      )
    }
  })

  it('impide registrar dos veces la entrada del mismo turno', () => {
    state.now =
      '2026-11-30T08:00:00-06:00'

    const first = checkInShift(
      state,
      anaInput
    )

    if (!first.ok) {
      throw new Error(first.error.message)
    }

    const second = checkInShift(
      first.state,
      anaInput
    )

    expect(second.ok).toBe(false)
  })

  it('registra la salida de una jornada en curso', () => {
    state.now =
      '2026-11-28T12:00:00-06:00'

    const result = checkOutShift(
      state,
      valeriaInput
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.shift.status).toBe(
      'COMPLETADO'
    )

    expect(
      result.attendance.checkOut
    ).toBe(state.now)

    expect(
      getOpenAttendance(
        result.state,
        'AST-005'
      )
    ).toBeUndefined()
  })

  it('conserva las horas adicionales realmente trabajadas', () => {
    state.now =
      '2026-11-28T12:30:00-06:00'

    const result = checkOutShift(
      state,
      valeriaInput
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(
      getWeeklyWorkedMinutes(
        result.state,
        'AST-005',
        state.now
      )
    ).toBe(270)
  })

  it('calcula las horas trabajadas de Ana incluyendo el exceso', () => {
    expect(
      getWeeklyWorkedMinutes(
        state,
        'AST-001',
        state.now
      )
    ).toBe(740)
  })

  it('marca como no cubiertos los turnos finalizados sin entrada', () => {
    state.now =
      '2026-11-30T12:00:00-06:00'

    const result = processUncoveredShifts(
      state
    )

    expect(
      result.shifts.find(
        (shift) =>
          shift.id === 'SHIFT-011'
      )?.status
    ).toBe('NO_CUBIERTO')
  })

  it('no inventa una salida al avanzar el reloj', () => {
    const result = advanceAttendanceClock(
      state,
      180
    )

    const attendance = getOpenAttendance(
      result,
      'AST-005'
    )

    expect(attendance).toBeDefined()

    expect(
      attendance?.checkOut
    ).toBeNull()
  })

  it('impide modificar una asistencia de otro asistente', () => {
    const result = checkOutShift(
      state,
      {
        ...valeriaInput,
        actorId: 'USR-002',
      }
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'UNAUTHORIZED'
      )
    }
  })

  it('registra la salida sin modificar el estado original', () => {
    state.now =
      '2026-11-28T12:00:00-06:00'

    const original = structuredClone(state)

    const result = checkOutShift(
      state,
      valeriaInput
    )

    expect(result.ok).toBe(true)

    expect(state).toEqual(original)
  })

  it('permite cerrar noviembre después de registrar la salida pendiente', () => {
    state.now =
      '2026-11-28T12:00:00-06:00'

    const checkout = checkOutShift(
      state,
      valeriaInput
    )

    if (!checkout.ok) {
      throw new Error(
        checkout.error.message
      )
    }

    const closingState: DemoState = {
      ...checkout.state,
      now: '2026-12-01T00:00:00-06:00',
    }

    const result = closeMonth(
      closingState,
      {
        actorId: 'USR-004',
        actorRole: 'support-coordinator',
        closureId: 'CLOSE-2026-11',
        year: 2026,
        month: 11,
      }
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(
      result.closure.lines.find(
        (line) =>
          line.assistantId === 'AST-005'
      )
    ).toMatchObject({
      surchargeMinutes: 240,
      totalAmount: 6000,
    })
  })
})
