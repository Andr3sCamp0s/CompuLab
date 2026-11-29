import type { DemoState } from '../../domain/state'

import type {
  RecruitmentCall,
} from '../../domain/recruitment'

export function isCallOpen(
  call: RecruitmentCall,
  now: string
): boolean {
  const current = new Date(now).getTime()
  const opens = new Date(call.opensAt).getTime()
  const closes = new Date(call.closesAt).getTime()

  return (
    call.status === 'ABIERTA' &&
    Number.isFinite(current) &&
    Number.isFinite(opens) &&
    Number.isFinite(closes) &&
    current >= opens &&
    current < closes
  )
}

export function getRecruitmentCalls(
  state: DemoState
) {
  return [...state.recruitmentCalls].sort(
    (a, b) =>
      new Date(b.opensAt).getTime() -
      new Date(a.opensAt).getTime()
  )
}

export function getOpenRecruitmentCalls(
  state: DemoState
) {
  return getRecruitmentCalls(state).filter(
    (call) => isCallOpen(call, state.now)
  )
}

export function getStudentApplications(
  state: DemoState,
  studentId: string
) {
  return state.applications
    .filter(
      (application) =>
        application.studentId === studentId
    )
    .sort(
      (a, b) =>
        new Date(b.submittedAt).getTime() -
        new Date(a.submittedAt).getTime()
    )
}

export function getCallApplications(
  state: DemoState,
  callId: string
) {
  return state.applications
    .filter(
      (application) =>
        application.recruitmentCallId === callId
    )
    .sort(
      (a, b) =>
        new Date(a.submittedAt).getTime() -
        new Date(b.submittedAt).getTime()
    )
}

export function getApplicationInterview(
  state: DemoState,
  applicationId: string
) {
  return state.interviews.find(
    (interview) =>
      interview.applicationId === applicationId
  )
}

export function getRecruitmentStats(
  state: DemoState,
  callId?: string
) {
  const applications = callId
    ? getCallApplications(state, callId)
    : state.applications

  return {
    total: applications.length,

    openCalls:
      getOpenRecruitmentCalls(state).length,

    pending: applications.filter(
      (item) => item.status === 'PENDIENTE'
    ).length,

    scheduled: applications.filter(
      (item) =>
        item.status === 'ENTREVISTA_PROGRAMADA'
    ).length,

    interviewed: applications.filter(
      (item) => item.status === 'ENTREVISTADA'
    ).length,

    admitted: applications.filter(
      (item) => item.status === 'ADMITIDA'
    ).length,

    rejected: applications.filter(
      (item) => item.status === 'RECHAZADA'
    ).length,
  }
}
