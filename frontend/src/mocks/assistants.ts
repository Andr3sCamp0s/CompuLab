import type {
  Assistant,
  Availability,
  DayOfWeek,
} from '../domain/assistants'

import { profiles } from './profiles'

function availability(
  days: DayOfWeek[],
  startTime: string,
  endTime: string
): Availability[] {
  return days.map((day) => ({
    day,
    startTime,
    endTime,
  }))
}

export const assistants: Assistant[] = [
  {
    id: 'AST-001',
    userId: profiles.assistant.id,
    name: profiles.assistant.name,
    studentId: '2026000002',
    category: 'A',
    status: 'ACTIVO',
    weeklyHourLimit: 12,
    laboratoryIds: ['LAB-001', 'LAB-002'],
    availability: availability(
      ['MONDAY', 'WEDNESDAY', 'FRIDAY'],
      '08:00',
      '12:00'
    ),
  },

  {
    id: 'AST-002',
    userId: 'USR-008',
    name: 'Luis Mora',
    studentId: '2026000003',
    category: 'B',
    status: 'ACTIVO',
    weeklyHourLimit: 10,
    laboratoryIds: ['LAB-001', 'LAB-003'],
    availability: availability(
      ['MONDAY', 'TUESDAY', 'THURSDAY'],
      '13:00',
      '17:00'
    ),
  },

  {
    id: 'AST-003',
    userId: 'USR-009',
    name: 'María Rojas',
    studentId: '2026000004',
    category: 'A',
    status: 'ACTIVO',
    weeklyHourLimit: 15,
    laboratoryIds: ['LAB-002', 'LAB-003'],
    availability: availability(
      ['MONDAY', 'WEDNESDAY', 'FRIDAY'],
      '12:00',
      '18:00'
    ),
  },

  {
    id: 'AST-004',
    userId: 'USR-010',
    name: 'Diego Castro',
    studentId: '2026000005',
    category: 'B',
    status: 'ACTIVO',
    weeklyHourLimit: 8,
    laboratoryIds: ['LAB-003', 'LAB-004'],
    availability: availability(
      ['TUESDAY', 'THURSDAY'],
      '16:00',
      '20:00'
    ),
  },

  {
    id: 'AST-005',
    userId: 'USR-011',
    name: 'Valeria Solano',
    studentId: '2026000006',
    category: 'A',
    status: 'ACTIVO',
    weeklyHourLimit: 12,
    laboratoryIds: ['LAB-001', 'LAB-004'],
    availability: [
      ...availability(
        ['MONDAY', 'FRIDAY'],
        '14:00',
        '20:00'
      ),
      ...availability(
        ['SATURDAY'],
        '08:00',
        '12:00'
      ),
    ],
  },

  {
    id: 'AST-006',
    userId: 'USR-012',
    name: 'Andrés Jiménez',
    studentId: '2026000007',
    category: 'B',
    status: 'INACTIVO',
    weeklyHourLimit: 10,
    laboratoryIds: ['LAB-002'],
    availability: availability(
      ['TUESDAY', 'THURSDAY'],
      '08:00',
      '12:00'
    ),
  },
]
