import { recordOperationalNotices } from '../events/operationalEvents'
import type { DemoState } from '../../domain/state'
import type { Shift } from '../../domain/schedules'

import type {
  Reservation,
  CancellationReason,
} from '../../domain/reservations'

import {
  RESERVATION_RULES,
} from '../../domain/reservations'

import {
  hasLaboratoryCoverage,
} from '../reservations/reservationSelectors'

import {
  getPaymentPeriodRange,
} from '../payments/paymentSelectors'

import {
  processExpiredOffers,
  getOfferDeadline,
} from '../schedules/shiftOfferService'

export function getCheckInDeadline(
  reservation: Reservation
): number {
  const start = new Date(
    reservation.startAt
  ).getTime()

  const end = new Date(
    reservation.endAt
  ).getTime()

  return Math.min(
    start +
      RESERVATION_RULES.NO_SHOW_TOLERANCE_MINUTES *
      60000,
    end
  )
}

function getCancellationReason(
  state: DemoState,
  reservation: Reservation
): CancellationReason | null {
  const now = new Date(state.now).getTime()

  const start = new Date(
    reservation.startAt
  ).getTime()

  const end = new Date(
    reservation.endAt
  ).getTime()

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= now
  ) {
    return null
  }

  const machine = state.machines.find(
    (item) =>
      item.id === reservation.machineId
  )

  if (
    !machine ||
    machine.status === 'FUERA_DE_SERVICIO'
  ) {
    return 'MAQUINA_FUERA_DE_SERVICIO'
  }

  const remainingStart = new Date(
    Math.max(start, now)
  ).toISOString()

  return hasLaboratoryCoverage(
    state,
    machine.laboratoryId,
    remainingStart,
    reservation.endAt
  )
    ? null
    : 'TURNO_NO_CUBIERTO'
}

export function processReservationEvents(
  state: DemoState
): DemoState {
  const now = new Date(state.now).getTime()

  if (!Number.isFinite(now)) {
    return state
  }

  let changed = false

  const reservations = state.reservations.map(
    (reservation): Reservation => {
      if (reservation.status !== 'ACTIVA') {
        return reservation
      }

      const reason = getCancellationReason(
        state,
        reservation
      )

      if (reason) {
        changed = true

        return {
          ...reservation,
          status: 'CANCELADA',
          cancellationReason: reason,
        }
      }

      if (
        now >= getCheckInDeadline(reservation)
      ) {
        changed = true

        return {
          ...reservation,
          status: 'LIBERADA',
        }
      }

      return reservation
    }
  )

  return changed
    ? recordOperationalNotices(state, {
        ...state,
        reservations,
      })
    : state
}

export function processUncoveredShifts(
  state: DemoState
): DemoState {
  const now = new Date(state.now).getTime()

  if (!Number.isFinite(now)) {
    return state
  }

  let changed = false

  const shifts = state.shifts.map(
    (shift): Shift => {
      if (shift.status !== 'ASIGNADO') {
        return shift
      }

      const start = new Date(
        shift.startAt
      ).getTime()

      const end = new Date(
        shift.endAt
      ).getTime()

      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        now < end
      ) {
        return shift
      }

      const belongsToClosedPeriod =
        state.monthlyClosures.some(
          (closure) => {
            const period = getPaymentPeriodRange(
              closure.year,
              closure.month
            )

            return (
              start < period.end &&
              end > period.start
            )
          }
        )

      if (belongsToClosedPeriod) {
        return shift
      }

      const hasAttendance = state.attendance.some(
        (record) =>
          record.shiftId === shift.id
      )

      if (hasAttendance) {
        return shift
      }

      changed = true

      return {
        ...shift,
        status: 'NO_CUBIERTO',
      }
    }
  )

  return changed
    ? recordOperationalNotices(state, {
        ...state,
        shifts,
      })
    : state
}

export function processDemoEvents(
  state: DemoState
): DemoState {
  const withUpdatedOffers =
    processExpiredOffers(state)

  const withUpdatedShifts =
    processUncoveredShifts(
      withUpdatedOffers
    )

  return processReservationEvents(
    withUpdatedShifts
  )
}

export function advanceDemoClock(
  state: DemoState,
  minutes: number
): DemoState {
  if (
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    return state
  }

  const currentTime = new Date(
    state.now
  ).getTime()

  const nextTime =
    currentTime + minutes * 60000

  if (
    !Number.isFinite(nextTime) ||
    Math.abs(nextTime) > 8640000000000000
  ) {
    return state
  }

  const checkpoints = new Set<number>([
    nextTime,
  ])

  function addCheckpoint(
    timestamp: number
  ) {
    if (
      Number.isFinite(timestamp) &&
      timestamp > currentTime &&
      timestamp <= nextTime
    ) {
      checkpoints.add(timestamp)
    }
  }

  // Reservation check-in deadlines.

  for (const reservation of state.reservations) {
    if (reservation.status === 'ACTIVA') {
      addCheckpoint(
        getCheckInDeadline(reservation)
      )
    }
  }

  // Shift coverage boundaries.

  for (const shift of state.shifts) {
    if (
      shift.status === 'ASIGNADO' ||
      shift.status === 'EN_CURSO'
    ) {
      addCheckpoint(
        new Date(shift.endAt).getTime()
      )
    }
  }

  // Shift offer expiration deadlines.

  for (const offer of state.shiftOffers) {
    if (
      offer.status !== 'ABIERTA' &&
      offer.status !== 'TOMADA'
    ) {
      continue
    }

    const shift = state.shifts.find(
      (item) =>
        item.id === offer.shiftId
    )

    if (!shift) {
      continue
    }

    const deadline =
      offer.status === 'ABIERTA'
        ? getOfferDeadline(shift)
        : new Date(
            shift.startAt
          ).getTime()

    addCheckpoint(deadline)
  }

  let currentState = processDemoEvents(
    state
  )

  const orderedCheckpoints =
    [...checkpoints].sort(
      (a, b) => a - b
    )

  for (const timestamp of orderedCheckpoints) {
    currentState = processDemoEvents({
      ...currentState,
      now: new Date(timestamp).toISOString(),
    })
  }

  return currentState
}
