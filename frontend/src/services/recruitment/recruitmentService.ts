import type { DemoState } from '../../domain/state'
import type { Role } from '../../domain/roles'

import type {
  AssistantCategory,
  Availability,
} from '../../domain/assistants'

import type {
  RecruitmentCall,
  Application,
  Interview,
} from '../../domain/recruitment'

import {
  isCallOpen,
  getApplicationInterview,
} from './recruitmentSelectors'

type Actor = {
  actorId: string
  actorRole: Role
}

export type CreateCallInput = Actor & {
  callId: string
  title: string
  year: number
  semester: 1 | 2
  opensAt: string
  closesAt: string
}

export type SubmitApplicationInput = Actor & {
  applicationId: string
  callId: string
  studentName: string
  preferredLaboratoryIds: string[]
  availability: Availability[]
}

export type ScheduleInterviewInput = Actor & {
  interviewId: string
  applicationId: string
  scheduledAt: string
}

export type CompleteInterviewInput = Actor & {
  applicationId: string
  result: string
}

export type DecideApplicationInput = Actor & {
  applicationId: string
  admitted: boolean
  category?: AssistantCategory
  weeklyHourLimit?: number
}

export type RecruitmentResult<T> =
  | {
      ok: true
      state: DemoState
      record: T
    }
  | {
      ok: false
      error: {
        code: string
        message: string
      }
    }

function failure(
  code: string,
  message: string
): RecruitmentResult<never> {
  return {
    ok: false,
    error: { code, message },
  }
}

function success<T>(
  state: DemoState,
  record: T
): RecruitmentResult<T> {
  return {
    ok: true,
    state,
    record,
  }
}

function isSupport(actor: Actor): boolean {
  return actor.actorRole === 'support-coordinator'
}

function hasValidClock(state: DemoState): boolean {
  return Number.isFinite(
    new Date(state.now).getTime()
  )
}

function updateApplication(
  state: DemoState,
  application: Application
): DemoState {
  return {
    ...state,

    applications: state.applications.map(
      (item) =>
        item.id === application.id
          ? application
          : item
    ),
  }
}

const validDays = new Set([
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
])

const validTime =
  /^([01]\d|2[0-3]):[0-5]\d$/

function isValidAvailability(
  availability: Availability[]
): boolean {
  if (availability.length === 0) {
    return false
  }

  for (const slot of availability) {
    if (
      !validDays.has(slot.day) ||
      !validTime.test(slot.startTime) ||
      !validTime.test(slot.endTime) ||
      slot.startTime >= slot.endTime
    ) {
      return false
    }
  }

  // Prevent overlapping availability intervals.

  return !availability.some(
    (first, index) =>
      availability.some(
        (second, otherIndex) =>
          index !== otherIndex &&
          first.day === second.day &&
          first.startTime < second.endTime &&
          second.startTime < first.endTime
      )
  )
}

// Create a recruitment call.

export function createRecruitmentCall(
  state: DemoState,
  input: CreateCallInput
): RecruitmentResult<RecruitmentCall> {
  if (!isSupport(input)) {
    return failure(
      'UNAUTHORIZED',
      'Solo soporte puede crear convocatorias.'
    )
  }

  if (!hasValidClock(state)) {
    return failure(
      'INVALID_CLOCK',
      'El reloj del sistema no es válido.'
    )
  }

  if (
    !input.callId.trim() ||
    !input.title.trim()
  ) {
    return failure(
      'INVALID_CALL',
      'El identificador y el título son obligatorios.'
    )
  }

  if (
    !Number.isInteger(input.year) ||
    input.year < 1900 ||
    input.year > 9999 ||
    (input.semester !== 1 && input.semester !== 2)
  ) {
    return failure(
      'INVALID_PERIOD',
      'El periodo académico no es válido.'
    )
  }

  const opens =
    new Date(input.opensAt).getTime()

  const closes =
    new Date(input.closesAt).getTime()

  const now =
    new Date(state.now).getTime()

  if (
    !Number.isFinite(opens) ||
    !Number.isFinite(closes) ||
    closes <= opens ||
    closes <= now
  ) {
    return failure(
      'INVALID_DATES',
      'Las fechas de la convocatoria no son válidas.'
    )
  }

  if (
    state.recruitmentCalls.some(
      (call) => call.id === input.callId
    )
  ) {
    return failure(
      'DUPLICATE_ID',
      'Ya existe una convocatoria con ese identificador.'
    )
  }

  if (
    state.recruitmentCalls.some(
      (call) =>
        call.year === input.year &&
        call.semester === input.semester
    )
  ) {
    return failure(
      'DUPLICATE_CALL',
      'Ya existe una convocatoria para ese periodo académico.'
    )
  }

  const call: RecruitmentCall = {
    id: input.callId,
    title: input.title.trim(),

    year: input.year,
    semester: input.semester,

    opensAt: input.opensAt,
    closesAt: input.closesAt,

    status: 'ABIERTA',
  }

  return success(
    {
      ...state,

      recruitmentCalls: [
        ...state.recruitmentCalls,
        call,
      ],
    },
    call
  )
}

