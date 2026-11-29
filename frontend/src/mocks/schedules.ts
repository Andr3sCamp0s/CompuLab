import type {
  Shift,
  Attendance,
  ShiftOffer,
} from '../domain/schedules'

function dateTime(date: string, time: string): string {
  return `${date}T${time}:00-06:00`
}

export const shifts: Shift[] = [
  {
    id: 'SHIFT-001',
    laboratoryId: 'LAB-001',
    assistantId: 'AST-001',
    startAt: dateTime('2026-11-23', '08:00'),
    endAt: dateTime('2026-11-23', '12:00'),
    status: 'COMPLETADO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-002',
    laboratoryId: 'LAB-002',
    assistantId: 'AST-001',
    startAt: dateTime('2026-11-25', '08:00'),
    endAt: dateTime('2026-11-25', '12:00'),
    status: 'COMPLETADO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-003',
    laboratoryId: 'LAB-001',
    assistantId: 'AST-001',
    startAt: dateTime('2026-11-27', '08:00'),
    endAt: dateTime('2026-11-27', '12:00'),
    status: 'COMPLETADO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-004',
    laboratoryId: 'LAB-001',
    assistantId: 'AST-002',
    startAt: dateTime('2026-11-23', '13:00'),
    endAt: dateTime('2026-11-23', '17:00'),
    status: 'COMPLETADO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-005',
    laboratoryId: 'LAB-003',
    assistantId: 'AST-002',
    startAt: dateTime('2026-11-26', '13:00'),
    endAt: dateTime('2026-11-26', '17:00'),
    status: 'COMPLETADO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-006',
    laboratoryId: 'LAB-002',
    assistantId: 'AST-003',
    startAt: dateTime('2026-11-25', '12:00'),
    endAt: dateTime('2026-11-25', '16:00'),
    status: 'COMPLETADO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-007',
    laboratoryId: 'LAB-004',
    assistantId: 'AST-004',
    startAt: dateTime('2026-11-26', '18:00'),
    endAt: dateTime('2026-11-26', '20:00'),
    status: 'COMPLETADO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-008',
    laboratoryId: 'LAB-001',
    assistantId: 'AST-005',
    startAt: dateTime('2026-11-28', '08:00'),
    endAt: dateTime('2026-11-28', '12:00'),
    status: 'EN_CURSO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-009',
    laboratoryId: 'LAB-002',
    assistantId: null,
    startAt: dateTime('2026-11-28', '13:00'),
    endAt: dateTime('2026-11-28', '15:00'),
    status: 'SIN_ASIGNAR',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-010',
    laboratoryId: 'LAB-003',
    assistantId: 'AST-004',
    startAt: dateTime('2026-11-28', '08:00'),
    endAt: dateTime('2026-11-28', '10:00'),
    status: 'NO_CUBIERTO',
    acceptedOutsideAvailability: true,
  },

  // Next week
  {
    id: 'SHIFT-011',
    laboratoryId: 'LAB-001',
    assistantId: 'AST-001',
    startAt: dateTime('2026-11-30', '08:00'),
    endAt: dateTime('2026-11-30', '12:00'),
    status: 'ASIGNADO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-012',
    laboratoryId: 'LAB-001',
    assistantId: 'AST-002',
    startAt: dateTime('2026-11-30', '13:00'),
    endAt: dateTime('2026-11-30', '17:00'),
    status: 'ASIGNADO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-013',
    laboratoryId: 'LAB-003',
    assistantId: null,
    startAt: dateTime('2026-11-30', '14:00'),
    endAt: dateTime('2026-11-30', '16:00'),
    status: 'SIN_ASIGNAR',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-014',
    laboratoryId: 'LAB-002',
    assistantId: 'AST-003',
    startAt: dateTime('2026-12-02', '12:00'),
    endAt: dateTime('2026-12-02', '16:00'),
    status: 'ASIGNADO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-015',
    laboratoryId: 'LAB-004',
    assistantId: 'AST-005',
    startAt: dateTime('2026-12-04', '14:00'),
    endAt: dateTime('2026-12-04', '20:00'),
    status: 'ASIGNADO',
    acceptedOutsideAvailability: false,
  },
]


