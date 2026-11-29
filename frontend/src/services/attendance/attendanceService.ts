import type { DemoState } from '../../domain/state'
import type { Role } from '../../domain/roles'

import type {
  Attendance,
  Shift,
} from '../../domain/schedules'

import {
  getAssistantByUserId,
  getOpenAttendance,
} from './attendanceSelectors'

import {
  getPaymentPeriodRange,
} from '../payments/paymentSelectors'

import {
  advanceDemoClock,
  processDemoEvents,
} from '../clock/demoClockService'

export {
  processUncoveredShifts,
} from '../clock/demoClockService'

export type AttendanceInput = {
  actorId: string
  actorRole: Role
  shiftId: string
}

export type CheckInInput =
  AttendanceInput & {
    attendanceId: string
  }

export type AttendanceErrorCode =
  | 'UNAUTHORIZED'
  | 'ASSISTANT_NOT_FOUND'
  | 'ASSISTANT_INACTIVE'
  | 'SHIFT_NOT_FOUND'
  | 'INVALID_SHIFT_STATUS'
  | 'SHIFT_NOT_STARTED'
  | 'SHIFT_ALREADY_ENDED'
  | 'OPEN_ATTENDANCE_EXISTS'
  | 'ATTENDANCE_ALREADY_EXISTS'
  | 'ATTENDANCE_NOT_FOUND'
  | 'INVALID_ATTENDANCE_ID'
  | 'INVALID_CLOCK'
  | 'PERIOD_ALREADY_CLOSED'

export type AttendanceResult =
  | {
      ok: true
      state: DemoState
      attendance: Attendance
      shift: Shift
    }
  | {
      ok: false
      error: {
        code: AttendanceErrorCode
        message: string
      }
    }

function failure(
  code: AttendanceErrorCode,
  message: string
): AttendanceResult {
  return {
    ok: false,
    error: {
      code,
      message,
    },
  }
}

function affectsClosedPeriod(
  state: DemoState,
  start: number,
  end: number
): boolean {
  return state.monthlyClosures.some(
    (closure) => {
      const period = getPaymentPeriodRange(
        closure.year,
        closure.month
      )

      return (
        start < period.end &&
        end > period.start
      )
    }
  )
}

export function checkInShift(
  state: DemoState,
  input: CheckInInput
): AttendanceResult {
  if (input.actorRole !== 'assistant') {
    return failure(
      'UNAUTHORIZED',
      'Solo los asistentes pueden registrar su entrada.'
    )
  }

  const assistant = getAssistantByUserId(
    state,
    input.actorId
  )

  if (!assistant) {
    return failure(
      'ASSISTANT_NOT_FOUND',
      'No se encontró el perfil del asistente.'
    )
  }

  if (assistant.status !== 'ACTIVO') {
    return failure(
      'ASSISTANT_INACTIVE',
      'El asistente no se encuentra activo.'
    )
  }

  const shift = state.shifts.find(
    (item) => item.id === input.shiftId
  )

  if (!shift) {
    return failure(
      'SHIFT_NOT_FOUND',
      'El turno seleccionado no existe.'
    )
  }

  if (shift.assistantId !== assistant.id) {
    return failure(
      'UNAUTHORIZED',
      'No podés registrar asistencia en turnos de otros asistentes.'
    )
  }

  if (shift.status !== 'ASIGNADO') {
    return failure(
      'INVALID_SHIFT_STATUS',
      'Este turno no permite registrar una entrada.'
    )
  }

  const now = new Date(state.now).getTime()

  const start = new Date(
    shift.startAt
  ).getTime()

  const end = new Date(
    shift.endAt
  ).getTime()

  if (
    !Number.isFinite(now) ||
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start
  ) {
    return failure(
      'INVALID_CLOCK',
      'El reloj o el horario del turno no es válido.'
    )
  }

  if (now < start) {
    return failure(
      'SHIFT_NOT_STARTED',
      'Todavía no comienza el turno.'
    )
  }

  if (now >= end) {
    return failure(
      'SHIFT_ALREADY_ENDED',
      'El horario programado del turno ya finalizó.'
    )
  }

  if (
    affectsClosedPeriod(
      state,
      start,
      end
    )
  ) {
    return failure(
      'PERIOD_ALREADY_CLOSED',
      'El turno pertenece a un periodo cerrado.'
    )
  }

  if (
    getOpenAttendance(
      state,
      assistant.id
    )
  ) {
    return failure(
      'OPEN_ATTENDANCE_EXISTS',
      'Debés finalizar tu jornada anterior antes de registrar otra entrada.'
    )
  }

  if (!input.attendanceId.trim()) {
    return failure(
      'INVALID_ATTENDANCE_ID',
      'El identificador de asistencia no es válido.'
    )
  }

  if (
    state.attendance.some(
      (record) =>
        record.id === input.attendanceId ||
        record.shiftId === shift.id
    )
  ) {
    return failure(
      'ATTENDANCE_ALREADY_EXISTS',
      'Ya existe un registro de asistencia para este turno.'
    )
  }

  const attendance: Attendance = {
    id: input.attendanceId,
    shiftId: shift.id,
    assistantId: assistant.id,
    checkIn: state.now,
    checkOut: null,
  }

  const updatedShift: Shift = {
    ...shift,
    status: 'EN_CURSO',
  }

  return {
    ok: true,

    attendance,
    shift: updatedShift,

    state: {
      ...state,

      attendance: [
        ...state.attendance,
        attendance,
      ],

      shifts: state.shifts.map(
        (item) =>
          item.id === shift.id
            ? updatedShift
            : item
      ),
    },
  }
}

