import type { DemoState } from '../../domain/state'
import type { Role } from '../../domain/roles'

import {
  getAccessibleLaboratories,
} from '../schedules/scheduleSelectors'

import {
  getMachineStats,
} from '../machines/machineSelectors'

import {
  getWeeklyWorkedMinutes,
} from '../attendance/attendanceSelectors'

import {
  getWeekRange,
} from '../../utils/dates'

export type LaboratoryIncidentType =
  | 'UNCOVERED_SHIFT'
  | 'UNASSIGNED_SHIFT'
  | 'MACHINE_FAILURE'
  | 'CANCELLED_RESERVATION'
  | 'WEEKLY_EXCESS'
  | 'INCOMPLETE_ATTENDANCE'

export type LaboratoryIncident = {
  id: string
  type: LaboratoryIncidentType
  severity: 'warning' | 'danger'
  laboratoryId: string | null
  title: string
  description: string
  date: string | null
}

type TimeInterval = {
  start: number
  end: number
}

function clipInterval(
  startAt: string,
  endAt: string,
  rangeStart: number,
  rangeEnd: number
): TimeInterval | null {
  const start = Math.max(
    new Date(startAt).getTime(),
    rangeStart
  )

  const end = Math.min(
    new Date(endAt).getTime(),
    rangeEnd
  )

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start
  ) {
    return null
  }

  return { start, end }
}

function intervalMinutes(
  interval: TimeInterval
): number {
  return (
    interval.end - interval.start
  ) / 60000
}

// Merge overlapping intervals to prevent
// counting laboratory coverage twice.

export function getUnionMinutes(
  intervals: TimeInterval[]
): number {
  const sorted = intervals
    .filter(
      (interval) =>
        Number.isFinite(interval.start) &&
        Number.isFinite(interval.end) &&
        interval.end > interval.start
    )
    .sort(
      (a, b) => a.start - b.start
    )

  let total = 0

  let current: TimeInterval | null = null

  for (const interval of sorted) {
    if (!current) {
      current = { ...interval }
      continue
    }

    if (interval.start <= current.end) {
      current.end = Math.max(
        current.end,
        interval.end
      )
    } else {
      total += intervalMinutes(current)
      current = { ...interval }
    }
  }

  if (current) {
    total += intervalMinutes(current)
  }

  return total
}

