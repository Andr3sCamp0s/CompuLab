import { Card } from '@heroui/react'

import {
  AlertTriangle,
  CircleAlert,
  CheckCircle2,
  Clock3,
} from 'lucide-react'

import type {
  PaymentIncident,
  WeeklyExcess,
} from '../../services/payments/paymentCalculator'

import {
  formatWorkedHours,
} from '../../services/payments/paymentSelectors'

import { formatDate } from '../../utils/dates'

type PaymentIncidentsProps = {
  incidents: PaymentIncident[]
  weeklyExcesses: WeeklyExcess[]
}

const incidentLabels: Record<
  PaymentIncident['code'],
  string
> = {
  INCOMPLETE_ATTENDANCE:
    'Asistencia incompleta',

  INVALID_ATTENDANCE:
    'Asistencia inválida',

  SHIFT_NOT_FOUND:
    'Turno no encontrado',

  ASSISTANT_NOT_FOUND:
    'Asistente no encontrado',

  ASSISTANT_MISMATCH:
    'Asistente inconsistente',

  MISSING_RATE:
    'Tarifa no configurada',

  MISSING_SURCHARGE_POLICY:
    'Política de recargo no configurada',

  INVALID_PAYMENT_CONFIGURATION:
    'Configuración inválida',
}

export default function PaymentIncidents({
  incidents,
  weeklyExcesses,
}: PaymentIncidentsProps) {
  const hasIncidents =
    incidents.length > 0

  const hasExcesses =
    weeklyExcesses.length > 0

  return (
    <Card className="border border-border bg-surface shadow-none">

      <Card.Content className="gap-5 p-5">

        <div>

          <h2 className="text-lg font-semibold">
            Incidencias y excesos semanales
          </h2>

          <p className="mt-1 text-sm text-muted">
            Revisá las situaciones detectadas durante
            el cálculo de la liquidación.
          </p>

        </div>

        {!hasIncidents && !hasExcesses && (
          <div className="flex items-start gap-3 rounded-xl bg-success/10 p-4 text-success">

            <CheckCircle2
              size={21}
              className="shrink-0"
              aria-hidden="true"
            />

            <div>

              <p className="text-sm font-semibold">
                No se detectaron incidencias
              </p>

              <p className="mt-1 text-xs">
                Los registros incluidos en el cálculo
                no presentan inconsistencias detectadas.
              </p>

            </div>

          </div>
        )}

        {/* Blocking incidents */}

        {hasIncidents && (
          <div className="space-y-3">

            <div className="flex items-center gap-2 text-danger">

              <CircleAlert size={20} />

              <h3 className="text-sm font-semibold">
                Incidencias pendientes ({incidents.length})
              </h3>

            </div>

            <p className="text-xs leading-relaxed text-muted">
              Estas incidencias deben resolverse antes
              de realizar el cierre definitivo.
            </p>

            {incidents.map((incident, index) => (
              <div
                key={`${incident.attendanceId}-${incident.code}-${index}`}
                className="space-y-2 rounded-xl border border-danger/20 bg-danger/5 p-4"
              >

                <p className="text-sm font-semibold text-danger">
                  {incidentLabels[incident.code]}
                </p>

                <p className="text-sm text-foreground">
                  {incident.message}
                </p>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">

                  <span>
                    Asistencia: {incident.attendanceId}
                  </span>

                  <span>
                    Asistente: {incident.assistantId}
                  </span>

                </div>

              </div>
            ))}

          </div>
        )}

        {/* Weekly excesses */}

        {hasExcesses && (
          <div className="space-y-3">

            <div className="flex items-center gap-2 text-warning">

              <AlertTriangle size={20} />

              <h3 className="text-sm font-semibold">
                Excesos semanales ({weeklyExcesses.length})
              </h3>

            </div>

            <p className="text-xs leading-relaxed text-muted">
              Estas horas se registran, pero no se
              incluyen en el monto remunerado.
              No impiden cerrar la liquidación.
            </p>

            {weeklyExcesses.map((excess) => (
              <div
                key={`${excess.assistantId}-${excess.weekStart}`}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-warning/20 bg-warning/5 p-4"
              >

                <div>

                  <p className="text-sm font-semibold">
                    {excess.assistantName}
                  </p>

                  <p className="mt-1 text-xs text-muted">
                    Semana del{' '}
                    {formatDate(excess.weekStart)}
                  </p>

                </div>

                <div className="flex items-center gap-2 text-warning">

                  <Clock3 size={17} />

                  <span className="text-sm font-semibold">
                    {formatWorkedHours(
                      excess.unpaidMinutes
                    )} no remunerados
                  </span>

                </div>

              </div>
            ))}

          </div>
        )}

      </Card.Content>

    </Card>
  )
}
