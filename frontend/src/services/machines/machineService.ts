import type { DemoState } from '../../domain/state'
import type { Role } from '../../domain/roles'
import type { Machine } from '../../domain/laboratories'
import type { Reservation } from '../../domain/reservations'

import {
  getAccessibleMachineLaboratories,
  getMachineAffectedReservations,
} from './machineSelectors'

export type MachineActionInput = {
  actorId: string
  actorRole: Role
  machineId: string
}

export type MachineErrorCode =
  | 'UNAUTHORIZED'
  | 'MACHINE_NOT_FOUND'
  | 'ALREADY_OUT_OF_SERVICE'
  | 'ALREADY_OPERATIONAL'
  | 'INVALID_CLOCK'

export type MachineResult =
  | {
      ok: true
      state: DemoState
      machine: Machine
      affectedReservations: Reservation[]
    }
  | {
      ok: false
      error: {
        code: MachineErrorCode
        message: string
      }
    }

function failure(
  code: MachineErrorCode,
  message: string
): MachineResult {
  return {
    ok: false,
    error: {
      code,
      message,
    },
  }
}

function canAccessMachine(
  state: DemoState,
  input: MachineActionInput,
  machine: Machine
): boolean {
  return getAccessibleMachineLaboratories(
    state,
    input.actorRole,
    input.actorId
  ).some(
    (laboratory) =>
      laboratory.id === machine.laboratoryId
  )
}

export function reportMachineFailure(
  state: DemoState,
  input: MachineActionInput
): MachineResult {
  if (input.actorRole === 'student') {
    return failure(
      'UNAUTHORIZED',
      'No tenés permisos para reportar averías.'
    )
  }

  const machine = state.machines.find(
    (item) => item.id === input.machineId
  )

  if (!machine) {
    return failure(
      'MACHINE_NOT_FOUND',
      'La máquina seleccionada no existe.'
    )
  }

  if (!canAccessMachine(state, input, machine)) {
    return failure(
      'UNAUTHORIZED',
      'No tenés acceso al laboratorio de esta máquina.'
    )
  }

  if (machine.status === 'FUERA_DE_SERVICIO') {
    return failure(
      'ALREADY_OUT_OF_SERVICE',
      'La máquina ya se encuentra fuera de servicio.'
    )
  }

  if (!Number.isFinite(new Date(state.now).getTime())) {
    return failure(
      'INVALID_CLOCK',
      'La fecha del sistema no es válida.'
    )
  }

  const updatedMachine: Machine = {
    ...machine,
    status: 'FUERA_DE_SERVICIO',
  }

  const affectedIds = new Set(
    getMachineAffectedReservations(
      state,
      machine.id
    ).map(
      (reservation) => reservation.id
    )
  )

  const affectedReservations: Reservation[] = []

  const reservations = state.reservations.map(
    (reservation): Reservation => {
      if (!affectedIds.has(reservation.id)) {
        return reservation
      }

      const cancelledReservation: Reservation = {
        ...reservation,
        status: 'CANCELADA',
        cancellationReason:
          'MAQUINA_FUERA_DE_SERVICIO',
      }

      affectedReservations.push(
        cancelledReservation
      )

      return cancelledReservation
    }
  )

  return {
    ok: true,

    machine: updatedMachine,

    affectedReservations,

    state: {
      ...state,

      machines: state.machines.map(
        (item) =>
          item.id === machine.id
            ? updatedMachine
            : item
      ),

      reservations,
    },
  }
}

export function registerMachineRepair(
  state: DemoState,
  input: MachineActionInput
): MachineResult {
  if (
    input.actorRole !== 'lab-coordinator' &&
    input.actorRole !== 'support-coordinator'
  ) {
    return failure(
      'UNAUTHORIZED',
      'Solo los coordinadores pueden registrar reparaciones.'
    )
  }

  const machine = state.machines.find(
    (item) => item.id === input.machineId
  )

  if (!machine) {
    return failure(
      'MACHINE_NOT_FOUND',
      'La máquina seleccionada no existe.'
    )
  }

  if (!canAccessMachine(state, input, machine)) {
    return failure(
      'UNAUTHORIZED',
      'No tenés acceso al laboratorio de esta máquina.'
    )
  }

  if (machine.status === 'DISPONIBLE') {
    return failure(
      'ALREADY_OPERATIONAL',
      'La máquina ya se encuentra operativa.'
    )
  }

  const updatedMachine: Machine = {
    ...machine,
    status: 'DISPONIBLE',
  }

  return {
    ok: true,

    machine: updatedMachine,

    affectedReservations: [],

    state: {
      ...state,

      machines: state.machines.map(
        (item) =>
          item.id === machine.id
            ? updatedMachine
            : item
      ),
    },
  }
}
