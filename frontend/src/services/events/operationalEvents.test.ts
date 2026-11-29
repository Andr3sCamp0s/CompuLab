import { describe, expect, it } from 'vitest'
import { createInitialState } from '../../mocks/seed'
import { reportMachineFailure, registerMachineRepair } from '../machines/machineService'
import { getUserNotices, markNoticeRead, recordOperationalNotices } from './operationalEvents'
import { getWeeklyMachineReport } from '../laboratories/machineHistorySelectors'
import { processUncoveredShifts } from '../clock/demoClockService'

const actor = { actorId: 'USR-011', actorRole: 'assistant' as const, machineId: 'LAB-001-PC-04' }
function failureState() {
  const initial = createInitialState()
  const result = reportMachineFailure(initial, actor)
  if (!result.ok) throw new Error(result.error.message)
  return { initial, state: result.state }
}

describe('Historial y avisos operativos', () => {
  it('registra la fecha y el responsable de una avería', () => {
    const { state } = failureState()
    expect(state.machineIncidents.at(-1)).toMatchObject({ machineId: actor.machineId, reportedAt: state.now, reportedBy: actor.actorId })
  })
  it('notifica al estudiante afectado sin duplicar avisos', () => {
    const { initial, state } = failureState()
    expect(getUserNotices(state, 'USR-021')).toContainEqual(expect.objectContaining({ subjectId: 'RES-004', createdAt: state.now }))
    expect(recordOperationalNotices(initial, state)).toBe(state)
  })
  it('impide marcar avisos ajenos como leídos', () => {
    const { state } = failureState()
    expect(markNoticeRead(state, 'USR-001', 'CANCEL-RES-004')).toBe(state)
    expect(markNoticeRead(state, 'USR-021', 'CANCEL-RES-004').notices.find(n => n.id === 'CANCEL-RES-004')?.readAt).toBe(state.now)
  })
  it('conserva la avería después de reparar', () => {
    const { state } = failureState()
    const result = registerMachineRepair(state, actor)
    if (!result.ok) throw new Error(result.error.message)
    expect(result.state.machineIncidents.at(-1)?.repairedAt).toBe(state.now)
    expect(result.state.reservations.find(r => r.id === 'RES-004')?.status).toBe('CANCELADA')
  })
  it('no inventa fechas de averías iniciales', () => {
    const state = createInitialState()
    expect(state.machineIncidents).toHaveLength(4)
    expect(state.machineIncidents.every(i => i.reportedAt === null)).toBe(true)
  })
  it('cuenta máquinas distintas y excluye las afectadas del uso restante', () => {
    const { state } = failureState()
    const later = { ...state, now: new Date(new Date(state.now).getTime() + 60000).toISOString() }
    const report = getWeeklyMachineReport(later, 'LAB-001', later.now)
    expect(report.affectedMachines).toBe(2)
    expect(report.usage.some(u => u.machine.id === actor.machineId)).toBe(false)
  })
  it('avisa al coordinador cuando termina un turno sin entrada', () => {
    const initial = createInitialState()
    const state = { ...initial, now: '2026-11-30T12:01:00-06:00' }
    const result = processUncoveredShifts(state)
    expect(getUserNotices(result, 'USR-003')).toContainEqual(expect.objectContaining({ subjectId: 'SHIFT-011', kind: 'SHIFT_UNCOVERED' }))
  })
})
