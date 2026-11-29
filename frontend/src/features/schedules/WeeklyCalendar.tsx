import { Clock3, CalendarDays } from 'lucide-react'

import type {
  Shift,
  ShiftStatus,
} from '../../domain/schedules'

import type { Assistant } from '../../domain/assistants'
import type { Laboratory } from '../../domain/laboratories'

import StatusChip from '../../components/common/StatusChip'

import {
  getWeekDays,
  getLocalDateKey,
  formatWeekday,
  formatDayNumber,
  formatTime,
  addDays,
  intervalsOverlap,
} from '../../utils/dates'

type WeeklyCalendarProps = {
  referenceDate: string
  now: string
  shifts: Shift[]
  assistants: Assistant[]
  laboratories: Laboratory[]
  onShiftSelect: (shift: Shift) => void
}

const shiftStyles: Record<ShiftStatus, string> = {
  ASIGNADO:
    'border-l-accent bg-accent/5',

  SIN_ASIGNAR:
    'border-l-warning bg-warning/5',

  EN_CURSO:
    'border-l-success bg-success/5',

  COMPLETADO:
    'border-l-muted bg-background',

  NO_CUBIERTO:
    'border-l-danger bg-danger/5',
}

export default function WeeklyCalendar({
  referenceDate,
  now,
  shifts,
  assistants,
  laboratories,
  onShiftSelect,
}: WeeklyCalendarProps) {
  const days = getWeekDays(referenceDate)

  const today = getLocalDateKey(now)

  return (
    <div className="overflow-x-auto pb-2">

      <div className="grid min-w-275 grid-cols-7 gap-2">

        {days.map((day) => {
          const dateKey = getLocalDateKey(day)
          const isToday = dateKey === today

          const dailyShifts = shifts.filter(
            (shift) =>
              intervalsOverlap(
                shift.startAt,
                shift.endAt,
                day,
                addDays(day, 1)
              )
          )

          return (
            <div
              key={dateKey}
              className={`min-h-96 rounded-xl border border-border ${
                isToday
                  ? 'bg-accent/5'
                  : 'bg-background'
              }`}
            >

              {/* Day heading */}

              <div className="border-b border-border p-3 text-center">

                <p className="text-xs font-medium capitalize text-muted">
                  {formatWeekday(day)}
                </p>

                <div
                  className={`mx-auto mt-2 flex size-9 items-center justify-center rounded-full text-lg font-semibold ${
                    isToday
                      ? 'bg-accent text-accent-foreground'
                      : 'text-foreground'
                  }`}
                >
                  {formatDayNumber(day)}
                </div>

                {isToday && (
                  <p className="mt-1 text-[10px] font-medium text-accent">
                    Hoy
                  </p>
                )}

              </div>

              {/* Daily shifts */}

              <div className="space-y-2 p-2">

                {dailyShifts.map((shift) => {
                  const assistant = assistants.find(
                    (item) =>
                      item.id === shift.assistantId
                  )

                  const laboratory = laboratories.find(
                    (item) =>
                      item.id === shift.laboratoryId
                  )

                  return (
                    <button
                      key={shift.id}
                      type="button"
                      onClick={() =>
                        onShiftSelect(shift)
                      }
                      className={`w-full rounded-lg border border-border border-l-4 p-3 text-left transition-colors hover:border-accent ${shiftStyles[shift.status]}`}
                    >

                      <div className="flex flex-wrap items-center gap-1 text-[11px] font-medium text-muted">

                        <Clock3
                          size={13}
                          aria-hidden="true"
                        />

                        <span>
                          {formatTime(shift.startAt)}
                          {' – '}
                          {formatTime(shift.endAt)}
                        </span>

                      </div>

                      <p className="mt-2 wrap-break-word text-sm font-semibold leading-snug text-foreground">
                        {assistant?.name ??
                          'Sin asignar'}
                      </p>

                      <p className="mt-1 text-xs text-muted">
                        {laboratory?.name ??
                          'Laboratorio'}
                      </p>

                      <div className="mt-3">
                        <StatusChip
                          status={shift.status}
                        />
                      </div>

                      {shift.acceptedOutsideAvailability && (
                        <p className="mt-2 text-[10px] leading-relaxed text-warning">
                          Disponibilidad excepcional
                        </p>
                      )}

                    </button>
                  )
                })}

                {dailyShifts.length === 0 && (
                  <div className="flex flex-col items-center gap-2 py-8 text-muted">

                    <CalendarDays
                      size={20}
                      aria-hidden="true"
                    />

                    <p className="text-center text-xs">
                      Sin turnos
                    </p>

                  </div>
                )}

              </div>

            </div>
          )
        })}

      </div>

    </div>
  )
}
