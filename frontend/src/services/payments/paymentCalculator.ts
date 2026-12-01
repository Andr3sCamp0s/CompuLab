import { PAYMENT_RULES } from '../../domain/payments'
import type { DemoState } from '../../domain/state'
import type { Assistant } from '../../domain/assistants'
import type { Shift } from '../../domain/schedules'

import type {
  PaymentLine,
} from '../../domain/payments'

import {
  getWeekRange,
} from '../../utils/dates'

import {
  getPaymentPeriodRange,
  getApplicableRate,
  getApplicableSurchargePolicy,
  shiftQualifiesForSurcharge,
} from './paymentSelectors'

const MINUTE_MS = 60000

export type PaymentIncidentCode =
  | 'INCOMPLETE_ATTENDANCE'
  | 'INVALID_ATTENDANCE'
  | 'SHIFT_NOT_FOUND'
  | 'ASSISTANT_NOT_FOUND'
  | 'ASSISTANT_MISMATCH'
  | 'MISSING_RATE'
  | 'MISSING_SURCHARGE_POLICY'
  | 'INVALID_PAYMENT_CONFIGURATION'

export type PaymentIncident = {
  code: PaymentIncidentCode
  attendanceId: string
  assistantId: string
  message: string
}

export type WeeklyExcess = {
  assistantId: string
  assistantName: string
  weekStart: string
  unpaidMinutes: number
}

export type PaymentPreview = {
  year: number
  month: number

  lines: PaymentLine[]

  totalRegularMinutes: number
  totalSurchargeMinutes: number
  totalUnpaidMinutes: number
  totalWorkedMinutes: number
  totalPaidMinutes: number

  totalRegularAmount: number
  totalSurchargeAmount: number
  totalAmount: number

  incidents: PaymentIncident[]
  weeklyExcesses: WeeklyExcess[]
}

type AttendanceSegment = {
  attendanceId: string
  assistant: Assistant
  shift: Shift
  start: number
  end: number
}

type PaymentAccumulator = {
  assistant: Assistant

  regularMinutes: number
  surchargeMinutes: number
  unpaidMinutes: number

  hourlyRate: number
  surchargePercentage: number
  regularAmountCents: number
  surchargeAmountCents: number
}

function roundCurrency(
  amount: number
): number {
  return Math.round(
    (amount + Number.EPSILON) * 100
  ) / 100
}

function overlapsPeriod(
  start: number,
  end: number,
  periodStart: number,
  periodEnd: number
): boolean {
  return (
    start < periodEnd &&
    end > periodStart
  )
}

// Create a new accumulator for an assistant.

function createAccumulator(
  assistant: Assistant, hourlyRate: number, surchargePercentage: number
): PaymentAccumulator {
  return {
    assistant, hourlyRate, surchargePercentage,

    regularMinutes: 0,
    surchargeMinutes: 0,
    unpaidMinutes: 0,

    regularAmountCents: 0,
    surchargeAmountCents: 0,
  }
}

// Calculate the monthly payment preview.

