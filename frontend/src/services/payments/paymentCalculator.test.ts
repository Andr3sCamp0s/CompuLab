import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

import type { DemoState } from '../../domain/state'

import { createInitialState } from '../../mocks/seed'

import {
  calculateMonthlyPayment,
} from './paymentCalculator'

describe('CU3 - Cálculo de liquidaciones', () => {
  let state: DemoState

  beforeEach(() => {
    state = createInitialState()
  })

  // Add an isolated worked shift.

  function addWorkedShift(
    id: string,
    startAt: string,
    endAt: string,
    checkIn = startAt,
    checkOut = endAt
  ) {
    state.shifts.push({
      id,
      laboratoryId: 'LAB-001',
      assistantId: 'AST-001',
      startAt,
      endAt,
      status: 'COMPLETADO',
      acceptedOutsideAvailability: false,
    })

    state.attendance.push({
      id: `ATT-${id}`,
      shiftId: id,
      assistantId: 'AST-001',
      checkIn,
      checkOut,
    })
  }

  function isolateAttendance() {
    state.shifts = []
    state.attendance = []
  }

  // T01

  it('calcula el monto total de octubre correctamente', () => {
    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.totalAmount).toBe(26900)

    expect(preview.lines).toHaveLength(4)

    expect(preview.incidents).toHaveLength(0)
  })

  // T02

  it('calcula correctamente los minutos ordinarios de octubre', () => {
    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(
      preview.totalRegularMinutes
    ).toBe(960)

    expect(
      preview.totalRegularAmount
    ).toBe(18400)
  })

  // T03

  it('calcula correctamente los minutos con recargo', () => {
    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(
      preview.totalSurchargeMinutes
    ).toBe(360)

    expect(
      preview.totalSurchargeAmount
    ).toBe(8500)
  })

  // T04

  it('registra los minutos trabajados que superan el límite semanal', () => {
    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(
      preview.totalUnpaidMinutes
    ).toBe(30)

    expect(
      preview.totalPaidMinutes
    ).toBe(1320)

    expect(
      preview.totalWorkedMinutes
    ).toBe(1350)
  })

  // T05

  it('calcula correctamente la liquidación de Ana Vargas', () => {
    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    const line = preview.lines.find(
      (item) =>
        item.assistantId === 'AST-001'
    )

    expect(line).toMatchObject({
      category: 'A',
      regularMinutes: 720,
      surchargeMinutes: 0,
      unpaidMinutes: 30,
      regularAmount: 14400,
      surchargeAmount: 0,
      totalAmount: 14400,
    })
  })

  // T06

  it('calcula correctamente la liquidación de Luis Mora', () => {
    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    const line = preview.lines.find(
      (item) =>
        item.assistantId === 'AST-002'
    )

    expect(line).toMatchObject({
      category: 'B',
      regularMinutes: 240,
      surchargeMinutes: 0,
      unpaidMinutes: 0,
      totalAmount: 4000,
    })
  })

  // T07

  it('calcula correctamente el recargo nocturno de Diego Castro', () => {
    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    const line = preview.lines.find(
      (item) =>
        item.assistantId === 'AST-004'
    )

    expect(line).toMatchObject({
      category: 'B',
      regularMinutes: 0,
      surchargeMinutes: 120,
      surchargeAmount: 2500,
      totalAmount: 2500,
    })
  })

  // T08

  it('calcula correctamente el recargo de fin de semana de Valeria Solano', () => {
    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    const line = preview.lines.find(
      (item) =>
        item.assistantId === 'AST-005'
    )

    expect(line).toMatchObject({
      category: 'A',
      regularMinutes: 0,
      surchargeMinutes: 240,
      surchargeAmount: 6000,
      totalAmount: 6000,
    })
  })

  // T09

  it('identifica los excesos por asistente y semana', () => {
    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(
      preview.weeklyExcesses
    ).toHaveLength(1)

    expect(
      preview.weeklyExcesses[0]
    ).toMatchObject({
      assistantId: 'AST-001',
      assistantName: 'Ana Vargas',
      unpaidMinutes: 30,
    })

    expect(
      new Date(
        preview.weeklyExcesses[0].weekStart
      ).getTime()
    ).toBe(
      new Date(
        '2026-10-18T00:00:00-06:00'
      ).getTime()
    )
  })

  // T10

  it('utiliza las horas reales y no las horas programadas', () => {
    isolateAttendance()

    addWorkedShift(
      'SHIFT-TEST-001',
      '2026-10-19T08:00:00-06:00',
      '2026-10-19T12:00:00-06:00',
      '2026-10-19T09:00:00-06:00',
      '2026-10-19T11:00:00-06:00'
    )

    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.totalWorkedMinutes).toBe(120)

    expect(preview.totalAmount).toBe(2400)
  })

  // T11

  it('remunera las horas reales adicionales cuando no superan el tope', () => {
    isolateAttendance()

    addWorkedShift(
      'SHIFT-TEST-001',
      '2026-10-19T08:00:00-06:00',
      '2026-10-19T10:00:00-06:00',
      '2026-10-19T08:00:00-06:00',
      '2026-10-19T11:00:00-06:00'
    )

    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.totalPaidMinutes).toBe(180)

    expect(preview.totalAmount).toBe(3600)
  })

  // T12

  it('aplica un único recargo cuando el turno es nocturno y de fin de semana', () => {
    isolateAttendance()

    addWorkedShift(
      'SHIFT-TEST-001',
      '2026-10-24T18:00:00-06:00',
      '2026-10-24T20:00:00-06:00'
    )

    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.totalSurchargeMinutes).toBe(120)

    expect(preview.totalRegularMinutes).toBe(0)

    expect(preview.totalAmount).toBe(3000)
  })

  // T13

  it('clasifica las horas según el inicio programado del turno', () => {
    isolateAttendance()

    addWorkedShift(
      'SHIFT-TEST-001',
      '2026-10-19T16:00:00-06:00',
      '2026-10-19T20:00:00-06:00',
      '2026-10-19T18:00:00-06:00',
      '2026-10-19T20:00:00-06:00'
    )

    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.totalRegularMinutes).toBe(120)

    expect(preview.totalSurchargeMinutes).toBe(0)

    expect(preview.totalAmount).toBe(2400)
  })

  // T14

  it('utiliza las tarifas y políticas históricas', () => {
    isolateAttendance()

    addWorkedShift(
      'SHIFT-TEST-001',
      '2026-07-15T18:00:00-06:00',
      '2026-07-15T20:00:00-06:00'
    )

    const preview = calculateMonthlyPayment(
      state,
      2026,
      7
    )

    expect(preview.totalSurchargeMinutes).toBe(120)

    // 2 hours * 1000 CRC * 1.20
    expect(preview.totalAmount).toBe(2400)
  })

  it('utiliza la tarifa del mes imputado aunque el turno comience el mes anterior', () => {
    isolateAttendance()
    state.now = '2026-12-01T00:00:00-06:00'
    state.rates.push({ id: 'RATE-NOV', category: 'A', hourlyRate: 2000, validFrom: '2026-11-01' })
    state.surchargePolicies.push({ id: 'POL-NOV', percentage: 50, validFrom: '2026-11-01', nightStartTime: '18:00', appliesOnWeekends: true })
    addWorkedShift('SHIFT-CROSS', '2026-10-31T23:00:00-06:00', '2026-11-01T01:00:00-06:00')
    const line = calculateMonthlyPayment(state, 2026, 11).lines[0]
    expect(line).toMatchObject({ studentId: '2026000002', hourlyRate: 2000, surchargePercentage: 50, surchargeMinutes: 60, totalAmount: 3000 })
  })

  // T15

  it('reinicia el límite de horas al comenzar otra semana', () => {
    isolateAttendance()

    addWorkedShift(
      'SHIFT-TEST-001',
      '2026-10-19T08:00:00-06:00',
      '2026-10-19T20:00:00-06:00'
    )

    addWorkedShift(
      'SHIFT-TEST-002',
      '2026-10-26T08:00:00-06:00',
      '2026-10-26T20:00:00-06:00'
    )

    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.totalPaidMinutes).toBe(1440)

    expect(preview.totalUnpaidMinutes).toBe(0)

    expect(preview.totalAmount).toBe(28800)
  })

  // T16

  it('conserva el límite semanal cuando cambia el mes', () => {
    isolateAttendance()

    state.now = '2026-12-07T10:00:00-06:00'

    addWorkedShift(
      'SHIFT-TEST-001',
      '2026-11-30T08:00:00-06:00',
      '2026-11-30T16:00:00-06:00'
    )

    addWorkedShift(
      'SHIFT-TEST-002',
      '2026-12-01T08:00:00-06:00',
      '2026-12-01T16:00:00-06:00'
    )

    const november = calculateMonthlyPayment(
      state,
      2026,
      11
    )

    const december = calculateMonthlyPayment(
      state,
      2026,
      12
    )

    expect(november.totalPaidMinutes).toBe(480)

    expect(november.totalAmount).toBe(9600)

    expect(december.totalPaidMinutes).toBe(240)

    expect(december.totalUnpaidMinutes).toBe(240)

    expect(december.totalAmount).toBe(4800)
  })

  // T17

  it('detecta asistencias que no tienen salida registrada', () => {
    const preview = calculateMonthlyPayment(
      state,
      2026,
      11
    )

    expect(preview.incidents).toContainEqual(
      expect.objectContaining({
        code: 'INCOMPLETE_ATTENDANCE',
        assistantId: 'AST-005',
      })
    )
  })

  // T18

  it('no inventa horas para asistencias incompletas', () => {
    const preview = calculateMonthlyPayment(
      state,
      2026,
      11
    )

    expect(
      preview.lines.find(
        (line) =>
          line.assistantId === 'AST-005'
      )
    ).toBeUndefined()
  })

  // T19

  it('detecta asistencias con una salida anterior a la entrada', () => {
    state.attendance = state.attendance.map(
      (record) =>
        record.id === 'ATT-H001'
          ? {
              ...record,
              checkOut:
                '2026-10-19T07:00:00-06:00',
            }
          : record
    )

    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.incidents).toContainEqual(
      expect.objectContaining({
        code: 'INVALID_ATTENDANCE',
      })
    )
  })

  // T20

  it('detecta asistencias que no tienen un turno asociado', () => {
    isolateAttendance()

    state.attendance.push({
      id: 'ATT-ORPHAN',
      shiftId: 'SHIFT-NOT-FOUND',
      assistantId: 'AST-001',
      checkIn:
        '2026-10-19T08:00:00-06:00',
      checkOut:
        '2026-10-19T12:00:00-06:00',
    })

    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.incidents).toContainEqual(
      expect.objectContaining({
        code: 'SHIFT_NOT_FOUND',
        attendanceId: 'ATT-ORPHAN',
      })
    )
  })

  // T21

  it('detecta inconsistencias entre el asistente y el turno', () => {
    isolateAttendance()

    addWorkedShift(
      'SHIFT-TEST-001',
      '2026-10-19T08:00:00-06:00',
      '2026-10-19T12:00:00-06:00'
    )

    state.attendance[0].assistantId =
      'AST-002'

    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.incidents).toContainEqual(
      expect.objectContaining({
        code: 'ASSISTANT_MISMATCH',
      })
    )
  })

  // T22

  it('detecta asistentes inexistentes', () => {
    state.assistants = state.assistants.filter(
      (assistant) =>
        assistant.id !== 'AST-001'
    )

    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.incidents).toContainEqual(
      expect.objectContaining({
        code: 'ASSISTANT_NOT_FOUND',
        assistantId: 'AST-001',
      })
    )
  })

  // T23

  it('detecta categorías sin tarifas configuradas', () => {
    state.rates = state.rates.filter(
      (rate) =>
        rate.category !== 'A'
    )

    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.incidents).toContainEqual(
      expect.objectContaining({
        code: 'MISSING_RATE',
      })
    )
  })

  // T24

  it('detecta la ausencia de una política de recargo', () => {
    state.surchargePolicies = []

    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.incidents).toContainEqual(
      expect.objectContaining({
        code: 'MISSING_SURCHARGE_POLICY',
      })
    )
  })

  // T25

  it('detecta configuraciones monetarias inválidas', () => {
    state.rates = state.rates.map(
      (rate) =>
        rate.category === 'A'
          ? {
              ...rate,
              hourlyRate: -1000,
            }
          : rate
    )

    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.incidents).toContainEqual(
      expect.objectContaining({
        code: 'INVALID_PAYMENT_CONFIGURATION',
      })
    )
  })

  // T26

  it('detecta registros de asistencia traslapados', () => {
    isolateAttendance()

    addWorkedShift(
      'SHIFT-TEST-001',
      '2026-10-19T08:00:00-06:00',
      '2026-10-19T12:00:00-06:00'
    )

    addWorkedShift(
      'SHIFT-TEST-002',
      '2026-10-19T10:00:00-06:00',
      '2026-10-19T11:00:00-06:00'
    )

    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.incidents).toContainEqual(
      expect.objectContaining({
        code: 'INVALID_ATTENDANCE',
      })
    )

    expect(preview.totalWorkedMinutes).toBe(240)
  })

  // T27

  it('devuelve un resultado vacío cuando no existen asistencias', () => {
    isolateAttendance()

    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.lines).toHaveLength(0)

    expect(preview.totalAmount).toBe(0)

    expect(preview.totalWorkedMinutes).toBe(0)

    expect(preview.incidents).toHaveLength(0)
  })

  // T28

  it('mantiene los resultados aunque cambie el orden de las asistencias', () => {
    const first = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    state.attendance.reverse()

    const second = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(second.lines).toEqual(first.lines)

    expect(second.totalAmount).toBe(
      first.totalAmount
    )
  })

  // T29

  it('mantiene la consistencia entre los minutos trabajados y remunerados', () => {
    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.totalWorkedMinutes).toBe(
      preview.totalRegularMinutes +
      preview.totalSurchargeMinutes +
      preview.totalUnpaidMinutes
    )

    expect(preview.totalPaidMinutes).toBe(
      preview.totalRegularMinutes +
      preview.totalSurchargeMinutes
    )
  })

  // T30

  it('mantiene la consistencia de los montos calculados', () => {
    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.totalAmount).toBeCloseTo(
      preview.totalRegularAmount +
      preview.totalSurchargeAmount,
      2
    )

    for (const line of preview.lines) {
      expect(line.totalAmount).toBeCloseTo(
        line.regularAmount +
        line.surchargeAmount,
        2
      )
    }
  })

  // T31

  it('redondea los montos monetarios a dos decimales', () => {
    isolateAttendance()

    state.rates = state.rates.map(
      (rate) =>
        rate.category === 'A'
          ? {
              ...rate,
              hourlyRate: 1000,
            }
          : rate
    )

    addWorkedShift(
      'SHIFT-TEST-001',
      '2026-10-19T08:00:00-06:00',
      '2026-10-19T08:01:00-06:00'
    )

    const preview = calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(preview.totalAmount).toBe(16.67)
  })

  // T32

  it('calcula la liquidación sin modificar el estado original', () => {
    const originalState =
      structuredClone(state)

    calculateMonthlyPayment(
      state,
      2026,
      10
    )

    expect(state).toEqual(originalState)
  })
  it('detecta una política que altera el horario nocturno obligatorio', () => {
    state.surchargePolicies = state.surchargePolicies.map(policy => ({
      ...policy, nightStartTime: '19:00',
    }))
    expect(calculateMonthlyPayment(state, 2026, 10).incidents).toContainEqual(
      expect.objectContaining({ code: 'INVALID_PAYMENT_CONFIGURATION' })
    )
  })

  it('detecta una política que desactiva el recargo de fin de semana', () => {
    state.surchargePolicies = state.surchargePolicies.map(policy => ({
      ...policy, appliesOnWeekends: false,
    }))
    expect(calculateMonthlyPayment(state, 2026, 10).incidents).toContainEqual(
      expect.objectContaining({ code: 'INVALID_PAYMENT_CONFIGURATION' })
    )
  })

})