export function getLaboratoryOverview(
  state: DemoState,
  laboratoryId: string,
  referenceDate = state.now
) {
  const laboratory = state.laboratories.find(
    (item) => item.id === laboratoryId
  )

  if (!laboratory) {
    return undefined
  }

  const campus = state.campuses.find(
    (item) =>
      item.id === laboratory.campusId
  )

  const week = getWeekRange(referenceDate)

  const now = new Date(state.now).getTime()

  const shifts = state.shifts.filter(
    (shift) =>
      shift.laboratoryId === laboratoryId &&
      clipInterval(
        shift.startAt,
        shift.endAt,
        week.start,
        week.end
      ) !== null
  )

  const machines = state.machines.filter(
    (machine) =>
      machine.laboratoryId === laboratoryId
  )

  const machineIds = new Set(
    machines.map(
      (machine) => machine.id
    )
  )

  const reservations = state.reservations.filter(
    (reservation) =>
      machineIds.has(reservation.machineId) &&
      clipInterval(
        reservation.startAt,
        reservation.endAt,
        week.start,
        week.end
      ) !== null
  )

  const assistants = state.assistants.filter(
    (assistant) =>
      assistant.status === 'ACTIVO' &&
      assistant.laboratoryIds.includes(
        laboratoryId
      )
  )

  const plannedIntervals: TimeInterval[] = []

  const effectiveIntervals: TimeInterval[] = []

  for (const shift of shifts) {
    if (shift.assistantId !== null) {
      const planned = clipInterval(
        shift.startAt,
        shift.endAt,
        week.start,
        week.end
      )

      if (planned) {
        plannedIntervals.push(planned)
      }
    }
  }

  // Actual attendance may extend beyond the
  // originally scheduled shift.

  for (const record of state.attendance) {
    const shift = state.shifts.find(
      (item) =>
        item.id === record.shiftId
    )

    if (
      !shift ||
      shift.laboratoryId !== laboratoryId ||
      shift.assistantId !== record.assistantId
    ) {
      continue
    }

    const actual = clipInterval(
      record.checkIn,
      record.checkOut ?? state.now,
      week.start,
      Math.min(week.end, now)
    )

    if (actual) {
      effectiveIntervals.push(actual)
    }
  }

  const plannedCoverageMinutes =
    getUnionMinutes(plannedIntervals)

  const effectiveCoverageMinutes =
    getUnionMinutes(effectiveIntervals)

  // Count actual machine usage independently
  // from reserved duration.

  let usedMachineMinutes = 0

  for (const machine of machines) {
    const usageIntervals: TimeInterval[] = []

    for (const reservation of state.reservations) {
      if (
        reservation.machineId !== machine.id ||
        reservation.checkInAt === null ||
        (
          reservation.status !== 'EN_USO' &&
          reservation.status !== 'COMPLETADA'
        )
      ) {
        continue
      }

      const endAt =
        reservation.checkOutAt ?? state.now

      const interval = clipInterval(
        reservation.checkInAt,
        endAt,
        week.start,
        Math.min(week.end, now)
      )

      if (interval) {
        usageIntervals.push(interval)
      }
    }

    usedMachineMinutes += getUnionMinutes(
      usageIntervals
    )
  }

  // Estimate machine capacity using the current
  // inventory and elapsed scheduled coverage.

  const elapsedPlannedMinutes =
    getUnionMinutes(
      plannedIntervals
        .map((interval) => ({
          start: interval.start,
          end: Math.min(interval.end, now),
        }))
        .filter(
          (interval) =>
            interval.end > interval.start
        )
    )

  const capacityMinutes =
    elapsedPlannedMinutes * machines.length

  const utilizationPercentage =
    capacityMinutes > 0
      ? Math.round(
          usedMachineMinutes /
          capacityMinutes *
          100
        )
      : null

  const isOpen = state.shifts.some(
    (shift) =>
      shift.laboratoryId === laboratoryId &&
      shift.status === 'EN_CURSO' &&
      shift.assistantId !== null &&
      new Date(shift.startAt).getTime() <= now &&
      new Date(shift.endAt).getTime() > now &&
      assistants.some(
        (assistant) =>
          assistant.id === shift.assistantId
      ) &&
      state.attendance.some(
        (record) =>
          record.shiftId === shift.id &&
          record.assistantId === shift.assistantId &&
          record.checkOut === null &&
          new Date(record.checkIn).getTime() <= now
      )
  )

  const machineStats = getMachineStats(
    state,
    [laboratoryId]
  )

  return {
    laboratory,
    campus,
    assistants,
    shifts,
    reservations,
    machineStats,
    isOpen,

    plannedCoverageMinutes,
    effectiveCoverageMinutes,
    usedMachineMinutes,
    capacityMinutes,
    utilizationPercentage,

    unassignedShifts: shifts.filter(
      (shift) =>
        shift.status === 'SIN_ASIGNAR'
    ).length,

    uncoveredShifts: shifts.filter(
      (shift) =>
        shift.status === 'NO_CUBIERTO'
    ).length,

    activeReservations: reservations.filter(
      (reservation) =>
        reservation.status === 'ACTIVA' ||
        reservation.status === 'EN_USO'
    ).length,

    cancelledReservations: reservations.filter(
      (reservation) =>
        reservation.status === 'CANCELADA'
    ).length,
  }
}

export function getAccessibleLaboratoryOverviews(
  state: DemoState,
  role: Role,
  actorId: string,
  referenceDate = state.now
) {
  return getAccessibleLaboratories(
    state,
    role,
    actorId
  ).flatMap((laboratory) => {
    const overview = getLaboratoryOverview(
      state,
      laboratory.id,
      referenceDate
    )

    return overview ? [overview] : []
  })
}

