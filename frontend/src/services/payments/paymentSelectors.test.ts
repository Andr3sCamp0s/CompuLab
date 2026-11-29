import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

import type { DemoState } from '../../domain/state'

import { createInitialState } from '../../mocks/seed'

import {
  isValidPaymentPeriod,
  getPaymentPeriodRange,
  getCurrentPaymentPeriod,
  getPreviousPaymentPeriod,
  getApplicableRate,
  getApplicableSurchargePolicy,
  shiftQualifiesForSurcharge,
  getMonthlyClosure,
  isPaymentPeriodClosed,
  getMonthlyClosures,
  formatWorkedHours,
} from './paymentSelectors'

describe('CU3 - Selectores de liquidación', () => {
  let state: DemoState

  beforeEach(() => {
    state = createInitialState()
  })

  // T01

  it('reconoce periodos válidos', () => {
    expect(
      isValidPaymentPeriod(2026, 10)
    ).toBe(true)

    expect(
      isValidPaymentPeriod(2026, 12)
    ).toBe(true)
  })

  // T02

  it('rechaza periodos inválidos', () => {
    expect(
      isValidPaymentPeriod(2026, 0)
    ).toBe(false)

    expect(
      isValidPaymentPeriod(2026, 13)
    ).toBe(false)

    expect(
      isValidPaymentPeriod(2026, 1.5)
    ).toBe(false)

    expect(
      isValidPaymentPeriod(1899, 10)
    ).toBe(false)
  })

  // T03

  it('calcula los límites de un mes en Costa Rica', () => {
    const range = getPaymentPeriodRange(
      2026,
      10
    )

    expect(range.start).toBe(
      new Date(
        '2026-10-01T00:00:00-06:00'
      ).getTime()
    )

    expect(range.end).toBe(
      new Date(
        '2026-11-01T00:00:00-06:00'
      ).getTime()
    )
  })

  // T04

  it('calcula correctamente el cambio de año', () => {
    const range = getPaymentPeriodRange(
      2026,
      12
    )

    expect(range.end).toBe(
      new Date(
        '2027-01-01T00:00:00-06:00'
      ).getTime()
    )
  })

  // T05

  it('rechaza la consulta del rango de un periodo inválido', () => {
    expect(() =>
      getPaymentPeriodRange(2026, 13)
    ).toThrow(RangeError)
  })

  // T06

  it('obtiene el periodo actual del reloj simulado', () => {
    expect(
      getCurrentPaymentPeriod(state.now)
    ).toEqual({
      year: 2026,
      month: 11,
    })
  })

  // T07

  it('obtiene correctamente el mes anterior', () => {
    expect(
      getPreviousPaymentPeriod(state.now)
    ).toEqual({
      year: 2026,
      month: 10,
    })
  })

  // T08

  it('obtiene diciembre al consultar el mes anterior a enero', () => {
    expect(
      getPreviousPaymentPeriod(
        '2027-01-01T00:00:00-06:00'
      )
    ).toEqual({
      year: 2026,
      month: 12,
    })
  })

  // T09

  it('selecciona las tarifas históricas de enero', () => {
    const date =
      '2026-07-15T10:00:00-06:00'

    expect(
      getApplicableRate(
        state,
        'A',
        date
      )?.hourlyRate
    ).toBe(1000)

    expect(
      getApplicableRate(
        state,
        'B',
        date
      )?.hourlyRate
    ).toBe(800)
  })

  // T10

  it('selecciona las tarifas vigentes desde agosto', () => {
    const date =
      '2026-10-19T08:00:00-06:00'

    expect(
      getApplicableRate(
        state,
        'A',
        date
      )?.hourlyRate
    ).toBe(1200)

    expect(
      getApplicableRate(
        state,
        'B',
        date
      )?.hourlyRate
    ).toBe(1000)
  })

  // T11

  it('aplica una tarifa nueva desde su fecha exacta de vigencia', () => {
    expect(
      getApplicableRate(
        state,
        'A',
        '2026-07-31T23:59:59-06:00'
      )?.hourlyRate
    ).toBe(1000)

    expect(
      getApplicableRate(
        state,
        'A',
        '2026-08-01T00:00:00-06:00'
      )?.hourlyRate
    ).toBe(1200)
  })

  // T12

  it('no aplica tarifas cuya vigencia todavía no comienza', () => {
    expect(
      getApplicableRate(
        state,
        'A',
        '2025-12-31T12:00:00-06:00'
      )
    ).toBeUndefined()
  })

  // T13

  it('selecciona la política histórica de recargo', () => {
    expect(
      getApplicableSurchargePolicy(
        state,
        '2026-07-15T18:00:00-06:00'
      )?.percentage
    ).toBe(20)
  })

  // T14

  it('selecciona la política vigente de recargo', () => {
    expect(
      getApplicableSurchargePolicy(
        state,
        '2026-10-19T18:00:00-06:00'
      )?.percentage
    ).toBe(25)
  })

  // T15

  it('clasifica como ordinario un turno diurno entre semana', () => {
    const policy =
      getApplicableSurchargePolicy(
        state,
        state.now
      )!

    expect(
      shiftQualifiesForSurcharge(
        '2026-11-23T08:00:00-06:00',
        policy
      )
    ).toBe(false)
  })

  // T16

  it('no aplica recargo a un turno que inicia antes de las 18 horas', () => {
    const policy =
      getApplicableSurchargePolicy(
        state,
        state.now
      )!

    expect(
      shiftQualifiesForSurcharge(
        '2026-11-23T17:59:00-06:00',
        policy
      )
    ).toBe(false)
  })

  // T17

  it('aplica recargo desde las 18 horas inclusive', () => {
    const policy =
      getApplicableSurchargePolicy(
        state,
        state.now
      )!

    expect(
      shiftQualifiesForSurcharge(
        '2026-11-23T18:00:00-06:00',
        policy
      )
    ).toBe(true)
  })

  // T18

  it('aplica recargo a turnos de sábado y domingo', () => {
    const policy =
      getApplicableSurchargePolicy(
        state,
        state.now
      )!

    expect(
      shiftQualifiesForSurcharge(
        '2026-11-28T08:00:00-06:00',
        policy
      )
    ).toBe(true)

    expect(
      shiftQualifiesForSurcharge(
        '2026-11-29T08:00:00-06:00',
        policy
      )
    ).toBe(true)
  })

  // T19

  it('mantiene el recargo de fin de semana aunque una política inválida intente desactivarlo', () => {
    const policy =
      getApplicableSurchargePolicy(
        state,
        state.now
      )!

    expect(
      shiftQualifiesForSurcharge(
        '2026-11-28T08:00:00-06:00',
        {
          ...policy,
          appliesOnWeekends: false,
        }
      )
    ).toBe(true)
  })

  // T20

  it('reconoce que inicialmente no existen cierres mensuales', () => {
    expect(
      getMonthlyClosure(state, 2026, 10)
    ).toBeUndefined()

    expect(
      isPaymentPeriodClosed(
        state,
        2026,
        10
      )
    ).toBe(false)

    expect(
      getMonthlyClosures(state)
    ).toHaveLength(0)
  })

  // T21

  it('formatea correctamente las horas trabajadas', () => {
    expect(formatWorkedHours(0)).toBe('0 h')

    expect(formatWorkedHours(30)).toBe('30 min')

    expect(formatWorkedHours(60)).toBe('1 h')

    expect(formatWorkedHours(150)).toBe(
      '2 h 30 min'
    )
  })
})