export const attendance: Attendance[] = [
  {
    id: 'ATT-001',
    shiftId: 'SHIFT-001',
    assistantId: 'AST-001',
    checkIn: dateTime('2026-11-23', '08:05'),
    checkOut: dateTime('2026-11-23', '12:00'),
  },
  {
    id: 'ATT-002',
    shiftId: 'SHIFT-002',
    assistantId: 'AST-001',
    checkIn: dateTime('2026-11-25', '08:00'),
    checkOut: dateTime('2026-11-25', '12:10'),
  },
  {
    id: 'ATT-003',
    shiftId: 'SHIFT-003',
    assistantId: 'AST-001',
    checkIn: dateTime('2026-11-27', '08:00'),
    checkOut: dateTime('2026-11-27', '12:15'),
  },
  {
    id: 'ATT-004',
    shiftId: 'SHIFT-004',
    assistantId: 'AST-002',
    checkIn: dateTime('2026-11-23', '13:00'),
    checkOut: dateTime('2026-11-23', '17:00'),
  },
  {
    id: 'ATT-005',
    shiftId: 'SHIFT-005',
    assistantId: 'AST-002',
    checkIn: dateTime('2026-11-26', '13:10'),
    checkOut: dateTime('2026-11-26', '17:00'),
  },
  {
    id: 'ATT-006',
    shiftId: 'SHIFT-006',
    assistantId: 'AST-003',
    checkIn: dateTime('2026-11-25', '12:00'),
    checkOut: dateTime('2026-11-25', '16:00'),
  },
  {
    id: 'ATT-007',
    shiftId: 'SHIFT-007',
    assistantId: 'AST-004',
    checkIn: dateTime('2026-11-26', '18:05'),
    checkOut: dateTime('2026-11-26', '20:00'),
  },
  {
    id: 'ATT-008',
    shiftId: 'SHIFT-008',
    assistantId: 'AST-005',
    checkIn: dateTime('2026-11-28', '08:00'),
    checkOut: null,
  },
]

export const shiftOffers: ShiftOffer[] = [
  {
    id: 'OFFER-001',
    shiftId: 'SHIFT-011',
    offeredByAssistantId: 'AST-001',
    takenByAssistantId: null,
    createdAt: dateTime('2026-11-27', '14:00'),
    status: 'ABIERTA',
  },
  {
    id: 'OFFER-002',
    shiftId: 'SHIFT-012',
    offeredByAssistantId: 'AST-002',
    takenByAssistantId: 'AST-005',
    createdAt: dateTime('2026-11-27', '15:00'),
    status: 'TOMADA',
  },
]

export const historicalShifts: Shift[] = [
  {
    id: 'SHIFT-H001',
    laboratoryId: 'LAB-001',
    assistantId: 'AST-001',
    startAt: dateTime('2026-10-19', '08:00'),
    endAt: dateTime('2026-10-19', '12:00'),
    status: 'COMPLETADO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-H002',
    laboratoryId: 'LAB-002',
    assistantId: 'AST-001',
    startAt: dateTime('2026-10-21', '08:00'),
    endAt: dateTime('2026-10-21', '12:00'),
    status: 'COMPLETADO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-H003',
    laboratoryId: 'LAB-001',
    assistantId: 'AST-001',
    startAt: dateTime('2026-10-23', '08:00'),
    endAt: dateTime('2026-10-23', '12:00'),
    status: 'COMPLETADO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-H004',
    laboratoryId: 'LAB-003',
    assistantId: 'AST-002',
    startAt: dateTime('2026-10-20', '13:00'),
    endAt: dateTime('2026-10-20', '17:00'),
    status: 'COMPLETADO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-H005',
    laboratoryId: 'LAB-004',
    assistantId: 'AST-004',
    startAt: dateTime('2026-10-22', '18:00'),
    endAt: dateTime('2026-10-22', '20:00'),
    status: 'COMPLETADO',
    acceptedOutsideAvailability: false,
  },
  {
    id: 'SHIFT-H006',
    laboratoryId: 'LAB-001',
    assistantId: 'AST-005',
    startAt: dateTime('2026-10-24', '08:00'),
    endAt: dateTime('2026-10-24', '12:00'),
    status: 'COMPLETADO',
    acceptedOutsideAvailability: false,
  },
]

export const historicalAttendance: Attendance[] =
  historicalShifts.map((shift) => ({
    id: shift.id.replace('SHIFT', 'ATT'),
    shiftId: shift.id,
    assistantId: shift.assistantId!,
    checkIn: shift.startAt,
    checkOut:
      shift.id === 'SHIFT-H003'
        ? dateTime('2026-10-23', '12:30')
        : shift.endAt,
  }))
