import type {
  RecruitmentCall,
  Application,
  Interview,
} from '../domain/recruitment'

import { profiles } from './profiles'

export const recruitmentCalls: RecruitmentCall[] = [
  {
    id: 'CALL-001',
    title: 'Asistencias II semestre 2026',
    year: 2026,
    semester: 2,
    opensAt: '2026-06-01T08:00:00-06:00',
    closesAt: '2026-06-30T23:59:00-06:00',
    status: 'CERRADA',
  },
  {
    id: 'CALL-002',
    title: 'Asistencias I semestre 2027',
    year: 2027,
    semester: 1,
    opensAt: '2026-11-20T08:00:00-06:00',
    closesAt: '2026-12-15T23:59:00-06:00',
    status: 'ABIERTA',
  },
]

export const applications: Application[] = [
  {
    id: 'APP-001',
    recruitmentCallId: 'CALL-001',
    studentId: profiles.student.id,
    studentName: profiles.student.name,
    submittedAt: '2026-06-10T10:00:00-06:00',
    preferredLaboratoryIds: ['LAB-001'],
    availability: [
      {
        day: 'MONDAY',
        startTime: '08:00',
        endTime: '12:00',
      },
    ],
    status: 'RECHAZADA',
    assignedCategory: null,
    weeklyHourLimit: null,
    decidedAt: '2026-07-02T14:00:00-06:00',
  },
  {
    id: 'APP-002',
    recruitmentCallId: 'CALL-002',
    studentId: 'USR-030',
    studentName: 'Mariana Solano',
    submittedAt: '2026-11-21T09:00:00-06:00',
    preferredLaboratoryIds: ['LAB-001', 'LAB-002'],
    availability: [
      {
        day: 'MONDAY',
        startTime: '08:00',
        endTime: '12:00',
      },
      {
        day: 'WEDNESDAY',
        startTime: '08:00',
        endTime: '12:00',
      },
    ],
    status: 'PENDIENTE',
    assignedCategory: null,
    weeklyHourLimit: null,
    decidedAt: null,
  },
  {
    id: 'APP-003',
    recruitmentCallId: 'CALL-002',
    studentId: 'USR-031',
    studentName: 'Diego Fernández',
    submittedAt: '2026-11-22T11:30:00-06:00',
    preferredLaboratoryIds: ['LAB-003', 'LAB-004'],
    availability: [
      {
        day: 'TUESDAY',
        startTime: '13:00',
        endTime: '17:00',
      },
      {
        day: 'THURSDAY',
        startTime: '13:00',
        endTime: '17:00',
      },
    ],
    status: 'ENTREVISTA_PROGRAMADA',
    assignedCategory: null,
    weeklyHourLimit: null,
    decidedAt: null,
  },
  {
    id: 'APP-004',
    recruitmentCallId: 'CALL-002',
    studentId: 'USR-032',
    studentName: 'Sofía Castro',
    submittedAt: '2026-11-23T08:00:00-06:00',
    preferredLaboratoryIds: ['LAB-001', 'LAB-004'],
    availability: [
      {
        day: 'FRIDAY',
        startTime: '08:00',
        endTime: '16:00',
      },
      {
        day: 'SATURDAY',
        startTime: '08:00',
        endTime: '12:00',
      },
    ],
    status: 'ENTREVISTADA',
    assignedCategory: null,
    weeklyHourLimit: null,
    decidedAt: null,
  },
]

export const interviews: Interview[] = [
  {
    id: 'INT-001',
    applicationId: 'APP-003',
    interviewerId: profiles['support-coordinator'].id,
    scheduledAt: '2026-11-30T14:00:00-06:00',
    completedAt: null,
    result: null,
  },
  {
    id: 'INT-002',
    applicationId: 'APP-004',
    interviewerId: profiles['support-coordinator'].id,
    scheduledAt: '2026-11-27T09:00:00-06:00',
    completedAt: '2026-11-27T09:30:00-06:00',
    result: 'Demuestra conocimientos técnicos y buena disponibilidad.',
  },
]
