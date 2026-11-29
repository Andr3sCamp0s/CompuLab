import type {
  Availability,
  AssistantCategory,
} from './assistants'

export type RecruitmentCallStatus =
  | 'ABIERTA'
  | 'CERRADA'

export type RecruitmentCall = {
  id: string
  title: string
  year: number
  semester: 1 | 2
  opensAt: string
  closesAt: string
  status: RecruitmentCallStatus
}

export type ApplicationStatus =
  | 'PENDIENTE'
  | 'ENTREVISTA_PROGRAMADA'
  | 'ENTREVISTADA'
  | 'ADMITIDA'
  | 'RECHAZADA'

export type Interview = {
  id: string
  applicationId: string
  interviewerId: string
  scheduledAt: string
  completedAt: string | null
  result: string | null
}

export type Application = {
  id: string
  recruitmentCallId: string
  studentId: string
  studentName: string
  submittedAt: string
  preferredLaboratoryIds: string[]
  availability: Availability[]
  status: ApplicationStatus
  assignedCategory: AssistantCategory | null
  weeklyHourLimit: number | null
  decidedAt: string | null
}
