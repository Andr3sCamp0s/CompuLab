import { PAYMENT_RULES } from '../../domain/payments'
import type { DemoState } from '../../domain/state'
import type { Role } from '../../domain/roles'
import type { AssistantCategory } from '../../domain/assistants'

import type {
  Rate,
  SurchargePolicy,
} from '../../domain/payments'

import {
  getLocalDateKey,
} from '../../utils/dates'

type PolicyActor = {
  actorId: string
  actorRole: Role
}

export type RegisterRateInput = PolicyActor & {
  rateId: string
  category: AssistantCategory
  hourlyRate: number
  validFrom: string
}

export type RegisterSurchargeInput = PolicyActor & {
  policyId: string
  percentage: number
  nightStartTime: string
  appliesOnWeekends: boolean
  validFrom: string
}

export type PolicyErrorCode =
  | 'UNAUTHORIZED'
  | 'INVALID_ID'
  | 'DUPLICATE_ID'
  | 'INVALID_CATEGORY'
  | 'INVALID_RATE'
  | 'INVALID_PERCENTAGE'
  | 'INVALID_NIGHT_START'
  | 'WEEKEND_SURCHARGE_REQUIRED'
  | 'INVALID_EFFECTIVE_DATE'
  | 'RETROACTIVE_CONFIGURATION'
  | 'DUPLICATE_CONFIGURATION'
  | 'INVALID_CLOCK'

type PolicyFailure = {
  ok: false
  error: {
    code: PolicyErrorCode
    message: string
  }
}

export type PolicyResult<T> =
  | {
      ok: true
      state: DemoState
      configuration: T
    }
  | PolicyFailure

function failure(
  code: PolicyErrorCode,
  message: string
): PolicyFailure {
  return {
    ok: false,
    error: {
      code,
      message,
    },
  }
}

function isValidDate(
  value: string
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const date = new Date(
    `${value}T00:00:00Z`
  )

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  )
}

function normalizeEffectiveDate(
  value: string
): string {
  if (isValidDate(value)) {
    return value
  }

  const timestamp = new Date(value).getTime()

  return Number.isFinite(timestamp)
    ? getLocalDateKey(value)
    : value
}

function validateCommon(
  state: DemoState,
  actor: PolicyActor,
  id: string,
  validFrom: string
): PolicyFailure | null {
  if (actor.actorRole !== 'support-coordinator') {
    return failure(
      'UNAUTHORIZED',
      'Solo la coordinación de soporte puede administrar tarifas y políticas.'
    )
  }

  if (!id.trim()) {
    return failure(
      'INVALID_ID',
      'El identificador de la configuración no es válido.'
    )
  }

  if (!Number.isFinite(new Date(state.now).getTime())) {
    return failure(
      'INVALID_CLOCK',
      'La fecha del sistema no es válida.'
    )
  }

  if (!isValidDate(validFrom)) {
    return failure(
      'INVALID_EFFECTIVE_DATE',
      'La fecha de vigencia no es válida.'
    )
  }

  const today = getLocalDateKey(state.now)

  if (validFrom <= today) {
    return failure(
      'RETROACTIVE_CONFIGURATION',
      'La vigencia debe comenzar el primer día de un mes futuro.'
    )
  }

  if (!validFrom.endsWith('-01')) return failure('INVALID_EFFECTIVE_DATE', 'La vigencia debe comenzar el primer día del mes.')
  return null
}

// Register a new hourly rate.