// Close a recruitment call.

export function closeRecruitmentCall(
  state: DemoState,
  input: Actor & { callId: string }
): RecruitmentResult<RecruitmentCall> {
  if (!isSupport(input)) {
    return failure(
      'UNAUTHORIZED',
      'No tenés permisos para cerrar convocatorias.'
    )
  }

  const call = state.recruitmentCalls.find(
    (item) => item.id === input.callId
  )

  if (!call || call.status !== 'ABIERTA') {
    return failure(
      'INVALID_CALL',
      'La convocatoria no existe o ya está cerrada.'
    )
  }

  const updated: RecruitmentCall = {
    ...call,
    status: 'CERRADA',
  }

  return success(
    {
      ...state,

      recruitmentCalls:
        state.recruitmentCalls.map(
          (item) =>
            item.id === updated.id
              ? updated
              : item
        ),
    },
    updated
  )
}

// Submit a student application.

export function submitApplication(
  state: DemoState,
  input: SubmitApplicationInput
): RecruitmentResult<Application> {
  if (input.actorRole !== 'student') {
    return failure(
      'UNAUTHORIZED',
      'Solo los estudiantes pueden postularse.'
    )
  }

  if (!hasValidClock(state)) {
    return failure(
      'INVALID_CLOCK',
      'El reloj del sistema no es válido.'
    )
  }

  const call = state.recruitmentCalls.find(
    (item) => item.id === input.callId
  )

  if (!call || !isCallOpen(call, state.now)) {
    return failure(
      'CALL_NOT_OPEN',
      'La convocatoria no admite postulaciones.'
    )
  }

  if (
    !input.applicationId.trim() ||
    !input.actorId.trim() ||
    !input.studentName.trim()
  ) {
    return failure(
      'INVALID_APPLICATION',
      'Los datos del postulante no son válidos.'
    )
  }

  if (
    state.applications.some(
      (application) =>
        application.id === input.applicationId
    )
  ) {
    return failure(
      'DUPLICATE_ID',
      'El identificador de postulación ya existe.'
    )
  }

  if (
    state.applications.some(
      (application) =>
        application.studentId === input.actorId &&
        application.recruitmentCallId === input.callId
    )
  ) {
    return failure(
      'DUPLICATE_APPLICATION',
      'Ya presentaste una postulación para esta convocatoria.'
    )
  }

  const laboratoryIds = [
    ...new Set(input.preferredLaboratoryIds),
  ]

  if (
    laboratoryIds.length === 0 ||
    laboratoryIds.some(
      (id) =>
        !state.laboratories.some(
          (laboratory) => laboratory.id === id
        )
    )
  ) {
    return failure(
      'INVALID_LABORATORIES',
      'Seleccioná al menos un laboratorio válido.'
    )
  }

  if (!isValidAvailability(input.availability)) {
    return failure(
      'INVALID_AVAILABILITY',
      'Registrá horarios de disponibilidad válidos y sin traslapes.'
    )
  }

  const application: Application = {
    id: input.applicationId,

    recruitmentCallId: input.callId,

    studentId: input.actorId,
    studentName: input.studentName.trim(),

    submittedAt: state.now,

    preferredLaboratoryIds: laboratoryIds,

    availability: input.availability.map(
      (slot) => ({ ...slot })
    ),

    status: 'PENDIENTE',

    assignedCategory: null,
    weeklyHourLimit: null,
    decidedAt: null,
  }

  return success(
    {
      ...state,

      applications: [
        ...state.applications,
        application,
      ],
    },
    application
  )
}

// Schedule an interview.

export function scheduleInterview(
  state: DemoState,
  input: ScheduleInterviewInput
): RecruitmentResult<Interview> {
  if (!isSupport(input)) {
    return failure(
      'UNAUTHORIZED',
      'Solo soporte puede programar entrevistas.'
    )
  }

  if (!hasValidClock(state)) {
    return failure(
      'INVALID_CLOCK',
      'El reloj del sistema no es válido.'
    )
  }

  const application = state.applications.find(
    (item) => item.id === input.applicationId
  )

  if (
    !application ||
    application.status !== 'PENDIENTE'
  ) {
    return failure(
      'INVALID_APPLICATION_STATUS',
      'La postulación no admite una nueva entrevista.'
    )
  }

  const scheduled =
    new Date(input.scheduledAt).getTime()

  if (
    !Number.isFinite(scheduled) ||
    scheduled <= new Date(state.now).getTime()
  ) {
    return failure(
      'INVALID_INTERVIEW_DATE',
      'La entrevista debe programarse para una fecha futura.'
    )
  }

  if (!input.interviewId.trim()) {
    return failure(
      'INVALID_ID',
      'El identificador de entrevista no es válido.'
    )
  }

  if (
    getApplicationInterview(
      state,
      application.id
    ) ||
    state.interviews.some(
      (item) => item.id === input.interviewId
    )
  ) {
    return failure(
      'DUPLICATE_INTERVIEW',
      'Ya existe un registro de entrevista.'
    )
  }

  const occupied = state.interviews.some(
    (item) => {
      const candidate = state.applications.find(
        (record) =>
          record.id === item.applicationId
      )

      return (
        item.interviewerId === input.actorId &&
        item.completedAt === null &&
        candidate?.status ===
          'ENTREVISTA_PROGRAMADA' &&
        new Date(item.scheduledAt).getTime() ===
          scheduled
      )
    }
  )

  if (occupied) {
    return failure(
      'INTERVIEW_CONFLICT',
      'Ya existe una entrevista programada a esa hora.'
    )
  }

  const interview: Interview = {
    id: input.interviewId,

    applicationId: application.id,
    interviewerId: input.actorId,

    scheduledAt: input.scheduledAt,

    completedAt: null,
    result: null,
  }

  const updatedState = updateApplication(
    state,
    {
      ...application,
      status: 'ENTREVISTA_PROGRAMADA',
    }
  )

  return success(
    {
      ...updatedState,

      interviews: [
        ...state.interviews,
        interview,
      ],
    },
    interview
  )
}

