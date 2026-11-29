import type { DemoState } from '../../domain/state'
import { getWeekRange } from '../../utils/dates'
import { getUnionMinutes } from './laboratorySelectors'

export function getWeeklyMachineReport(state: DemoState, laboratoryId: string, referenceDate: string) {
  const week = getWeekRange(referenceDate)
  const end = Math.min(week.end, new Date(state.now).getTime())
  const machines = state.machines.filter(machine => machine.laboratoryId === laboratoryId)
  const incidents = state.machineIncidents.filter(incident =>
    machines.some(machine => machine.id === incident.machineId) &&
    new Date(incident.reportedAt ?? incident.observedAt).getTime() < week.end &&
    new Date(incident.reportedAt ?? incident.observedAt).getTime() <= end &&
    new Date(incident.repairedAt ?? state.now).getTime() >= week.start &&
    end > week.start
  )
  const affectedIds = new Set(incidents.map(incident => incident.machineId))
  const usage = machines.filter(machine => !affectedIds.has(machine.id)).map(machine => ({
    machine,
    usedMinutes: getUnionMinutes(state.reservations.filter(r => r.machineId === machine.id && r.checkInAt !== null && (r.status === 'COMPLETADA' || r.status === 'EN_USO'))
      .map(r => ({ start: Math.max(week.start, new Date(r.checkInAt!).getTime()), end: Math.min(end, new Date(r.checkOutAt ?? state.now).getTime()) })))
  }))
  return { incidents, affectedMachines: affectedIds.size, usage, usedMinutes: usage.reduce((sum,item) => sum + item.usedMinutes,0) }
}
