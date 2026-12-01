import type { NavigationContext } from '../../domain/navigation'
import { useToast } from '../../context/ToastContext'
import AppModal from '../../components/common/AppModal'
import { useState } from 'react'
import { Button, Card } from '@heroui/react'

import {
  CalendarDays,
  CalendarClock,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Building2,
  User,
  X,
  Plus,
  UserRoundPen,
} from 'lucide-react'

import type { Role, Profile } from '../../domain/roles'

import { useDemo } from '../../context/useDemo'

import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import StatusChip from '../../components/common/StatusChip'

import WeeklyCalendar from '../../features/schedules/WeeklyCalendar'
import type { Shift } from '../../domain/schedules'

import AssignShiftModal from '../../features/schedules/AssignShiftModal'

import {
  getAccessibleLaboratories,
  getWeeklyShifts,
} from '../../services/schedules/scheduleSelectors'

import {
  addDays,
  formatWeekLabel,
  formatDateTime,
  formatTime,
  durationInMinutes,
  getWeekRange,
} from '../../utils/dates'

type SchedulesPageProps = {
  role: Role
  profile: Profile
  initialContext?: NavigationContext
}

const selectClassName =
  'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground'

export default function SchedulesPage({
  role,
  profile,
  initialContext,
}: SchedulesPageProps) {
  const { state } = useDemo()
  const notify = useToast()

  const [weekOffset, setWeekOffset] = useState(initialContext?.weekOffset ?? 0)

  const [campusId, setCampusId] = useState(initialContext?.campusId ?? 'all')

  const [laboratoryId, setLaboratoryId] =
    useState(initialContext?.laboratoryId ?? 'all')

  const [selectedShiftId, setSelectedShiftId] =
    useState<string | null>(null)

  const [assignmentModal, setAssignmentModal] =
    useState<{ shift?: Shift } | null>(null)

  const [feedback, setFeedback] = useState('')

  const referenceDate = addDays(
    state.now,
    weekOffset * 7
  )

  // Determine the coordinator's scope

  const accessibleLaboratories =
    getAccessibleLaboratories(
      state,
      role,
      profile.id
    )

  const accessibleCampuses = state.campuses.filter(
    (campus) =>
      accessibleLaboratories.some(
        (laboratory) =>
          laboratory.campusId === campus.id
      )
  )

  // Apply campus filter

  const campusLaboratories =
    accessibleLaboratories.filter(
      (laboratory) =>
        campusId === 'all' ||
        laboratory.campusId === campusId
    )

  // Apply laboratory filter

  const visibleLaboratories =
    campusLaboratories.filter(
      (laboratory) =>
        laboratoryId === 'all' ||
        laboratory.id === laboratoryId
    )

  // Obtain the shifts for the selected week

  const weeklyShifts = getWeeklyShifts(
    state,
    referenceDate,
    visibleLaboratories.map(
      (laboratory) => laboratory.id
    )
  )

  const unassignedShifts = weeklyShifts.filter(
    (shift) =>
      shift.status === 'SIN_ASIGNAR'
  ).length

  const uncoveredShifts = weeklyShifts.filter(
    (shift) =>
      shift.status === 'NO_CUBIERTO'
  ).length

  // Selected shift details

  const selectedShift = weeklyShifts.find(
    (shift) =>
      shift.id === selectedShiftId
  )

  const selectedAssistant = state.assistants.find(
    (assistant) =>
      assistant.id === selectedShift?.assistantId
  )

  const selectedLaboratory = state.laboratories.find(
    (laboratory) =>
      laboratory.id === selectedShift?.laboratoryId
  )

  const canReassign =
    selectedShift !== undefined &&
    (selectedShift.status === 'ASIGNADO' ||
      selectedShift.status === 'SIN_ASIGNAR') &&
    new Date(selectedShift.startAt).getTime() >=
      new Date(state.now).getTime() &&
    !state.shiftOffers.some(
      (offer) =>
        offer.shiftId === selectedShift.id &&
        (offer.status === 'ABIERTA' || offer.status === 'TOMADA')
    )

  function handleAssigned(assignedShift: Shift) {
    const currentWeek = getWeekRange(state.now)
    const assignedWeek = getWeekRange(assignedShift.startAt)
    const offset = Math.round(
      (assignedWeek.start - currentWeek.start) /
        (7 * 24 * 60 * 60 * 1000)
    )
    const laboratory = state.laboratories.find(
      (item) => item.id === assignedShift.laboratoryId
    )

    setWeekOffset(offset)
    setCampusId(laboratory?.campusId ?? 'all')
    setLaboratoryId(assignedShift.laboratoryId)
    setSelectedShiftId(null)
    notify('Turno asignado correctamente.')
    setFeedback('La asignación del turno fue procesada correctamente.')
    setAssignmentModal(null)
  }

  function changeWeek(offset: number) {
    setWeekOffset((previous) => previous + offset)
    setSelectedShiftId(null)
  }

  function handleCampusChange(value: string) {
    setCampusId(value)
    setLaboratoryId('all')
    setSelectedShiftId(null)
  }

  function handleLaboratoryChange(value: string) {
    setLaboratoryId(value)
    setSelectedShiftId(null)
  }

  if (
    role !== 'support-coordinator' &&
    role !== 'lab-coordinator'
  ) {
    return (
      <section className="rounded-xl border border-border bg-surface p-6">

        <h1 className="font-semibold text-foreground">
          Acceso restringido
        </h1>

        <p className="mt-2 text-sm text-muted">
          No tenés permisos para administrar horarios.
        </p>

      </section>
    )
  }

  return (
    <section className="space-y-6">

      {/* Page header */}

      <PageHeader
        eyebrow={profile.label}
        title="Horario semanal"
        description="Consultá y administrá la cobertura de los laboratorios."
        actions={
          <Button
            variant="primary"
            isDisabled={accessibleLaboratories.length === 0}
            onPress={() => {
              setFeedback('')
              setAssignmentModal({})
            }}
          >
            <Plus size={18} />
            Asignar turno
          </Button>
        }
      />

      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-success/30 bg-success/10 p-4 text-sm text-success"
        >
          <span>{feedback}</span>
          <button
            type="button"
            aria-label="Cerrar mensaje"
            onClick={() => setFeedback('')}
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* Weekly indicators */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        <StatCard
          label="Turnos programados"
          value={weeklyShifts.length}
          description="Turnos de la semana seleccionada"
          icon={CalendarDays}
        />

        <StatCard
          label="Sin asignar"
          value={unassignedShifts}
          description="Requieren un asistente responsable"
          icon={CalendarClock}
          tone={
            unassignedShifts > 0
              ? 'warning'
              : 'success'
          }
        />

        <StatCard
          label="No cubiertos"
          value={uncoveredShifts}
          description="Turnos con ausencia registrada"
          icon={AlertTriangle}
          tone={
            uncoveredShifts > 0
              ? 'danger'
              : 'success'
          }
        />

      </div>

      {/* Calendar */}

      <Card className="min-w-0 border border-border bg-surface shadow-none">

        <Card.Content className="gap-5 p-4 sm:p-5">

          {/* Week navigation */}

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div className="flex items-center gap-2">

              <Button
                variant="outline"
                size="sm"
                aria-label="Semana anterior"
                onPress={() => changeWeek(-1)}
              >
                <ChevronLeft size={18} />
              </Button>

              <h2 className="text-sm font-semibold text-foreground sm:text-base">
                {formatWeekLabel(referenceDate)}
              </h2>

              <Button
                variant="outline"
                size="sm"
                aria-label="Semana siguiente"
                onPress={() => changeWeek(1)}
              >
                <ChevronRight size={18} />
              </Button>

            </div>

            <Button
              variant="outline"
              size="sm"
              onPress={() => {
                setWeekOffset(0)
                setSelectedShiftId(null)
              }}
            >
              Semana actual
            </Button>

          </div>

          {/* Filters */}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

            <label className="space-y-2">

              <span className="block text-xs font-medium text-muted">
                Campus
              </span>

              <select
                value={campusId}
                onChange={(event) =>
                  handleCampusChange(
                    event.target.value
                  )
                }
                className={selectClassName}
              >

                <option value="all">
                  Todos los campus autorizados
                </option>

                {accessibleCampuses.map((campus) => (
                  <option
                    key={campus.id}
                    value={campus.id}
                  >
                    {campus.name}
                  </option>
                ))}

              </select>

            </label>

            <label className="space-y-2">

              <span className="block text-xs font-medium text-muted">
                Laboratorio
              </span>

              <select
                value={laboratoryId}
                onChange={(event) =>
                  handleLaboratoryChange(
                    event.target.value
                  )
                }
                className={selectClassName}
              >

                <option value="all">
                  Todos los laboratorios autorizados
                </option>

                {campusLaboratories.map(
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

            </label>

          </div>

          {/* Calendar grid */}

          <WeeklyCalendar
            referenceDate={referenceDate}
            now={state.now}
            shifts={weeklyShifts}
            assistants={state.assistants}
            laboratories={visibleLaboratories}
            onShiftSelect={(shift) =>
              setSelectedShiftId(shift.id)
            }
          />

          {/* Legend */}

          <div className="flex flex-wrap items-center gap-2">

            <span className="mr-2 text-xs text-muted">
              Estados:
            </span>

            <StatusChip status="ASIGNADO" />
            <StatusChip status="SIN_ASIGNAR" />
            <StatusChip status="EN_CURSO" />
            <StatusChip status="COMPLETADO" />
            <StatusChip status="NO_CUBIERTO" />

          </div>

        </Card.Content>

      </Card>

      {/* Selected shift details */}

      {selectedShift && (
        <AppModal title="Detalle del turno" onClose={() => setSelectedShiftId(null)} size="lg">
        <Card className="border border-border bg-surface shadow-none">

          <Card.Content className="gap-4 p-5">

            <div className="flex items-start justify-between gap-3">

              <div>

                <h2 className="font-semibold text-foreground">
                  Detalle del turno
                </h2>

                <p className="mt-1 text-xs text-muted">
                  {selectedShift.id}
                </p>

              </div>

              <Button
                variant="outline"
                size="sm"
                aria-label="Cerrar detalle"
                onPress={() =>
                  setSelectedShiftId(null)
                }
              >
                <X size={16} />
              </Button>

            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

              <div className="flex items-start gap-3">

                <Building2
                  size={20}
                  className="mt-1 text-muted"
                  aria-hidden="true"
                />

                <div>

                  <p className="text-xs text-muted">
                    Laboratorio
                  </p>

                  <p className="mt-1 text-sm font-medium">
                    {selectedLaboratory?.name ??
                      'Sin laboratorio'}
                  </p>

                </div>

              </div>

              <div className="flex items-start gap-3">

                <User
                  size={20}
                  className="mt-1 text-muted"
                  aria-hidden="true"
                />

                <div>

                  <p className="text-xs text-muted">
                    Asistente responsable
                  </p>

                  <p className="mt-1 text-sm font-medium">
                    {selectedAssistant?.name ??
                      'Sin asignar'}
                  </p>

                </div>

              </div>

              <div className="flex items-start gap-3">

                <CalendarDays
                  size={20}
                  className="mt-1 text-muted"
                  aria-hidden="true"
                />

                <div>

                  <p className="text-xs text-muted">
                    Fecha de inicio
                  </p>

                  <p className="mt-1 text-sm font-medium capitalize">
                    {formatDateTime(
                      selectedShift.startAt
                    )}
                  </p>

                </div>

              </div>

              <div className="flex items-start gap-3">

                <CalendarClock
                  size={20}
                  className="mt-1 text-muted"
                  aria-hidden="true"
                />

                <div>

                  <p className="text-xs text-muted">
                    Horario programado
                  </p>

                  <p className="mt-1 text-sm font-medium">
                    {formatTime(selectedShift.startAt)}
                    {' – '}
                    {formatTime(selectedShift.endAt)}
                  </p>

                  <p className="mt-1 text-xs text-muted">
                    {durationInMinutes(
                      selectedShift.startAt,
                      selectedShift.endAt
                    ) / 60}{' '}
                    horas
                  </p>

                </div>

              </div>

            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">

              <span className="text-sm text-muted">
                Estado:
              </span>

              <StatusChip
                status={selectedShift.status}
              />

            </div>

            {selectedShift.acceptedOutsideAvailability && (
              <div className="flex items-center gap-2 rounded-lg bg-warning/10 p-3 text-sm text-warning">

                <AlertTriangle
                  size={18}
                  className="shrink-0"
                  aria-hidden="true"
                />

                <span>
                  Este turno registra una aceptación excepcional de disponibilidad.
                </span>

              </div>
            )}

            {canReassign && (
              <div className="flex justify-end border-t border-border pt-4">
                <Button
                  variant="primary"
                  onPress={() => {
                    setFeedback('')
                    setSelectedShiftId(null)
                    setAssignmentModal({ shift: selectedShift })
                  }}
                >
                  <UserRoundPen size={17} />
                  {selectedShift.assistantId
                    ? 'Reasignar turno'
                    : 'Asignar asistente'}
                </Button>
              </div>
            )}

          </Card.Content>

        </Card>
        </AppModal>
      )}

      {assignmentModal && (
        <AssignShiftModal
          role={role}
          profile={profile}
          referenceDate={referenceDate}
          initialLaboratoryId={
            laboratoryId !== 'all'
              ? laboratoryId
              : visibleLaboratories[0]?.id
          }
          shift={assignmentModal.shift}
          onClose={() => setAssignmentModal(null)}
          onAssigned={handleAssigned}
        />
      )}

    </section>
  )
}
