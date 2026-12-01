import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

import type { DemoState } from '../../domain/state'

import { createInitialState } from '../../mocks/seed'

import {
  closeMonth,
  getClosureEligibility,
} from './paymentService'

import type {
  CloseMonthInput,
  PaymentErrorCode,
} from './paymentService'

import {
  getMonthlyClosure,
  getMonthlyClosures,
  isPaymentPeriodClosed,
} from './paymentSelectors'

import {
  calculateMonthlyPayment,
} from './paymentCalculator'

import {
  generatePaymentCSV,
} from './paymentExporter'

describe('CU3 - Cierre mensual de liquidaciones', () => {
  let state: DemoState

  beforeEach(() => {
    state = createInitialState()

    // Reproduce the authorized closure date
    // for the historical October period.

    state.now =
      '2026-11-01T00:00:00-06:00'
  })

  function createInput(
    overrides: Partial<CloseMonthInput> = {}
  ): CloseMonthInput {
    return {
      actorId: 'USR-004',
      actorRole: 'support-coordinator',

      closureId: 'CLOSE-2026-10',

      year: 2026,
      month: 10,

      ...overrides,
    }
  }

  function expectFailure(
    input: CloseMonthInput,
    expectedCode: PaymentErrorCode
  ) {
    const originalState =
      structuredClone(state)

    const result = closeMonth(
      state,
      input
    )

    expect(result.ok).toBe(false)

    if (result.ok) {
      throw new Error(
        'Se esperaba que el cierre fuera rechazado.'
      )
    }

    expect(result.error.code).toBe(
      expectedCode
    )

    expect(state).toEqual(originalState)
  }

  function closeOctober() {
    const result = closeMonth(
      state,
      createInput()
    )

    if (!result.ok) {
      throw new Error(
        result.error.message
      )
    }

    return result
  }

  // T01

  it('permite cerrar el mes anterior en la fecha autorizada', () => {
    const eligibility =
      getClosureEligibility(
        state,
        'support-coordinator',
        2026,
        10
      )

    expect(eligibility.allowed).toBe(true)
  })

  // T02

  it('cierra correctamente la liquidación de octubre', () => {
    const result = closeOctober()

    expect(result.closure).toMatchObject({
      id: 'CLOSE-2026-10',

      year: 2026,
      month: 10,

      closedAt: state.now,
      closedBy: 'USR-004',

      totalAmount: 26900,
    })

    expect(result.closure.lines).toHaveLength(4)

    expect(
      result.state.monthlyClosures
    ).toHaveLength(1)
  })

  // T03

  it('rechaza cierres solicitados por estudiantes', () => {
    expectFailure(
      createInput({
        actorId: 'USR-001',
        actorRole: 'student',
      }),
      'UNAUTHORIZED'
    )
  })

  // T04

  it('rechaza cierres solicitados por asistentes', () => {
    expectFailure(
      createInput({
        actorId: 'USR-002',
        actorRole: 'assistant',
      }),
      'UNAUTHORIZED'
    )
  })

  // T05

  it('rechaza cierres solicitados por coordinadores de laboratorio', () => {
    expectFailure(
      createInput({
        actorId: 'USR-003',
        actorRole: 'lab-coordinator',
      }),
      'UNAUTHORIZED'
    )
  })

  // T06

  it('rechaza periodos de liquidación inválidos', () => {
    expectFailure(
      createInput({
        month: 13,
      }),
      'INVALID_PERIOD'
    )
  })

  // T07

  it('rechaza un reloj inválido', () => {
    state.now = 'invalid-date'

    expectFailure(
      createInput(),
      'INVALID_CLOCK'
    )
  })

  // T08

  it('rechaza el cierre antes de finalizar el mes', () => {
    state.now =
      '2026-10-31T23:59:00-06:00'

    expectFailure(
      createInput(),
      'INVALID_CLOSURE_DATE'
    )
  })

  // T09

  it('permite recuperar un cierre después del primer día', () => {
    state.now = '2026-11-02T00:00:00-06:00'
    expect(closeMonth(state, createInput()).ok).toBe(true)
  })

  it('permite recuperar cualquier periodo anterior finalizado', () => {
    expect(getClosureEligibility(state, 'support-coordinator', 2026, 9).allowed).toBe(true)
  })

  it('rechaza cerrar el mes actual', () => {
    expectFailure(createInput({ month: 11 }), 'INVALID_CLOSURE_DATE')
  })

  // T11

  it('rechaza el cierre de meses futuros', () => {
    expectFailure(
      createInput({
        month: 12,
      }),
      'INVALID_CLOSURE_DATE'
    )
  })

  // T12

  it('permite el cierre durante el primer día completo del mes', () => {
    state.now =
      '2026-11-01T23:59:00-06:00'

    const result = closeMonth(
      state,
      createInput()
    )

    expect(result.ok).toBe(true)
  })

  // T13

  it('permite el cierre de diciembre durante el primero de enero', () => {
    state.now =
      '2027-01-01T00:00:00-06:00'

    const result = getClosureEligibility(
      state,
      'support-coordinator',
      2026,
      12
    )

    expect(result.allowed).toBe(true)
  })

  // T14

  it('rechaza identificadores de cierre vacíos', () => {
    expectFailure(
      createInput({
        closureId: ' ',
      }),
      'INVALID_CLOSURE_ID'
    )
  })

  // T15

  it('impide cerrar dos veces el mismo periodo', () => {
    const first = closeOctober()

    state = first.state

    expectFailure(
      createInput({
        closureId: 'CLOSE-DUPLICATE',
      }),
      'PERIOD_ALREADY_CLOSED'
    )
  })

  // T16

  it('rechaza identificadores utilizados en otros cierres', () => {
    const first = closeOctober()

    state = first.state

    state.now =
      '2026-12-01T00:00:00-06:00'

    expectFailure(
      createInput({
        closureId: first.closure.id,
        month: 11,
      }),
      'CLOSURE_ALREADY_EXISTS'
    )
  })

  // T17

  it('impide cerrar un periodo con asistencias incompletas', () => {
    state.now =
      '2026-12-01T00:00:00-06:00'

    const result = closeMonth(
      state,
      createInput({
        closureId: 'CLOSE-2026-11',
        month: 11,
      })
    )

    expect(result.ok).toBe(false)

    if (result.ok) {
      throw new Error(
        'El periodo no debía cerrarse.'
      )
    }

    expect(result.error.code).toBe(
      'PENDING_INCIDENTS'
    )

    expect(result.error.incidents).toContainEqual(
      expect.objectContaining({
        code: 'INCOMPLETE_ATTENDANCE',
        assistantId: 'AST-005',
      })
    )

    expect(
      state.monthlyClosures
    ).toHaveLength(0)
  })

  // T18

  it('impide cerrar un periodo con tarifas faltantes', () => {
    state.rates = []

    expectFailure(
      createInput(),
      'PENDING_INCIDENTS'
    )
  })

  // T19

  it('permite cerrar un periodo con excesos semanales correctamente registrados', () => {
    const result = closeOctober()

    const ana = result.closure.lines.find(
      (line) =>
        line.assistantId === 'AST-001'
    )

    expect(ana?.unpaidMinutes).toBe(30)

    expect(ana?.totalAmount).toBe(14400)

    expect(result.closure.totalAmount).toBe(
      26900
    )
  })

  // T20

  it('genera y conserva el archivo definitivo de Becas', () => {
    const result = closeOctober()

    expect(
      result.closure.exportedFileName
    ).toBe(
      'compulab-liquidacion-2026-10.csv'
    )

    expect(
      result.closure.exportedContent
    ).toContain(
      '2026000002,Ana Vargas'
    )

    expect(
      result.closure.exportedContent
    ).toBe(
      generatePaymentCSV(
        2026,
        10,
        result.closure.lines
      )
    )
  })

  // T21

  it('permite consultar el periodo cerrado', () => {
    const result = closeOctober()

    expect(
      getMonthlyClosure(
        result.state,
        2026,
        10
      )
    ).toEqual(result.closure)

    expect(
      isPaymentPeriodClosed(
        result.state,
        2026,
        10
      )
    ).toBe(true)
  })

  // T22

  it('no modifica el estado original al cerrar el periodo', () => {
    const originalState =
      structuredClone(state)

    const result = closeOctober()

    expect(state).toEqual(originalState)

    expect(result.state).not.toBe(state)

    expect(
      result.state.monthlyClosures
    ).not.toBe(
      state.monthlyClosures
    )

    expect(
      state.monthlyClosures
    ).toHaveLength(0)
  })

  // T23

  it('protege el cierre y las líneas mediante Object.freeze', () => {
    const result = closeOctober()

    expect(
      Object.isFrozen(result.closure)
    ).toBe(true)

    expect(
      Object.isFrozen(result.closure.lines)
    ).toBe(true)

    for (const line of result.closure.lines) {
      expect(
        Object.isFrozen(line)
      ).toBe(true)
    }
  })

  // T24

  it('mantiene el cierre independiente de la vista preliminar', () => {
    const result = closeOctober()

    expect(
      result.closure.lines
    ).not.toBe(
      result.preview.lines
    )

    result.preview.lines[0].totalAmount = 0

    expect(
      result.closure.lines[0].totalAmount
    ).toBeGreaterThan(0)

    expect(
      result.closure.totalAmount
    ).toBe(26900)
  })

  // T25

  it('no altera una liquidación cerrada cuando cambian las tarifas', () => {
    const result = closeOctober()

    const originalCSV =
      result.closure.exportedContent

    state = {
      ...result.state,

      rates: result.state.rates.map(
        (rate) => ({
          ...rate,
          hourlyRate:
            rate.hourlyRate * 2,
        })
      ),
    }

    const recalculated =
      calculateMonthlyPayment(
        state,
        2026,
        10
      )

    expect(
      recalculated.totalAmount
    ).toBe(53800)

    const closure = getMonthlyClosure(
      state,
      2026,
      10
    )

    expect(closure?.totalAmount).toBe(26900)

    expect(
      closure?.exportedContent
    ).toBe(originalCSV)
  })

  // T26

  it('no altera una liquidación cerrada cuando cambia el nombre del asistente', () => {
    const result = closeOctober()

    state = {
      ...result.state,

      assistants: result.state.assistants.map(
        (assistant) =>
          assistant.id === 'AST-001'
            ? {
                ...assistant,
                name: 'Nombre actualizado',
              }
            : assistant
      ),
    }

    const closure = getMonthlyClosure(
      state,
      2026,
      10
    )

    const ana = closure?.lines.find(
      (line) =>
        line.assistantId === 'AST-001'
    )

    expect(ana?.assistantName).toBe(
      'Ana Vargas'
    )
  })

  // T27

  it('no altera una liquidación cerrada si cambian las asistencias', () => {
    const result = closeOctober()

    state = {
      ...result.state,
      attendance: [],
    }

    const recalculated =
      calculateMonthlyPayment(
        state,
        2026,
        10
      )

    expect(
      recalculated.totalAmount
    ).toBe(0)

    expect(
      getMonthlyClosure(
        state,
        2026,
        10
      )?.totalAmount
    ).toBe(26900)
  })

  // T28

  it('permite cerrar un periodo sin horas trabajadas', () => {
    state.attendance = []

    const result = closeOctober()

    expect(result.closure.totalAmount).toBe(0)

    expect(result.closure.lines).toHaveLength(0)

    expect(
      result.closure.exportedContent
        .trim()
        .split('\n')
    ).toHaveLength(1)
  })

  // T29

  it('permite cerrar noviembre cuando se resuelve la asistencia incompleta', () => {
    state.now =
      '2026-12-01T00:00:00-06:00'

    // Test fixture representing a previously
    // registered valid checkout.

    state.attendance = state.attendance.map(
      (record) =>
        record.shiftId === 'SHIFT-008'
          ? {
              ...record,
              checkOut:
                '2026-11-28T12:00:00-06:00',
            }
          : record
    )

    state.shifts = state.shifts.map(
      (shift) =>
        shift.id === 'SHIFT-008'
          ? {
              ...shift,
              status: 'COMPLETADO',
            }
          : shift
    )

    const result = closeMonth(
      state,
      createInput({
        closureId: 'CLOSE-2026-11',
        month: 11,
      })
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(
        result.error.message
      )
    }

    expect(
      result.preview.incidents
    ).toHaveLength(0)

    expect(
      result.closure.totalAmount
    ).toBeGreaterThan(0)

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

  // T30

  it('mantiene el historial de cierres ordenado por periodo', () => {
    const october = closeOctober()

    state = {
      ...october.state,

      now: '2026-12-01T00:00:00-06:00',

      attendance: [],
    }

    const november = closeMonth(
      state,
      createInput({
        closureId: 'CLOSE-2026-11',
        month: 11,
      })
    )

    if (!november.ok) {
      throw new Error(
        november.error.message
      )
    }

    const closures = getMonthlyClosures(
      november.state
    )

    expect(closures).toHaveLength(2)

    expect(closures[0].month).toBe(11)

    expect(closures[1].month).toBe(10)

    expect(closures[1].totalAmount).toBe(
      26900
    )
  })
})
