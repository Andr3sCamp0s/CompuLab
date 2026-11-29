import { PAYMENT_RULES } from '../../domain/payments'
import type { DemoState } from '../../domain/state'

import type {
  AssistantCategory,
} from '../../domain/assistants'

import type {
  Rate,
  SurchargePolicy,
  MonthlyClosure,
} from '../../domain/payments'

import {
  getLocalDateKey,
  getDayOfWeek,
  formatTime,
  timeToMinutes,
} from '../../utils/dates'

export type PaymentPeriod = {
  year: number
  month: number
}

export type PaymentPeriodRange = {
  start: number
  end: number
}

// Validate a monthly payment period.

export function isValidPaymentPeriod(
  year: number,
  month: number
): boolean {
  return (
    Number.isInteger(year) &&
    Number.isInteger(month) &&
    year >= 1900 &&
    year <= 9998 &&
    month >= 1 &&
    month <= 12
  )
}

// Obtain the beginning and end of a month
// using Costa Rica's local time.

export function getPaymentPeriodRange(
  year: number,
  month: number
): PaymentPeriodRange {
  if (!isValidPaymentPeriod(year, month)) {
    throw new RangeError(
      'El periodo de liquidación no es válido.'
    )
  }

  const start =
    Date.UTC(year, month - 1, 1, 6, 0, 0)

  const end =
    Date.UTC(year, month, 1, 6, 0, 0)

  return {
    start,
    end,
  }
}

// Obtain the current month.

export function getCurrentPaymentPeriod(
  referenceDate: string
): PaymentPeriod {
  const [year, month] = getLocalDateKey(
    referenceDate
  )
    .split('-')
    .map(Number)

  return {
    year,
    month,
  }
}

// Obtain the previous month.

export function getPreviousPaymentPeriod(
  referenceDate: string
): PaymentPeriod {
  const current = getCurrentPaymentPeriod(
    referenceDate
  )

  if (current.month === 1) {
    return {
      year: current.year - 1,
      month: 12,
    }
  }

  return {
    year: current.year,
    month: current.month - 1,
  }
}

// Format a month and year for the interface.

export function formatPaymentPeriod(
  year: number,
  month: number
): string {
  const { start } = getPaymentPeriodRange(
    year,
    month
  )

  return new Intl.DateTimeFormat('es-CR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Costa_Rica',
  }).format(new Date(start))
}

// Obtain the effective date of a rate or policy.
// Date-only values are interpreted in Costa Rica.

function getEffectiveTimestamp(
  value: string
): number {
  const normalized =
    /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? `${value}T00:00:00-06:00`
      : value

  return new Date(normalized).getTime()
}

// Obtain the rate in effect at a particular date.

export function getApplicableRate(
  state: DemoState,
  category: AssistantCategory,
  referenceDate: string
): Rate | undefined {
  const reference = new Date(
    referenceDate
  ).getTime()

  return state.rates
    .filter(
      (rate) =>
        rate.category === category &&
        getEffectiveTimestamp(rate.validFrom) <= reference
    )
    .sort(
      (a, b) =>
        getEffectiveTimestamp(b.validFrom) -
        getEffectiveTimestamp(a.validFrom)
    )[0]
}

// Obtain the surcharge policy in effect
// at a particular date.

export function getApplicableSurchargePolicy(
  state: DemoState,
  referenceDate: string
): SurchargePolicy | undefined {
  const reference = new Date(
    referenceDate
  ).getTime()

  return state.surchargePolicies
    .filter(
      (policy) =>
        getEffectiveTimestamp(policy.validFrom) <= reference
    )
    .sort(
      (a, b) =>
        getEffectiveTimestamp(b.validFrom) -
        getEffectiveTimestamp(a.validFrom)
    )[0]
}

// Determine whether a shift qualifies for a surcharge.

export function shiftQualifiesForSurcharge(
  shiftStartAt: string,
  policy: SurchargePolicy
): boolean {
  // The percentage affects the amount, not eligibility.
  // Keep the existing signature for callers.
  void policy

  const day = getDayOfWeek(
    shiftStartAt
  )

  const startsAt = timeToMinutes(
    formatTime(shiftStartAt)
  )

  const nightStartsAt = timeToMinutes(
    PAYMENT_RULES.NIGHT_START_TIME
  )

  const isNightShift =
    startsAt >= nightStartsAt

  const isWeekendShift =
    (
      day === 'SATURDAY' ||
      day === 'SUNDAY'
    )

  return isNightShift || isWeekendShift
}

// Find a monthly closure.

export function getMonthlyClosure(
  state: DemoState,
  year: number,
  month: number
): MonthlyClosure | undefined {
  return state.monthlyClosures.find(
    (closure) =>
      closure.year === year &&
      closure.month === month
  )
}

// Check whether a period is already closed.

export function isPaymentPeriodClosed(
  state: DemoState,
  year: number,
  month: number
): boolean {
  return Boolean(
    getMonthlyClosure(
      state,
      year,
      month
    )
  )
}

// Obtain closed periods from newest to oldest.

export function getMonthlyClosures(
  state: DemoState
): MonthlyClosure[] {
  return [...state.monthlyClosures].sort(
    (a, b) =>
      b.year - a.year ||
      b.month - a.month
  )
}

// Format monetary amounts in Costa Rican colones.

export function formatCurrency(
  amount: number
): string {
  return new Intl.NumberFormat('es-CR', {
    style: 'currency',
    currency: 'CRC',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

// Format minutes as hours and minutes.

export function formatWorkedHours(
  minutes: number
): string {
  const roundedMinutes = Math.round(minutes)

  const hours = Math.floor(
    roundedMinutes / 60
  )

  const remainingMinutes =
    roundedMinutes % 60

  if (remainingMinutes === 0) {
    return `${hours} h`
  }

  if (hours === 0) {
    return `${remainingMinutes} min`
  }

  return `${hours} h ${remainingMinutes} min`
}
