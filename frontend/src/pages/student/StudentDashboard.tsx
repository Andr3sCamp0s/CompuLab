import { Button, Card } from '@heroui/react'

import {
  Monitor,
  CalendarCheck,
  CalendarClock,
  Clock3,
  Building2,
  GraduationCap,
  ArrowRight,
  AlertTriangle,
  History,
  Info,
} from 'lucide-react'

import type {
  Role,
  Profile,
} from '../../domain/roles'

import {
  RESERVATION_RULES,
} from '../../domain/reservations'

import { useDemo } from '../../context/useDemo'

import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import StatusChip from '../../components/common/StatusChip'

import {
  getStudentReservations,
  getActiveReservations,
  getWeeklyReservedMinutes,
  getRemainingReservationMinutes,
} from '../../services/reservations/reservationSelectors'

import {
  getOpenRecruitmentCalls,
  getStudentApplications,
} from '../../services/recruitment/recruitmentSelectors'

import {
  getLaboratoryOverview,
} from '../../services/laboratories/laboratorySelectors'

import {
  formatWorkedHours,
} from '../../services/payments/paymentSelectors'

import {
  formatDate,
  formatTime,
  formatDateTime,
  formatWeekLabel,
} from '../../utils/dates'

type StudentDashboardProps = {
  role: Role
  profile: Profile
  onNavigate: (id: string) => void
}

const quickActions = [
  {
    id: 'reserve-machine',
    title: 'Reservar máquina',
    description:
      'Consultá los equipos y horarios disponibles en los laboratorios.',
    icon: Monitor,
  },
  {
    id: 'my-reservations',
    title: 'Mis reservas',
    description:
      'Administrá tus reservas y consultá tu historial.',
    icon: CalendarCheck,
  },
  {
    id: 'applications',
    title: 'Convocatorias',
    description:
      'Consultá las oportunidades para trabajar como asistente.',
    icon: GraduationCap,
  },
]

