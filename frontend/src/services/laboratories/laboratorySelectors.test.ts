import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

import type { DemoState } from '../../domain/state'

import { createInitialState } from '../../mocks/seed'

import {
  getUnionMinutes,
  getLaboratoryOverview,
  getAccessibleLaboratoryOverviews,
  getLaboratoryIncidents,
} from './laboratorySelectors'

import {
  reportMachineFailure,
  registerMachineRepair,
} from '../machines/machineService'

describe('Supervisión de laboratorios', () => {
  let state: DemoState

  beforeEach(() => {
    state = createInitialState()
  })

  const supportRole =
    'support-coordinator' as const

  const coordinatorRole =
    'lab-coordinator' as const

  function getSupportIncidents(
    currentState = state
  ) {
    return getLaboratoryIncidents(
      currentState,
      supportRole,
      'USR-004'
    )
  }

  // T01

  it('combina intervalos traslapados sin duplicar cobertura', () => {
    const hour = 60 * 60000

    expect(
      getUnionMinutes([
        {
          start: 8 * hour,
          end: 12 * hour,
        },
        {
          start: 10 * hour,
          end: 14 * hour,
        },
      ])
    ).toBe(360)
  })

  // T02

  it('combina intervalos consecutivos', () => {
    expect(
      getUnionMinutes([
        {
          start: 0,
          end: 60000,
        },
        {
          start: 60000,
          end: 120000,
        },
      ])
    ).toBe(2)
  })

  // T03

  it('conserva las interrupciones entre intervalos', () => {
    expect(
      getUnionMinutes([
        {
          start: 0,
          end: 60000,
        },
        {
          start: 120000,
          end: 180000,
        },
      ])
    ).toBe(2)
  })

  // T04

  it('devuelve cero cuando no existen intervalos', () => {
    expect(
      getUnionMinutes([])
    ).toBe(0)
  })

  // T05

  it('permite consultar todos los laboratorios desde soporte', () => {
    const laboratories =
      getAccessibleLaboratoryOverviews(
        state,
        supportRole,
        'USR-004'
      )

    expect(laboratories).toHaveLength(4)

    expect(
      laboratories.reduce(
        (total, item) =>
          total + item.machineStats.total,
        0
      )
    ).toBe(40)

    expect(
      laboratories.reduce(
        (total, item) =>
          total + item.machineStats.operational,
        0
      )
    ).toBe(36)
  })

  // T06

  it('limita al coordinador a su propio laboratorio', () => {
    const laboratories =
      getAccessibleLaboratoryOverviews(
        state,
        coordinatorRole,
        'USR-003'
      )

    expect(laboratories).toHaveLength(1)

    expect(
      laboratories[0].laboratory.id
    ).toBe('LAB-001')
  })

  // T07

  it('no concede acceso a estudiantes', () => {
    expect(
      getAccessibleLaboratoryOverviews(
        state,
        'student',
        'USR-001'
      )
    ).toHaveLength(0)
  })

  // T08

  it('reconoce el laboratorio que tiene cobertura efectiva', () => {
    const laboratories =
      getAccessibleLaboratoryOverviews(
        state,
        supportRole,
        'USR-004'
      )

    expect(
      laboratories
        .filter((item) => item.isOpen)
        .map(
          (item) => item.laboratory.id
        )
    ).toEqual(['LAB-001'])
  })

  // T09

  it('no considera abierto un laboratorio sin entrada registrada', () => {
    state.attendance = state.attendance.filter(
      (record) =>
        record.shiftId !== 'SHIFT-008'
    )

    expect(
      getLaboratoryOverview(
        state,
        'LAB-001'
      )?.isOpen
    ).toBe(false)
  })

  // T10

  it('calcula correctamente la disponibilidad operativa', () => {
    const overview = getLaboratoryOverview(
      state,
      'LAB-001'
    )

    expect(overview?.machineStats).toMatchObject({
      total: 10,
      operational: 9,
      unavailable: 1,
      operationalPercentage: 90,
    })
  })

  // T11

  it('identifica los turnos sin asignar y no cubiertos', () => {
    const incidents = getSupportIncidents()

    expect(incidents).toContainEqual(
      expect.objectContaining({
        type: 'UNASSIGNED_SHIFT',
        laboratoryId: 'LAB-002',
      })
    )

    expect(incidents).toContainEqual(
      expect.objectContaining({
        type: 'UNCOVERED_SHIFT',
        laboratoryId: 'LAB-003',
      })
    )
  })

  // T12

  it('identifica las cuatro averías iniciales', () => {
    const incidents = getSupportIncidents()

    expect(
      incidents.filter(
        (incident) =>
          incident.type === 'MACHINE_FAILURE'
      )
    ).toHaveLength(4)
  })

  // T13

  it('identifica los excesos semanales de los asistentes', () => {
    const incidents = getSupportIncidents()

    expect(incidents).toContainEqual(
      expect.objectContaining({
        type: 'WEEKLY_EXCESS',
        laboratoryId: null,
        description: expect.stringContaining(
          '20 minutos'
        ),
      })
    )
  })

  // T14

  it('no muestra incidencias de otros laboratorios al coordinador', () => {
    const incidents = getLaboratoryIncidents(
      state,
      coordinatorRole,
      'USR-003'
    )

    expect(
      incidents.every(
        (incident) =>
          incident.laboratoryId === 'LAB-001'
      )
    ).toBe(true)
  })

  // T15

  it('refleja una avería y sus cancelaciones después de reportarla', () => {
    const result = reportMachineFailure(
      state,
      {
        actorId: 'USR-004',
        actorRole: supportRole,
        machineId: 'LAB-001-PC-04',
      }
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    const incidents = getSupportIncidents(
      result.state
    )

    expect(incidents).toContainEqual(
      expect.objectContaining({
        id: 'INC-LAB-001-PC-04',
        type: 'MACHINE_FAILURE',
      })
    )

    expect(incidents).toContainEqual(
      expect.objectContaining({
        id: 'INC-RES-004',
        type: 'CANCELLED_RESERVATION',
      })
    )
  })

  // T16

  it('deja de mostrar una avería actual cuando se repara la máquina', () => {
    const result = registerMachineRepair(
      state,
      {
        actorId: 'USR-004',
        actorRole: supportRole,
        machineId: 'LAB-001-PC-10',
      }
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    const incidents = getSupportIncidents(
      result.state
    )

    expect(
      incidents.some(
        (incident) =>
          incident.id === 'INC-LAB-001-PC-10'
      )
    ).toBe(false)
  })

  // T17

  it('detecta asistencias incompletas después del final del turno', () => {
    state.now =
      '2026-11-28T12:30:00-06:00'

    expect(
      getSupportIncidents()
    ).toContainEqual(
      expect.objectContaining({
        type: 'INCOMPLETE_ATTENDANCE',
        laboratoryId: 'LAB-001',
      })
    )
  })

  // T18

  it('no reporta como incompleta una jornada que todavía está dentro de su horario', () => {
    expect(
      getSupportIncidents().some(
        (incident) =>
          incident.type === 'INCOMPLETE_ATTENDANCE'
      )
    ).toBe(false)
  })

  // T19

  it('devuelve undefined al consultar un laboratorio inexistente', () => {
    expect(
      getLaboratoryOverview(
        state,
        'LAB-NOT-FOUND'
      )
    ).toBeUndefined()
  })

  // T20

  it('consulta estadísticas e incidencias sin modificar el estado', () => {
    const original =
      structuredClone(state)

    getAccessibleLaboratoryOverviews(
      state,
      supportRole,
      'USR-004'
    )

    getSupportIncidents()

    expect(state).toEqual(original)
  })

  // T21

  it('calcula la utilización usando el tiempo real de las reservas', () => {
    const overview = getLaboratoryOverview(
      state,
      'LAB-001'
    )

    // RES-001: 120 completed minutes.
    // RES-003: 25 minutes of ongoing usage.

    expect(
      overview?.usedMachineMinutes
    ).toBe(145)
  })

  // T22

  it('no inventa un porcentaje cuando no existe capacidad programada', () => {
    state.shifts = []

    const overview = getLaboratoryOverview(
      state,
      'LAB-001'
    )

    expect(
      overview?.utilizationPercentage
    ).toBeNull()
  })
})
