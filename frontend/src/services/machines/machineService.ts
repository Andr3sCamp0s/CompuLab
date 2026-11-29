import { recordOperationalNotices } from '../events/operationalEvents'
import type { DemoState } from '../../domain/state'
import type { Role } from '../../domain/roles'
import type { Machine } from '../../domain/laboratories'
import type { Reservation } from '../../domain/reservations'

import {
  getAccessibleMachineLaboratories,
  getMachineAffectedReservations,
} from './machineSelectors'

import { getAssistantByUserId } from '../attendance/attendanceSelectors'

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
  | 'ASSISTANT_NOT_ON_DUTY'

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

// Reporting requires an active shift and actual attendance in this lab.
export function canReportMachineFailure(
  state: DemoState,
  input: MachineActionInput
): boolean {
  const machine = state.machines.find(item => item.id === input.machineId)
  if (input.actorRole !== 'assistant' || !machine ||
      !canAccessMachine(state, input, machine)) return false

  const assistant = getAssistantByUserId(state, input.actorId)
  const now = new Date(state.now).getTime()
  if (!assistant || !Number.isFinite(now)) return false

  return state.shifts.some(shift =>
    shift.assistantId === assistant.id &&
    shift.laboratoryId === machine.laboratoryId &&
    shift.status === 'EN_CURSO' &&
    new Date(shift.startAt).getTime() <= now &&
    now < new Date(shift.endAt).getTime() &&
    state.attendance.some(record =>
      record.shiftId === shift.id &&
      record.assistantId === assistant.id &&
      record.checkOut === null &&
      new Date(record.checkIn).getTime() <= now
    )
  )
}

export function canRegisterMachineRepair(
  state: DemoState,
  input: MachineActionInput
): boolean {
  const machine = state.machines.find(item => item.id === input.machineId)
  return Boolean(machine && canAccessMachine(state, input, machine))
}

export function reportMachineFailure(
  state: DemoState,
  input: MachineActionInput
): MachineResult {
  if (input.actorRole !== 'assistant') {
    return failure(
      'UNAUTHORIZED',
      'Solo el asistente de turno puede reportar averías.'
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

  if (!Number.isFinite(new Date(state.now).getTime())) {
    return failure('INVALID_CLOCK', 'La fecha del sistema no es válida.')
  }

  if (!canReportMachineFailure(state, input)) {
    return failure(
      'ASSISTANT_NOT_ON_DUTY',
      'Debés estar de turno con una entrada registrada en este laboratorio.'
    )
  }

  if (machine.status === 'FUERA_DE_SERVICIO') {
    return failure('ALREADY_OUT_OF_SERVICE', 'La máquina ya se encuentra fuera de servicio.')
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

    state: recordOperationalNotices(state, {
      ...state,

      machines: state.machines.map(
        (item) =>
          item.id === machine.id
            ? updatedMachine
            : item
      ),

      reservations,
      machineIncidents: [...state.machineIncidents, {
        id: `FAIL-${machine.id}-${state.machineIncidents.length}`,
        machineId: machine.id,
        reportedAt: state.now,
        observedAt: state.now,
        reportedBy: input.actorId,
        repairedAt: null,
        repairedBy: null,
      }],
    }),
  }
}

export function registerMachineRepair(
  state: DemoState,
  input: MachineActionInput
): MachineResult {
  if (
    input.actorRole !== 'assistant' &&
    input.actorRole !== 'lab-coordinator' &&
    input.actorRole !== 'support-coordinator'
  ) {
    return failure(
      'UNAUTHORIZED',
      'Solo asistentes y coordinadores autorizados pueden registrar reparaciones.'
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

  if (!canRegisterMachineRepair(state, input)) {
    return failure(
      'UNAUTHORIZED',
      'No tenés acceso al laboratorio de esta máquina.'
    )
  }

  if (!Number.isFinite(new Date(state.now).getTime())) {
    return failure('INVALID_CLOCK', 'La fecha del sistema no es válida.')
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

      machineIncidents: state.machineIncidents.map(incident =>
        incident.machineId === machine.id && incident.repairedAt === null
          ? { ...incident, repairedAt: state.now, repairedBy: input.actorId }
          : incident
      ),

      machines: state.machines.map(
        (item) =>
          item.id === machine.id
            ? updatedMachine
            : item
      ),
    },
  }
}
