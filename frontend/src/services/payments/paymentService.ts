import type { DemoState } from '../../domain/state'
import type { Role } from '../../domain/roles'

import type {
  MonthlyClosure,
  PaymentLine,
} from '../../domain/payments'

import {
  getLocalDateKey,
} from '../../utils/dates'

import {
  calculateMonthlyPayment,
} from './paymentCalculator'

import type {
  PaymentPreview,
  PaymentIncident,
} from './paymentCalculator'

import {
  isValidPaymentPeriod,
  getPreviousPaymentPeriod,
  getMonthlyClosure,
} from './paymentSelectors'

import {
  createPaymentExport,
} from './paymentExporter'

export type CloseMonthInput = {
  actorId: string
  actorRole: Role

  closureId: string

  year: number
  month: number
}

export type PaymentErrorCode =
  | 'UNAUTHORIZED'
  | 'INVALID_PERIOD'
  | 'INVALID_CLOCK'
  | 'INVALID_CLOSURE_DATE'
  | 'PERIOD_ALREADY_CLOSED'
  | 'INVALID_CLOSURE_ID'
  | 'CLOSURE_ALREADY_EXISTS'
  | 'PENDING_INCIDENTS'
  | 'INVALID_PAYMENT_TOTAL'

export type PaymentError = {
  code: PaymentErrorCode
  message: string
  incidents?: PaymentIncident[]
}

export type PaymentResult =
  | {
      ok: true
      state: DemoState
      closure: MonthlyClosure
      preview: PaymentPreview
    }
  | {
      ok: false
      error: PaymentError
    }

export type ClosureEligibility =
  | {
      allowed: true
    }
  | {
      allowed: false
      code: PaymentErrorCode
      message: string
    }

function failure(
  code: PaymentErrorCode,
  message: string,
  incidents?: PaymentIncident[]
): PaymentResult {
  return {
    ok: false,

    error: {
      code,
      message,
      ...(incidents
        ? { incidents }
        : {}),
    },
  }
}

// Validate the requested closure date.

export function getClosureEligibility(
  state: DemoState,
  actorRole: Role,
  year: number,
  month: number
): ClosureEligibility {
  // 1. Validate permissions.

  if (actorRole !== 'support-coordinator') {
    return {
      allowed: false,
      code: 'UNAUTHORIZED',
      message:
        'Solo la coordinación de soporte puede cerrar una liquidación.',
    }
  }

  // 2. Validate the requested period.

  if (!isValidPaymentPeriod(year, month)) {
    return {
      allowed: false,
      code: 'INVALID_PERIOD',
      message:
        'El periodo seleccionado no es válido.',
    }
  }

  // 3. Validate the demonstration clock.

  const now = new Date(
    state.now
  ).getTime()

  if (!Number.isFinite(now)) {
    return {
      allowed: false,
      code: 'INVALID_CLOCK',
      message:
        'La fecha del sistema no es válida.',
    }
  }

  // 4. Prevent duplicate monthly closures.

  if (
    getMonthlyClosure(
      state,
      year,
      month
    )
  ) {
    return {
      allowed: false,
      code: 'PERIOD_ALREADY_CLOSED',
      message:
        'Este periodo ya fue cerrado y no puede modificarse.',
    }
  }

  // 5. The closure is performed on the first
  // day of the following month.

  const localDate = getLocalDateKey(
    state.now
  )

  const day = Number(
    localDate.split('-')[2]
  )

  const previousPeriod =
    getPreviousPaymentPeriod(
      state.now
    )

  const isPreviousMonth =
    previousPeriod.year === year &&
    previousPeriod.month === month

  if (
    day !== 1 ||
    !isPreviousMonth
  ) {
    return {
      allowed: false,
      code: 'INVALID_CLOSURE_DATE',
      message:
        'El cierre debe realizarse el primer día del mes siguiente al periodo liquidado.',
    }
  }

  return {
    allowed: true,
  }
}

// Create an immutable snapshot of payment lines.

