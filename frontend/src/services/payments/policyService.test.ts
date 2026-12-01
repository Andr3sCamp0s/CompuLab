import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

import type { DemoState } from '../../domain/state'

import { createInitialState } from '../../mocks/seed'

import {
  registerRate,
  registerSurchargePolicy,
  getRateHistory,
  getSurchargeHistory,
  getConfigurationStatus,
} from './policyService'

import type {
  RegisterRateInput,
  RegisterSurchargeInput,
} from './policyService'

import {
  getApplicableRate,
  getApplicableSurchargePolicy,
  getMonthlyClosure,
} from './paymentSelectors'

import {
  calculateMonthlyPayment,
} from './paymentCalculator'

import { closeMonth } from './paymentService'

describe('Configuración de tarifas y políticas', () => {
  let state: DemoState

  beforeEach(() => {
    state = createInitialState()
  })

  function rateInput(
    overrides: Partial<RegisterRateInput> = {}
  ): RegisterRateInput {
    return {
      actorId: 'USR-004',
      actorRole: 'support-coordinator',

      rateId: 'RATE-TEST-001',
      category: 'A',
      hourlyRate: 1500,
      validFrom: '2026-12-01',

      ...overrides,
    }
  }

  function policyInput(
    overrides: Partial<RegisterSurchargeInput> = {}
  ): RegisterSurchargeInput {
    return {
      actorId: 'USR-004',
      actorRole: 'support-coordinator',

      policyId: 'POLICY-TEST-001',
      percentage: 30,
      nightStartTime: '18:00',
      appliesOnWeekends: true,
      validFrom: '2026-12-01',

      ...overrides,
    }
  }

  // T01

  it('registra una nueva tarifa por categoría', () => {
    const result = registerRate(
      state,
      rateInput()
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.configuration).toMatchObject({
      category: 'A',
      hourlyRate: 1500,
      validFrom: '2026-12-01',
    })

    expect(result.state.rates).toHaveLength(
      state.rates.length + 1
    )
  })

  // T02

  it('conserva las tarifas históricas', () => {
    const result = registerRate(
      state,
      rateInput()
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(
      result.state.rates.slice(0, -1)
    ).toEqual(state.rates)
  })

  // T03

  it('no activa una tarifa antes de su vigencia', () => {
    const result = registerRate(
      state,
      rateInput()
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(
      getApplicableRate(
        result.state,
        'A',
        '2026-11-30T23:59:59-06:00'
      )?.hourlyRate
    ).toBe(1200)
  })

  // T04

  it('activa la tarifa desde su fecha de vigencia', () => {
    const result = registerRate(
      state,
      rateInput()
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(
      getApplicableRate(
        result.state,
        'A',
        '2026-12-01T00:00:00-06:00'
      )?.hourlyRate
    ).toBe(1500)
  })

  // T05

  it('no modifica las tarifas de otras categorías', () => {
    const result = registerRate(
      state,
      rateInput()
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(
      getApplicableRate(
        result.state,
        'B',
        '2026-12-01T08:00:00-06:00'
      )?.hourlyRate
    ).toBe(1000)
  })

  // T06

  it('impide registrar tarifas a otros roles', () => {
    const result = registerRate(
      state,
      rateInput({
        actorId: 'USR-003',
        actorRole: 'lab-coordinator',
      })
    )

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: 'UNAUTHORIZED',
      },
    })
  })

  // T07

  it('rechaza tarifas negativas o iguales a cero', () => {
    for (const amount of [-100, 0, NaN, Infinity]) {
      const result = registerRate(
        state,
        rateInput({
          hourlyRate: amount,
        })
      )

      expect(result).toMatchObject({
        ok: false,
        error: {
          code: 'INVALID_RATE',
        },
      })
    }
  })

  // T08

  it('rechaza vigencias anteriores o iguales a la fecha actual', () => {
    for (const date of [
      '2026-10-01',
      '2026-11-28',
    ]) {
      const result = registerRate(
        state,
        rateInput({
          validFrom: date,
        })
      )

      expect(result).toMatchObject({
        ok: false,
        error: {
          code: 'RETROACTIVE_CONFIGURATION',
        },
      })
    }
  })

  it('rechaza vigencia a mitad del mes y valores fuera del contrato', () => {
    expect(registerRate(state, rateInput({ validFrom: '2026-12-15' }))).toMatchObject({ ok: false, error: { code: 'INVALID_EFFECTIVE_DATE' } })
    expect(registerRate(state, rateInput({ hourlyRate: 1000000 }))).toMatchObject({ ok: false, error: { code: 'INVALID_RATE' } })
    expect(registerRate(state, rateInput({ hourlyRate: 1000.123 }))).toMatchObject({ ok: false, error: { code: 'INVALID_RATE' } })
  })

  // T09

  it('rechaza fechas de vigencia inexistentes', () => {
    const result = registerRate(
      state,
      rateInput({
        validFrom: '2026-02-30',
      })
    )

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: 'INVALID_EFFECTIVE_DATE',
      },
    })
  })

  // T10

  it('impide duplicar una tarifa con la misma categoría y vigencia', () => {
    const first = registerRate(
      state,
      rateInput()
    )

    if (!first.ok) {
      throw new Error(first.error.message)
    }

    const second = registerRate(
      first.state,
      rateInput({
        rateId: 'RATE-TEST-002',
        hourlyRate: 1600,
      })
    )

    expect(second).toMatchObject({
      ok: false,
      error: {
        code: 'DUPLICATE_CONFIGURATION',
      },
    })
  })

  // T11

  it('permite registrar diferentes categorías con la misma vigencia', () => {
    const first = registerRate(
      state,
      rateInput()
    )

    if (!first.ok) {
      throw new Error(first.error.message)
    }

    const second = registerRate(
      first.state,
      rateInput({
        rateId: 'RATE-TEST-002',
        category: 'B',
        hourlyRate: 1100,
      })
    )

    expect(second.ok).toBe(true)
  })

  // T12

  it('registra una nueva política de recargo', () => {
    const result = registerSurchargePolicy(
      state,
      policyInput()
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.configuration).toMatchObject({
      percentage: 30,
      nightStartTime: '18:00',
      appliesOnWeekends: true,
      validFrom: '2026-12-01',
    })

    expect(
      result.state.surchargePolicies
    ).toHaveLength(
      state.surchargePolicies.length + 1
    )
  })

  // T13

  it('mantiene vigente la política anterior hasta la nueva fecha', () => {
    const result = registerSurchargePolicy(
      state,
      policyInput()
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(
      getApplicableSurchargePolicy(
        result.state,
        '2026-11-30T23:59:59-06:00'
      )?.percentage
    ).toBe(25)

    expect(
      getApplicableSurchargePolicy(
        result.state,
        '2026-12-01T00:00:00-06:00'
      )?.percentage
    ).toBe(30)
  })

  // T14

  it('rechaza porcentajes fuera del intervalo permitido', () => {
    for (const value of [-1, 101, NaN, Infinity]) {
      const result = registerSurchargePolicy(
        state,
        policyInput({
          percentage: value,
        })
      )

      expect(result).toMatchObject({
        ok: false,
        error: {
          code: 'INVALID_PERCENTAGE',
        },
      })
    }
  })

  // T15

  it('rechaza horarios nocturnos inválidos', () => {
    const result = registerSurchargePolicy(
      state,
      policyInput({
        nightStartTime: '25:00',
      })
    )

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: 'INVALID_NIGHT_START',
      },
    })
  })

  it('rechaza una hora nocturna válida pero distinta de las 18:00', () => {
    expect(registerSurchargePolicy(state, policyInput({
      nightStartTime: '19:00',
    }))).toMatchObject({ ok: false, error: { code: 'INVALID_NIGHT_START' } })
  })

  it('impide desactivar el recargo de fin de semana', () => {
    const original = structuredClone(state)
    expect(registerSurchargePolicy(state, policyInput({
      appliesOnWeekends: false,
    }))).toMatchObject({ ok: false, error: { code: 'WEEKEND_SURCHARGE_REQUIRED' } })
    expect(state).toEqual(original)
  })

  // T16

  it('impide registrar dos políticas con la misma vigencia', () => {
    const first = registerSurchargePolicy(
      state,
      policyInput()
    )

    if (!first.ok) {
      throw new Error(first.error.message)
    }

    const second = registerSurchargePolicy(
      first.state,
      policyInput({
        policyId: 'POLICY-TEST-002',
      })
    )

    expect(second).toMatchObject({
      ok: false,
      error: {
        code: 'DUPLICATE_CONFIGURATION',
      },
    })
  })

  // T17

  it('ordena las configuraciones desde la más reciente', () => {
    const rates = getRateHistory(state)

    const policies = getSurchargeHistory(state)

    expect(rates[0].hourlyRate).toBe(1200)

    expect(policies[0].percentage).toBe(25)
  })

  // T18

  it('distingue configuraciones vigentes, históricas y programadas', () => {
    expect(
      getConfigurationStatus(
        '2026-08-01',
        state.now,
        true
      )
    ).toBe('VIGENTE')

    expect(
      getConfigurationStatus(
        '2026-01-01',
        state.now,
        false
      )
    ).toBe('HISTORICA')

    expect(
      getConfigurationStatus(
        '2026-12-01',
        state.now,
        false
      )
    ).toBe('PROGRAMADA')
  })

  // T19

  it('registra configuraciones sin modificar el estado original', () => {
    const original = structuredClone(state)

    expect(
      registerRate(
        state,
        rateInput()
      ).ok
    ).toBe(true)

    expect(
      registerSurchargePolicy(
        state,
        policyInput()
      ).ok
    ).toBe(true)

    expect(state).toEqual(original)
  })

  // T20

  it('protege las liquidaciones cerradas al registrar nuevas configuraciones', () => {
    state.now =
      '2026-11-01T00:00:00-06:00'

    const closure = closeMonth(
      state,
      {
        actorId: 'USR-004',
        actorRole: 'support-coordinator',
        closureId: 'CLOSE-2026-10',
        year: 2026,
        month: 10,
      }
    )

    if (!closure.ok) {
      throw new Error(
        closure.error.message
      )
    }

    const originalCSV =
      closure.closure.exportedContent

    const rate = registerRate(
      closure.state,
      rateInput()
    )

    if (!rate.ok) {
      throw new Error(rate.error.message)
    }

    const policy = registerSurchargePolicy(
      rate.state,
      policyInput()
    )

    if (!policy.ok) {
      throw new Error(policy.error.message)
    }

    const historicalClosure =
      getMonthlyClosure(
        policy.state,
        2026,
        10
      )

    expect(
      historicalClosure?.totalAmount
    ).toBe(26900)

    expect(
      historicalClosure?.exportedContent
    ).toBe(originalCSV)

    expect(
      calculateMonthlyPayment(
        policy.state,
        2026,
        10
      ).totalAmount
    ).toBe(26900)
  })
})