export function checkOutShift(
  state: DemoState,
  input: AttendanceInput
): AttendanceResult {
  if (input.actorRole !== 'assistant') {
    return failure(
      'UNAUTHORIZED',
      'Solo los asistentes pueden registrar su salida.'
    )
  }

  const assistant = getAssistantByUserId(
    state,
    input.actorId
  )

  if (!assistant) {
    return failure(
      'ASSISTANT_NOT_FOUND',
      'No se encontró el perfil del asistente.'
    )
  }

  const shift = state.shifts.find(
    (item) => item.id === input.shiftId
  )

  if (!shift) {
    return failure(
      'SHIFT_NOT_FOUND',
      'El turno seleccionado no existe.'
    )
  }

  if (shift.assistantId !== assistant.id) {
    return failure(
      'UNAUTHORIZED',
      'No podés finalizar turnos de otros asistentes.'
    )
  }

  if (shift.status !== 'EN_CURSO') {
    return failure(
      'INVALID_SHIFT_STATUS',
      'El turno no se encuentra en curso.'
    )
  }

  const attendance = state.attendance.find(
    (record) =>
      record.shiftId === shift.id &&
      record.assistantId === assistant.id &&
      record.checkOut === null
  )

  if (!attendance) {
    return failure(
      'ATTENDANCE_NOT_FOUND',
      'No existe una entrada pendiente de finalizar.'
    )
  }

  const now = new Date(state.now).getTime()

  const checkIn = new Date(
    attendance.checkIn
  ).getTime()

  const shiftStart = new Date(
    shift.startAt
  ).getTime()

  const shiftEnd = new Date(
    shift.endAt
  ).getTime()

  if (
    !Number.isFinite(now) ||
    !Number.isFinite(checkIn) ||
    !Number.isFinite(shiftStart) ||
    !Number.isFinite(shiftEnd) ||
    now <= checkIn
  ) {
    return failure(
      'INVALID_CLOCK',
      'La salida debe ser posterior a la entrada.'
    )
  }

  if (
    affectsClosedPeriod(state, checkIn, now) ||
    affectsClosedPeriod(state, shiftStart, shiftEnd)
  ) {
    return failure(
      'PERIOD_ALREADY_CLOSED',
      'No se puede modificar una asistencia de un periodo cerrado.'
    )
  }

  const updatedAttendance: Attendance = {
    ...attendance,
    checkOut: state.now,
  }

  const updatedShift: Shift = {
    ...shift,
    status: 'COMPLETADO',
  }

  const updatedState: DemoState = {
    ...state,

    attendance: state.attendance.map(
      (record) =>
        record.id === attendance.id
          ? updatedAttendance
          : record
    ),

    shifts: state.shifts.map(
      (item) =>
        item.id === shift.id
          ? updatedShift
          : item
    ),
  }

  return {
    ok: true,

    state: processDemoEvents(
      updatedState
    ),

    attendance: updatedAttendance,
    shift: updatedShift,
  }
}

// Compatibility with existing pages and tests.

export function processAttendanceEvents(
  state: DemoState
): DemoState {
  return processDemoEvents(state)
}

export function advanceAttendanceClock(
  state: DemoState,
  minutes: number
): DemoState {
  return advanceDemoClock(
    state,
    minutes
  )
}
