import type { DemoState } from '../../domain/state'
import type { Role } from '../../domain/roles'

import {
  getAssistantByUserId,
} from '../attendance/attendanceSelectors'

import {
  isActiveReservation,
} from '../reservations/reservationSelectors'

export function getAccessibleMachineLaboratories(
  state: DemoState,
  role: Role,
  userId: string
) {
  if (role === 'support-coordinator') {
    return state.laboratories
  }

  if (role === 'lab-coordinator') {
    return state.laboratories.filter(
      (laboratory) =>
        laboratory.coordinatorId === userId
    )
  }

  if (role === 'assistant') {
    const assistant = getAssistantByUserId(
      state,
      userId
    )

    if (!assistant || assistant.status !== 'ACTIVO') {
      return []
    }

    return state.laboratories.filter(
      (laboratory) =>
        assistant.laboratoryIds.includes(
          laboratory.id
        )
    )
  }

  return []
}

export function getAccessibleMachines(
  state: DemoState,
  role: Role,
  userId: string
) {
  const laboratories =
    getAccessibleMachineLaboratories(
      state,
      role,
      userId
    )

  const laboratoryIds = new Set(
    laboratories.map(
      (laboratory) => laboratory.id
    )
  )

  return state.machines.filter(
    (machine) =>
      laboratoryIds.has(machine.laboratoryId)
  )
}

export function getMachineActiveReservations(
  state: DemoState,
  machineId: string
) {
  return state.reservations
    .filter(
      (reservation) =>
        reservation.machineId === machineId &&
        isActiveReservation(reservation)
    )
    .sort(
      (a, b) =>
        new Date(a.startAt).getTime() -
        new Date(b.startAt).getTime()
    )
}

export function getMachineAffectedReservations(
  state: DemoState,
  machineId: string
) {
  const now = new Date(state.now).getTime()

  return state.reservations.filter(
    (reservation) =>
      reservation.machineId === machineId &&
      reservation.status === 'ACTIVA' &&
      new Date(reservation.endAt).getTime() > now
  )
}

export function getMachineCancelledReservations(
  state: DemoState,
  machineId: string
) {
  return state.reservations.filter(
    (reservation) =>
      reservation.machineId === machineId &&
      reservation.status === 'CANCELADA' &&
      reservation.cancellationReason ===
        'MAQUINA_FUERA_DE_SERVICIO'
  )
}

export function getMachineStats(
  state: DemoState,
  laboratoryIds: string[]
) {
  const ids = new Set(laboratoryIds)

  const machines = state.machines.filter(
    (machine) =>
      ids.has(machine.laboratoryId)
  )

  const operational = machines.filter(
    (machine) =>
      machine.status === 'DISPONIBLE'
  ).length

  const unavailable = machines.filter(
    (machine) =>
      machine.status === 'FUERA_DE_SERVICIO'
  ).length

  const total = machines.length

  return {
    total,
    operational,
    unavailable,

    operationalPercentage:
      total > 0
        ? Math.round(operational / total * 100)
        : 0,
  }
}
