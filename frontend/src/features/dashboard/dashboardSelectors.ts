import type { DemoState } from '../../domain/state'
import type { Laboratory } from '../../domain/laboratories'

import { isInCurrentWeek } from '../../utils/dates'

export function isLaboratoryOpen(
  state: DemoState,
  laboratoryId: string
): boolean {
  const now = new Date(state.now).getTime()

  return state.shifts.some((shift) => {
    if (
      shift.laboratoryId !== laboratoryId ||
      shift.status !== 'EN_CURSO' ||
      shift.assistantId === null
    ) {
      return false
    }

    const start = new Date(shift.startAt).getTime()
    const end = new Date(shift.endAt).getTime()

    if (now < start || now >= end) {
      return false
    }

    return state.attendance.some(
      (record) =>
        record.shiftId === shift.id &&
        record.assistantId === shift.assistantId &&
        new Date(record.checkIn).getTime() <= now &&
        record.checkOut === null
    )
  })
}

export function getLaboratoryStats(
  state: DemoState,
  laboratory: Laboratory
) {
  const machines = state.machines.filter(
    (machine) =>
      machine.laboratoryId === laboratory.id
  )

  const operational = machines.filter(
    (machine) => machine.status === 'DISPONIBLE'
  ).length

  const unavailable = machines.filter(
    (machine) =>
      machine.status === 'FUERA_DE_SERVICIO'
  ).length

  const campus = state.campuses.find(
    (item) => item.id === laboratory.campusId
  )

  return {
    id: laboratory.id,
    name: laboratory.name,
    campusName: campus?.name ?? 'Sin campus',
    total: machines.length,
    operational,
    unavailable,
    isOpen: isLaboratoryOpen(
      state,
      laboratory.id
    ),
  }
}

export function getDashboardStats(
  state: DemoState,
  campusId = 'all'
) {
  const laboratories = state.laboratories.filter(
    (laboratory) =>
      campusId === 'all' ||
      laboratory.campusId === campusId
  )

  const laboratoryIds = new Set(
    laboratories.map((laboratory) => laboratory.id)
  )

  const campusIds = new Set(
    laboratories.map(
      (laboratory) => laboratory.campusId
    )
  )

  const laboratoryStats = laboratories.map(
    (laboratory) =>
      getLaboratoryStats(state, laboratory)
  )

  const assistants = state.assistants.filter(
    (assistant) =>
      campusId === 'all' ||
      assistant.laboratoryIds.some(
        (id) => laboratoryIds.has(id)
      )
  )

  const activeAssistants = assistants.filter(
    (assistant) => assistant.status === 'ACTIVO'
  ).length

  const totalMachines = laboratoryStats.reduce(
    (total, laboratory) =>
      total + laboratory.total,
    0
  )

  const operationalMachines = laboratoryStats.reduce(
    (total, laboratory) =>
      total + laboratory.operational,
    0
  )

  const unavailableMachines = laboratoryStats.reduce(
    (total, laboratory) =>
      total + laboratory.unavailable,
    0
  )

  const openLaboratories = laboratoryStats.filter(
    (laboratory) => laboratory.isOpen
  ).length

  const incidents = state.shifts
    .filter(
      (shift) =>
        laboratoryIds.has(shift.laboratoryId) &&
        isInCurrentWeek(shift.startAt, state.now) &&
        (
          shift.status === 'SIN_ASIGNAR' ||
          shift.status === 'NO_CUBIERTO'
        )
    )
    .sort(
      (a, b) =>
        new Date(a.startAt).getTime() -
        new Date(b.startAt).getTime()
    )

  const unassignedShifts = incidents.filter(
    (shift) => shift.status === 'SIN_ASIGNAR'
  ).length

  const uncoveredShifts = incidents.filter(
    (shift) => shift.status === 'NO_CUBIERTO'
  ).length

  const operationalPercentage =
    totalMachines === 0
      ? 0
      : Math.round(
          (operationalMachines / totalMachines) * 100
        )

  return {
    totalCampuses: campusIds.size,
    totalLaboratories: laboratories.length,
    openLaboratories,

    totalAssistants: assistants.length,
    activeAssistants,

    totalMachines,
    operationalMachines,
    unavailableMachines,
    operationalPercentage,

    laboratoryStats,
    incidents,
    unassignedShifts,
    uncoveredShifts,
  }
}