export default function StudentDashboard({
  role,
  profile,
  onNavigate,
}: StudentDashboardProps) {
  const { state } = useDemo()

  const reservations = getStudentReservations(
    state,
    profile.id
  )

  const activeReservations =
    getActiveReservations(
      state,
      profile.id
    )

  const usedMinutes =
    getWeeklyReservedMinutes(
      state,
      profile.id,
      state.now
    )

  const remainingMinutes =
    getRemainingReservationMinutes(
      state,
      profile.id,
      state.now
    )

  const maximumMinutes =
    RESERVATION_RULES.MAX_WEEKLY_MINUTES

  const quotaPercentage = Math.min(
    100,
    Math.max(
      0,
      usedMinutes / maximumMinutes * 100
    )
  )

  const laboratoryOverviews =
    state.laboratories.flatMap(
      (laboratory) => {
        const overview = getLaboratoryOverview(
          state,
          laboratory.id,
          state.now
        )

        return overview ? [overview] : []
      }
    )

  const openLaboratories =
    laboratoryOverviews.filter(
      (item) => item.isOpen
    )

  const openCalls =
    getOpenRecruitmentCalls(state)

  const applications =
    getStudentApplications(
      state,
      profile.id
    )

  const availableCalls = openCalls.filter(
    (call) =>
      !applications.some(
        (application) =>
          application.recruitmentCallId === call.id
      )
  )

  const pendingApplications =
    applications.filter(
      (application) =>
        application.status === 'PENDIENTE' ||
        application.status ===
          'ENTREVISTA_PROGRAMADA' ||
        application.status === 'ENTREVISTADA'
    )

  const now = new Date(state.now).getTime()

  const reservationInUse =
    activeReservations.find(
      (reservation) =>
        reservation.status === 'EN_USO'
    )

  const nextReservation = activeReservations
    .filter(
      (reservation) =>
        reservation.status === 'ACTIVA' &&
        new Date(
          reservation.endAt
        ).getTime() > now
    )
    .sort(
      (a, b) =>
        new Date(a.startAt).getTime() -
        new Date(b.startAt).getTime()
    )[0]

  const highlightedReservation =
    reservationInUse ?? nextReservation

  const highlightedMachine =
    state.machines.find(
      (machine) =>
        machine.id ===
          highlightedReservation?.machineId
    )

  const highlightedLaboratory =
    state.laboratories.find(
      (laboratory) =>
        laboratory.id ===
          highlightedMachine?.laboratoryId
    )

  const highlightedCampus =
    state.campuses.find(
      (campus) =>
        campus.id ===
          highlightedLaboratory?.campusId
    )

  const recentReservations =
    reservations.slice(0, 5)

  const recentCancelledReservations =
    recentReservations.filter(
      (reservation) =>
        reservation.status === 'CANCELADA'
    )

  const latestApplication = applications[0]

  const latestApplicationCall =
    state.recruitmentCalls.find(
      (call) =>
        call.id ===
          latestApplication?.recruitmentCallId
    )

  const firstName =
    profile.name.split(' ')[0]

  if (role !== 'student') {
    return (
      <section className="rounded-xl border border-border bg-surface p-6">
        <h1 className="font-semibold">
          Acceso restringido
        </h1>

        <p className="mt-2 text-sm text-muted">
          Esta sección está disponible para estudiantes.
        </p>
      </section>
    )
  }

  return (
    <section className="space-y-6">

      <PageHeader
        eyebrow={profile.label}
        title={`¡Hola, ${firstName}!`}
        description="Consultá tus reservas y los servicios disponibles de CompuLab."
        actions={
          <Button
            variant="primary"
            onPress={() =>
              onNavigate(activeReservations.length > 0 ? 'my-reservations' : 'reserve-machine')
            }
          >
            <Monitor size={18} />
            {activeReservations.length > 0 ? 'Consultar mi reserva' : 'Reservar máquina'}
          </Button>
        }
      />

      {/* Cancellation notices */}

      {recentCancelledReservations.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-warning/30 bg-warning/5 p-4">

          <AlertTriangle
            size={23}
            className="shrink-0 text-warning"
          />

          <div className="min-w-0 flex-1">

            <p className="font-semibold">
              Reservas canceladas en tu historial reciente
            </p>

            <p className="mt-1 text-sm text-muted">
              Tenés {recentCancelledReservations.length}{' '}
              reservas canceladas. Consultá sus motivos
              en el historial.
            </p>

          </div>

          <Button
            variant="outline"
            size="sm"
            onPress={() =>
              onNavigate('my-reservations')
            }
          >
            Ver historial
          </Button>

        </div>
      )}

      {/* Weekly quota and current reservation */}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">

        <Card className="border border-border bg-surface shadow-none">

          <Card.Content className="gap-5 p-5">

            <div className="flex items-start gap-3">

              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <Clock3 size={23} />
              </div>

              <div>

                <h2 className="text-lg font-semibold">
                  Tu cuota semanal
                </h2>

                <p className="mt-1 text-sm text-muted">
                  {formatWeekLabel(state.now)}
                </p>

              </div>

            </div>

            <div className="flex items-end justify-between">

              <div>

                <p className="text-3xl font-bold tabular-nums">
                  {formatWorkedHours(usedMinutes)}
                </p>

                <p className="mt-1 text-xs text-muted">
                  Tiempo reservado
                </p>

              </div>

              <p className="text-sm font-medium text-muted">
                de {formatWorkedHours(maximumMinutes)}
              </p>

            </div>

            <div
              role="progressbar"
              aria-label="Cuota semanal de reservas"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(quotaPercentage)}
              className="h-3 overflow-hidden rounded-full bg-border"
            >
              <div
                className={`h-full rounded-full transition-all ${
                  remainingMinutes === 0
                    ? 'bg-warning'
                    : 'bg-accent'
                }`}
                style={{
                  width: `${quotaPercentage}%`,
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">

              <div className="rounded-xl bg-background p-4">

                <p className="text-xs text-muted">
                  Tiempo restante
                </p>

                <p className="mt-2 text-xl font-semibold text-accent">
                  {formatWorkedHours(
                    remainingMinutes
                  )}
                </p>

              </div>

              <div className="rounded-xl bg-background p-4">

                <p className="text-xs text-muted">
                  Máximo por reserva
                </p>

                <p className="mt-2 text-xl font-semibold">
                  {formatWorkedHours(
                    RESERVATION_RULES.MAX_DURATION_MINUTES
                  )}
                </p>

              </div>

            </div>

            <div className="flex items-start gap-2 rounded-lg bg-accent/5 p-3">

              <Info
                size={18}
                className="shrink-0 text-accent"
              />

              <p className="text-xs leading-relaxed text-muted">
                Podés tener un máximo de{' '}
                {RESERVATION_RULES.MAX_ACTIVE_RESERVATIONS}{' '}
                reserva activa simultáneamente.
                Las reservas canceladas no consumen
                tu cuota semanal.
              </p>

            </div>

          </Card.Content>

        </Card>

        <Card className="border border-border bg-surface shadow-none">

          <Card.Content className="gap-5 p-5">

            <div className="flex items-start gap-3">

              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <CalendarClock size={23} />
              </div>

              <div className="flex-1">

                <h2 className="text-lg font-semibold">
                  {reservationInUse
                    ? 'Reserva en uso'
                    : 'Próxima reserva'}
                </h2>

                <p className="mt-1 text-sm text-muted">
                  Consultá tu siguiente sesión de trabajo.
                </p>

              </div>

              {highlightedReservation && (
                <StatusChip
                  status={highlightedReservation.status}
                />
              )}

            </div>

            {highlightedReservation ? (
              <>

                <div className="flex items-center gap-4 rounded-xl border border-border bg-background p-4">

                  <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                    <Monitor size={30} />
                  </div>

                  <div>

                    <p className="text-lg font-semibold">
                      {highlightedMachine?.identifier ??
                        'Máquina reservada'}
                    </p>

                    <p className="mt-1 text-sm text-muted">
                      {highlightedLaboratory?.name ??
                        'Laboratorio'}
                    </p>

                    <p className="mt-1 text-xs text-muted">
                      {highlightedCampus?.name}
                    </p>

                  </div>

                </div>

                <div className="grid grid-cols-2 gap-4">

                  <div>

                    <p className="text-xs text-muted">
                      Fecha
                    </p>

                    <p className="mt-2 text-sm font-medium">
                      {formatDate(
                        highlightedReservation.startAt
                      )}
                    </p>

                  </div>

                  <div>

                    <p className="text-xs text-muted">
                      Horario
                    </p>

                    <p className="mt-2 text-sm font-medium">
                      {formatTime(
                        highlightedReservation.startAt
                      )}
                      {' – '}
                      {formatTime(
                        highlightedReservation.endAt
                      )}
                    </p>

                  </div>

                </div>

                {highlightedReservation.status ===
                  'ACTIVA' && (
                    <p className="rounded-lg bg-warning/10 p-3 text-xs text-warning">
                      Recordá registrar tu llegada durante
                      los primeros{' '}
                      {RESERVATION_RULES.NO_SHOW_TOLERANCE_MINUTES}{' '}
                      minutos del horario reservado.
                    </p>
                  )}

                <Button
                  variant="primary"
                  className="w-full"
                  onPress={() =>
                    onNavigate('my-reservations')
                  }
                >
                  Administrar reserva
                  <ArrowRight size={17} />
                </Button>

              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border px-4 py-8 text-center">

                <CalendarClock
                  size={40}
                  className="text-muted"
                />

                <p className="font-semibold">
                  No tenés reservas pendientes
                </p>

                <p className="max-w-xs text-sm text-muted">
                  Seleccioná un laboratorio y reservá
                  una máquina para tu próxima sesión.
                </p>

                <Button
                  variant="primary"
                  isDisabled={
                    remainingMinutes <= 0 ||
                    activeReservations.length >=
                      RESERVATION_RULES.MAX_ACTIVE_RESERVATIONS
                  }
                  onPress={() =>
                    onNavigate('reserve-machine')
                  }
                >
                  Reservar máquina
                </Button>

              </div>
            )}

          </Card.Content>

        </Card>

      </div>

      {/* General indicators */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          label="Cuota semanal utilizada"
          value={`${formatWorkedHours(usedMinutes)} / ${maximumMinutes / 60} h`}
          description="Tiempo reservado esta semana"
          icon={Clock3}
          tone={
            remainingMinutes === 0
              ? 'warning'
              : 'primary'
          }
        />

        <StatCard
          label="Reservas activas"
          value={activeReservations.length}
          description="Pendientes o en uso"
          icon={CalendarCheck}
        />

        <StatCard
          label="Laboratorios abiertos"
          value={`${openLaboratories.length} / ${laboratoryOverviews.length}`}
          description="Con cobertura efectiva actual"
          icon={Building2}
          tone="success"
        />

        <StatCard
          label="Convocatorias abiertas"
          value={openCalls.length}
          description={`${availableCalls.length} disponibles para postularte`}
          icon={GraduationCap}
        />

      </div>

      {/* Quick actions */}

      <div className="space-y-3">

        <h2 className="text-lg font-semibold">
          Accesos rápidos
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

          {quickActions.map((action) => {
            const ActionIcon = action.icon

            return (
              <button
                key={action.id}
                type="button"
                onClick={() =>
                  onNavigate(action.id)
                }
                className="flex items-start gap-3 rounded-xl border border-border bg-surface p-5 text-left transition-colors hover:border-accent hover:bg-accent/5"
              >

                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                  <ActionIcon size={23} />
                </div>

                <div className="min-w-0 flex-1">

                  <p className="font-semibold">
                    {action.title}
                  </p>

                  <p className="mt-2 text-xs leading-relaxed text-muted">
                    {action.description}
                  </p>

                </div>

                <ArrowRight
                  size={17}
                  className="mt-1 shrink-0 text-muted"
                />

              </button>
            )
          })}

        </div>

      </div>

      {/* Laboratories */}

      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-5 p-5">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>

              <h2 className="text-lg font-semibold">
                Estado de los laboratorios
              </h2>

              <p className="mt-1 text-sm text-muted">
                Estado actual según la cobertura registrada.
              </p>

            </div>

            <span className="rounded-lg bg-background px-3 py-2 text-xs text-muted">
              {formatDateTime(state.now)}
            </span>

          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

            {laboratoryOverviews.map((item) => (
              <div
                key={item.laboratory.id}
                className="space-y-4 rounded-xl border border-border p-4"
              >

                <div className="flex items-start gap-3">

                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                    <Building2 size={21} />
                  </div>

                  <div className="min-w-0 flex-1">

                    <h3 className="text-sm font-semibold">
                      {item.laboratory.name}
                    </h3>

                    <p className="mt-1 text-xs text-muted">
                      {item.campus?.name}
                    </p>

                  </div>

                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      item.isOpen
                        ? 'bg-success/10 text-success'
                        : 'bg-background text-muted'
                    }`}
                  >
                    {item.isOpen
                      ? 'Abierto'
                      : 'Cerrado'}
                  </span>

                </div>

                <div className="flex justify-between text-xs">

                  <span className="text-muted">
                    Equipos operativos
                  </span>

                  <span className="font-semibold">
                    {item.machineStats.operational}
                    {' / '}
                    {item.machineStats.total}
                  </span>

                </div>

                <div
                  role="progressbar"
                  aria-label={`Equipos operativos de ${item.laboratory.name}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={
                    item.machineStats.operationalPercentage
                  }
                  className="h-2 overflow-hidden rounded-full bg-border"
                >
                  <div
                    className="h-full rounded-full bg-success"
                    style={{
                      width:
                        `${item.machineStats.operationalPercentage}%`,
                    }}
                  />
                </div>

              </div>
            ))}

          </div>

          <p className="text-xs leading-relaxed text-muted">
            Una máquina operativa no necesariamente
            está disponible para reservar. La disponibilidad
            depende del horario, las reservas existentes
            y la cobertura del laboratorio.
          </p>

        </Card.Content>

      </Card>

      {/* Recent reservations */}

      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-5 p-5">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div className="flex items-center gap-3">

              <History
                size={23}
                className="text-accent"
              />

              <h2 className="text-lg font-semibold">
                Reservas recientes
              </h2>

            </div>

            <Button
              variant="outline"
              size="sm"
              onPress={() =>
                onNavigate('my-reservations')
              }
            >
              Ver todas
              <ArrowRight size={15} />
            </Button>

          </div>

          {recentReservations.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted">
              Todavía no tenés reservas registradas.
            </p>
          ) : (
            <div className="divide-y divide-border">

              {recentReservations.map(
                (reservation) => {
                  const machine =
                    state.machines.find(
                      (item) =>
                        item.id === reservation.machineId
                    )

                  const laboratory =
                    state.laboratories.find(
                      (item) =>
                        item.id === machine?.laboratoryId
                    )

                  return (
                    <div
                      key={reservation.id}
                      className="flex flex-wrap items-center gap-4 py-4"
                    >

                      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background text-muted">
                        <Monitor size={20} />
                      </div>

                      <div className="min-w-0 flex-1">

                        <p className="text-sm font-semibold">
                          {machine?.identifier ?? 'Máquina'}
                          {' · '}
                          {laboratory?.name ?? 'Laboratorio'}
                        </p>

                        <p className="mt-1 text-xs text-muted">
                          {formatDate(reservation.startAt)}
                          {' · '}
                          {formatTime(reservation.startAt)}
                          {' – '}
                          {formatTime(reservation.endAt)}
                        </p>

                        {reservation.status ===
                          'CANCELADA' && (
                            <p className="mt-2 text-xs text-danger">
                              {reservation.cancellationReason ===
                                'MAQUINA_FUERA_DE_SERVICIO'
                                ? 'Máquina fuera de servicio'
                                : reservation.cancellationReason ===
                                    'TURNO_NO_CUBIERTO'
                                  ? 'Laboratorio sin cobertura'
                                  : 'Reserva cancelada'}
                            </p>
                          )}

                      </div>

                      <StatusChip
                        status={reservation.status}
                      />

                    </div>
                  )
                }
              )}

            </div>
          )}

        </Card.Content>

      </Card>

      {/* Recruitment */}

      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-5 p-5">

          <div className="flex items-start gap-3">

            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
              <GraduationCap size={25} />
            </div>

            <div className="min-w-0 flex-1">

              <h2 className="text-lg font-semibold">
                Oportunidades de asistencia
              </h2>

              <p className="mt-1 text-sm text-muted">
                Participá en los procesos de selección
                de asistentes estudiantiles.
              </p>

            </div>

          </div>

          {availableCalls.length > 0 ? (
            <div className="space-y-3">

              {availableCalls.map((call) => (
                <div
                  key={call.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-accent/20 bg-accent/5 p-4"
                >

                  <div className="min-w-0 flex-1">

                    <p className="text-sm font-semibold">
                      {call.title}
                    </p>

                    <p className="mt-1 text-xs text-muted">
                      Semestre {call.semester}
                      {' · '}
                      {call.year}
                    </p>

                    <p className="mt-2 text-xs text-muted">
                      Cierre: {formatDateTime(call.closesAt)}
                    </p>

                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    onPress={() =>
                      onNavigate('applications')
                    }
                  >
                    Postularme
                    <ArrowRight size={15} />
                  </Button>

                </div>
              ))}

            </div>
          ) : (
            <p className="rounded-lg bg-background p-4 text-sm text-muted">
              No hay nuevas convocatorias disponibles
              para presentar una postulación.
            </p>
          )}

          {latestApplication && (
            <div className="space-y-3 border-t border-border pt-4">

              <h3 className="text-sm font-semibold">
                Última postulación
              </h3>

              <div className="flex flex-wrap items-center gap-3">

                <div className="min-w-0 flex-1">

                  <p className="text-sm font-medium">
                    {latestApplicationCall?.title ??
                      'Postulación registrada'}
                  </p>

                  <p className="mt-1 text-xs text-muted">
                    Enviada el{' '}
                    {formatDate(
                      latestApplication.submittedAt
                    )}
                  </p>

                </div>

                <StatusChip
                  status={latestApplication.status}
                />

              </div>

              {pendingApplications.length > 0 && (
                <p className="text-xs text-muted">
                  Tenés {pendingApplications.length}{' '}
                  postulaciones en proceso de evaluación.
                </p>
              )}

            </div>
          )}

          <div className="flex justify-end">

            <Button
              variant="outline"
              onPress={() =>
                onNavigate('applications')
              }
            >
              Consultar convocatorias
              <ArrowRight size={16} />
            </Button>

          </div>

        </Card.Content>

      </Card>

    </section>
  )
}
