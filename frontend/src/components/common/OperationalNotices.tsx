import { Button, Card } from '@heroui/react'
import { useDemo } from '../../context/useDemo'
import { getUserNotices, markNoticeRead } from '../../services/events/operationalEvents'
import { formatDateTime } from '../../utils/dates'

export default function OperationalNotices({ userId }: { userId: string }) {
  const { state, updateState } = useDemo()
  const notices = getUserNotices(state, userId)
  return <Card className="border border-border bg-surface shadow-none">
    <Card.Content className="gap-3 p-5">
      <h2 className="font-semibold">Avisos ({notices.filter(n => n.readAt === null).length} sin leer)</h2>
      {notices.length === 0 && <p className="text-sm text-muted">No tenés avisos registrados.</p>}
      {notices.map(notice => <div key={notice.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{notice.kind === 'SHIFT_UNCOVERED' ? 'Turno no cubierto' : 'Reserva cancelada'} · {notice.subjectId}</p>
          <p className="text-xs text-muted">{notice.reason === 'MAQUINA_FUERA_DE_SERVICIO' ? 'Máquina fuera de servicio' : notice.reason === 'TURNO_NO_CUBIERTO' ? 'Laboratorio sin cobertura' : 'Sin entrada registrada al finalizar el turno'}</p>
          <p className="text-xs text-muted">{notice.createdAt ? formatDateTime(notice.createdAt) : 'Fecha original no registrada'}</p>
        </div>
        {notice.readAt === null ? <Button size="sm" variant="outline" onPress={() => updateState(previous => markNoticeRead(previous, userId, notice.id))}>Marcar leído</Button> : <span className="text-xs text-muted">Leído</span>}
      </div>)}
    </Card.Content>
  </Card>
}
