export type ShiftStatus =
  | 'ASIGNADO'
  | 'SIN_ASIGNAR'
  | 'EN_CURSO'
  | 'COMPLETADO'
  | 'NO_CUBIERTO'

export type Shift = {
  id: string
  laboratoryId: string
  assistantId: string | null

  startAt: string
  endAt: string

  status: ShiftStatus

  acceptedOutsideAvailability: boolean
}

export type Attendance = {
  id: string
  shiftId: string
  assistantId: string

  checkIn: string
  checkOut: string | null
}

export type ShiftOfferStatus =
  | 'ABIERTA'
  | 'TOMADA'
  | 'APROBADA'
  | 'RECHAZADA'
  | 'VENCIDA'
  | 'RETIRADA'

export type ShiftOffer = {
  id: string
  shiftId: string

  offeredByAssistantId: string
  takenByAssistantId: string | null

  createdAt: string

  status: ShiftOfferStatus

  acceptedOutsideAvailability?: boolean

  takenAt?: string
  decidedAt?: string
  decidedBy?: string
}