function createImmutableLines(
  lines: PaymentLine[]
): ReadonlyArray<Readonly<PaymentLine>> {
  return Object.freeze(
    lines.map(
      (line) =>
        Object.freeze({
          ...line,
        })
    )
  )
}

// Validate financial values before exporting.

function isValidPaymentPreview(
  preview: PaymentPreview
): boolean {
  if (
    !Number.isFinite(preview.totalAmount) ||
    preview.totalAmount < 0
  ) {
    return false
  }

  const validLines = preview.lines.every(
    (line) => {
      const numericValues = [
        line.regularMinutes,
        line.surchargeMinutes,
        line.unpaidMinutes,
        line.regularAmount,
        line.surchargeAmount,
        line.totalAmount,
      ]

      const allValuesValid =
        numericValues.every(
          (value) =>
            Number.isFinite(value) &&
            value >= 0
        )

      const expectedTotalCents =
        Math.round(
          line.regularAmount * 100
        ) +
        Math.round(
          line.surchargeAmount * 100
        )

      const actualTotalCents =
        Math.round(
          line.totalAmount * 100
        )

      return (
        allValuesValid &&
        expectedTotalCents === actualTotalCents
      )
    }
  )

  if (!validLines) {
    return false
  }

  const expectedTotalCents =
    preview.lines.reduce(
      (total, line) =>
        total +
        Math.round(
          line.totalAmount * 100
        ),
      0
    )

  const actualTotalCents = Math.round(
    preview.totalAmount * 100
  )

  return (
    expectedTotalCents === actualTotalCents
  )
}

// Close the requested monthly payment period.

export function closeMonth(
  state: DemoState,
  input: CloseMonthInput
): PaymentResult {
  // 1. Validate closure eligibility.

  const eligibility = getClosureEligibility(
    state,
    input.actorRole,
    input.year,
    input.month
  )

  if (!eligibility.allowed) {
    return failure(
      eligibility.code,
      eligibility.message
    )
  }

  // 2. Validate the closure identifier.

  if (!input.closureId.trim()) {
    return failure(
      'INVALID_CLOSURE_ID',
      'El identificador del cierre no es válido.'
    )
  }

  const duplicatedId =
    state.monthlyClosures.some(
      (closure) =>
        closure.id === input.closureId
    )

  if (duplicatedId) {
    return failure(
      'CLOSURE_ALREADY_EXISTS',
      'Ya existe un cierre con este identificador.'
    )
  }

  // 3. Recalculate the payment using
  // the current application state.

  const preview = calculateMonthlyPayment(
    state,
    input.year,
    input.month
  )

  // 4. Prevent closures with unresolved incidents.

  if (preview.incidents.length > 0) {
    return failure(
      'PENDING_INCIDENTS',
      'Existen incidencias pendientes que deben resolverse antes de cerrar la liquidación.',
      preview.incidents
    )
  }

  // 5. Validate the calculated amounts.

  if (!isValidPaymentPreview(preview)) {
    return failure(
      'INVALID_PAYMENT_TOTAL',
      'Los montos calculados no son válidos.'
    )
  }

  // 6. Create an independent payment snapshot.

  const lines = createImmutableLines(
    preview.lines
  )

  // 7. Generate the export for Becas.

  const paymentExport = createPaymentExport(
    input.year,
    input.month,
    lines
  )

  // 8. Create the immutable closure.

  const closure: MonthlyClosure =
    Object.freeze({
      id: input.closureId,

      year: input.year,
      month: input.month,

      closedAt: state.now,
      closedBy: input.actorId,

      lines,

      totalAmount: preview.totalAmount,

      exportedContent: paymentExport.content,
      exportedFileName: paymentExport.fileName,
    })

  // 9. Return the updated application state.

  return {
    ok: true,

    state: {
      ...state,

      monthlyClosures: [
        ...state.monthlyClosures,
        closure,
      ],
    },

    closure,
    preview,
  }
}
