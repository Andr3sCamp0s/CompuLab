import type { DemoState } from '../../domain/state'
import type { OperationalNotice } from '../../domain/operationalEvents'

// Only emit notices for actual state transitions. Reprocessing is idempotent.
export function recordOperationalNotices(
  before: DemoState,
  after: DemoState
): DemoState {
  const notices: OperationalNotice[] = []
  const existing = new Set(after.notices.map(notice => notice.id))
  for (const reservation of after.reservations) {
    const previous = before.reservations.find(item => item.id === reservation.id)
    const id = `CANCEL-${reservation.id}`
    if (previous?.status !== 'ACTIVA' || reservation.status !== 'CANCELADA' || existing.has(id)) continue
    notices.push({ id, recipientId: reservation.studentId, createdAt: after.now,
      readAt: null, kind: 'RESERVATION_CANCELLED', subjectId: reservation.id,
      reason: reservation.cancellationReason })
  }
  for (const shift of after.shifts) {
    const previous = before.shifts.find(item => item.id === shift.id)
    const laboratory = after.laboratories.find(item => item.id === shift.laboratoryId)
    const id = `UNCOVERED-${shift.id}`
    if (!previous || previous.status === 'NO_CUBIERTO' || shift.status !== 'NO_CUBIERTO' || !laboratory || existing.has(id)) continue
    notices.push({ id, recipientId: laboratory.coordinatorId, createdAt: after.now,
      readAt: null, kind: 'SHIFT_UNCOVERED', subjectId: shift.id, reason: null })
  }
  return notices.length ? { ...after, notices: [...after.notices, ...notices] } : after
}

export function getUserNotices(state: DemoState, userId: string) {
  return state.notices.filter(notice => notice.recipientId === userId)
    .sort((a,b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
}

export function markNoticeRead(state: DemoState, userId: string, noticeId: string): DemoState {
  if (!Number.isFinite(new Date(state.now).getTime())) return state
  if (!state.notices.some(n => n.id === noticeId && n.recipientId === userId && n.readAt === null)) return state
  return { ...state, notices: state.notices.map(n => n.id === noticeId && n.recipientId === userId && n.readAt === null ? { ...n, readAt: state.now } : n) }
}