export function getLaboratoryIncidents(
  state: DemoState,
  role: Role,
  actorId: string,
  referenceDate = state.now
): LaboratoryIncident[] {
  const laboratories =
    getAccessibleLaboratories(
      state,
      role,
      actorId
    )

  const accessibleIds = new Set(
    laboratories.map(
      (laboratory) => laboratory.id
    )
  )

  const week = getWeekRange(referenceDate)

  const now = new Date(state.now).getTime()

  const incidents: LaboratoryIncident[] = []

  // Shift incidents.

  for (const shift of state.shifts) {
    if (
      !accessibleIds.has(shift.laboratoryId) ||
      !clipInterval(
        shift.startAt,
        shift.endAt,
        week.start,
        week.end
      )
    ) {
      continue
    }

    if (shift.status === 'NO_CUBIERTO') {
      incidents.push({
        id: `INC-${shift.id}`,
        type: 'UNCOVERED_SHIFT',
        severity: 'danger',
        laboratoryId: shift.laboratoryId,
        title: 'Turno no cubierto',
        description:
          `El turno ${shift.id} no tuvo cobertura registrada.`,
        date: shift.startAt,
      })
    }

    if (shift.status === 'SIN_ASIGNAR') {
      incidents.push({
        id: `INC-${shift.id}`,
        type: 'UNASSIGNED_SHIFT',
        severity: 'warning',
        laboratoryId: shift.laboratoryId,
        title: 'Turno sin asignar',
        description:
          `El turno ${shift.id} no tiene asistente responsable.`,
        date: shift.startAt,
      })
    }
  }

  // Current machine failures.
  // The existing model does not store failure dates.

  for (const machine of state.machines) {
    if (
      accessibleIds.has(machine.laboratoryId) &&
      machine.status === 'FUERA_DE_SERVICIO'
    ) {
      incidents.push({
        id: `INC-${machine.id}`,
        type: 'MACHINE_FAILURE',
        severity: 'danger',
        laboratoryId: machine.laboratoryId,
        title: 'Máquina fuera de servicio',
        description:
          `${machine.identifier} requiere revisión o reparación.`,
        date: null,
      })
    }
  }

  // Reservations cancelled during the selected
  // scheduled week.

  for (const reservation of state.reservations) {
    if (
      reservation.status !== 'CANCELADA' ||
      !clipInterval(
        reservation.startAt,
        reservation.endAt,
        week.start,
        week.end
      )
    ) {
      continue
    }

    const machine = state.machines.find(
      (item) =>
        item.id === reservation.machineId
    )

    if (
      !machine ||
      !accessibleIds.has(machine.laboratoryId)
    ) {
      continue
    }

    const reason =
      reservation.cancellationReason ===
        'MAQUINA_FUERA_DE_SERVICIO'
        ? 'Máquina fuera de servicio'
        : reservation.cancellationReason ===
            'TURNO_NO_CUBIERTO'
          ? 'Pérdida de cobertura del laboratorio'
          : 'Motivo no registrado'

    incidents.push({
      id: `INC-${reservation.id}`,
      type: 'CANCELLED_RESERVATION',
      severity: 'warning',
      laboratoryId: machine.laboratoryId,
      title: 'Reserva cancelada',
      description:
        `${reservation.id}: ${reason}.`,
      date: reservation.startAt,
    })
  }

  // Attendance without checkout after shift end.

  for (const record of state.attendance) {
    if (record.checkOut !== null) {
      continue
    }

    const shift = state.shifts.find(
      (item) =>
        item.id === record.shiftId
    )

    if (
      !shift ||
      !accessibleIds.has(shift.laboratoryId) ||
      !clipInterval(
        shift.startAt,
        shift.endAt,
        week.start,
        week.end
      ) ||
      new Date(shift.endAt).getTime() > now
    ) {
      continue
    }

    const assistant = state.assistants.find(
      (item) =>
        item.id === record.assistantId
    )

    incidents.push({
      id: `INC-${record.id}`,
      type: 'INCOMPLETE_ATTENDANCE',
      severity: 'danger',
      laboratoryId: shift.laboratoryId,
      title: 'Asistencia incompleta',
      description:
        `${assistant?.name ?? record.assistantId} no ha registrado su salida.`,
      date: record.checkIn,
    })
  }

  // Weekly excesses are institution-wide.
  // Only support coordination sees these totals.

  if (role === 'support-coordinator') {
    for (const assistant of state.assistants) {
      const workedMinutes =
        getWeeklyWorkedMinutes(
          state,
          assistant.id,
          referenceDate
        )

      const excess = Math.max(
        0,
        workedMinutes -
          assistant.weeklyHourLimit * 60
      )

      if (excess > 0) {
        incidents.push({
          id: `INC-${assistant.id}-${week.start}`,
          type: 'WEEKLY_EXCESS',
          severity: 'warning',
          laboratoryId: null,
          title: 'Exceso de horas semanales',
          description:
            `${assistant.name} registra ${Math.round(excess)} minutos no remunerados.`,
          date: new Date(
            week.start
          ).toISOString(),
        })
      }
    }
  }

  return incidents.sort(
    (a, b) => {
      const severityDifference =
        Number(b.severity === 'danger') -
        Number(a.severity === 'danger')

      if (severityDifference !== 0) {
        return severityDifference
      }

      return (
        new Date(b.date ?? 0).getTime() -
        new Date(a.date ?? 0).getTime()
      )
    }
  )
}
