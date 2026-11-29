import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

import type {
  DemoState,
} from '../../domain/state'

import { createInitialState } from '../../mocks/seed'

import {
  createRecruitmentCall,
  closeRecruitmentCall,
  submitApplication,
  scheduleInterview,
  completeInterview,
  decideApplication,
} from './recruitmentService'

import type {
  SubmitApplicationInput,
  CreateCallInput,
} from './recruitmentService'

import {
  getOpenRecruitmentCalls,
  getStudentApplications,
  getRecruitmentStats,
} from './recruitmentSelectors'

describe('Reclutamiento y convocatorias', () => {
  let state: DemoState

  beforeEach(() => {
    state = createInitialState()
  })

  const student = {
    actorId: 'USR-001',
    actorRole: 'student' as const,
  }

  const support = {
    actorId: 'USR-004',
    actorRole: 'support-coordinator' as const,
  }

  function applicationInput(
    overrides: Partial<SubmitApplicationInput> = {}
  ): SubmitApplicationInput {
    return {
      ...student,

      applicationId: 'APP-TEST-001',

      callId: 'CALL-002',

      studentName: 'Daniel Mora',

      preferredLaboratoryIds: [
        'LAB-001',
        'LAB-002',
      ],

      availability: [
        {
          day: 'MONDAY',
          startTime: '08:00',
          endTime: '12:00',
        },
      ],

      ...overrides,
    }
  }

  function callInput(
    overrides: Partial<CreateCallInput> = {}
  ): CreateCallInput {
    return {
      ...support,

      callId: 'CALL-TEST-001',

      title: 'Convocatoria II semestre 2027',

      year: 2027,
      semester: 2,

      opensAt:
        '2027-05-01T08:00:00-06:00',

      closesAt:
        '2027-06-01T17:00:00-06:00',

      ...overrides,
    }
  }

  function submitStudent() {
    const result = submitApplication(
      state,
      applicationInput()
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    state = result.state

    return result.record
  }

  function scheduleStudentInterview() {
    submitStudent()

    const result = scheduleInterview(
      state,
      {
        ...support,

        interviewId: 'INT-TEST-001',

        applicationId: 'APP-TEST-001',

        scheduledAt:
          '2026-12-02T10:00:00-06:00',
      }
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    state = result.state
  }

  // T01

  it('consulta las convocatorias actualmente abiertas', () => {
    expect(
      getOpenRecruitmentCalls(state).map(
        (call) => call.id
      )
    ).toEqual(['CALL-002'])
  })

  // T02

  it('registra una nueva convocatoria', () => {
    const result = createRecruitmentCall(
      state,
      callInput()
    )

    expect(result).toMatchObject({
      ok: true,

      record: {
        year: 2027,
        semester: 2,
        status: 'ABIERTA',
      },
    })
  })

  // T03

  it('impide crear convocatorias a usuarios no autorizados', () => {
    const result = createRecruitmentCall(
      state,
      callInput(student)
    )

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'UNAUTHORIZED' },
    })
  })

  // T04

  it('rechaza convocatorias con fechas inválidas', () => {
    const result = createRecruitmentCall(
      state,
      callInput({
        closesAt:
          '2027-04-01T08:00:00-06:00',
      })
    )

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'INVALID_DATES' },
    })
  })

  // T05

  it('evita convocatorias duplicadas para un periodo', () => {
    const result = createRecruitmentCall(
      state,
      callInput({
        semester: 1,
      })
    )

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE_CALL' },
    })
  })

  // T06

  it('permite presentar una postulación válida', () => {
    const application = submitStudent()

    expect(application).toMatchObject({
      studentId: 'USR-001',
      recruitmentCallId: 'CALL-002',
      status: 'PENDIENTE',
      assignedCategory: null,
      weeklyHourLimit: null,
    })
  })

  // T07

  it('impide duplicar postulaciones de una misma convocatoria', () => {
    submitStudent()

    const result = submitApplication(
      state,
      applicationInput({
        applicationId: 'APP-TEST-002',
      })
    )

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: 'DUPLICATE_APPLICATION',
      },
    })
  })

  // T08

  it('rechaza postulaciones para convocatorias cerradas', () => {
    const result = submitApplication(
      state,
      applicationInput({
        callId: 'CALL-001',
      })
    )

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'CALL_NOT_OPEN' },
    })
  })

  // T09

  it('rechaza postulaciones fuera del plazo', () => {
    state.now =
      '2026-12-16T10:00:00-06:00'

    const result = submitApplication(
      state,
      applicationInput()
    )

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'CALL_NOT_OPEN' },
    })
  })

  // T10

  it('exige al menos un laboratorio válido', () => {
    const result = submitApplication(
      state,
      applicationInput({
        preferredLaboratoryIds: [],
      })
    )

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: 'INVALID_LABORATORIES',
      },
    })
  })

  // T11

  it('rechaza bloques de disponibilidad traslapados', () => {
    const result = submitApplication(
      state,
      applicationInput({
        availability: [
          {
            day: 'MONDAY',
            startTime: '08:00',
            endTime: '12:00',
          },
          {
            day: 'MONDAY',
            startTime: '10:00',
            endTime: '14:00',
          },
        ],
      })
    )

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: 'INVALID_AVAILABILITY',
      },
    })
  })

  // T12

  it('programa una entrevista y actualiza la postulación', () => {
    scheduleStudentInterview()

    expect(
      state.applications.find(
        (item) => item.id === 'APP-TEST-001'
      )?.status
    ).toBe('ENTREVISTA_PROGRAMADA')

    expect(
      state.interviews.find(
        (item) => item.id === 'INT-TEST-001'
      )
    ).toBeDefined()
  })

  // T13

  it('impide registrar resultados antes de la entrevista', () => {
    scheduleStudentInterview()

    const result = completeInterview(
      state,
      {
        ...support,

        applicationId: 'APP-TEST-001',

        result: 'Evaluación satisfactoria.',
      }
    )

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: 'INTERVIEW_NOT_STARTED',
      },
    })
  })

  // T14

  it('registra el resultado de una entrevista realizada', () => {
    scheduleStudentInterview()

    state.now =
      '2026-12-02T10:30:00-06:00'

    const result = completeInterview(
      state,
      {
        ...support,

        applicationId: 'APP-TEST-001',

        result: 'Evaluación satisfactoria.',
      }
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.record.completedAt).toBe(
      state.now
    )

    expect(
      result.state.applications.find(
        (item) => item.id === 'APP-TEST-001'
      )?.status
    ).toBe('ENTREVISTADA')
  })

  // T15

  it('impide admitir postulantes sin entrevista realizada', () => {
    submitStudent()

    const result = decideApplication(
      state,
      {
        ...support,

        applicationId: 'APP-TEST-001',

        admitted: true,

        category: 'A',

        weeklyHourLimit: 12,
      }
    )

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: 'INTERVIEW_REQUIRED',
      },
    })
  })

  // T16

  it('completa el proceso de admisión sin activar anticipadamente al asistente', () => {
    scheduleStudentInterview()

    state.now =
      '2026-12-02T10:30:00-06:00'

    const interview = completeInterview(
      state,
      {
        ...support,

        applicationId: 'APP-TEST-001',

        result: 'Postulante apto.',
      }
    )

    if (!interview.ok) {
      throw new Error(interview.error.message)
    }

    const result = decideApplication(
      interview.state,
      {
        ...support,

        applicationId: 'APP-TEST-001',

        admitted: true,

        category: 'A',

        weeklyHourLimit: 12,
      }
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.record).toMatchObject({
      status: 'ADMITIDA',
      assignedCategory: 'A',
      weeklyHourLimit: 12,
    })

    expect(result.state.assistants).toEqual(
      state.assistants
    )

    expect(
      getStudentApplications(
        result.state,
        'USR-001'
      ).some(
        (item) => item.status === 'ADMITIDA'
      )
    ).toBe(true)
  })

  // T17

  it('permite rechazar una postulación pendiente', () => {
    submitStudent()

    const result = decideApplication(
      state,
      {
        ...support,

        applicationId: 'APP-TEST-001',

        admitted: false,
      }
    )

    expect(result).toMatchObject({
      ok: true,

      record: {
        status: 'RECHAZADA',
        assignedCategory: null,
        weeklyHourLimit: null,
      },
    })
  })

  // T18

  it('impide modificar una decisión definitiva', () => {
    submitStudent()

    const first = decideApplication(
      state,
      {
        ...support,

        applicationId: 'APP-TEST-001',

        admitted: false,
      }
    )

    if (!first.ok) {
      throw new Error(first.error.message)
    }

    const second = decideApplication(
      first.state,
      {
        ...support,

        applicationId: 'APP-TEST-001',

        admitted: true,

        category: 'B',

        weeklyHourLimit: 10,
      }
    )

    expect(second).toMatchObject({
      ok: false,
      error: {
        code: 'INVALID_APPLICATION_STATUS',
      },
    })
  })

  // T19

  it('impide nuevas postulaciones al cerrar la convocatoria', () => {
    const closure = closeRecruitmentCall(
      state,
      {
        ...support,
        callId: 'CALL-002',
      }
    )

    if (!closure.ok) {
      throw new Error(closure.error.message)
    }

    expect(
      submitApplication(
        closure.state,
        applicationInput()
      )
    ).toMatchObject({
      ok: false,
      error: { code: 'CALL_NOT_OPEN' },
    })
  })

  // T20

  it('actualiza las estadísticas sin modificar el estado original', () => {
    const original =
      structuredClone(state)

    const previous = getRecruitmentStats(
      state,
      'CALL-002'
    )

    const result = submitApplication(
      state,
      applicationInput()
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    const updated = getRecruitmentStats(
      result.state,
      'CALL-002'
    )

    expect(updated.total).toBe(
      previous.total + 1
    )

    expect(updated.pending).toBe(
      previous.pending + 1
    )

    expect(state).toEqual(original)
  })
})
