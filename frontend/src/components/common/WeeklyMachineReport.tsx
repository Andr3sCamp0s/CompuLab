import { Card } from '@heroui/react'
import { useDemo } from '../../context/useDemo'
import { getWeeklyMachineReport } from '../../services/laboratories/machineHistorySelectors'
import { formatDateTime } from '../../utils/dates'
import { formatWorkedHours } from '../../services/payments/paymentSelectors'

export default function WeeklyMachineReport({ laboratoryId, referenceDate }: { laboratoryId: string; referenceDate: string }) {
  const { state } = useDemo()
  const report = getWeeklyMachineReport(state, laboratoryId, referenceDate)
  return <Card className="border border-border bg-surface shadow-none">
    <Card.Content className="gap-4 p-5">
      <h2 className="font-semibold">Reporte semanal de máquinas</h2>
      <p className="text-sm">Máquinas con avería registrada: <strong>{report.affectedMachines}</strong></p>
      <p className="text-sm">Uso real de las demás máquinas: <strong>{formatWorkedHours(report.usedMinutes)}</strong></p>
      <p className="text-xs text-muted">Las averías iniciales tienen fecha de reporte desconocida; solo se contabilizan desde la primera observación. No se reconstruye un historial anterior al prototipo.</p>
      {report.incidents.map(incident => <div key={incident.id} className="rounded-lg border border-border p-3 text-sm">
        <p className="font-medium">{state.machines.find(m => m.id === incident.machineId)?.identifier ?? incident.machineId}</p>
        <p>Reporte: {incident.reportedAt ? formatDateTime(incident.reportedAt) : 'Desconocido'}</p>
        <p>Reparación: {incident.repairedAt ? formatDateTime(incident.repairedAt) : 'Pendiente'}</p>
      </div>)}
      <div className="divide-y divide-border">{report.usage.map(item => <div key={item.machine.id} className="flex justify-between py-2 text-sm"><span>{item.machine.identifier}</span><span>{formatWorkedHours(item.usedMinutes)}</span></div>)}</div>
    </Card.Content>
  </Card>
}
