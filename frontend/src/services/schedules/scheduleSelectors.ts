import type { DemoState } from '../../domain/state'
import type { Assistant } from '../../domain/assistants'
import type { Role } from '../../domain/roles'

import {
  getWeekRange,
  getDayOfWeek,
  getLocalDateKey,
  formatTime,
  timeToMinutes,
  intervalsOverlap,
} from '../../utils/dates'

export function getAssignedMinutes(
  state: DemoState,
  assistantId: string,
  referenceDate: string,
  excludedShiftId?: string
): number {
  const { start, end } = getWeekRange(referenceDate)

  return state.shifts
    .filter(
      (shift) =>
        shift.assistantId === assistantId &&
        shift.id !== excludedShiftId &&
        shift.status !== 'SIN_ASIGNAR'
    )
    .reduce((total, shift) => {
      const shiftStart = new Date(
        shift.startAt
      ).getTime()

      const shiftEnd = new Date(
        shift.endAt
      ).getTime()

      const overlapStart = Math.max(
        start,
        shiftStart
      )

      const overlapEnd = Math.min(
        end,
        shiftEnd
      )

      const minutes = Math.max(
        0,
        (overlapEnd - overlapStart) / 60000
      )

      return total + minutes
    }, 0)
}

export function getRemainingMinutes(
  state: DemoState,
  assistant: Assistant,
  referenceDate: string,
  excludedShiftId?: string
): number {
  const assignedMinutes = getAssignedMinutes(
    state,
    assistant.id,
    referenceDate,
    excludedShiftId
  )

  return Math.max(
    0,
    assistant.weeklyHourLimit * 60 -
      assignedMinutes
  )
}

export function isWithinAvailability(
  assistant: Assistant,
  startAt: string,
  endAt: string
): boolean {
  if (
    getLocalDateKey(startAt) !==
    getLocalDateKey(endAt)
  ) {
    return false
  }

  const day = getDayOfWeek(startAt)

  const start = timeToMinutes(
    formatTime(startAt)
  )

  const end = timeToMinutes(
    formatTime(endAt)
  )

  const blocks = assistant.availability
    .filter((block) => block.day === day)
    .map((block) => ({
      start: timeToMinutes(block.startTime),
      end: timeToMinutes(block.endTime),
    }))
    .sort((a, b) => a.start - b.start)

  let coveredUntil = start

  for (const block of blocks) {
    if (block.end <= coveredUntil) {
      continue
    }

    if (block.start > coveredUntil) {
      return false
    }

    coveredUntil = Math.max(
      coveredUntil,
      block.end
    )

    if (coveredUntil >= end) {
      return true
    }
  }

  return false
}

export function findConflictingShift(
  state: DemoState,
  assistantId: string,
  startAt: string,
  endAt: string,
  excludedShiftId?: string
) {
  return state.shifts.find(
    (shift) =>
      shift.assistantId === assistantId &&
      shift.id !== excludedShiftId &&
      shift.status !== 'SIN_ASIGNAR' &&
      intervalsOverlap(
        shift.startAt,
        shift.endAt,
        startAt,
        endAt
      )
  )
}

export function getAccessibleLaboratories(
  state: DemoState,
  actorRole: Role,
  actorId: string
) {
  if (actorRole === 'support-coordinator') {
    return state.laboratories
  }

  if (actorRole === 'lab-coordinator') {
    return state.laboratories.filter(
      (laboratory) =>
        laboratory.coordinatorId === actorId
    )
  }

  return []
}

export function getWeeklyShifts(
  state: DemoState,
  referenceDate: string,
  laboratoryIds: string[]
) {
  const { start, end } = getWeekRange(referenceDate)

  const weekStart = new Date(start).toISOString()
  const weekEnd = new Date(end).toISOString()

  const allowedIds = new Set(laboratoryIds)

  return state.shifts
    .filter(
      (shift) =>
        allowedIds.has(shift.laboratoryId) &&
        intervalsOverlap(
          shift.startAt,
          shift.endAt,
          weekStart,
          weekEnd
        )
    )
    .sort(
      (a, b) =>
        new Date(a.startAt).getTime() -
        new Date(b.startAt).getTime()
    )
}
