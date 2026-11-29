import { useState } from 'react'
import { Button, Card } from '@heroui/react'

import {
  CalendarDays,
  CalendarClock,
  Clock3,
  ArrowLeftRight,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Users,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

import type {
  Role,
  Profile,
} from '../../domain/roles'

import type {
  ShiftOffer,
} from '../../domain/schedules'

import type {
  DemoState,
} from '../../domain/state'

import { useDemo } from '../../context/useDemo'

import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import StatusChip from '../../components/common/StatusChip'

import {
  getAssistantByUserId,
  getAssistantShifts,
} from '../../services/attendance/attendanceSelectors'

import {
  getAssignedMinutes,
  getAccessibleLaboratories,
  isWithinAvailability,
} from '../../services/schedules/scheduleSelectors'

import {
  createShiftOffer,
  takeShiftOffer,
  withdrawShiftOffer,
  approveShiftOffer,
  rejectShiftOffer,
  processExpiredOffers,
  getOfferDeadline,
  isPendingOffer,
} from '../../services/schedules/shiftOfferService'

import type {
  OfferResult,
} from '../../services/schedules/shiftOfferService'

import {
  addDays,
  formatDate,
  formatDateTime,
  formatTime,
  formatWeekLabel,
  durationInMinutes,
  getWeekRange,
  intervalsOverlap,
} from '../../utils/dates'

import {
  formatWorkedHours,
} from '../../services/payments/paymentSelectors'

type WorkspaceMode =
  | 'my-shifts'
  | 'offers'
  | 'requests'

type WorkspaceProps = {
  role: Role
  profile: Profile
  mode: WorkspaceMode
  onNavigate: (id: string) => void
}

type OfferOperation =
  | 'create'
  | 'take'
  | 'withdraw'
  | 'approve'
  | 'reject'

type PendingAction = {
  operation: OfferOperation
  id: string
}

const pageConfig = {
  'my-shifts': {
    title: 'Mis turnos',
    description:
      'Consultá tu horario semanal y ofrecé los turnos que necesitás cambiar.',
  },

  offers: {
    title: 'Ofertas de turno',
    description:
      'Consultá oportunidades de cubrir turnos y revisá tus solicitudes.',
  },

  requests: {
    title: 'Solicitudes de cambio',
    description:
      'Revisá y resolvé las solicitudes de reasignación de turnos.',
  },
}

const actionLabels: Record<
  OfferOperation,
  string
> = {
  create: 'Publicar oferta',
  take: 'Tomar oferta',
  withdraw: 'Retirar oferta',
  approve: 'Aprobar cambio',
  reject: 'Rechazar cambio',
}

const selectClassName =
  'rounded-lg border border-border bg-surface px-3 py-2.5 text-sm'

export default function ShiftOfferWorkspace({
  role,
  profile,
  mode,
  onNavigate,
}: WorkspaceProps) {
  const {
    state: storedState,
    updateState,
  } = useDemo()

  // Also derive expirations when opening the page.

  const state = processExpiredOffers(
    storedState
  )

  const [selectedUserId, setSelectedUserId] =
    useState(profile.id)

  const [weekOffset, setWeekOffset] =
    useState(0)

  const [laboratoryFilter, setLaboratoryFilter] =
    useState('all')

  const [showHistory, setShowHistory] =
    useState(false)

  const [pendingAction, setPendingAction] =
    useState<PendingAction | null>(null)

  const [acceptedOutside, setAcceptedOutside] =
    useState(false)

  const [error, setError] = useState('')

  const [feedback, setFeedback] =
    useState<{
      offerId: string
      expectedStatus: ShiftOffer['status']
      message: string
    } | null>(null)

  const isCoordinatorMode =
    mode === 'requests'

  const isAuthorized = isCoordinatorMode
    ? role === 'lab-coordinator' ||
      role === 'support-coordinator'
    : role === 'assistant'

  const actorId = isCoordinatorMode
    ? profile.id
    : selectedUserId

  const assistant = getAssistantByUserId(
    state,
    selectedUserId
  )

  const now = new Date(state.now).getTime()

  const referenceDate = addDays(
    state.now,
    weekOffset * 7
  )

  const week = getWeekRange(
    referenceDate
  )

  const assistantShifts = assistant
    ? getAssistantShifts(
        state,
        assistant.id
      )
    : []

  const weeklyShifts = assistantShifts.filter(
    (shift) =>
      intervalsOverlap(
        shift.startAt,
        shift.endAt,
        new Date(week.start).toISOString(),
        new Date(week.end).toISOString()
      )
  )

  const assignedMinutes = assistant
    ? getAssignedMinutes(
        state,
        assistant.id,
        referenceDate
      )
    : 0

  const accessibleLaboratories =
    isCoordinatorMode
      ? getAccessibleLaboratories(
          state,
          role,
          profile.id
        )
      : state.laboratories.filter(
          (laboratory) =>
            assistant?.laboratoryIds.includes(
              laboratory.id
            )
        )

  const accessibleIds = new Set(
    accessibleLaboratories.map(
      (laboratory) => laboratory.id
    )
  )

  const ownOffers = state.shiftOffers.filter(
    (offer) =>
      offer.offeredByAssistantId === assistant?.id ||
      offer.takenByAssistantId === assistant?.id
  )

  const availableOffers = state.shiftOffers.filter(
    (offer) => {
      const shift = state.shifts.find(
        (item) => item.id === offer.shiftId
      )

      return (
        offer.status === 'ABIERTA' &&
        offer.offeredByAssistantId !== assistant?.id &&
        assistant?.status === 'ACTIVO' &&
        Boolean(
          shift &&
          accessibleIds.has(shift.laboratoryId)
        )
      )
    }
  )

  const coordinatorOffers =
    state.shiftOffers.filter(
      (offer) => {
        const shift = state.shifts.find(
          (item) => item.id === offer.shiftId
        )

        return Boolean(
          shift &&
          accessibleIds.has(
            shift.laboratoryId
          ) &&
          (
            laboratoryFilter === 'all' ||
            shift.laboratoryId === laboratoryFilter
          )
        )
      }
    )

  const pendingRequests =
    coordinatorOffers.filter(
      (offer) => offer.status === 'TOMADA'
    )

  const visibleOffers = (
    isCoordinatorMode
      ? coordinatorOffers.filter(
          (offer) =>
            showHistory
              ? !isPendingOffer(offer)
              : offer.status === 'TOMADA'
        )
      : showHistory
        ? ownOffers
        : availableOffers
  ).filter((offer) => {
    const shift = state.shifts.find(
      (item) => item.id === offer.shiftId
    )

    return (
      laboratoryFilter === 'all' ||
      shift?.laboratoryId === laboratoryFilter
    )
  })

  const pendingOffer = state.shiftOffers.find(
    (offer) => offer.id === pendingAction?.id
  )

  const pendingShift = state.shifts.find(
    (shift) =>
      shift.id === (
        pendingAction?.operation === 'create'
          ? pendingAction.id
          : pendingOffer?.shiftId
      )
  )

  const requiresAcceptance = Boolean(
    pendingAction?.operation === 'take' &&
    assistant &&
    pendingShift &&
    !isWithinAvailability(
      assistant,
      pendingShift.startAt,
      pendingShift.endAt
    )
  )

  const feedbackConfirmed =
    feedback &&
    storedState.shiftOffers.some(
      (offer) =>
        offer.id === feedback.offerId &&
        offer.status === feedback.expectedStatus
    )

  function openAction(
    operation: OfferOperation,
    id: string
  ) {
    setPendingAction({
      operation,
      id,
    })

    setAcceptedOutside(false)
    setError('')
    setFeedback(null)
  }

  function handleIdentityChange(
    userId: string
  ) {
    setSelectedUserId(userId)

    setWeekOffset(0)
    setLaboratoryFilter('all')

    setPendingAction(null)
    setAcceptedOutside(false)

    setError('')
    setFeedback(null)
  }

  function handleConfirm() {
    if (!pendingAction) {
      return
    }

    if (
      requiresAcceptance &&
      !acceptedOutside
    ) {
      return
    }

    const action = pendingAction

    const actor = {
      actorId,
      actorRole: role,
    }

    const offerId =
      action.operation === 'create'
        ? `OFFER-${crypto.randomUUID()}`
        : action.id

    function execute(
      currentState: DemoState
    ): OfferResult {
      switch (action.operation) {
        case 'create':
          return createShiftOffer(
            currentState,
            {
              ...actor,
              offerId,
              shiftId: action.id,
            }
          )

        case 'take':
          return takeShiftOffer(
            currentState,
            {
              ...actor,
              offerId,
              acceptedOutsideAvailability:
                acceptedOutside,
            }
          )

        case 'withdraw':
          return withdrawShiftOffer(
            currentState,
            {
              ...actor,
              offerId,
            }
          )

        case 'approve':
          return approveShiftOffer(
            currentState,
            {
              ...actor,
              offerId,
            }
          )

        case 'reject':
          return rejectShiftOffer(
            currentState,
            {
              ...actor,
              offerId,
            }
          )
      }
    }

    setError('')

    const result = execute(
      storedState
    )

    if (!result.ok) {
      setError(result.error.message)
      return
    }

    updateState((previousState) => {
      const latest = execute(
        previousState
      )

      return latest.ok
        ? latest.state
        : previousState
    })

    setFeedback({
      offerId: result.offer.id,
      expectedStatus: result.offer.status,
      message:
        `${actionLabels[action.operation]}: operación realizada correctamente.`,
    })

    setPendingAction(null)
  }

  function renderOffer(
    offer: ShiftOffer
  ) {
    const shift = state.shifts.find(
      (item) => item.id === offer.shiftId
    )

    if (!shift) {
      return null
    }

    const laboratory = state.laboratories.find(
      (item) => item.id === shift.laboratoryId
    )

    const owner = state.assistants.find(
      (item) =>
        item.id === offer.offeredByAssistantId
    )

    const candidate = state.assistants.find(
      (item) =>
        item.id === offer.takenByAssistantId
    )

    const canWithdraw =
      !isCoordinatorMode &&
      offer.status === 'ABIERTA' &&
      offer.offeredByAssistantId === assistant?.id

    const canTake =
      !isCoordinatorMode &&
      offer.status === 'ABIERTA' &&
      assistant?.status === 'ACTIVO' &&
      offer.offeredByAssistantId !== assistant.id &&
      accessibleIds.has(shift.laboratoryId)

    const canDecide =
      isCoordinatorMode &&
      offer.status === 'TOMADA'

    return (
      <div
        key={offer.id}
        className="space-y-4 rounded-xl border border-border p-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">

          <div className="flex items-start gap-3">

            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
              <ArrowLeftRight size={22} />
            </div>

            <div>
              <h3 className="font-semibold">
                {laboratory?.name ??
                  'Laboratorio'}
              </h3>

              <p className="mt-1 text-sm text-muted">
                {formatDate(shift.startAt)}
                {' · '}
                {formatTime(shift.startAt)}
                {' – '}
                {formatTime(shift.endAt)}
              </p>
            </div>

          </div>

          <StatusChip status={offer.status} />

        </div>

        <div className="grid grid-cols-1 gap-3 rounded-lg bg-background p-3 sm:grid-cols-2">

          <div>
            <p className="text-xs text-muted">
              Asistente original
            </p>

            <p className="mt-1 text-sm font-medium">
              {owner?.name ?? '—'}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted">
              Asistente interesado
            </p>

            <p className="mt-1 text-sm font-medium">
              {candidate?.name ?? 'Sin interesado'}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted">
              Duración
            </p>

            <p className="mt-1 text-sm font-medium">
              {formatWorkedHours(
                durationInMinutes(
                  shift.startAt,
                  shift.endAt
                )
              )}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted">
              Publicada
            </p>

            <p className="mt-1 text-sm font-medium">
              {formatDateTime(offer.createdAt)}
            </p>
          </div>

        </div>

        {offer.status === 'ABIERTA' && (
          <p className="flex items-center gap-2 text-xs text-muted">
            <Clock3 size={15} />

            Vence el{' '}

            {formatDateTime(
              new Date(
                getOfferDeadline(shift)
              ).toISOString()
            )}
          </p>
        )}

        {offer.status === 'TOMADA' && (
          <div className="rounded-lg bg-warning/10 p-3 text-xs text-warning">
            El asistente original continúa siendo
            responsable del turno hasta que se apruebe
            el cambio.
          </div>
        )}

        {offer.acceptedOutsideAvailability && (
          <p className="rounded-lg bg-accent/10 p-3 text-xs text-accent">
            El interesado aceptó explícitamente el
            horario fuera de su disponibilidad.
          </p>
        )}

        {offer.status === 'TOMADA' &&
          candidate &&
          !isWithinAvailability(
            candidate,
            shift.startAt,
            shift.endAt
          ) &&
          !offer.acceptedOutsideAvailability && (
            <p className="rounded-lg bg-danger/10 p-3 text-xs text-danger">
              El horario está fuera de la disponibilidad
              del interesado y no consta su aceptación.
            </p>
          )}

        {offer.decidedAt && (
          <p className="text-xs text-muted">
            Resuelta el{' '}
            {formatDateTime(offer.decidedAt)}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2">

          {canWithdraw && (
            <Button
              variant="outline"
              onPress={() =>
                openAction(
                  'withdraw',
                  offer.id
                )
              }
            >
              Retirar oferta
            </Button>
          )}

          {canTake && (
            <Button
              variant="primary"
              onPress={() =>
                openAction(
                  'take',
                  offer.id
                )
              }
            >
              Tomar oferta
            </Button>
          )}

          {canDecide && (
            <>

              <Button
                variant="outline"
                onPress={() =>
                  openAction(
                    'reject',
                    offer.id
                  )
                }
              >
                Rechazar
              </Button>

              <Button
                variant="primary"
                onPress={() =>
                  openAction(
                    'approve',
                    offer.id
                  )
                }
              >
                Aprobar cambio
              </Button>

            </>
          )}

        </div>

      </div>
    )
  }

  if (!isAuthorized) {
    return (
      <section className="rounded-xl border border-border bg-surface p-6">

        <h1 className="font-semibold">
          Acceso restringido
        </h1>

        <p className="mt-2 text-sm text-muted">
          No tenés permisos para acceder a esta sección.
        </p>

      </section>
    )
  }

  return (
    <section className="space-y-6">

      <PageHeader
        eyebrow={profile.label}
        title={pageConfig[mode].title}
        description={pageConfig[mode].description}
        actions={
          !isCoordinatorMode ? (
            <Button
              variant="outline"
              onPress={() =>
                onNavigate(
                  mode === 'my-shifts'
                    ? 'shift-offers'
                    : 'my-shifts'
                )
              }
            >
              <ArrowLeftRight size={17} />

              {mode === 'my-shifts'
                ? 'Ver ofertas'
                : 'Mis turnos'}
            </Button>
          ) : undefined
        }
      />

      {/* Demonstration identity */}

      {!isCoordinatorMode && (
        <Card className="border border-border bg-surface shadow-none">

          <Card.Content className="gap-3 p-5">

            <div className="flex items-center gap-2">

              <Users
                size={20}
                className="text-accent"
              />

              <h2 className="font-semibold">
                Perfil de demostración
              </h2>

            </div>

            <p className="text-xs text-muted">
              Seleccioná el asistente que deseás simular
              en esta pantalla.
            </p>

            <select
              aria-label="Asistente de demostración"
              value={selectedUserId}
              onChange={(event) =>
                handleIdentityChange(
                  event.target.value
                )
              }
              className={selectClassName}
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

          </Card.Content>

        </Card>
      )}

      {/* Feedback */}

      {feedback && (
        <div
          role="status"
          className={`flex items-start gap-3 rounded-xl p-4 text-sm ${
            feedbackConfirmed
              ? 'bg-success/10 text-success'
              : 'bg-warning/10 text-warning'
          }`}
        >

          {feedbackConfirmed ? (
            <CheckCircle2
              size={20}
              className="shrink-0"
            />
          ) : (
            <AlertTriangle
              size={20}
              className="shrink-0"
            />
          )}

          <p>
            {feedbackConfirmed
              ? feedback.message
              : 'La operación no se refleja en el estado actual.'}
          </p>

        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-danger/10 p-4 text-sm text-danger"
        >
          {error}
        </p>
      )}

      {/* Summary cards */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        {isCoordinatorMode ? (
          <>

            <StatCard
              label="Solicitudes pendientes"
              value={pendingRequests.length}
              icon={CalendarClock}
              tone="warning"
            />

            <StatCard
              label="Cambios aprobados"
              value={
                coordinatorOffers.filter(
                  (offer) =>
                    offer.status === 'APROBADA'
                ).length
              }
              icon={CheckCircle2}
              tone="success"
            />

            <StatCard
              label="Cambios rechazados"
              value={
                coordinatorOffers.filter(
                  (offer) =>
                    offer.status === 'RECHAZADA'
                ).length
              }
              icon={ArrowLeftRight}
            />

          </>
        ) : (
          <>

            <StatCard
              label="Horas asignadas"
              value={`${formatWorkedHours(assignedMinutes)} / ${assistant?.weeklyHourLimit ?? 0} h`}
              description={formatWeekLabel(referenceDate)}
              icon={Clock3}
            />

            <StatCard
              label="Ofertas disponibles"
              value={availableOffers.length}
              icon={ArrowLeftRight}
            />

            <StatCard
              label="Mis solicitudes pendientes"
              value={
                ownOffers.filter(
                  isPendingOffer
                ).length
              }
              icon={CalendarClock}
              tone="warning"
            />

          </>
        )}

      </div>

      {/* My shifts */}

      {mode === 'my-shifts' && (
        <Card className="border border-border bg-surface shadow-none">

          <Card.Content className="gap-5 p-5">

            <div className="flex flex-wrap items-center justify-between gap-3">

              <div>
                <h2 className="text-lg font-semibold">
                  Horario semanal
                </h2>

                <p className="mt-1 text-sm text-muted">
                  {formatWeekLabel(referenceDate)}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">

                <Button
                  size="sm"
                  variant="outline"
                  aria-label="Semana anterior"
                  onPress={() =>
                    setWeekOffset(
                      (value) => value - 1
                    )
                  }
                >
                  <ChevronLeft size={17} />
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onPress={() =>
                    setWeekOffset(0)
                  }
                >
                  Semana actual
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  aria-label="Semana siguiente"
                  onPress={() =>
                    setWeekOffset(
                      (value) => value + 1
                    )
                  }
                >
                  <ChevronRight size={17} />
                </Button>

              </div>

            </div>

            {weeklyShifts.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted">
                No hay turnos asignados durante esta semana.
              </p>
            ) : (
              <div className="space-y-3">

                {weeklyShifts.map((shift) => {
                  const laboratory =
                    state.laboratories.find(
                      (item) =>
                        item.id === shift.laboratoryId
                    )

                  const activeOffer =
                    state.shiftOffers.find(
                      (offer) =>
                        offer.shiftId === shift.id &&
                        isPendingOffer(offer)
                    )

                  const canOffer =
                    assistant?.status === 'ACTIVO' &&
                    shift.status === 'ASIGNADO' &&
                    now < getOfferDeadline(shift) &&
                    !activeOffer

                  return (
                    <div
                      key={shift.id}
                      className="space-y-3 rounded-xl border border-border p-4"
                    >

                      <div className="flex flex-wrap items-start gap-3">

                        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                          <CalendarDays size={22} />
                        </div>

                        <div className="min-w-0 flex-1">

                          <h3 className="font-semibold">
                            {formatDate(shift.startAt)}
                          </h3>

                          <p className="mt-1 text-sm text-muted">
                            {formatTime(shift.startAt)}
                            {' – '}
                            {formatTime(shift.endAt)}
                          </p>

                          <p className="mt-2 flex items-center gap-1 text-xs text-muted">
                            <Building2 size={14} />
                            {laboratory?.name}
                          </p>

                        </div>

                        <StatusChip
                          status={shift.status}
                        />

                      </div>

                      {shift.acceptedOutsideAvailability && (
                        <p className="text-xs text-warning">
                          Turno aceptado fuera de disponibilidad.
                        </p>
                      )}

                      {activeOffer ? (
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">

                          <div className="flex items-center gap-2">

                            <span className="text-xs text-muted">
                              Estado de oferta:
                            </span>

                            <StatusChip
                              status={activeOffer.status}
                            />

                          </div>

                          {activeOffer.status === 'ABIERTA' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onPress={() =>
                                openAction(
                                  'withdraw',
                                  activeOffer.id
                                )
                              }
                            >
                              Retirar oferta
                            </Button>
                          )}

                        </div>
                      ) : canOffer ? (
                        <div className="flex justify-end">

                          <Button
                            size="sm"
                            variant="outline"
                            onPress={() =>
                              openAction(
                                'create',
                                shift.id
                              )
                            }
                          >
                            <ArrowLeftRight size={16} />
                            Ofrecer turno
                          </Button>

                        </div>
                      ) : (
                        shift.status === 'ASIGNADO' && (
                          <p className="text-xs text-muted">
                            Este turno no admite nuevas ofertas.
                          </p>
                        )
                      )}

                    </div>
                  )
                })}

              </div>
            )}

          </Card.Content>

        </Card>
      )}

      {/* Offers and coordinator requests */}

      {mode !== 'my-shifts' && (
        <Card className="border border-border bg-surface shadow-none">

          <Card.Content className="gap-5 p-5">

            <div className="flex flex-wrap items-start justify-between gap-3">

              <div>

                <h2 className="text-lg font-semibold">
                  {isCoordinatorMode
                    ? showHistory
                      ? 'Historial de solicitudes'
                      : 'Solicitudes pendientes'
                    : showHistory
                      ? 'Mis ofertas y solicitudes'
                      : 'Ofertas disponibles'}
                </h2>

                <p className="mt-1 text-sm text-muted">
                  {visibleOffers.length} registros
                </p>

              </div>

              <select
                aria-label="Filtrar por laboratorio"
                value={laboratoryFilter}
                onChange={(event) => {
                  setLaboratoryFilter(
                    event.target.value
                  )
                  setPendingAction(null)
                }}
                className={selectClassName}
              >

                <option value="all">
                  Todos los laboratorios accesibles
                </option>

                {accessibleLaboratories.map(
                  (laboratory) => (
                    <option
                      key={laboratory.id}
                      value={laboratory.id}
                    >
                      {laboratory.name}
                    </option>
                  )
                )}

              </select>

            </div>

            <div className="flex flex-wrap gap-2 border-b border-border pb-4">

              <Button
                size="sm"
                variant={
                  !showHistory
                    ? 'primary'
                    : 'outline'
                }
                onPress={() => {
                  setShowHistory(false)
                  setPendingAction(null)
                }}
              >
                {isCoordinatorMode
                  ? 'Pendientes'
                  : 'Disponibles'}
              </Button>

              <Button
                size="sm"
                variant={
                  showHistory
                    ? 'primary'
                    : 'outline'
                }
                onPress={() => {
                  setShowHistory(true)
                  setPendingAction(null)
                }}
              >
                {isCoordinatorMode
                  ? 'Historial'
                  : 'Mis solicitudes'}
              </Button>

              <Button
                size="sm"
                variant="outline"
                onPress={() =>
                  updateState(processExpiredOffers)
                }
              >
                Actualizar
              </Button>

            </div>

            {visibleOffers.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-10 text-center">

                <ArrowLeftRight
                  size={32}
                  className="text-muted"
                />

                <p className="text-sm text-muted">
                  No hay ofertas o solicitudes para mostrar.
                </p>

              </div>
            ) : (
              <div className="space-y-3">
                {visibleOffers.map(renderOffer)}
              </div>
            )}

          </Card.Content>

        </Card>
      )}

      {/* Action confirmation */}

      {pendingAction && (
        <Card className="border border-warning/30 bg-surface shadow-none">

          <Card.Content className="gap-4 p-5">

            <div className="flex items-start gap-3">

              <AlertTriangle
                size={23}
                className="shrink-0 text-warning"
              />

              <div>

                <h2 className="font-semibold">
                  {actionLabels[pendingAction.operation]}
                </h2>

                <p className="mt-2 text-sm text-muted">

                  {pendingAction.operation === 'create'
                    ? 'El turno se publicará como una oferta disponible para otros asistentes.'
                    : pendingAction.operation === 'take'
                      ? 'La solicitud quedará pendiente de aprobación. El turno todavía no será reasignado.'
                      : pendingAction.operation === 'withdraw'
                        ? 'La oferta dejará de estar disponible para otros asistentes.'
                        : pendingAction.operation === 'approve'
                          ? 'Se validarán nuevamente las restricciones y se reasignará el turno al interesado.'
                          : 'El cambio será rechazado y el turno conservará su asistente original.'}

                </p>

              </div>

            </div>

            {pendingShift && (
              <div className="rounded-lg bg-background p-3 text-sm">

                {formatDate(pendingShift.startAt)}

                {' · '}

                {formatTime(pendingShift.startAt)}

                {' – '}

                {formatTime(pendingShift.endAt)}

              </div>
            )}

            {requiresAcceptance && (
              <label className="flex items-start gap-3 rounded-xl bg-warning/10 p-4 text-sm">

                <input
                  type="checkbox"
                  checked={acceptedOutside}
                  onChange={(event) =>
                    setAcceptedOutside(
                      event.target.checked
                    )
                  }
                  className="mt-1 size-4 accent-accent"
                />

                <span>
                  Acepto cubrir este turno aunque se
                  encuentre fuera de mi disponibilidad
                  declarada.
                </span>

              </label>
            )}

            {error && (
              <p
                role="alert"
                className="text-sm text-danger"
              >
                {error}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2">

              <Button
                variant="outline"
                onPress={() => {
                  setPendingAction(null)
                  setError('')
                }}
              >
                Cancelar
              </Button>

              <Button
                variant="primary"
                isDisabled={
                  requiresAcceptance &&
                  !acceptedOutside
                }
                onPress={handleConfirm}
              >
                Confirmar
              </Button>

            </div>

          </Card.Content>

        </Card>
      )}

    </section>
  )
}