export function calculateMonthlyPayment(
  state: DemoState,
  year: number,
  month: number
): PaymentPreview {
  const period = getPaymentPeriodRange(
    year,
    month
  )

  const now = new Date(
    state.now
  ).getTime()

  const incidents: PaymentIncident[] = []

  const segments: AttendanceSegment[] = []

  const accumulators =
    new Map<string, PaymentAccumulator>()

  const weeklyWorkedMinutes =
    new Map<string, number>()

  const weeklyExcesses =
    new Map<string, WeeklyExcess>()

  // Include the entire first week of the month.
  // Hours worked before the month may consume
  // part of the assistant's weekly limit.

  const firstWeek = getWeekRange(
    new Date(period.start).toISOString()
  )

  const calculationStart = firstWeek.start

  const calculationEnd = Math.min(
    period.end,
    now
  )

  // 1. Validate attendance records.

  for (const record of state.attendance) {
    const shift = state.shifts.find(
      (item) =>
        item.id === record.shiftId
    )

    const assistant = state.assistants.find(
      (item) =>
        item.id === record.assistantId
    )

    const start = new Date(
      record.checkIn
    ).getTime()

    const end =
      record.checkOut === null
        ? NaN
        : new Date(
            record.checkOut
          ).getTime()

    // Determine whether the attendance or its
    // scheduled shift is relevant to this period.

    const shiftStart = shift
      ? new Date(shift.startAt).getTime()
      : NaN

    const shiftEnd = shift
      ? new Date(shift.endAt).getTime()
      : NaN

    const referenceStart =
      Number.isFinite(start)
        ? start
        : shiftStart

    const referenceEnd =
      Number.isFinite(end) &&
      end > referenceStart
        ? end
        : Math.max(
            referenceStart + MINUTE_MS,
            Number.isFinite(shiftEnd)
              ? shiftEnd
              : referenceStart + MINUTE_MS
          )

    const isRelevant =
      overlapsPeriod(
        referenceStart,
        referenceEnd,
        calculationStart,
        period.end
      ) ||
      overlapsPeriod(
        shiftStart,
        shiftEnd,
        calculationStart,
        period.end
      )

    if (!isRelevant) {
      continue
    }

    function addIncident(
      code: PaymentIncidentCode,
      message: string
    ) {
      incidents.push({
        code,
        attendanceId: record.id,
        assistantId: record.assistantId,
        message,
      })
    }

    if (!shift) {
      addIncident(
        'SHIFT_NOT_FOUND',
        'La asistencia no tiene un turno asociado válido.'
      )

      continue
    }

    if (!assistant) {
      addIncident(
        'ASSISTANT_NOT_FOUND',
        'No se encontró el asistente asociado a la asistencia.'
      )

      continue
    }

    if (
      shift.assistantId !== assistant.id
    ) {
      addIncident(
        'ASSISTANT_MISMATCH',
        'El asistente registrado no coincide con el responsable del turno.'
      )

      continue
    }

    if (
      !Number.isFinite(start) ||
      start > now
    ) {
      addIncident(
        'INVALID_ATTENDANCE',
        'La fecha de entrada no es válida.'
      )

      continue
    }

    if (record.checkOut === null) {
      addIncident(
        'INCOMPLETE_ATTENDANCE',
        `${assistant.name} tiene una asistencia sin salida registrada.`
      )

      continue
    }

    if (
      !Number.isFinite(end) ||
      end <= start ||
      end > now
    ) {
      addIncident(
        'INVALID_ATTENDANCE',
        'El intervalo de asistencia no es válido.'
      )

      continue
    }

    // Clip attendance to the calculation window.

    const clippedStart = Math.max(
      start,
      calculationStart
    )

    const clippedEnd = Math.min(
      end,
      calculationEnd
    )

    if (clippedEnd <= clippedStart) {
      continue
    }

    // Split attendance into weekly segments.
    // This allows each week to have an independent
    // limit even when a record crosses a boundary.

    let cursor = clippedStart

    while (cursor < clippedEnd) {
      const week = getWeekRange(
        new Date(cursor).toISOString()
      )

      const segmentEnd = Math.min(
        clippedEnd,
        week.end
      )

      segments.push({
        attendanceId: record.id,
        assistant,
        shift,
        start: cursor,
        end: segmentEnd,
      })

      cursor = segmentEnd
    }
  }

  // 2. Process worked intervals chronologically.

  segments.sort(
    (a, b) =>
      a.start - b.start ||
      a.attendanceId.localeCompare(
        b.attendanceId
      )
  )

  // Track the end of each assistant's previous
  // attendance to detect overlapping records.

  const lastAttendanceEnd =
    new Map<string, number>()

  for (const segment of segments) {
    const {
      assistant,
      shift,
      attendanceId,
      start,
      end,
    } = segment

    const previousEnd =
      lastAttendanceEnd.get(assistant.id)

    if (
      previousEnd !== undefined &&
      start < previousEnd
    ) {
      incidents.push({
        code: 'INVALID_ATTENDANCE',
        attendanceId,
        assistantId: assistant.id,
        message:
          'Se detectaron registros de asistencia traslapados.',
      })

      // Do not count the overlapping interval twice.

      if (end > previousEnd) {
        lastAttendanceEnd.set(
          assistant.id,
          end
        )
      }

      continue
    }

    lastAttendanceEnd.set(
      assistant.id,
      end
    )

    const week = getWeekRange(
      new Date(start).toISOString()
    )

    const weekKey =
      `${assistant.id}:${week.start}`

    const workedMinutes =
      (end - start) / MINUTE_MS

    const alreadyWorked =
      weeklyWorkedMinutes.get(
        weekKey
      ) ?? 0

    const weeklyLimit =
      assistant.weeklyHourLimit * 60

    if (
      !Number.isFinite(weeklyLimit) ||
      weeklyLimit < 0
    ) {
      incidents.push({
        code: 'INVALID_PAYMENT_CONFIGURATION',
        attendanceId,
        assistantId: assistant.id,
        message:
          'El tope semanal del asistente no es válido.',
      })

      continue
    }

    // Determine how much of the weekly limit remains.

    const remainingPaidMinutes = Math.max(
      0,
      weeklyLimit - alreadyWorked
    )

    const paidMinutes = Math.min(
      workedMinutes,
      remainingPaidMinutes
    )

    weeklyWorkedMinutes.set(
      weekKey,
      alreadyWorked + workedMinutes
    )

    // Paid minutes are assigned chronologically.
    // The beginning of a worked interval is paid
    // until the weekly limit is reached.

    const paidEnd =
      start + paidMinutes * MINUTE_MS

    // Intersect the attendance with the selected month.

    const monthlyStart = Math.max(
      start,
      period.start
    )

    const monthlyEnd = Math.min(
      end,
      period.end
    )

    if (monthlyEnd <= monthlyStart) {
      continue
    }

    const monthlyWorkedMinutes =
      (monthlyEnd - monthlyStart) /
      MINUTE_MS

    const monthlyPaidMinutes = Math.max(
      0,
      (
        Math.min(
          monthlyEnd,
          paidEnd
        ) - monthlyStart
      ) / MINUTE_MS
    )

    const monthlyUnpaidMinutes =
      monthlyWorkedMinutes -
      monthlyPaidMinutes

    // 3. Obtain applicable payment configuration.

    const rate = getApplicableRate(
      state,
      assistant.category,
      new Date(period.start).toISOString()
    )

    const policy = getApplicableSurchargePolicy(
      state,
      new Date(period.start).toISOString()
    )

    if (!rate) {
      incidents.push({
        code: 'MISSING_RATE',
        attendanceId,
        assistantId: assistant.id,
        message:
          `No existe una tarifa vigente para la categoría ${assistant.category}.`,
      })

      continue
    }

    if (!policy) {
      incidents.push({
        code: 'MISSING_SURCHARGE_POLICY',
        attendanceId,
        assistantId: assistant.id,
        message:
          'No existe una política de recargo vigente para el turno.',
      })

      continue
    }

    if (
      !Number.isFinite(rate.hourlyRate) ||
      rate.hourlyRate <= 0 || rate.hourlyRate > 999999.99 ||
      !Number.isFinite(policy.percentage) ||
      policy.percentage < 0 ||
      policy.percentage > 100 ||
      policy.nightStartTime !== PAYMENT_RULES.NIGHT_START_TIME ||
      policy.appliesOnWeekends !== true
    ) {
      incidents.push({
        code: 'INVALID_PAYMENT_CONFIGURATION',
        attendanceId,
        assistantId: assistant.id,
        message:
          'La tarifa o política de recargo no es válida.',
      })

      continue
    }

    const qualifiesForSurcharge =
      shiftQualifiesForSurcharge(
        shift.startAt,
        policy
      )

    let accumulator = accumulators.get(
      assistant.id
    )

    if (!accumulator) {
      accumulator = createAccumulator(
        assistant, rate.hourlyRate, policy.percentage
      )

      accumulators.set(
        assistant.id,
        accumulator
      )
    }

    const hourlyRateCents = Math.round(
      rate.hourlyRate * 100
    )

    const baseAmountCents =
      monthlyPaidMinutes / 60 *
      hourlyRateCents

    // 4. Accumulate ordinary or surcharge payment.

    if (qualifiesForSurcharge) {
      accumulator.surchargeMinutes +=
        monthlyPaidMinutes

      accumulator.surchargeAmountCents +=
        baseAmountCents *
        (1 + policy.percentage / 100)
    } else {
      accumulator.regularMinutes +=
        monthlyPaidMinutes

      accumulator.regularAmountCents +=
        baseAmountCents
    }

    // 5. Record unpaid excess.

    accumulator.unpaidMinutes +=
      monthlyUnpaidMinutes

    if (monthlyUnpaidMinutes > 0) {
      const excess = weeklyExcesses.get(
        weekKey
      )

      if (excess) {
        excess.unpaidMinutes +=
          monthlyUnpaidMinutes
      } else {
        weeklyExcesses.set(
          weekKey,
          {
            assistantId: assistant.id,
            assistantName: assistant.name,
            weekStart: new Date(
              week.start
            ).toISOString(),
            unpaidMinutes:
              monthlyUnpaidMinutes,
          }
        )
      }
    }
  }

  // 6. Generate the payment lines.

  const lines: PaymentLine[] =
    Array.from(
      accumulators.values()
    )
      .map((accumulator): PaymentLine => {
        const regularAmount =
          Math.round(
            accumulator.regularAmountCents
          ) / 100

        const surchargeAmount =
          Math.round(
            accumulator.surchargeAmountCents
          ) / 100

        return {
          id:
            `PAY-${year}-${String(month).padStart(2, '0')}-${accumulator.assistant.id}`,

          assistantId:
            accumulator.assistant.id,

          assistantName:
            accumulator.assistant.name,

          category:
            accumulator.assistant.category,
          studentId: accumulator.assistant.studentId,
          hourlyRate: accumulator.hourlyRate,
          surchargePercentage: accumulator.surchargePercentage,

          regularMinutes:
            accumulator.regularMinutes,

          surchargeMinutes:
            accumulator.surchargeMinutes,

          unpaidMinutes:
            accumulator.unpaidMinutes,

          regularAmount,

          surchargeAmount,

          totalAmount: roundCurrency(
            regularAmount +
            surchargeAmount
          ),
        }
      })
      .sort(
        (a, b) =>
          a.assistantName.localeCompare(
            b.assistantName,
            'es'
          )
      )

  // 7. Calculate period totals.

  const totalRegularMinutes = lines.reduce(
    (total, line) =>
      total + line.regularMinutes,
    0
  )

  const totalSurchargeMinutes = lines.reduce(
    (total, line) =>
      total + line.surchargeMinutes,
    0
  )

  const totalUnpaidMinutes = lines.reduce(
    (total, line) =>
      total + line.unpaidMinutes,
    0
  )

  const totalPaidMinutes =
    totalRegularMinutes +
    totalSurchargeMinutes

  const totalWorkedMinutes =
    totalPaidMinutes +
    totalUnpaidMinutes

  const totalRegularAmount = roundCurrency(
    lines.reduce(
      (total, line) =>
        total + line.regularAmount,
      0
    )
  )

  const totalSurchargeAmount = roundCurrency(
    lines.reduce(
      (total, line) =>
        total + line.surchargeAmount,
      0
    )
  )

  const totalAmount = roundCurrency(
    totalRegularAmount +
    totalSurchargeAmount
  )

  // 8. Return the preview without changing state.

  return {
    year,
    month,

    lines,

    totalRegularMinutes,
    totalSurchargeMinutes,
    totalUnpaidMinutes,
    totalWorkedMinutes,
    totalPaidMinutes,

    totalRegularAmount,
    totalSurchargeAmount,
    totalAmount,

    incidents,

    weeklyExcesses: Array.from(
      weeklyExcesses.values()
    ),
  }
}
