export type Campus = {
  id: string
  name: string
}

export type Laboratory = {
  id: string
  campusId: string
  name: string
  coordinatorId: string
}

export type MachineStatus =
  | 'DISPONIBLE'
  | 'FUERA_DE_SERVICIO'

export type Machine = {
  id: string
  laboratoryId: string
  identifier: string
  status: MachineStatus
}