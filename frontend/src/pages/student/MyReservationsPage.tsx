import OperationalNotices from '../../components/common/OperationalNotices'
import { useState } from 'react'

import { Button, Card } from '@heroui/react'

import {
  CalendarCheck,
  CalendarDays,
  CalendarClock,
  Monitor,
  Clock3,
  Building2,
  ArrowRight,
  LogIn,
  LogOut,
  AlertTriangle,
  History,
  Plus,
  CheckCircle2,
} from 'lucide-react'

import type {
  Role,
  Profile,
} from '../../domain/roles'

import type {
  Reservation,
} from '../../domain/reservations'

import {
  RESERVATION_RULES,
} from '../../domain/reservations'

import { useDemo } from '../../context/useDemo'

import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import StatusChip from '../../components/common/StatusChip'

import {
  getStudentReservations,
  isActiveReservation,
  getWeeklyReservedMinutes,
} from '../../services/reservations/reservationSelectors'

import {
  checkInReservation,
  checkOutReservation,
  advanceReservationClock,
  getCheckInDeadline,
  processReservationEvents,
} from '../../services/reservations/reservationLifecycleService'

import {
  formatDate,
  formatDateTime,
  formatTime,
  durationInMinutes,
  formatWeekLabel,
} from '../../utils/dates'

type MyReservationsPageProps = {
  role: Role
  profile: Profile
  onNavigate: (id: string) => void
}

type ReservationFilter =
  | 'all'
  | 'COMPLETADA'
  | 'LIBERADA'
  | 'CANCELADA'

function formatHours(minutes: number): string {
  return new Intl.NumberFormat('es-CR', {
    maximumFractionDigits: 2,
  }).format(minutes / 60)
}

function getCancellationMessage(
  reservation: Reservation
): string | null {
  switch (reservation.cancellationReason) {
    case 'MAQUINA_FUERA_DE_SERVICIO':
      return 'La máquina fue reportada fuera de servicio.'

    case 'TURNO_NO_CUBIERTO':
      return 'El laboratorio perdió la cobertura de asistentes.'

    default:
      return null
  }
}

