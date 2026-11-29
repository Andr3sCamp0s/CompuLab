import { Card } from '@heroui/react'
import { Clock3 } from 'lucide-react'

import {
  RESERVATION_RULES,
} from '../../domain/reservations'

import { formatWeekLabel } from '../../utils/dates'

type ReservationQuotaProps = {
  reservedMinutes: number
  requestedMinutes: number
  referenceDate: string
}

function formatHours(minutes: number): string {
  return new Intl.NumberFormat('es-CR', {
    maximumFractionDigits: 2,
  }).format(minutes / 60)
}

export default function ReservationQuota({
  reservedMinutes,
  requestedMinutes,
  referenceDate,
}: ReservationQuotaProps) {
  const limit = RESERVATION_RULES.MAX_WEEKLY_MINUTES

  const projectedMinutes =
    reservedMinutes + requestedMinutes

  const remainingMinutes = Math.max(
    0,
    limit - reservedMinutes
  )

  const exceedsLimit = projectedMinutes > limit

  const usedPercentage = Math.min(
    100,
    reservedMinutes / limit * 100
  )

  const requestedPercentage = Math.min(
    100 - usedPercentage,
    requestedMinutes / limit * 100
  )

  return (
    <Card className="h-full border border-border bg-surface shadow-none">

      <Card.Content className="gap-4 p-5">

        <div className="flex items-start justify-between gap-3">

          <div>

            <p className="text-sm font-medium text-muted">
              Cuota semanal de reserva
            </p>

            <p className="mt-1 text-xs text-muted">
              {formatWeekLabel(referenceDate)}
            </p>

          </div>

          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">

            <Clock3
              size={20}
              aria-hidden="true"
            />

          </div>

        </div>

        <div>

          <p className="text-3xl font-bold tracking-tight tabular-nums">

            {formatHours(reservedMinutes)}

            <span className="text-lg font-medium text-muted">
              {' / '}
              {formatHours(limit)} h
            </span>

          </p>

          <p className="mt-2 text-xs text-muted">
            {formatHours(remainingMinutes)} horas disponibles
          </p>

        </div>

        <div
          role="progressbar"
          aria-label="Cuota semanal proyectada"
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={Math.min(
            projectedMinutes,
            limit
          )}
          className="flex h-2.5 overflow-hidden rounded-full bg-border"
        >

          <div
            className="h-full bg-accent"
            style={{
              width: `${usedPercentage}%`,
            }}
          />

          <div
            className={`h-full ${
              exceedsLimit
                ? 'bg-danger'
                : 'bg-success'
            }`}
            style={{
              width: `${requestedPercentage}%`,
            }}
          />

        </div>

        <div className="flex flex-wrap justify-between gap-2 text-xs">

          <span className="text-muted">
            Después de reservar
          </span>

          <span
            className={`font-semibold ${
              exceedsLimit
                ? 'text-danger'
                : 'text-foreground'
            }`}
          >
            {formatHours(projectedMinutes)}
            {' / '}
            {formatHours(limit)} h
          </span>

        </div>

      </Card.Content>

    </Card>
  )
}