// Register an interview result.

export function completeInterview(
  state: DemoState,
  input: CompleteInterviewInput
): RecruitmentResult<Interview> {
  if (!isSupport(input)) {
    return failure(
      'UNAUTHORIZED',
      'No tenés permisos para registrar entrevistas.'
    )
  }

  if (!hasValidClock(state)) {
    return failure(
      'INVALID_CLOCK',
      'El reloj del sistema no es válido.'
    )
  }

  const application = state.applications.find(
    (item) => item.id === input.applicationId
  )

  const interview = getApplicationInterview(
    state,
    input.applicationId
  )

  if (
    !application ||
    application.status !==
      'ENTREVISTA_PROGRAMADA' ||
    !interview ||
    interview.completedAt !== null
  ) {
    return failure(
      'INVALID_INTERVIEW',
      'No existe una entrevista pendiente de completar.'
    )
  }

  const scheduled =
    new Date(interview.scheduledAt).getTime()

  if (
    !Number.isFinite(scheduled) ||
    new Date(state.now).getTime() < scheduled
  ) {
    return failure(
      'INTERVIEW_NOT_STARTED',
      'Todavía no llega la fecha de la entrevista.'
    )
  }

  if (!input.result.trim()) {
    return failure(
      'INVALID_RESULT',
      'Registrá el resultado de la entrevista.'
    )
  }

  const updated: Interview = {
    ...interview,

    completedAt: state.now,

    result: input.result.trim(),
  }

  const updatedState = updateApplication(
    state,
    {
      ...application,
      status: 'ENTREVISTADA',
    }
  )

  return success(
    {
      ...updatedState,

      interviews: state.interviews.map(
        (item) =>
          item.id === updated.id
            ? updated
            : item
      ),
    },
    updated
  )
}

// Admit or reject a candidate.

export function decideApplication(
  state: DemoState,
  input: DecideApplicationInput
): RecruitmentResult<Application> {
  if (!isSupport(input)) {
    return failure(
      'UNAUTHORIZED',
      'Solo soporte puede resolver postulaciones.'
    )
  }

  if (!hasValidClock(state)) {
    return failure(
      'INVALID_CLOCK',
      'El reloj del sistema no es válido.'
    )
  }

  const application = state.applications.find(
    (item) => item.id === input.applicationId
  )

  if (
    !application ||
    application.status === 'ADMITIDA' ||
    application.status === 'RECHAZADA'
  ) {
    return failure(
      'INVALID_APPLICATION_STATUS',
      'La postulación no está disponible para resolución.'
    )
  }

  if (input.admitted) {
    const interview = getApplicationInterview(
      state,
      application.id
    )

    if (
      application.status !== 'ENTREVISTADA' ||
      !interview?.completedAt ||
      !interview.result?.trim()
    ) {
      return failure(
        'INTERVIEW_REQUIRED',
        'La entrevista debe estar completada antes de admitir al postulante.'
      )
    }

    if (
      input.category !== 'A' &&
      input.category !== 'B'
    ) {
      return failure(
        'INVALID_CATEGORY',
        'Seleccioná una categoría válida.'
      )
    }

    if (
      input.weeklyHourLimit === undefined ||
      !Number.isInteger(input.weeklyHourLimit) ||
      input.weeklyHourLimit <= 0 ||
      input.weeklyHourLimit > 168
    ) {
      return failure(
        'INVALID_WEEKLY_LIMIT',
        'El límite semanal debe ser un número entero positivo válido.'
      )
    }
  }

  const updated: Application = {
    ...application,

    status: input.admitted
      ? 'ADMITIDA'
      : 'RECHAZADA',

    assignedCategory: input.admitted
      ? input.category!
      : null,

    weeklyHourLimit: input.admitted
      ? input.weeklyHourLimit!
      : null,

    decidedAt: state.now,
  }

  return success(
    updateApplication(state, updated),
    updated
  )
}
