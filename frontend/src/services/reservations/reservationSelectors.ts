import type { DemoState } from '../../domain/state'
import type { Reservation } from '../../domain/reservations'
import type { Machine } from '../../domain/laboratories'

import {
  RESERVATION_RULES,
} from '../../domain/reservations'

import {
  getWeekRange,
  intervalsOverlap,
} from '../../utils/dates'

export type MachineAvailability =
  | 'LIBRE'
  | 'RESERVADA'
  | 'FUERA_DE_SERVICIO'
  | 'SIN_COBERTURA'
  | 'HORARIO_INVALIDO'

// Obtain all reservations belonging to a student.

export function getStudentReservations(
  state: DemoState,
  studentId: string
): Reservation[] {
  return state.reservations
    .filter(
      (reservation) =>
        reservation.studentId === studentId
    )
    .sort(
      (a, b) =>
        new Date(b.startAt).getTime() -
        new Date(a.startAt).getTime()
    )
}

// Determine whether a reservation is still active.

export function isActiveReservation(
  reservation: Reservation
): boolean {
  return (
    reservation.status === 'ACTIVA' ||
    reservation.status === 'EN_USO'
  )
}

// Obtain the student's active reservations.

export function getActiveReservations(
  state: DemoState,
  studentId: string
): Reservation[] {
  return state.reservations.filter(
    (reservation) =>
      reservation.studentId === studentId &&
      isActiveReservation(reservation)
  )
}

// Calculate the reserved minutes within a week.

export function getWeeklyReservedMinutes(
  state: DemoState,
  studentId: string,
  referenceDate: string
): number {
  const { start, end } = getWeekRange(referenceDate)

  return state.reservations
    .filter(
      (reservation) =>
        reservation.studentId === studentId &&
        reservation.status !== 'CANCELADA'
    )
    .reduce((total, reservation) => {
      const reservationStart = new Date(
        reservation.startAt
      ).getTime()

      const reservationEnd = new Date(
        reservation.endAt
      ).getTime()

      const overlapStart = Math.max(
        start,
        reservationStart
      )

      const overlapEnd = Math.min(
        end,
        reservationEnd
      )

      const minutes = Math.max(
        0,
        (overlapEnd - overlapStart) / 60000
      )

      return total + minutes
    }, 0)
}

// Calculate the student's remaining weekly quota.

export function getRemainingReservationMinutes(
  state: DemoState,
  studentId: string,
  referenceDate: string
): number {
  const reservedMinutes = getWeeklyReservedMinutes(
    state,
    studentId,
    referenceDate
  )

  return Math.max(
    0,
    RESERVATION_RULES.MAX_WEEKLY_MINUTES -
      reservedMinutes
  )
}

// Find another reservation for the same machine
// during the requested interval.

export function findConflictingReservation(
  state: DemoState,
  machineId: string,
  startAt: string,
  endAt: string
): Reservation | undefined {
  return state.reservations.find(
    (reservation) =>
      reservation.machineId === machineId &&
      isActiveReservation(reservation) &&
      intervalsOverlap(
        reservation.startAt,
        reservation.endAt,
        startAt,
        endAt
      )
  )
}

// Check that the laboratory has continuous coverage
// throughout the requested interval.

export function hasLaboratoryCoverage(
  state: DemoState,
  laboratoryId: string,
  startAt: string,
  endAt: string
): boolean {
  const start = new Date(startAt).getTime()
  const end = new Date(endAt).getTime()
  const now = new Date(state.now).getTime()

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start
  ) {
    return false
  }

  const coverageBlocks = state.shifts
    .filter((shift) => {
      if (
        shift.laboratoryId !== laboratoryId ||
        shift.assistantId === null
      ) {
        return false
      }

      const assistant = state.assistants.find(
        (item) =>
          item.id === shift.assistantId
      )

      if (assistant?.status !== 'ACTIVO') {
        return false
      }

      if (
        shift.status === 'ASIGNADO' &&
        new Date(shift.startAt).getTime() >= now
      ) {
        return true
      }

      if (shift.status === 'EN_CURSO') {
        return state.attendance.some(
          (record) =>
            record.shiftId === shift.id &&
            record.assistantId === shift.assistantId &&
            record.checkOut === null &&
            new Date(record.checkIn).getTime() <= now
        )
      }

      return false
    })
    .map((shift) => ({
      start: new Date(shift.startAt).getTime(),
      end: new Date(shift.endAt).getTime(),
    }))
    .filter(
      (block) =>
        block.end > start &&
        block.start < end
    )
    .sort(
      (a, b) => a.start - b.start
    )

  let coveredUntil = start

  for (const block of coverageBlocks) {
    if (block.end <= coveredUntil) {
      continue
    }

    if (block.start > coveredUntil) {
      return false
    }

    coveredUntil = Math.max(
      coveredUntil,
      block.end
    )

    if (coveredUntil >= end) {
      return true
    }
  }

  return false
}

// Determine the availability of a particular machine.

export function getMachineAvailability(
  state: DemoState,
  machine: Machine,
  startAt: string,
  endAt: string
): MachineAvailability {
  if (machine.status === 'FUERA_DE_SERVICIO') {
    return 'FUERA_DE_SERVICIO'
  }

  const start = new Date(startAt).getTime()
  const end = new Date(endAt).getTime()
  const now = new Date(state.now).getTime()

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start ||
    start < now
  ) {
    return 'HORARIO_INVALIDO'
  }

  if (
    !hasLaboratoryCoverage(
      state,
      machine.laboratoryId,
      startAt,
      endAt
    )
  ) {
    return 'SIN_COBERTURA'
  }

  if (
    findConflictingReservation(
      state,
      machine.id,
      startAt,
      endAt
    )
  ) {
    return 'RESERVADA'
  }

  return 'LIBRE'
}

// Obtain the machines and their availability
// for a selected laboratory and interval.

export function getLaboratoryMachinesAvailability(
  state: DemoState,
  laboratoryId: string,
  startAt: string,
  endAt: string
) {
  return state.machines
    .filter(
      (machine) =>
        machine.laboratoryId === laboratoryId
    )
    .map((machine) => ({
      machine,
      availability: getMachineAvailability(
        state,
        machine,
        startAt,
        endAt
      ),
    }))
}
