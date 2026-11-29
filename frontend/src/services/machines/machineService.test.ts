import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

import type { DemoState } from '../../domain/state'

import { createInitialState } from '../../mocks/seed'

import {
  reportMachineFailure,
  registerMachineRepair,
} from './machineService'

import type {
  MachineActionInput,
} from './machineService'

import {
  getAccessibleMachineLaboratories,
  getAccessibleMachines,
  getMachineStats,
} from './machineSelectors'

import {
  reserveMachine,
} from '../reservations/reservationService'

import {
  getWeeklyReservedMinutes,
} from '../reservations/reservationSelectors'

import {
  checkOutShift,
  advanceAttendanceClock,
} from '../attendance/attendanceService'

import {
  advanceReservationClock,
} from '../reservations/reservationLifecycleService'

describe('Gestión de máquinas', () => {
  let state: DemoState

  beforeEach(() => {
    state = createInitialState()
  })

  function createInput(
    overrides: Partial<MachineActionInput> = {}
  ): MachineActionInput {
    return {
      actorId: 'USR-011',
      actorRole: 'assistant',
      machineId: 'LAB-001-PC-04',
      ...overrides,
    }
  }

  function createStudentReservation() {
    const result = reserveMachine(
      state,
      {
        actorId: 'USR-001',
        actorRole: 'student',
        reservationId: 'RES-MACHINE-TEST',
        laboratoryId: 'LAB-001',
        machineId: 'LAB-001-PC-03',
        startAt: '2026-11-28T11:00:00-06:00',
        endAt: '2026-11-28T12:00:00-06:00',
      }
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    state = result.state
  }

  // T01

  it('permite al coordinador de soporte consultar todos los equipos', () => {
    expect(
      getAccessibleMachines(
        state,
        'support-coordinator',
        'USR-004'
      )
    ).toHaveLength(40)
  })

  // T02

  it('limita al coordinador de laboratorio a su laboratorio', () => {
    const machines = getAccessibleMachines(
      state,
      'lab-coordinator',
      'USR-003'
    )

    expect(machines).toHaveLength(10)

    expect(
      machines.every(
        (machine) =>
          machine.laboratoryId === 'LAB-001'
      )
    ).toBe(true)
  })

  // T03

  it('limita al asistente a sus laboratorios asociados', () => {
    const laboratories =
      getAccessibleMachineLaboratories(
        state,
        'assistant',
        'USR-002'
      )

    expect(
      laboratories.map(
        (laboratory) => laboratory.id
      ).sort()
    ).toEqual([
      'LAB-001',
      'LAB-002',
    ])
  })

  // T04

  it('no concede acceso a un asistente inactivo', () => {
    expect(
      getAccessibleMachines(
        state,
        'assistant',
        'USR-012'
      )
    ).toHaveLength(0)
  })

  // T05

  it('reporta correctamente una máquina fuera de servicio', () => {
    const result = reportMachineFailure(
      state,
      createInput()
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.machine.status).toBe(
      'FUERA_DE_SERVICIO'
    )

    expect(
      result.state.machines.find(
        (machine) =>
          machine.id === result.machine.id
      )?.status
    ).toBe('FUERA_DE_SERVICIO')
  })

  // T06

  it('cancela las reservas pendientes de una máquina averiada', () => {
    const result = reportMachineFailure(
      state,
      createInput()
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(
      result.affectedReservations
    ).toHaveLength(1)

    expect(
      result.affectedReservations[0]
    ).toMatchObject({
      id: 'RES-004',
      status: 'CANCELADA',
      cancellationReason:
        'MAQUINA_FUERA_DE_SERVICIO',
    })
  })

  // T07

  it('no modifica reservas de otras máquinas', () => {
    const previous = state.reservations.find(
      (reservation) =>
        reservation.id === 'RES-008'
    )

    const result = reportMachineFailure(
      state,
      createInput()
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(
      result.state.reservations.find(
        (reservation) =>
          reservation.id === 'RES-008'
      )
    ).toEqual(previous)
  })

  // T08

  it('impide a un estudiante reportar una avería', () => {
    const result = reportMachineFailure(
      state,
      createInput({
        actorId: 'USR-001',
        actorRole: 'student',
      })
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'UNAUTHORIZED'
      )
    }
  })

  // T09

  it('permite al asistente de turno reportar averías en su laboratorio', () => {
    const result = reportMachineFailure(
      state,
      createInput({
        actorId: 'USR-011',
        actorRole: 'assistant',
      })
    )

    expect(result.ok).toBe(true)
  })

  // T10

  it('impide a un asistente reportar averías en otros laboratorios', () => {
    const result = reportMachineFailure(
      state,
      createInput({
        actorId: 'USR-002',
        actorRole: 'assistant',
        machineId: 'LAB-003-PC-01',
      })
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'UNAUTHORIZED'
      )
    }
  })

  // T11

  it('impide registrar dos veces la avería de una máquina', () => {
    const result = reportMachineFailure(
      state,
      createInput({
        machineId: 'LAB-001-PC-10',
      })
    )

    expect(result.ok).toBe(false)

    if (!result.ok) {
      expect(result.error.code).toBe(
        'ALREADY_OUT_OF_SERVICE'
      )
    }
  })

  // T12

  it('permite al coordinador registrar una reparación', () => {
    const result = registerMachineRepair(
      state,
      createInput({
        actorId: 'USR-003',
        actorRole: 'lab-coordinator',
        machineId: 'LAB-001-PC-10',
      })
    )

    expect(result.ok).toBe(true)

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(result.machine.status).toBe(
      'DISPONIBLE'
    )
  })

  // T13

  it('permite a un asistente activo asociado registrar una reparación', () => {
    const result = registerMachineRepair(state, createInput({
      actorId: 'USR-002', actorRole: 'assistant', machineId: 'LAB-001-PC-10',
    }))
    expect(result).toMatchObject({ ok: true, machine: { status: 'DISPONIBLE' } })
  })

  // T14

  it('no restaura reservas canceladas al reparar la máquina', () => {
    const failure = reportMachineFailure(
      state,
      createInput()
    )

    if (!failure.ok) {
      throw new Error(failure.error.message)
    }

    const repair = registerMachineRepair(
      failure.state,
      createInput()
    )

    if (!repair.ok) {
      throw new Error(repair.error.message)
    }

    expect(repair.machine.status).toBe(
      'DISPONIBLE'
    )

    expect(
      repair.state.reservations.find(
        (reservation) =>
          reservation.id === 'RES-004'
      )?.status
    ).toBe('CANCELADA')
  })

  // T15

  it('actualiza las estadísticas de equipos operativos', () => {
    const laboratoryIds =
      state.laboratories.map(
        (laboratory) => laboratory.id
      )

    const previous = getMachineStats(
      state,
      laboratoryIds
    )

    expect(previous.operational).toBe(36)

    expect(previous.unavailable).toBe(4)

    const result = reportMachineFailure(
      state,
      createInput()
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    const updated = getMachineStats(
      result.state,
      laboratoryIds
    )

    expect(updated.operational).toBe(35)

    expect(updated.unavailable).toBe(5)
  })

  // T16

  it('impide nuevas reservas sobre una máquina recién averiada', () => {
    const failure = reportMachineFailure(
      state,
      createInput({
        machineId: 'LAB-001-PC-03',
      })
    )

    if (!failure.ok) {
      throw new Error(failure.error.message)
    }

    const reservation = reserveMachine(
      failure.state,
      {
        actorId: 'USR-001',
        actorRole: 'student',
        reservationId: 'RES-TEST-001',
        laboratoryId: 'LAB-001',
        machineId: 'LAB-001-PC-03',
        startAt: '2026-11-28T11:00:00-06:00',
        endAt: '2026-11-28T12:00:00-06:00',
      }
    )

    expect(reservation.ok).toBe(false)

    if (!reservation.ok) {
      expect(reservation.error.code).toBe(
        'MACHINE_UNAVAILABLE'
      )
    }
  })

  // T17

  it('recupera la cuota semanal al cancelar una reserva por avería', () => {
    createStudentReservation()

    expect(
      getWeeklyReservedMinutes(
        state,
        'USR-001',
        state.now
      )
    ).toBe(300)

    const result = reportMachineFailure(
      state,
      createInput({
        machineId: 'LAB-001-PC-03',
      })
    )

    if (!result.ok) {
      throw new Error(result.error.message)
    }

    expect(
      getWeeklyReservedMinutes(
        result.state,
        'USR-001',
        state.now
      )
    ).toBe(240)
  })

  // T18

  it('reporta una avería sin modificar el estado original', () => {
    const original = structuredClone(state)

    const result = reportMachineFailure(
      state,
      createInput()
    )

    expect(result.ok).toBe(true)

    expect(state).toEqual(original)
  })

  // T19

  it('cancela reservas pendientes cuando el asistente abandona anticipadamente el turno', () => {
    createStudentReservation()

    const checkout = checkOutShift(
      state,
      {
        actorId: 'USR-011',
        actorRole: 'assistant',
        shiftId: 'SHIFT-008',
      }
    )

    if (!checkout.ok) {
      throw new Error(checkout.error.message)
    }

    expect(
      checkout.state.reservations.find(
        (reservation) =>
          reservation.id === 'RES-MACHINE-TEST'
      )
    ).toMatchObject({
      status: 'CANCELADA',
      cancellationReason: 'TURNO_NO_CUBIERTO',
    })
  })

  // T20

  it('procesa los mismos eventos sin importar desde qué módulo se avance el reloj', () => {
    const fromAttendance =
      advanceAttendanceClock(
        state,
        45
      )

    const fromReservations =
      advanceReservationClock(
        state,
        45
      )

    expect(fromAttendance).toEqual(
      fromReservations
    )
  })

  it('rechaza el reporte de un asistente asociado que no está de turno', () => {
    expect(reportMachineFailure(state, createInput({ actorId: 'USR-002' })))
      .toMatchObject({ ok: false, error: { code: 'ASSISTANT_NOT_ON_DUTY' } })
  })

  it('rechaza el reporte sin una entrada registrada', () => {
    state.attendance = state.attendance.filter(record => record.shiftId !== 'SHIFT-008')
    expect(reportMachineFailure(state, createInput()))
      .toMatchObject({ ok: false, error: { code: 'ASSISTANT_NOT_ON_DUTY' } })
  })

  it('rechaza el reporte al terminar el horario del turno', () => {
    state.now = '2026-11-28T12:00:00-06:00'
    expect(reportMachineFailure(state, createInput()))
      .toMatchObject({ ok: false, error: { code: 'ASSISTANT_NOT_ON_DUTY' } })
  })

  it('rechaza el reporte después de registrar salida anticipada', () => {
    const result = checkOutShift(state, { actorId: 'USR-011', actorRole: 'assistant', shiftId: 'SHIFT-008' })
    if (!result.ok) throw new Error(result.error.message)
    expect(reportMachineFailure(result.state, createInput()))
      .toMatchObject({ ok: false, error: { code: 'ASSISTANT_NOT_ON_DUTY' } })
  })

  it('rechaza el reporte de un coordinador', () => {
    expect(reportMachineFailure(state, createInput({ actorId: 'USR-004', actorRole: 'support-coordinator' })))
      .toMatchObject({ ok: false, error: { code: 'UNAUTHORIZED' } })
  })

  it('rechaza el reporte en otro laboratorio asociado donde no está de turno', () => {
    expect(reportMachineFailure(state, createInput({ machineId: 'LAB-004-PC-01' })))
      .toMatchObject({ ok: false, error: { code: 'ASSISTANT_NOT_ON_DUTY' } })
  })

  it('rechaza la reparación de un asistente inactivo', () => {
    expect(registerMachineRepair(state, createInput({ actorId: 'USR-012', machineId: 'LAB-002-PC-10' })))
      .toMatchObject({ ok: false, error: { code: 'UNAUTHORIZED' } })
  })

  it('rechaza la reparación de un estudiante', () => {
    expect(registerMachineRepair(state, createInput({ actorId: 'USR-001', actorRole: 'student', machineId: 'LAB-001-PC-10' })))
      .toMatchObject({ ok: false, error: { code: 'UNAUTHORIZED' } })
  })

  it('rechaza la reparación en un laboratorio no asociado', () => {
    expect(registerMachineRepair(state, createInput({ machineId: 'LAB-002-PC-10' })))
      .toMatchObject({ ok: false, error: { code: 'UNAUTHORIZED' } })
  })
})
