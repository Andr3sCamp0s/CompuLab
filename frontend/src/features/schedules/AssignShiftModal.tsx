import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import { Button } from '@heroui/react'

import {
  X,
  AlertTriangle,
  CheckCircle2,
  Clock3,
} from 'lucide-react'

import type { Role, Profile } from '../../domain/roles'
import type { Shift } from '../../domain/schedules'

import { useDemo } from '../../context/useDemo'

import StatusChip from '../../components/common/StatusChip'

import {
  assignShift,
} from '../../services/schedules/assignmentService'

import type {
  AssignShiftInput,
} from '../../services/schedules/assignmentService'

import {
  getAccessibleLaboratories,
  getAssignedMinutes,
  isWithinAvailability,
} from '../../services/schedules/scheduleSelectors'

import {
  getLocalDateKey,
  formatTime,
  durationInMinutes,
} from '../../utils/dates'

type AssignShiftModalProps = {
  role: Role
  profile: Profile
  referenceDate: string
  initialLaboratoryId?: string
  shift?: Shift
  onClose: () => void
  onAssigned: (shift: Shift) => void
}

const inputClassName =
  'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground disabled:opacity-60'

export default function AssignShiftModal({
  role,
  profile,
  referenceDate,
  initialLaboratoryId,
  shift,
  onClose,
  onAssigned,
}: AssignShiftModalProps) {
  const { state, updateState } = useDemo()

  const dialogRef = useRef<HTMLDialogElement>(null)

  const laboratories = getAccessibleLaboratories(
    state,
    role,
    profile.id
  )

  const [shiftId] = useState(
    () => shift?.id ?? `SHIFT-${crypto.randomUUID()}`
  )

  const [laboratoryId, setLaboratoryId] = useState(
    shift?.laboratoryId ??
      initialLaboratoryId ??
      laboratories[0]?.id ??
      ''
  )

  const [assistantId, setAssistantId] = useState(
    shift?.assistantId ?? ''
  )

  const [date, setDate] = useState(
    getLocalDateKey(
      shift?.startAt ?? referenceDate
    )
  )

  const [startTime, setStartTime] = useState(
    shift ? formatTime(shift.startAt) : '08:00'
  )

  const [endTime, setEndTime] = useState(
    shift ? formatTime(shift.endAt) : '10:00'
  )

  const [
    acceptedOutsideAvailability,
    setAcceptedOutsideAvailability,
  ] = useState(false)

  const [submitError, setSubmitError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current

    if (dialog && !dialog.open) {
      dialog.showModal()
    }

    return () => {
      dialog?.close()
    }
  }, [])

  // Available assistants for this laboratory

  const eligibleAssistants = state.assistants.filter(
    (assistant) =>
      assistant.laboratoryIds.includes(laboratoryId)
  )

  const selectedAssistant = eligibleAssistants.find(
    (assistant) =>
      assistant.id === assistantId
  )

  // Build the requested interval

  const startAt = `${date}T${startTime}:00-06:00`
  const endAt = `${date}T${endTime}:00-06:00`

  const requestedMinutes = durationInMinutes(
    startAt,
    endAt
  )

  const validInterval =
    Number.isFinite(requestedMinutes) &&
    requestedMinutes > 0

  const assignedMinutes =
    selectedAssistant && validInterval
      ? getAssignedMinutes(
          state,
          selectedAssistant.id,
          startAt,
          shift?.id
        )
      : 0

  const limitMinutes =
    (selectedAssistant?.weeklyHourLimit ?? 0) * 60

  const projectedMinutes =
    assignedMinutes +
    (validInterval ? requestedMinutes : 0)

  const outsideAvailability =
    selectedAssistant && validInterval
      ? !isWithinAvailability(
          selectedAssistant,
          startAt,
          endAt
        )
      : false

  // Prepare the service input

  const input: AssignShiftInput = {
    actorId: profile.id,
    actorRole: role,
    shiftId,
    laboratoryId,
    assistantId,
    startAt,
    endAt,
    acceptedOutsideAvailability,
  }

  // Preview business validation without changing state

  const preview =
    selectedAssistant &&
    laboratoryId &&
    validInterval
      ? assignShift(state, input)
      : null

  const canSubmit = preview?.ok === true

  function resetValidation() {
    setAcceptedOutsideAvailability(false)
    setSubmitError('')
  }

  function handleLaboratoryChange(value: string) {
    setLaboratoryId(value)
    setAssistantId('')
    resetValidation()
  }

  function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    const result = assignShift(state, input)

    if (!result.ok) {
      setSubmitError(result.error.message)
      return
    }

    updateState((previousState) => {
      const latestResult = assignShift(
        previousState,
        input
      )

      return latestResult.ok
        ? latestResult.state
        : previousState
    })

    onAssigned(result.shift)
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="assign-shift-title"
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-border bg-surface p-0 text-foreground shadow-xl backdrop:bg-black/40"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >

      <form
        onSubmit={handleSubmit}
        className="flex flex-col"
      >

        {/* Header */}

        <div className="flex items-start justify-between gap-4 border-b border-border p-5 sm:p-6">

          <div>
            <h2
              id="assign-shift-title"
              className="text-xl font-bold tracking-tight"
            >
              {shift
                ? 'Reasignar turno'
                : 'Asignar turno'}
            </h2>

            <p className="mt-2 text-sm text-muted">
              Seleccioná el horario y el asistente responsable.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Cerrar formulario"
            onPress={onClose}
          >
            <X size={18} />
          </Button>

        </div>

        {/* Form content */}

        <div className="space-y-5 p-5 sm:p-6">

          {/* Laboratory */}

          <label className="block space-y-2">

            <span className="text-sm font-medium">
              Laboratorio
            </span>

            <select
              required
              value={laboratoryId}
              disabled={Boolean(shift)}
              onChange={(event) =>
                handleLaboratoryChange(
                  event.target.value
                )
              }
              className={inputClassName}
            >
              <option value="" disabled>
                Seleccioná un laboratorio
              </option>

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

          {/* Date */}

          <label className="block space-y-2">

            <span className="text-sm font-medium">
              Fecha
            </span>

            <input
              type="date"
              required
              min={getLocalDateKey(state.now)}
              value={date}
              disabled={Boolean(shift)}
              onChange={(event) => {
                setDate(event.target.value)
                resetValidation()
              }}
              className={inputClassName}
            />

          </label>

          {/* Start and end times */}

          <div className="grid grid-cols-2 gap-3">

            <label className="space-y-2">

              <span className="block text-sm font-medium">
                Hora de inicio
              </span>

              <input
                type="time"
                required
                value={startTime}
                disabled={Boolean(shift)}
                onChange={(event) => {
                  setStartTime(event.target.value)
                  resetValidation()
                }}
                className={inputClassName}
              />

            </label>

            <label className="space-y-2">

              <span className="block text-sm font-medium">
                Hora de finalización
              </span>

              <input
                type="time"
                required
                value={endTime}
                disabled={Boolean(shift)}
                onChange={(event) => {
                  setEndTime(event.target.value)
                  resetValidation()
                }}
                className={inputClassName}
              />

            </label>

          </div>

          {validInterval && (
            <div className="flex items-center gap-2 text-xs text-muted">
              <Clock3
                size={15}
                aria-hidden="true"
              />

              <span>
                Duración del turno:{' '}
                {requestedMinutes / 60} horas
              </span>
            </div>
          )}

          {!validInterval && (
            <p className="text-sm text-danger">
              La hora de finalización debe ser posterior al inicio.
            </p>
          )}

          {/* Assistant */}

          <label className="block space-y-2">

            <span className="text-sm font-medium">
              Asistente responsable
            </span>

            <select
              required
              value={assistantId}
              onChange={(event) => {
                setAssistantId(event.target.value)
                resetValidation()
              }}
              className={inputClassName}
            >

              <option value="" disabled>
                Seleccioná un asistente
              </option>

              {eligibleAssistants.map(
                (assistant) => (
                  <option
                    key={assistant.id}
                    value={assistant.id}
                    disabled={assistant.status === 'INACTIVO'}
                  >
                    {assistant.name}
                    {assistant.status === 'INACTIVO'
                      ? ' — Inactivo'
                      : validInterval ? ` — ${Math.max(0, assistant.weeklyHourLimit - getAssignedMinutes(state, assistant.id, startAt, shift?.id) / 60)} h disponibles` : ''}
                  </option>
                )
              )}

            </select>

          </label>

          {eligibleAssistants.length === 0 && (
            <p className="text-sm text-warning">
              No hay asistentes asociados al laboratorio seleccionado.
            </p>
          )}

          {/* Assistant summary */}

          {selectedAssistant && (
            <div className="space-y-4 rounded-xl border border-border bg-background p-4">

              <div className="flex flex-wrap items-center justify-between gap-2">

                <div>

                  <p className="text-sm font-semibold">
                    {selectedAssistant.name}
                  </p>

                  <p className="mt-1 text-xs text-muted">
                    Categoría {selectedAssistant.category}
                  </p>

                </div>

                <StatusChip
                  status={selectedAssistant.status}
                />

              </div>

              <div className="space-y-3 border-t border-border pt-4">

                <div className="flex justify-between gap-3 text-sm">

                  <span className="text-muted">
                    Horas asignadas
                  </span>

                  <span className="font-medium tabular-nums">
                    {assignedMinutes / 60} h
                  </span>

                </div>

                <div className="flex justify-between gap-3 text-sm">

                  <span className="text-muted">
                    Horas del turno
                  </span>

                  <span className="font-medium tabular-nums">
                    +{validInterval
                      ? requestedMinutes / 60
                      : 0}{' '}h
                  </span>

                </div>

                <div
                  role="progressbar"
                  aria-label="Carga semanal proyectada"
                  aria-valuemin={0}
                  aria-valuemax={limitMinutes || 1}
                  aria-valuenow={Math.min(
                    projectedMinutes,
                    limitMinutes
                  )}
                  className="flex h-2.5 overflow-hidden rounded-full bg-border"
                >

                  <div
                    className="h-full bg-accent"
                    style={{
                      width: `${
                        limitMinutes > 0
                          ? Math.min(
                              100,
                              assignedMinutes /
                                limitMinutes * 100
                            )
                          : 0
                      }%`,
                    }}
                  />

                  <div
                    className={`h-full ${
                      projectedMinutes > limitMinutes
                        ? 'bg-danger'
                        : 'bg-success'
                    }`}
                    style={{
                      width: `${
                        limitMinutes > 0 &&
                        validInterval
                          ? Math.min(
                              100,
                              requestedMinutes /
                                limitMinutes * 100
                            )
                          : 0
                      }%`,
                    }}
                  />

                </div>

                <div className="flex justify-between gap-3 text-sm">

                  <span className="text-muted">
                    Total después de asignar
                  </span>

                  <span
                    className={`font-semibold tabular-nums ${
                      projectedMinutes > limitMinutes
                        ? 'text-danger'
                        : 'text-foreground'
                    }`}
                  >
                    {projectedMinutes / 60}
                    {' / '}
                    {selectedAssistant.weeklyHourLimit} h
                  </span>

                </div>

              </div>

            </div>
          )}

          {/* Exceptional availability */}

          {outsideAvailability && (
            <div className="space-y-3 rounded-xl border border-warning/30 bg-warning/5 p-4">

              <div className="flex items-start gap-2 text-warning">

                <AlertTriangle
                  size={19}
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />

                <p className="text-sm">
                  El turno está fuera de la disponibilidad declarada.
                </p>

              </div>

              <label className="flex cursor-pointer items-start gap-3">

                <input
                  type="checkbox"
                  checked={acceptedOutsideAvailability}
                  onChange={(event) => {
                    setAcceptedOutsideAvailability(
                      event.target.checked
                    )
                    setSubmitError('')
                  }}
                  className="mt-1 size-4 accent-accent"
                />

                <span className="text-sm text-foreground">
                  Confirmar aceptación explícita del asistente.
                </span>

              </label>

              <p className="text-xs leading-relaxed text-muted">
                Confirmá únicamente si el asistente aceptó previamente el horario excepcional.
              </p>

            </div>
          )}

          {/* Validation result */}

          {preview && (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-xl p-3 text-sm ${
                preview.ok
                  ? 'bg-success/10 text-success'
                  : 'bg-danger/10 text-danger'
              }`}
            >

              {preview.ok ? (
                <CheckCircle2
                  size={19}
                  className="shrink-0"
                />
              ) : (
                <AlertTriangle
                  size={19}
                  className="shrink-0"
                />
              )}

              <span>
                {preview.ok
                  ? 'La asignación cumple las reglas de negocio.'
                  : preview.error.message}
              </span>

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

        </div>

        {/* Footer */}

        <div className="flex flex-wrap justify-end gap-3 border-t border-border p-5 sm:p-6">

          <Button
            type="button"
            variant="outline"
            onPress={onClose}
          >
            Cancelar
          </Button>

          <Button
            type="submit"
            variant="primary"
            isDisabled={!canSubmit}
          >
            Confirmar asignación
          </Button>

        </div>

      </form>

    </dialog>
  )
}
