import { useState } from 'react'

import { Button, Card } from '@heroui/react'

import {
  CalendarClock,
  CalendarDays,
  Clock3,
  AlertTriangle,
  CheckCircle2,
  Building2,
  LogIn,
  LogOut,
  History,
  Users,
} from 'lucide-react'

import type {
  Role,
  Profile,
} from '../../domain/roles'

import { useDemo } from '../../context/useDemo'

import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import StatusChip from '../../components/common/StatusChip'

import {
  getAssistantByUserId,
  getAssistantAttendance,
  getOpenAttendance,
  getCurrentShift,
  getNextShift,
  getWeeklyWorkedMinutes,
  getCurrentAttendanceMinutes,
} from '../../services/attendance/attendanceSelectors'

import {
  checkInShift,
  checkOutShift,
  advanceAttendanceClock,
  processAttendanceEvents,
} from '../../services/attendance/attendanceService'

import {
  getAssignedMinutes,
} from '../../services/schedules/scheduleSelectors'

import {
  formatDate,
  formatDateTime,
  formatTime,
  durationInMinutes,
} from '../../utils/dates'

import {
  formatWorkedHours,
} from '../../services/payments/paymentSelectors'

type AttendancePageProps = {
  role: Role
  profile: Profile
}

export default function AttendancePage({
  role,
  profile,
}: AttendancePageProps) {
  const { state, updateState } = useDemo()

  const [selectedUserId, setSelectedUserId] =
    useState(profile.id)

  const [error, setError] = useState('')

  const assistant = getAssistantByUserId(
    state,
    selectedUserId
  )

  const openAttendance = assistant
    ? getOpenAttendance(
        state,
        assistant.id
      )
    : undefined

  const currentShift = assistant
    ? getCurrentShift(
        state,
        assistant.id
      )
    : undefined

  const nextShift = assistant
    ? getNextShift(
        state,
        assistant.id
      )
    : undefined

  const openShift = openAttendance
    ? state.shifts.find(
        (shift) =>
          shift.id === openAttendance.shiftId
      )
    : undefined

  const displayedShift =
    openShift ??
    currentShift ??
    nextShift

  const laboratory = state.laboratories.find(
    (item) =>
      item.id === displayedShift?.laboratoryId
  )

  const campus = state.campuses.find(
    (item) =>
      item.id === laboratory?.campusId
  )

  const attendanceHistory = assistant
    ? getAssistantAttendance(
        state,
        assistant.id
      ).filter(
        (record) => record.checkOut !== null
      )
    : []

  const assignedMinutes = assistant
    ? getAssignedMinutes(
        state,
        assistant.id,
        state.now
      )
    : 0

  const workedMinutes = assistant
    ? getWeeklyWorkedMinutes(
        state,
        assistant.id,
        state.now
      )
    : 0

  const ongoingMinutes = assistant
    ? getCurrentAttendanceMinutes(
        state,
        assistant.id
      )
    : 0

  const limitMinutes =
    (assistant?.weeklyHourLimit ?? 0) * 60

  const excessMinutes = Math.max(
    0,
    workedMinutes - limitMinutes
  )

  const canCheckIn =
    assistant?.status === 'ACTIVO' &&
    currentShift?.status === 'ASIGNADO' &&
    !openAttendance

  function handleCheckIn() {
    if (!currentShift || !canCheckIn) {
      return
    }

    setError('')

    const input = {
      actorId: selectedUserId,
      actorRole: role,
      shiftId: currentShift.id,
      attendanceId:
        `ATT-${crypto.randomUUID()}`,
    }

    const result = checkInShift(
      state,
      input
    )

    if (!result.ok) {
      setError(result.error.message)
      return
    }

    updateState((previousState) => {
      const latestResult = checkInShift(
        previousState,
        input
      )

      return latestResult.ok
        ? latestResult.state
        : previousState
    })
  }

  function handleCheckOut() {
    if (!openAttendance) {
      return
    }

    setError('')

    const input = {
      actorId: selectedUserId,
      actorRole: role,
      shiftId: openAttendance.shiftId,
    }

    const result = checkOutShift(
      state,
      input
    )

    if (!result.ok) {
      setError(result.error.message)
      return
    }

    updateState((previousState) => {
      const latestResult = checkOutShift(
        previousState,
        input
      )

      return latestResult.ok
        ? latestResult.state
        : previousState
    })
  }

  function handleAdvanceClock(
    minutes: number
  ) {
    setError('')

    updateState((previousState) =>
      advanceAttendanceClock(
        previousState,
        minutes
      )
    )
  }

  function handleAdvanceToShift() {
    if (!nextShift) {
      return
    }

    const target = new Date(
      nextShift.startAt
    ).getTime()

    updateState((previousState) => {
      const minutes =
        (
          target -
          new Date(
            previousState.now
          ).getTime()
        ) / 60000

      return advanceAttendanceClock(
        previousState,
        minutes
      )
    })
  }

  if (role !== 'assistant') {
    return (
      <section className="rounded-xl border border-border bg-surface p-6">
        <h1 className="font-semibold">
          Acceso restringido
        </h1>

        <p className="mt-2 text-sm text-muted">
          Esta sección está disponible para asistentes.
        </p>
      </section>
    )
  }

  return (
    <section className="space-y-6">

      <PageHeader
        eyebrow={profile.label}
        title="Mi jornada"
        description="Consultá tus turnos y registrá tus horas de trabajo."
      />

      {/* Demonstration identity */}

      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-4 p-5">

          <div className="flex items-start gap-3">

            <Users
              size={22}
              className="shrink-0 text-accent"
            />

            <div>

              <h2 className="font-semibold">
                Perfil de demostración
              </h2>

              <p className="mt-1 text-xs leading-relaxed text-muted">
                Permite simular diferentes asistentes
                sin modificar los datos originales.
                No representa autenticación real.
              </p>

            </div>

          </div>

          <select
            aria-label="Asistente de demostración"
            value={selectedUserId}
            onChange={(event) => {
              setSelectedUserId(
                event.target.value
              )
              setError('')
            }}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm"
          >

            {state.assistants.map((item) => (
              <option
                key={item.id}
                value={item.userId}
              >
                {item.name}
                {' · Categoría '}
                {item.category}
                {item.status === 'INACTIVO'
                  ? ' · Inactivo'
                  : ''}
              </option>
            ))}

          </select>

          {assistant && (
            <div className="flex items-center justify-between">

              <span className="text-sm font-medium">
                {assistant.name}
              </span>

              <StatusChip
                status={assistant.status}
              />

            </div>
          )}

        </Card.Content>

      </Card>

      {/* Weekly indicators */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        <StatCard
          label="Horas asignadas"
          value={`${formatWorkedHours(assignedMinutes)} / ${assistant?.weeklyHourLimit ?? 0} h`}
          description="Horario semanal programado"
          icon={CalendarClock}
        />

        <StatCard
          label="Horas trabajadas"
          value={formatWorkedHours(
            workedMinutes
          )}
          description="Asistencias finalizadas de la semana"
          icon={Clock3}
          tone="success"
        />

        <StatCard
          label="Exceso semanal"
          value={formatWorkedHours(
            excessMinutes
          )}
          description="Horas adicionales no remuneradas"
          icon={AlertTriangle}
          tone={
            excessMinutes > 0
              ? 'warning'
              : 'neutral'
          }
        />

      </div>

      {/* Shared demonstration clock */}

      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-4 p-5">

          <div>

            <h2 className="font-semibold">
              Reloj de demostración
            </h2>

            <p className="mt-2 text-sm capitalize">
              {formatDateTime(state.now)}
            </p>

            <p className="mt-1 text-xs text-muted">
              El reloj es compartido por todos
              los módulos de CompuLab.
            </p>

          </div>

          <div className="flex flex-wrap gap-2">

            {[5, 15, 30, 60].map(
              (minutes) => (
                <Button
                  key={minutes}
                  variant="outline"
                  size="sm"
                  onPress={() =>
                    handleAdvanceClock(minutes)
                  }
                >
                  +{minutes} min
                </Button>
              )
            )}

            {nextShift && !openAttendance && (
              <Button
                variant="outline"
                size="sm"
                onPress={handleAdvanceToShift}
              >
                Avanzar al próximo turno
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              onPress={() =>
                updateState(
                  processAttendanceEvents
                )
              }
            >
              Procesar incidencias
            </Button>

          </div>

        </Card.Content>

      </Card>

      {/* Error feedback */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl bg-danger/10 p-4 text-sm text-danger"
        >

          <AlertTriangle
            size={19}
            className="shrink-0"
          />

          {error}

        </div>
      )}

      {/* Current or upcoming shift */}

      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-5 p-5 sm:p-6">

          <div className="flex items-center justify-between gap-3">

            <h2 className="text-lg font-semibold">
              {openAttendance
                ? 'Jornada en curso'
                : currentShift
                  ? 'Turno actual'
                  : 'Próximo turno'}
            </h2>

            {displayedShift && (
              <StatusChip
                status={displayedShift.status}
              />
            )}

          </div>

          {displayedShift ? (
            <>

              <div className="flex items-center gap-4 rounded-xl border border-border bg-background p-4">

                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">

                  <Building2 size={25} />

                </div>

                <div>

                  <p className="font-semibold">
                    {laboratory?.name ??
                      'Laboratorio'}
                  </p>

                  <p className="mt-1 text-sm text-muted">
                    {campus?.name ?? 'Campus'}
                  </p>

                </div>

              </div>

              <div className="grid grid-cols-2 gap-4">

                <div>

                  <div className="flex items-center gap-2 text-xs text-muted">

                    <CalendarDays size={16} />

                    Fecha

                  </div>

                  <p className="mt-2 text-sm font-medium">
                    {formatDate(
                      displayedShift.startAt
                    )}
                  </p>

                </div>

                <div>

                  <div className="flex items-center gap-2 text-xs text-muted">

                    <Clock3 size={16} />

                    Horario programado

                  </div>

                  <p className="mt-2 text-sm font-medium">

                    {formatTime(
                      displayedShift.startAt
                    )}

                    {' – '}

                    {formatTime(
                      displayedShift.endAt
                    )}

                  </p>

                </div>

              </div>

              {openAttendance ? (
                <>

                  <div className="space-y-3 rounded-xl border border-success/30 bg-success/5 p-5">

                    <div className="flex items-center gap-2 text-success">

                      <CheckCircle2 size={20} />

                      <p className="text-sm font-semibold">
                        Entrada registrada
                      </p>

                    </div>

                    <p className="text-3xl font-bold tabular-nums">
                      {formatWorkedHours(
                        ongoingMinutes
                      )}
                    </p>

                    <p className="text-sm text-muted">
                      Inicio de jornada:{' '}
                      {formatTime(
                        openAttendance.checkIn
                      )}
                    </p>

                  </div>

                  {new Date(state.now).getTime() <
                    new Date(
                      displayedShift.endAt
                    ).getTime() && (
                    <p className="rounded-lg bg-warning/10 p-3 text-xs text-warning">
                      El turno todavía no finaliza.
                      Una salida anticipada puede afectar
                      la cobertura del laboratorio.
                    </p>
                  )}

                  <Button
                    variant="primary"
                    className="min-h-12 w-full"
                    onPress={handleCheckOut}
                  >

                    <LogOut size={20} />

                    Registrar salida

                  </Button>

                </>
              ) : (
                <>

                  <div className="rounded-xl bg-background p-4 text-sm text-muted">

                    {canCheckIn
                      ? 'Podés registrar tu entrada al turno.'
                      : assistant?.status !== 'ACTIVO'
                        ? 'El asistente no se encuentra activo.'
                        : 'Todavía no podés registrar tu entrada.'}

                  </div>

                  <Button
                    variant="primary"
                    className="min-h-12 w-full"
                    isDisabled={!canCheckIn}
                    onPress={handleCheckIn}
                  >

                    <LogIn size={20} />

                    Registrar entrada

                  </Button>

                </>
              )}

            </>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-10 text-center">

              <CalendarClock
                size={36}
                className="text-muted"
              />

              <p className="font-medium">
                No hay turnos pendientes
              </p>

              <p className="text-sm text-muted">
                Los turnos asignados aparecerán
                en esta sección.
              </p>

            </div>
          )}

        </Card.Content>

      </Card>

      {/* Attendance history */}

      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-5 p-5">

          <div>

            <h2 className="text-lg font-semibold">
              Historial de asistencia
            </h2>

            <p className="mt-1 text-sm text-muted">
              Registros de entrada y salida finalizados.
            </p>

          </div>

          {attendanceHistory.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-10">

              <History
                size={30}
                className="text-muted"
              />

              <p className="text-sm text-muted">
                No existen asistencias finalizadas.
              </p>

            </div>
          ) : (
            <div className="divide-y divide-border">

              {attendanceHistory.map(
                (record) => {
                  const shift = state.shifts.find(
                    (item) =>
                      item.id === record.shiftId
                  )

                  const lab = state.laboratories.find(
                    (item) =>
                      item.id === shift?.laboratoryId
                  )

                  const worked =
                    record.checkOut
                      ? durationInMinutes(
                          record.checkIn,
                          record.checkOut
                        )
                      : 0

                  return (
                    <div
                      key={record.id}
                      className="flex flex-wrap items-center gap-4 py-4"
                    >

                      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-success/10 text-success">

                        <CheckCircle2 size={21} />

                      </div>

                      <div className="min-w-0 flex-1">

                        <p className="text-sm font-semibold">
                          {lab?.name ??
                            'Laboratorio'}
                        </p>

                        <p className="mt-1 text-xs text-muted">

                          {formatDate(
                            record.checkIn
                          )}

                          {' · '}

                          {formatTime(
                            record.checkIn
                          )}

                          {' – '}

                          {record.checkOut
                            ? formatTime(
                                record.checkOut
                              )
                            : '—'}

                        </p>

                      </div>

                      <div className="text-right">

                        <p className="text-sm font-semibold">
                          {formatWorkedHours(
                            worked
                          )}
                        </p>

                        <p className="mt-1 text-xs text-muted">
                          Tiempo trabajado
                        </p>

                      </div>

                      <StatusChip
                        status="COMPLETADO"
                      />

                    </div>
                  )
                }
              )}

            </div>
          )}

        </Card.Content>

      </Card>

    </section>
  )
}
