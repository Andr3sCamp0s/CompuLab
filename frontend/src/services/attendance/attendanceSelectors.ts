import type { DemoState } from '../../domain/state'

import {
  getWeekRange,
} from '../../utils/dates'

export function getAssistantByUserId(
  state: DemoState,
  userId: string
) {
  return state.assistants.find(
    (assistant) => assistant.userId === userId
  )
}

export function getAssistantShifts(
  state: DemoState,
  assistantId: string
) {
  return state.shifts
    .filter(
      (shift) => shift.assistantId === assistantId
    )
    .sort(
      (a, b) =>
        new Date(a.startAt).getTime() -
        new Date(b.startAt).getTime()
    )
}

export function getAssistantAttendance(
  state: DemoState,
  assistantId: string
) {
  return state.attendance
    .filter(
      (record) =>
        record.assistantId === assistantId
    )
    .sort(
      (a, b) =>
        new Date(b.checkIn).getTime() -
        new Date(a.checkIn).getTime()
    )
}

export function getOpenAttendance(
  state: DemoState,
  assistantId: string
) {
  return state.attendance.find(
    (record) =>
      record.assistantId === assistantId &&
      record.checkOut === null
  )
}

export function getCurrentShift(
  state: DemoState,
  assistantId: string
) {
  const now = new Date(state.now).getTime()

  return getAssistantShifts(
    state,
    assistantId
  ).find(
    (shift) =>
      (
        shift.status === 'ASIGNADO' ||
        shift.status === 'EN_CURSO'
      ) &&
      new Date(shift.startAt).getTime() <= now &&
      new Date(shift.endAt).getTime() > now
  )
}

export function getNextShift(
  state: DemoState,
  assistantId: string
) {
  const now = new Date(state.now).getTime()

  return getAssistantShifts(
    state,
    assistantId
  ).find(
    (shift) =>
      shift.status === 'ASIGNADO' &&
      new Date(shift.startAt).getTime() > now
  )
}

export function getWeeklyWorkedMinutes(
  state: DemoState,
  assistantId: string,
  referenceDate: string
): number {
  const { start, end } = getWeekRange(
    referenceDate
  )

  return getAssistantAttendance(
    state,
    assistantId
  ).reduce((total, record) => {
    if (record.checkOut === null) {
      return total
    }

    const checkIn = new Date(
      record.checkIn
    ).getTime()

    const checkOut = new Date(
      record.checkOut
    ).getTime()

    if (
      !Number.isFinite(checkIn) ||
      !Number.isFinite(checkOut) ||
      checkOut <= checkIn
    ) {
      return total
    }

    const overlapStart = Math.max(
      checkIn,
      start
    )

    const overlapEnd = Math.min(
      checkOut,
      end
    )

    return total + Math.max(
      0,
      (overlapEnd - overlapStart) / 60000
    )
  }, 0)
}

export function getCurrentAttendanceMinutes(
  state: DemoState,
  assistantId: string
): number {
  const attendance = getOpenAttendance(
    state,
    assistantId
  )

  if (!attendance) {
    return 0
  }

  const now = new Date(state.now).getTime()

  const checkIn = new Date(
    attendance.checkIn
  ).getTime()

  if (
    !Number.isFinite(now) ||
    !Number.isFinite(checkIn)
  ) {
    return 0
  }

  return Math.max(
    0,
    (now - checkIn) / 60000
  )
}