export default function MyReservationsPage({
  role,
  profile,
  onNavigate,
}: MyReservationsPageProps) {
  const { state, updateState } = useDemo()

  const [historyFilter, setHistoryFilter] =
    useState<ReservationFilter>('all')

  const [error, setError] = useState('')

  // Reservation information

  const reservations = getStudentReservations(
    state,
    profile.id
  )

  const activeReservations = reservations.filter(
    isActiveReservation
  )

  const historicalReservations = reservations.filter(
    (reservation) =>
      !isActiveReservation(reservation)
  )

  const visibleHistory =
    historicalReservations.filter(
      (reservation) =>
        historyFilter === 'all' ||
        reservation.status === historyFilter
    )

  const completedReservations =
    reservations.filter(
      (reservation) =>
        reservation.status === 'COMPLETADA'
    ).length

  const weeklyMinutes = getWeeklyReservedMinutes(
    state,
    profile.id,
    state.now
  )

  const now = new Date(state.now).getTime()

  function getMachine(reservation: Reservation) {
    return state.machines.find(
      (machine) =>
        machine.id === reservation.machineId
    )
  }

  function getLaboratory(reservation: Reservation) {
    const machine = getMachine(reservation)

    return state.laboratories.find(
      (laboratory) =>
        laboratory.id === machine?.laboratoryId
    )
  }

  function getCampus(reservation: Reservation) {
    const laboratory = getLaboratory(reservation)

    return state.campuses.find(
      (campus) =>
        campus.id === laboratory?.campusId
    )
  }

  // Reservation actions

  function handleCheckIn(reservationId: string) {
    setError('')

    const input = {
      actorId: profile.id,
      actorRole: role,
      reservationId,
    }

    const result = checkInReservation(
      state,
      input
    )

    if (!result.ok) {
      setError(result.error.message)
      return
    }

    updateState((previousState) => {
      const latestResult = checkInReservation(
        previousState,
        input
      )

      return latestResult.ok
        ? latestResult.state
        : previousState
    })
  }

  function handleCheckOut(reservationId: string) {
    setError('')

    const input = {
      actorId: profile.id,
      actorRole: role,
      reservationId,
    }

    const result = checkOutReservation(
      state,
      input
    )

    if (!result.ok) {
      setError(result.error.message)
      return
    }

    updateState((previousState) => {
      const latestResult = checkOutReservation(
        previousState,
        input
      )

      return latestResult.ok
        ? latestResult.state
        : previousState
    })
  }

  function handleAdvanceClock(minutes: number) {
    setError('')

    updateState((previousState) =>
      advanceReservationClock(
        previousState,
        minutes
      )
    )
  }

  function handleProcessEvents() {
    setError('')

    updateState(processReservationEvents)
  }

  // Simulated role access

  if (role !== 'student') {
    return (
      <section className="rounded-xl border border-border bg-surface p-6">

        <h1 className="font-semibold">
          Acceso restringido
        </h1>

        <p className="mt-2 text-sm text-muted">
          Esta sección está disponible únicamente
          para estudiantes.
        </p>

      </section>
    )
  }

  return (
    <section className="space-y-6">
      <OperationalNotices userId={profile.id} />

      {/* Header */}

      <PageHeader
        eyebrow={profile.label}
        title="Mis reservas"
        description="Consultá y administrá tus reservas de máquinas."
        actions={
          <Button
            variant="primary"
            onPress={() =>
              onNavigate('reserve-machine')
            }
          >
            <Plus size={18} />
            Nueva reserva
          </Button>
        }
      />

      {/* Indicators */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        <StatCard
          label="Reservas activas"
          value={`${activeReservations.length} / ${RESERVATION_RULES.MAX_ACTIVE_RESERVATIONS}`}
          description="Reservas pendientes o en uso"
          icon={CalendarCheck}
          tone={
            activeReservations.length > 0
              ? 'primary'
              : 'success'
          }
        />

        <StatCard
          label="Cuota semanal"
          value={`${formatHours(weeklyMinutes)} / 6 h`}
          description={formatWeekLabel(state.now)}
          icon={Clock3}
        />

        <StatCard
          label="Reservas completadas"
          value={completedReservations}
          description="Total histórico"
          icon={CheckCircle2}
          tone="success"
        />

      </div>

      {/* Demonstration clock */}

      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-4 p-5">

          <div className="flex items-start gap-3">

            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">

              <CalendarClock
                size={23}
                aria-hidden="true"
              />

            </div>

            <div>

              <h2 className="font-semibold">
                Reloj de demostración
              </h2>

              <p className="mt-1 text-sm capitalize text-foreground">
                {formatDateTime(state.now)}
              </p>

              <p className="mt-2 text-xs leading-relaxed text-muted">
                Estos controles pertenecen al prototipo
                y permiten simular el paso del tiempo.
                La fecha se comparte con los demás módulos.
              </p>

            </div>

          </div>

          <div className="flex flex-wrap gap-2 border-t border-border pt-4">

            <Button
              size="sm"
              variant="outline"
              onPress={() =>
                handleAdvanceClock(5)
              }
            >
              +5 minutos
            </Button>

            <Button
              size="sm"
              variant="outline"
              onPress={() =>
                handleAdvanceClock(15)
              }
            >
              +15 minutos
            </Button>

            <Button
              size="sm"
              variant="outline"
              onPress={() =>
                handleAdvanceClock(30)
              }
            >
              +30 minutos
            </Button>

            <Button
              size="sm"
              variant="outline"
              onPress={() =>
                handleAdvanceClock(60)
              }
            >
              +1 hora
            </Button>

            <Button
              size="sm"
              variant="outline"
              onPress={handleProcessEvents}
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
          className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger"
        >

          <AlertTriangle
            size={19}
            className="shrink-0"
            aria-hidden="true"
          />

          <span>{error}</span>

        </div>
      )}

      {/* Active reservations */}

      <div className="space-y-4">

        <div>

          <h2 className="text-lg font-semibold">
            Reserva actual
          </h2>

          <p className="mt-1 text-sm text-muted">
            Consultá tu próximo horario o finalizá
            el uso de un equipo.
          </p>

        </div>

        {activeReservations.length === 0 ? (
          <Card className="border border-dashed border-border bg-surface shadow-none">

            <Card.Content className="items-center gap-3 py-10 text-center">

              <CalendarCheck
                size={36}
                className="text-muted"
                aria-hidden="true"
              />

              <h3 className="font-semibold">
                No tenés reservas activas
              </h3>

              <p className="max-w-sm text-sm text-muted">
                Podés reservar una máquina en cualquiera
                de los laboratorios disponibles.
              </p>

              <Button
                variant="primary"
                onPress={() =>
                  onNavigate('reserve-machine')
                }
              >
                Reservar máquina
                <ArrowRight size={16} />
              </Button>

            </Card.Content>

          </Card>
        ) : (
          activeReservations.map((reservation) => {
            const machine = getMachine(reservation)

            const laboratory =
              getLaboratory(reservation)

            const campus = getCampus(reservation)

            const start = new Date(
              reservation.startAt
            ).getTime()

            const deadline =
              getCheckInDeadline(reservation)

            const isInUse =
              reservation.status === 'EN_USO'

            const canCheckIn =
              reservation.status === 'ACTIVA' &&
              now >= start &&
              now < deadline

            const remainingMinutes = Math.max(
              0,
              Math.ceil(
                (deadline - now) / 60000
              )
            )

            return (
              <Card
                key={reservation.id}
                className="border border-accent/30 bg-surface shadow-none"
              >

                <Card.Content className="gap-5 p-5 sm:p-6">

                  {/* Reservation heading */}

                  <div className="flex flex-wrap items-start gap-4">

                    <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">

                      <Monitor
                        size={30}
                        aria-hidden="true"
                      />

                    </div>

                    <div className="min-w-0 flex-1">

                      <h3 className="text-xl font-semibold">
                        {machine?.identifier ??
                          'Máquina'}
                      </h3>

                      <p className="mt-1 text-sm text-muted">
                        {laboratory?.name ??
                          'Laboratorio'}
                        {' · '}
                        {campus?.name ?? 'Campus'}
                      </p>

                      <p className="mt-2 break-all text-xs text-muted">
                        {reservation.id}
                      </p>

                    </div>

                    <StatusChip
                      status={reservation.status}
                    />

                  </div>

                  {/* Reservation details */}

                  <div className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-background p-4 sm:grid-cols-3">

                    <div>

                      <div className="flex items-center gap-2 text-xs text-muted">

                        <CalendarDays size={15} />

                        Fecha

                      </div>

                      <p className="mt-2 text-sm font-semibold">
                        {formatDate(
                          reservation.startAt
                        )}
                      </p>

                    </div>

                    <div>

                      <div className="flex items-center gap-2 text-xs text-muted">

                        <Clock3 size={15} />

                        Horario

                      </div>

                      <p className="mt-2 text-sm font-semibold">
                        {formatTime(
                          reservation.startAt
                        )}
                        {' – '}
                        {formatTime(
                          reservation.endAt
                        )}
                      </p>

                    </div>

                    <div>

                      <div className="flex items-center gap-2 text-xs text-muted">

                        <CalendarClock size={15} />

                        Duración

                      </div>

                      <p className="mt-2 text-sm font-semibold">
                        {formatHours(
                          durationInMinutes(
                            reservation.startAt,
                            reservation.endAt
                          )
                        )} h
                      </p>

                    </div>

                  </div>

                  {/* Status feedback */}

                  {isInUse ? (
                    <div className="space-y-2 rounded-xl border border-success/30 bg-success/10 p-4">

                      <div className="flex items-center gap-2 text-success">

                        <CheckCircle2 size={19} />

                        <p className="text-sm font-medium">
                          Máquina en uso
                        </p>

                      </div>

                      <p className="text-sm text-foreground">
                        Entrada registrada a las{' '}
                        {reservation.checkInAt
                          ? formatTime(
                              reservation.checkInAt
                            )
                          : '—'}
                      </p>

                      <p className="text-xs text-muted">
                        Finalizá la reserva cuando terminés
                        de utilizar el equipo.
                      </p>

                    </div>
                  ) : now < start ? (
                    <div className="flex items-start gap-3 rounded-xl bg-accent/10 p-4">

                      <Clock3
                        size={20}
                        className="shrink-0 text-accent"
                      />

                      <div>

                        <p className="text-sm font-medium">
                          Pendiente de inicio
                        </p>

                        <p className="mt-1 text-xs text-muted">
                          Podrás registrar tu llegada a partir
                          de las {formatTime(
                            reservation.startAt
                          )}.
                        </p>

                      </div>

                    </div>
                  ) : now >= deadline ? (
                    <div className="flex items-start gap-3 rounded-xl bg-warning/10 p-4 text-warning">

                      <AlertTriangle
                        size={20}
                        className="shrink-0"
                      />

                      <p className="text-sm">
                        El plazo de llegada finalizó.
                        Procesá los eventos para actualizar
                        el estado de la reserva.
                      </p>

                    </div>
                  ) : (
                    <div className="space-y-2 rounded-xl bg-warning/10 p-4">

                      <div className="flex items-center gap-2 text-warning">

                        <AlertTriangle size={19} />

                        <p className="text-sm font-semibold">
                          Registrá tu llegada
                        </p>

                      </div>

                      <p className="text-sm">
                        Te quedan aproximadamente{' '}
                        <strong>
                          {remainingMinutes} minutos
                        </strong>{' '}
                        antes de que se libere la reserva.
                      </p>

                    </div>
                  )}

                  {/* Reservation actions */}

                  <div className="flex flex-wrap justify-end gap-3">

                    {isInUse ? (
                      <Button
                        variant="primary"
                        onPress={() =>
                          handleCheckOut(
                            reservation.id
                          )
                        }
                      >
                        <LogOut size={17} />
                        Finalizar uso
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        isDisabled={!canCheckIn}
                        onPress={() =>
                          handleCheckIn(
                            reservation.id
                          )
                        }
                      >
                        <LogIn size={17} />
                        Registrar llegada
                      </Button>
                    )}

                  </div>

                </Card.Content>

              </Card>
            )
          })
        )}

      </div>

      {/* Historical reservations */}

      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-5 p-5">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>

              <h2 className="text-lg font-semibold">
                Historial de reservas
              </h2>

              <p className="mt-1 text-sm text-muted">
                Consultá tus reservas anteriores.
              </p>

            </div>

            <select
              aria-label="Filtrar historial por estado"
              value={historyFilter}
              onChange={(event) =>
                setHistoryFilter(
                  event.target.value as ReservationFilter
                )
              }
              className="rounded-lg border border-border bg-surface px-3 py-2 text-sm"
            >

              <option value="all">
                Todos los estados
              </option>

              <option value="COMPLETADA">
                Completadas
              </option>

              <option value="LIBERADA">
                Liberadas
              </option>

              <option value="CANCELADA">
                Canceladas
              </option>

            </select>

          </div>

          {visibleHistory.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-10 text-center">

              <History
                size={30}
                className="text-muted"
                aria-hidden="true"
              />

              <p className="text-sm text-muted">
                No hay reservas para mostrar.
              </p>

            </div>
          ) : (
            <div className="divide-y divide-border">

              {visibleHistory.map((reservation) => {
                const machine =
                  getMachine(reservation)

                const laboratory =
                  getLaboratory(reservation)

                const reason =
                  getCancellationMessage(
                    reservation
                  )

                const actualMinutes =
                  reservation.checkInAt &&
                  reservation.checkOutAt
                    ? durationInMinutes(
                        reservation.checkInAt,
                        reservation.checkOutAt
                      )
                    : null

                return (
                  <div
                    key={reservation.id}
                    className="space-y-3 py-5"
                  >

                    <div className="flex flex-wrap items-center gap-3">

                      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-background text-muted">

                        <Monitor size={23} />

                      </div>

                      <div className="min-w-0 flex-1">

                        <p className="font-semibold">
                          {machine?.identifier ??
                            'Máquina'}
                        </p>

                        <div className="mt-1 flex items-center gap-1 text-xs text-muted">

                          <Building2 size={13} />

                          {laboratory?.name ??
                            'Laboratorio'}

                        </div>

                      </div>

                      <StatusChip
                        status={reservation.status}
                      />

                    </div>

                    <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">

                      <span>
                        {formatDate(
                          reservation.startAt
                        )}
                      </span>

                      <span>
                        {formatTime(
                          reservation.startAt
                        )}
                        {' – '}
                        {formatTime(
                          reservation.endAt
                        )}
                      </span>

                      <span>
                        {formatHours(
                          durationInMinutes(
                            reservation.startAt,
                            reservation.endAt
                          )
                        )} h reservadas
                      </span>

                      {actualMinutes !== null && (
                        <span>
                          {formatHours(actualMinutes)} h de uso real
                        </span>
                      )}

                    </div>

                    {reason && (
                      <p className="rounded-lg bg-danger/10 p-3 text-xs text-danger">
                        {reason}
                      </p>
                    )}

                    {reservation.status === 'LIBERADA' && (
                      <p className="rounded-lg bg-warning/10 p-3 text-xs text-warning">
                        Reserva liberada por ausencia
                        durante el plazo de llegada.
                      </p>
                    )}

                  </div>
                )
              })}

            </div>
          )}

        </Card.Content>

      </Card>

    </section>
  )
}
