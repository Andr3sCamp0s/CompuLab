import { useState } from 'react'
import { Settings2 } from 'lucide-react'
import AppModal from './AppModal'
import { useDemo } from '../../context/useDemo'
import { useToast } from '../../context/ToastContext'
import { advanceDemoClock, processDemoEvents } from '../../services/clock/demoClockService'
import { formatDateTime } from '../../utils/dates'
import type { Role } from '../../domain/roles'

type Props = { role: Role; assistantId: string; onAssistantChange: (id: string) => void; onResetIdentity: () => void }
export default function DemoControls({ role, assistantId, onAssistantChange, onResetIdentity }: Props) {
  const { state, updateState, resetDemo } = useDemo()
  const notify = useToast()
  const [open, setOpen] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [minutes, setMinutes] = useState('60')
  const buttonClass = 'min-h-11 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-background focus-visible:outline-2 focus-visible:outline-accent'
  function close() { setOpen(false); setConfirmReset(false) }
  function advance(value: number) { updateState(previous => advanceDemoClock(previous, value)) }
  return <>
    <button type="button" onClick={() => setOpen(true)} className={`${buttonClass} flex items-center gap-2`}>
      <Settings2 size={18} aria-hidden="true"/> Demostración
    </button>
    {open && <AppModal title={confirmReset ? 'Restablecer demostración' : 'Controles de demostración'} onClose={close} size="sm">
      {confirmReset ? <div className="space-y-4">
        <p>Se eliminarán las operaciones simuladas guardadas en este navegador y se recuperarán los datos originales. Esta acción no se puede deshacer.</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={buttonClass} onClick={() => setConfirmReset(false)}>Cancelar</button>
          <button type="button" className="min-h-11 rounded-lg bg-danger px-4 py-2 font-medium text-white" onClick={() => { resetDemo(); onResetIdentity(); close(); notify('Datos de demostración restablecidos.') }}>Restablecer datos</button>
        </div>
      </div> : <div className="space-y-5">
        <p className="text-sm text-muted">Controles del prototipo, no funciones de un usuario real. Los datos se guardan localmente cuando el navegador lo permite.</p>
        {role === 'assistant' && <label className="block space-y-2 text-sm font-medium">Asistente simulado
          <select className="block w-full rounded-lg border border-border bg-surface p-3" value={assistantId} onChange={event => onAssistantChange(event.target.value)}>
            {state.assistants.map(item => <option key={item.id} value={item.userId}>{item.name} · {item.category} · {item.status}</option>)}
          </select>
        </label>}
        <div className="rounded-xl bg-background p-4"><p className="text-xs text-muted">Fecha y hora simuladas (Costa Rica)</p><p className="mt-1 font-semibold capitalize" aria-live="polite">{formatDateTime(state.now)}</p></div>
        <div className="flex flex-wrap gap-2">{[5, 15, 30, 60, 1440].map(value => <button type="button" key={value} className={buttonClass} onClick={() => advance(value)}>{value === 1440 ? '+1 día' : `+${value} min`}</button>)}</div>
        <form className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); const value = Number(minutes); if (Number.isFinite(value) && value > 0 && value <= 525600) advance(value) }}>
          <label className="flex-1 text-sm">Avance personalizado (minutos)<input className="mt-1 block w-full rounded-lg border border-border bg-surface p-2" type="number" min="1" max="525600" step="1" required value={minutes} onChange={event => setMinutes(event.target.value)}/></label>
          <button className={buttonClass} type="submit">Avanzar</button>
        </form>
        <p className="text-xs text-muted">Al avanzar, se procesan automáticamente vencimientos, turnos sin cobertura y reservas.</p>
        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          <button type="button" className={buttonClass} onClick={() => updateState(processDemoEvents)}>Procesar eventos actuales</button>
          <button type="button" className={`${buttonClass} text-danger`} onClick={() => setConfirmReset(true)}>Restablecer datos</button>
        </div>
      </div>}
    </AppModal>}
  </>
}