export function registerRate(
  state: DemoState,
  input: RegisterRateInput
): PolicyResult<Rate> {
  const validation = validateCommon(
    state,
    input,
    input.rateId,
    input.validFrom
  )

  if (validation) {
    return validation
  }

  if (
    input.category !== 'A' &&
    input.category !== 'B'
  ) {
    return failure(
      'INVALID_CATEGORY',
      'La categoría seleccionada no es válida.'
    )
  }

  if (
    !Number.isFinite(input.hourlyRate) ||
    input.hourlyRate <= 0 || input.hourlyRate > 999999.99 ||
    Math.abs(input.hourlyRate * 100 - Math.round(input.hourlyRate * 100)) > 1e-7 ||
    !Number.isSafeInteger(
      Math.round(input.hourlyRate * 100)
    )
  ) {
    return failure(
      'INVALID_RATE',
      'La tarifa debe ser un monto positivo válido.'
    )
  }

  const hourlyRate =
    Math.round(input.hourlyRate * 100) / 100

  if (hourlyRate <= 0) {
    return failure(
      'INVALID_RATE',
      'La tarifa debe ser mayor que cero después del redondeo.'
    )
  }

  if (
    state.rates.some(
      (rate) => rate.id === input.rateId
    )
  ) {
    return failure(
      'DUPLICATE_ID',
      'Ya existe una tarifa con este identificador.'
    )
  }

  const duplicated = state.rates.some(
    (rate) =>
      rate.category === input.category &&
      normalizeEffectiveDate(rate.validFrom) ===
        input.validFrom
  )

  if (duplicated) {
    return failure(
      'DUPLICATE_CONFIGURATION',
      'Ya existe una tarifa para esta categoría y fecha de vigencia.'
    )
  }

  const rate: Rate = {
    id: input.rateId,
    category: input.category,
    hourlyRate,
    validFrom: input.validFrom,
  }

  return {
    ok: true,
    configuration: rate,

    state: {
      ...state,

      rates: [
        ...state.rates,
        rate,
      ],
    },
  }
}

// Register a new surcharge policy.

export function registerSurchargePolicy(
  state: DemoState,
  input: RegisterSurchargeInput
): PolicyResult<SurchargePolicy> {
  const validation = validateCommon(
    state,
    input,
    input.policyId,
    input.validFrom
  )

  if (validation) {
    return validation
  }

  if (
    !Number.isFinite(input.percentage) ||
    input.percentage < 0 ||
    input.percentage > 100 ||
    Math.abs(input.percentage * 100 - Math.round(input.percentage * 100)) > 1e-7
  ) {
    return failure(
      'INVALID_PERCENTAGE',
      'El porcentaje de recargo debe estar entre 0 y 100.'
    )
  }

  if (input.nightStartTime !== PAYMENT_RULES.NIGHT_START_TIME) {
    return failure(
      'INVALID_NIGHT_START',
      'El recargo nocturno debe iniciar a las 18:00.'
    )
  }

  if (input.appliesOnWeekends !== true) {
    return failure(
      'WEEKEND_SURCHARGE_REQUIRED',
      'El recargo de sábado y domingo es obligatorio.'
    )
  }

  if (
    state.surchargePolicies.some(
      (policy) => policy.id === input.policyId
    )
  ) {
    return failure(
      'DUPLICATE_ID',
      'Ya existe una política con este identificador.'
    )
  }

  const duplicated =
    state.surchargePolicies.some(
      (policy) =>
        normalizeEffectiveDate(policy.validFrom) ===
        input.validFrom
    )

  if (duplicated) {
    return failure(
      'DUPLICATE_CONFIGURATION',
      'Ya existe una política para esta fecha de vigencia.'
    )
  }

  const policy: SurchargePolicy = {
    id: input.policyId,

    percentage:
      Math.round(input.percentage * 100) / 100,

    nightStartTime: PAYMENT_RULES.NIGHT_START_TIME,

    appliesOnWeekends: true,

    validFrom: input.validFrom,
  }

  return {
    ok: true,
    configuration: policy,

    state: {
      ...state,

      surchargePolicies: [
        ...state.surchargePolicies,
        policy,
      ],
    },
  }
}

// Return rates from newest to oldest.

export function getRateHistory(
  state: DemoState
): Rate[] {
  return [...state.rates].sort(
    (a, b) =>
      normalizeEffectiveDate(b.validFrom)
        .localeCompare(
          normalizeEffectiveDate(a.validFrom)
        ) ||
      a.category.localeCompare(b.category)
  )
}

// Return surcharge policies from newest to oldest.

export function getSurchargeHistory(
  state: DemoState
): SurchargePolicy[] {
  return [...state.surchargePolicies].sort(
    (a, b) =>
      normalizeEffectiveDate(b.validFrom)
        .localeCompare(
          normalizeEffectiveDate(a.validFrom)
        )
  )
}

export type ConfigurationStatus =
  | 'VIGENTE'
  | 'PROGRAMADA'
  | 'HISTORICA'

export function getConfigurationStatus(
  validFrom: string,
  now: string,
  isCurrent: boolean
): ConfigurationStatus {
  const effectiveDate =
    normalizeEffectiveDate(validFrom)

  const today = getLocalDateKey(now)

  if (effectiveDate > today) {
    return 'PROGRAMADA'
  }

  return isCurrent
    ? 'VIGENTE'
    : 'HISTORICA'
}
