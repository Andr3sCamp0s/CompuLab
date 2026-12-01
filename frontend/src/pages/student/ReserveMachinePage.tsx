import { useToast } from '../../context/ToastContext'
import { useState } from 'react'

import { Button, Card } from '@heroui/react'

import {
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Monitor,
  Info,
  X,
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

import MachineGrid from '../../features/reservations/MachineGrid'
import ReservationQuota from '../../features/reservations/ReservationQuota'

import {
  getActiveReservations,
  getWeeklyReservedMinutes,
  hasLaboratoryCoverage,
  getLaboratoryMachinesAvailability,
} from '../../services/reservations/reservationSelectors'

import {
  reserveMachine,
} from '../../services/reservations/reservationService'

import type {
  ReserveMachineInput,
} from '../../services/reservations/reservationService'

import {
  getLocalDateKey,
  durationInMinutes,
  formatDate,
} from '../../utils/dates'

type ReserveMachinePageProps = {
  role: Role
  profile: Profile
  onNavigate: (id: string) => void
}

const inputClassName =
  'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground'

function formatHours(minutes: number): string {
  return new Intl.NumberFormat('es-CR', {
    maximumFractionDigits: 2,
  }).format(minutes / 60)
}

export default function ReserveMachinePage({
  role,
  profile,
  onNavigate,
}: ReserveMachinePageProps) {
  const { state, updateState } = useDemo()
  const notify = useToast()

  // Reservation form

  const [campusId, setCampusId] = useState(
    state.campuses[0]?.id ?? ''
  )

  const [laboratoryId, setLaboratoryId] = useState(
    state.laboratories.find(
      (laboratory) =>
        laboratory.campusId === state.campuses[0]?.id
    )?.id ?? ''
  )

  const [date, setDate] = useState(
    getLocalDateKey(state.now)
  )

  const [startTime, setStartTime] =
    useState('11:00')

  const [endTime, setEndTime] =
    useState('12:00')

  const [selectedMachineId, setSelectedMachineId] =
    useState('')

  const [reservationId, setReservationId] = useState(
    () => `RES-${crypto.randomUUID()}`
  )

  const [pendingReservationId, setPendingReservationId] =
    useState<string | null>(null)

  const [submitError, setSubmitError] =
    useState('')

  // Derive selected laboratory and machines

  const laboratories = state.laboratories.filter(
    (laboratory) =>
      laboratory.campusId === campusId
  )

  const selectedLaboratory = laboratories.find(
    (laboratory) =>
      laboratory.id === laboratoryId
  )

  // Build reservation interval

  const startAt = `${date}T${startTime}:00-06:00`

  const endAt = `${date}T${endTime}:00-06:00`

  const requestedMinutes = durationInMinutes(
    startAt,
    endAt
  )

  const validInterval =
    Number.isFinite(requestedMinutes) &&
    requestedMinutes > 0

  const isPast =
    new Date(startAt).getTime() <
    new Date(state.now).getTime()

  const exceedsDuration =
    validInterval &&
    requestedMinutes >
      RESERVATION_RULES.MAX_DURATION_MINUTES

  const validSchedule =
    validInterval &&
    !isPast &&
    !exceedsDuration

  // Weekly quota

  const referenceDate = Number.isFinite(
    new Date(startAt).getTime()
  )
    ? startAt
    : state.now

  const reservedMinutes = getWeeklyReservedMinutes(
    state,
    profile.id,
    referenceDate
  )

  const activeReservations = getActiveReservations(
    state,
    profile.id
  )

  const activeLimitReached =
    activeReservations.length >=
    RESERVATION_RULES.MAX_ACTIVE_RESERVATIONS

  // Laboratory coverage

  const hasCoverage =
    validSchedule &&
    Boolean(selectedLaboratory) &&
    hasLaboratoryCoverage(
      state,
      laboratoryId,
      startAt,
      endAt
    )

  // Machine availability

  const machines = selectedLaboratory
    ? getLaboratoryMachinesAvailability(
        state,
        laboratoryId,
        startAt,
        endAt
      )
    : []

  const selectedMachine = machines.find(
    (item) =>
      item.machine.id === selectedMachineId &&
      item.availability === 'LIBRE'
  )

  // Prepare reservation service input

  const input: ReserveMachineInput = {
    actorId: profile.id,
    actorRole: role,

    reservationId,
    laboratoryId,
    machineId: selectedMachineId,

    startAt,
    endAt,
  }

  // Preview business validation

  const preview =
    selectedMachine &&
    validSchedule &&
    selectedLaboratory
      ? reserveMachine(state, input)
      : null

  const completedReservation =
    pendingReservationId
      ? state.reservations.find(
          (reservation) =>
            reservation.id === pendingReservationId &&
            reservation.studentId === profile.id
        )
      : undefined

  const canSubmit =
    preview?.ok === true &&
    pendingReservationId === null

  function clearSelection() {
    setSelectedMachineId('')
    setSubmitError('')
  }

  function handleCampusChange(value: string) {
    setCampusId(value)

    const firstLaboratory =
      state.laboratories.find(
        (laboratory) =>
          laboratory.campusId === value
      )

    setLaboratoryId(
      firstLaboratory?.id ?? ''
    )

    clearSelection()
  }

  function handleLaboratoryChange(value: string) {
    setLaboratoryId(value)
    clearSelection()
  }

  function handleDateChange(value: string) {
    setDate(value)
    clearSelection()
  }

  function handleStartTimeChange(value: string) {
    setStartTime(value)
    clearSelection()
  }

  function handleEndTimeChange(value: string) {
    setEndTime(value)
    clearSelection()
  }

  function handleMachineSelect(machineId: string) {
    setSelectedMachineId(machineId)
    setSubmitError('')
  }

  function handleReserve() {
    if (!canSubmit) {
      return
    }

    const result = reserveMachine(state, input)

    if (!result.ok) {
      setSubmitError(result.error.message)
      return
    }

    notify("Reserva registrada correctamente.")
    setPendingReservationId(input.reservationId)

    updateState((previousState) => {
      const latestResult = reserveMachine(
        previousState,
        input
      )

      return latestResult.ok
        ? latestResult.state
        : previousState
    })
  }

  function resetReservationForm() {
    setSelectedMachineId('')
    setPendingReservationId(null)
    setSubmitError('')
    setReservationId(
      `RES-${crypto.randomUUID()}`
    )
  }

  // Simulated role access

  if (role !== 'student') {
    return (
      <section className="rounded-xl border border-border bg-surface p-6">

        <h1 className="font-semibold">
          Acceso restringido
        </h1>

        <p className="mt-2 text-sm text-muted">
          Solo los estudiantes pueden reservar máquinas.
        </p>

      </section>
    )
  }

  return (
    <section className="space-y-6">

      {/* Page header */}

      <PageHeader
        eyebrow={profile.label}
        title="Reservar máquina"
        description="Encontrá un equipo disponible para realizar tus actividades académicas."
        actions={
          <Button
            variant="outline"
            onPress={() =>
              onNavigate('my-reservations')
            }
          >
            <CalendarCheck size={17} />

            Mis reservas
          </Button>
        }
      />

      {/* Successful reservation */}

      {completedReservation && (
        <div
          role="status"
          className="space-y-4 rounded-xl border border-success/30 bg-success/10 p-5"
        >

          <div className="flex items-start gap-3">

            <CheckCircle2
              size={25}
              className="shrink-0 text-success"
              aria-hidden="true"
            />

            <div className="flex-1">

              <h2 className="font-semibold text-success">
                Reserva realizada correctamente
              </h2>

              <p className="mt-1 text-sm text-foreground">
                Tu reserva fue registrada en el sistema.
                Podés consultarla desde Mis reservas.
              </p>

            </div>

            <button
              type="button"
              aria-label="Cerrar confirmación"
              onClick={resetReservationForm}
            >
              <X
                size={18}
                className="text-muted"
              />
            </button>

          </div>

          <div className="flex justify-end">

            <Button
              variant="primary"
              onPress={() =>
                onNavigate('my-reservations')
              }
            >
              Ver mis reservas

              <ArrowRight size={16} />
            </Button>

          </div>

        </div>
      )}

      {pendingReservationId &&
        !completedReservation && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4"
          >
            <p className="text-sm text-warning">
              La reserva todavía no se refleja en el estado.
              Revisá la disponibilidad antes de volver a intentar.
            </p>

            <Button
              variant="outline"
              size="sm"
              onPress={resetReservationForm}
            >
              Revisar reserva
            </Button>
          </div>
        )}

      {/* Reservation indicators */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

        <ReservationQuota
          reservedMinutes={reservedMinutes}
          requestedMinutes={
            validSchedule &&
            !completedReservation &&
            !activeLimitReached
              ? requestedMinutes
              : 0
          }
          referenceDate={referenceDate}
        />

        <StatCard
          label="Reservas activas"
          value={`${activeReservations.length} / ${RESERVATION_RULES.MAX_ACTIVE_RESERVATIONS}`}
          description={
            activeLimitReached
              ? 'Ya tenés una reserva activa'
              : 'Podés realizar una nueva reserva'
          }
          icon={CalendarCheck}
          tone={
            activeLimitReached
              ? 'warning'
              : 'success'
          }
        />

      </div>

      {activeLimitReached &&
        !completedReservation && (
          <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4 text-sm">

            <Info
              size={19}
              className="mt-0.5 shrink-0 text-warning"
              aria-hidden="true"
            />

            <p>
              Ya tenés una reserva activa.
              Podés consultar otros horarios, pero no
              realizar una nueva reserva hasta finalizar
              la actual.
            </p>

          </div>
        )}

      {/* Laboratory and schedule selection */}

      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-5 p-5">

          <div>

            <h2 className="font-semibold">
              1. Seleccioná el horario
            </h2>

            <p className="mt-1 text-sm text-muted">
              Indicá dónde y cuándo necesitás utilizar un equipo.
            </p>

          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

            {/* Campus */}

            <label className="block space-y-2">

              <span className="text-sm font-medium">
                Campus
              </span>

              <select
                value={campusId}
                onChange={(event) =>
                  handleCampusChange(
                    event.target.value
                  )
                }
                className={inputClassName}
              >

                {state.campuses.map((campus) => (
                  <option
                    key={campus.id}
                    value={campus.id}
                  >
                    {campus.name}
                  </option>
                ))}

              </select>

            </label>

            {/* Laboratory */}

            <label className="block space-y-2">

              <span className="text-sm font-medium">
                Laboratorio
              </span>

              <select
                value={laboratoryId}
                onChange={(event) =>
                  handleLaboratoryChange(
                    event.target.value
                  )
                }
                className={inputClassName}
              >

                {laboratories.length === 0 && (
                  <option value="">
                    No hay laboratorios
                  </option>
                )}

                {laboratories.map((laboratory) => (
                  <option
                    key={laboratory.id}
                    value={laboratory.id}
                  >
                    {laboratory.name}
                  </option>
                ))}

              </select>

            </label>

          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

            {/* Date */}

            <label className="block space-y-2">

              <span className="text-sm font-medium">
                Fecha
              </span>

              <input
                type="date"
                min={getLocalDateKey(state.now)}
                value={date}
                onChange={(event) =>
                  handleDateChange(
                    event.target.value
                  )
                }
                className={inputClassName}
              />

            </label>

            {/* Start time */}

            <label className="block space-y-2">

              <span className="text-sm font-medium">
                Hora de inicio
              </span>

              <input
                type="time"
                value={startTime}
                onChange={(event) =>
                  handleStartTimeChange(
                    event.target.value
                  )
                }
                className={inputClassName}
              />

            </label>

            {/* End time */}

            <label className="block space-y-2">

              <span className="text-sm font-medium">
                Hora de finalización
              </span>

              <input
                type="time"
                value={endTime}
                onChange={(event) =>
                  handleEndTimeChange(
                    event.target.value
                  )
                }
                className={inputClassName}
              />

            </label>

          </div>

          {validInterval && (
            <div className="flex items-center gap-2 text-sm text-muted">

              <CalendarClock
                size={17}
                aria-hidden="true"
              />

              Duración seleccionada:{' '}
              {formatHours(requestedMinutes)} h

            </div>
          )}

          {/* Schedule validation */}

          {!validInterval ? (
            <p
              role="alert"
              className="rounded-lg bg-danger/10 p-3 text-sm text-danger"
            >
              La hora de finalización debe ser posterior
              a la hora de inicio.
            </p>
          ) : isPast ? (
            <p
              role="alert"
              className="rounded-lg bg-danger/10 p-3 text-sm text-danger"
            >
              No se pueden realizar reservas en el pasado.
            </p>
          ) : exceedsDuration ? (
            <p
              role="alert"
              className="rounded-lg bg-danger/10 p-3 text-sm text-danger"
            >
              Una reserva no puede superar las 2 horas.
            </p>
          ) : (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-lg p-3 text-sm ${
                hasCoverage
                  ? 'bg-success/10 text-success'
                  : 'bg-warning/10 text-warning'
              }`}
            >

              {hasCoverage ? (
                <CheckCircle2
                  size={19}
                  className="shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  size={19}
                  className="shrink-0"
                  aria-hidden="true"
                />
              )}

              <span>
                {hasCoverage
                  ? 'Existe cobertura de asistentes durante todo el horario seleccionado.'
                  : 'El laboratorio no cuenta con cobertura durante todo el horario seleccionado.'}
              </span>

            </div>
          )}

        </Card.Content>

      </Card>

      {/* Machine selection */}

      <MachineGrid
        machines={
          validSchedule
            ? machines
            : machines.map((item) => ({
                ...item,
                availability:
                  item.availability === 'FUERA_DE_SERVICIO'
                    ? 'FUERA_DE_SERVICIO'
                    : 'HORARIO_INVALIDO',
              }))
        }
        selectedMachineId={selectedMachineId}
        onSelect={handleMachineSelect}
      />

      {/* Reservation summary */}

      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-5 p-5">

          <div>

            <h2 className="font-semibold">
              3. Resumen de reserva
            </h2>

            <p className="mt-1 text-sm text-muted">
              Revisá los datos antes de confirmar.
            </p>

          </div>

          {selectedMachine && validSchedule ? (
            <>

              <div className="flex items-center gap-4 rounded-xl border border-border bg-background p-4">

                <div className="flex size-12 items-center justify-center rounded-xl bg-accent/10 text-accent">

                  <Monitor
                    size={26}
                    aria-hidden="true"
                  />

                </div>

                <div>

                  <p className="font-semibold">
                    {selectedMachine.machine.identifier}
                  </p>

                  <p className="mt-1 text-sm text-muted">
                    {selectedLaboratory?.name}
                  </p>

                </div>

              </div>

              <div className="space-y-3 text-sm">

                <div className="flex justify-between gap-3">

                  <span className="text-muted">
                    Estudiante
                  </span>

                  <span className="font-medium">
                    {profile.name}
                  </span>

                </div>

                <div className="flex justify-between gap-3">

                  <span className="text-muted">
                    Fecha
                  </span>

                  <span className="font-medium">
                    {formatDate(startAt)}
                  </span>

                </div>

                <div className="flex justify-between gap-3">

                  <span className="text-muted">
                    Horario
                  </span>

                  <span className="font-medium">
                    {startTime} – {endTime}
                  </span>

                </div>

                <div className="flex justify-between gap-3">

                  <span className="text-muted">
                    Duración
                  </span>

                  <span className="font-medium">
                    {formatHours(requestedMinutes)} h
                  </span>

                </div>

                <div className="flex justify-between gap-3">

                  <span className="text-muted">
                    Cuota proyectada
                  </span>

                  <span className="font-medium">
                    {formatHours(
                      reservedMinutes + requestedMinutes
                    )}
                    {' / '}
                    {formatHours(
                      RESERVATION_RULES.MAX_WEEKLY_MINUTES
                    )} h
                  </span>

                </div>

              </div>

              {preview && !preview.ok && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg bg-danger/10 p-3 text-sm text-danger"
                >

                  <AlertTriangle
                    size={18}
                    className="shrink-0"
                    aria-hidden="true"
                  />

                  {preview.error.message}

                </div>
              )}

              {preview?.ok && (
                <div className="flex items-center gap-2 rounded-lg bg-success/10 p-3 text-sm text-success">

                  <CheckCircle2
                    size={18}
                    aria-hidden="true"
                  />

                  La reserva cumple las reglas de negocio.

                </div>
              )}

            </>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-8 text-center">

              <Monitor
                size={30}
                className="text-muted"
                aria-hidden="true"
              />

              <p className="text-sm text-muted">
                Seleccioná una máquina disponible para
                consultar el resumen.
              </p>

            </div>
          )}

          {submitError && (
            <p
              role="alert"
              className="rounded-lg bg-danger/10 p-3 text-sm text-danger"
            >
              {submitError}
            </p>
          )}

          <div className="flex items-start gap-2 rounded-lg bg-background p-3 text-xs leading-relaxed text-muted">

            <Info
              size={17}
              className="shrink-0"
              aria-hidden="true"
            />

            Recordá que la reserva se libera si no
            registrás tu llegada durante los primeros
            15 minutos del horario reservado.

          </div>

          <Button
            variant="primary"
            isDisabled={!canSubmit}
            onPress={handleReserve}
            className="w-full"
          >

            <CalendarCheck size={18} />

            Confirmar reserva

          </Button>

        </Card.Content>

      </Card>

    </section>
  )
}
