import type { NavigationContext, Navigate } from '../../domain/navigation'
import WeeklyMachineReport from '../../components/common/WeeklyMachineReport'
import { useState } from 'react'
import { Button, Card } from '@heroui/react'

import {
  Building2,
  Monitor,
  MonitorCheck,
  Users,
  Clock3,
  CalendarDays,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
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
  getAccessibleLaboratoryOverviews,
  getLaboratoryIncidents,
} from '../../services/laboratories/laboratorySelectors'

import {
  formatWorkedHours,
} from '../../services/payments/paymentSelectors'

import {
  addDays,
  formatWeekLabel,
  formatDateTime,
  formatDate,
  formatTime,
} from '../../utils/dates'

type LaboratoriesPageProps = {
  role: Role
  profile: Profile
  initialContext?: NavigationContext
  onNavigate: Navigate
}

export default function LaboratoriesPage({
  role,
  profile,
  initialContext,
  onNavigate,
}: LaboratoriesPageProps) {
  const { state } = useDemo()

  const [campusId, setCampusId] =
    useState(initialContext?.campusId ?? 'all')

  const [weekOffset, setWeekOffset] =
    useState(initialContext?.weekOffset ?? 0)

  const [selectedId, setSelectedId] =
    useState<string | null>(initialContext?.laboratoryId ?? null)

  const isSupport =
    role === 'support-coordinator'

  const referenceDate = addDays(
    state.now,
    weekOffset * 7
  )

  const overviews =
    getAccessibleLaboratoryOverviews(
      state,
      role,
      profile.id,
      referenceDate
    )

  const campuses = state.campuses.filter(
    (campus) =>
      overviews.some(
        (item) =>
          item.laboratory.campusId === campus.id
      )
  )

  const visible = overviews.filter(
    (item) =>
      campusId === 'all' ||
      item.laboratory.campusId === campusId
  )

  const selected =
    visible.find(
      (item) =>
        item.laboratory.id === selectedId
    ) ?? visible[0]

  const totalMachines = visible.reduce(
    (total, item) =>
      total + item.machineStats.total,
    0
  )

  const operationalMachines = visible.reduce(
    (total, item) =>
      total + item.machineStats.operational,
    0
  )

  const openLaboratories = visible.filter(
    (item) => item.isOpen
  ).length

  const assistantIds = new Set(
    visible.flatMap(
      (item) =>
        item.assistants.map(
          (assistant) => assistant.id
        )
    )
  )

  const visibleIds = new Set(
    visible.map(
      (item) => item.laboratory.id
    )
  )

  const incidents = getLaboratoryIncidents(
    state,
    role,
    profile.id,
    referenceDate
  ).filter(
    (incident) =>
      incident.laboratoryId !== null &&
      visibleIds.has(incident.laboratoryId)
  )

  const machineRoute = isSupport
    ? 'all-machines'
    : 'lab-machines'

  const scheduleRoute = isSupport
    ? 'all-schedules'
    : 'lab-schedules'

  if (
    role !== 'support-coordinator' &&
    role !== 'lab-coordinator'
  ) {
    return (
      <section className="rounded-xl border border-border bg-surface p-6">
        <h1 className="font-semibold">
          Acceso restringido
        </h1>

        <p className="mt-2 text-sm text-muted">
          Esta sección está disponible para coordinadores.
        </p>
      </section>
    )
  }

  return (
    <section className="space-y-6">

      <PageHeader
        eyebrow={profile.label}
        title={
          isSupport
            ? 'Laboratorios'
            : 'Resumen del laboratorio'
        }
        description="Consultá la cobertura, disponibilidad y utilización de los laboratorios."
        actions={
          <Button
            variant="outline"
            onPress={() =>
              onNavigate(machineRoute, { campusId })
            }
          >
            <Monitor size={17} />
            Gestionar máquinas
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          label="Laboratorios abiertos ahora"
          value={`${openLaboratories} / ${visible.length}`}
          description="Con cobertura efectiva"
          icon={Building2}
        />

        <StatCard
          label="Máquinas operativas"
          value={`${operationalMachines} / ${totalMachines}`}
          description="Estado actual de los equipos"
          icon={MonitorCheck}
          tone="success"
        />

        <StatCard
          label="Asistentes activos"
          value={assistantIds.size}
          description="Sin duplicar asistentes compartidos"
          icon={Users}
        />

        <StatCard
          label="Incidencias detectadas"
          value={incidents.length}
          description="Semana seleccionada y averías actuales"
          icon={AlertTriangle}
          tone={
            incidents.length > 0
              ? 'warning'
              : 'success'
          }
        />

      </div>

      {/* Filters */}

      <Card className="border border-border bg-surface shadow-none">
        <Card.Content className="gap-4 p-5">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>
              <h2 className="font-semibold">
                Periodo de consulta
              </h2>

              <p className="mt-1 text-sm text-muted">
                {formatWeekLabel(referenceDate)}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">

              <Button
                variant="outline"
                size="sm"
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
                variant="outline"
                size="sm"
                onPress={() =>
                  setWeekOffset(0)
                }
              >
                Semana actual
              </Button>

              <Button
                variant="outline"
                size="sm"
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

          {isSupport && (
            <label className="block space-y-2">

              <span className="text-sm font-medium">
                Campus
              </span>

              <select
                value={campusId}
                onChange={(event) => {
                  setCampusId(event.target.value)
                  setSelectedId(null)
                }}
                className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm"
              >
                <option value="all">
                  Todos los campus
                </option>

                {campuses.map((campus) => (
                  <option
                    key={campus.id}
                    value={campus.id}
                  >
                    {campus.name}
                  </option>
                ))}
              </select>

            </label>
          )}

          <p className="text-xs text-muted">
            Estado operativo al{' '}
            {formatDateTime(state.now)}.
            Las estadísticas de cobertura y reservas
            corresponden a la semana seleccionada.
          </p>

        </Card.Content>
      </Card>

      {/* Laboratory comparison */}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">

        {visible.map((item) => {
          const isSelected =
            selected?.laboratory.id ===
            item.laboratory.id

          return (
            <Card
              key={item.laboratory.id}
              className={`border bg-surface shadow-none ${
                isSelected
                  ? 'border-accent'
                  : 'border-border'
              }`}
            >
              <Card.Content className="gap-4 p-5">

                <div className="flex items-start gap-3">

                  <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                    <Building2 size={26} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold">
                      {item.laboratory.name}
                    </h2>

                    <p className="mt-1 text-xs text-muted">
                      {item.campus?.name}
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      item.isOpen
                        ? 'bg-success/10 text-success'
                        : 'bg-background text-muted'
                    }`}
                  >
                    {item.isOpen
                      ? 'Abierto ahora'
                      : 'Cerrado ahora'}
                  </span>

                </div>

                <div className="space-y-2">

                  <div className="flex justify-between text-xs">

                    <span className="text-muted">
                      Disponibilidad operativa
                    </span>

                    <span className="font-semibold">
                      {item.machineStats.operationalPercentage}%
                    </span>

                  </div>

                  <div
                    role="progressbar"
                    aria-label="Disponibilidad operativa"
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

                  <p className="text-xs text-muted">
                    {item.machineStats.operational} equipos operativos de{' '}
                    {item.machineStats.total}
                  </p>

                </div>

                <div className="grid grid-cols-2 gap-3">

                  <div className="rounded-lg bg-background p-3">
                    <p className="text-xs text-muted">
                      Cobertura programada
                    </p>

                    <p className="mt-2 font-semibold">
                      {formatWorkedHours(
                        item.plannedCoverageMinutes
                      )}
                    </p>
                  </div>

                  <div className="rounded-lg bg-background p-3">
                    <p className="text-xs text-muted">
                      Cobertura efectiva
                    </p>

                    <p className="mt-2 font-semibold">
                      {formatWorkedHours(
                        item.effectiveCoverageMinutes
                      )}
                    </p>
                  </div>

                  <div className="rounded-lg bg-background p-3">
                    <p className="text-xs text-muted">
                      Reservas activas
                    </p>

                    <p className="mt-2 font-semibold">
                      {item.activeReservations}
                    </p>
                  </div>

                  <div className="rounded-lg bg-background p-3">
                    <p className="text-xs text-muted">
                      Utilización estimada
                    </p>

                    <p className="mt-2 font-semibold">
                      {item.utilizationPercentage === null
                        ? 'Sin datos'
                        : `${item.utilizationPercentage}%`}
                    </p>
                  </div>

                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">

                  <span className="text-xs text-muted">
                    {item.assistants.length} asistentes asociados
                  </span>

                  <Button
                    variant="outline"
                    size="sm"
                    onPress={() =>
                      setSelectedId(
                        item.laboratory.id
                      )
                    }
                  >
                    Ver detalle
                    <ArrowRight size={15} />
                  </Button>

                </div>

              </Card.Content>
            </Card>
          )
        })}

      </div>

      {visible.length === 0 && (
        <p className="rounded-xl border border-dashed border-border bg-surface p-8 text-center text-sm text-muted">
          No hay laboratorios disponibles.
        </p>
      )}

      {selected && isSupport && <WeeklyMachineReport laboratoryId={selected.laboratory.id} referenceDate={referenceDate} />}

      {/* Selected laboratory */}

      {selected && (
        <Card className="border border-border bg-surface shadow-none">
          <Card.Content className="gap-5 p-5">

            <div className="flex flex-wrap items-center justify-between gap-3">

              <div>
                <h2 className="text-lg font-semibold">
                  {selected.laboratory.name}
                </h2>

                <p className="mt-1 text-sm text-muted">
                  Detalle de la semana seleccionada
                </p>
              </div>

              <Button
                variant="outline"
                size="sm"
                onPress={() =>
                  onNavigate(scheduleRoute, { campusId: selected.laboratory.campusId, laboratoryId: selected.laboratory.id, weekOffset })
                }
              >
                <CalendarDays size={17} />
                Ver horarios
              </Button>

            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

              <StatCard
                label="Turnos sin asignar"
                value={selected.unassignedShifts}
                icon={CalendarDays}
                tone="warning"
              />

              <StatCard
                label="Turnos no cubiertos"
                value={selected.uncoveredShifts}
                icon={AlertTriangle}
                tone="danger"
              />

              <StatCard
                label="Uso registrado de equipos"
                value={formatWorkedHours(
                  selected.usedMachineMinutes
                )}
                icon={Clock3}
              />

            </div>

            <div className="space-y-3">

              <h3 className="font-semibold">
                Asistentes asociados
              </h3>

              {selected.assistants.length === 0 ? (
                <p className="text-sm text-muted">
                  No hay asistentes activos asociados.
                </p>
              ) : (
                <div className="divide-y divide-border rounded-xl border border-border px-4">

                  {selected.assistants.map(
                    (assistant) => (
                      <div
                        key={assistant.id}
                        className="flex flex-wrap items-center gap-3 py-4"
                      >

                        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
                          <Users size={19} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold">
                            {assistant.name}
                          </p>

                          <p className="mt-1 text-xs text-muted">
                            Categoría {assistant.category}
                            {' · '}
                            {assistant.weeklyHourLimit} h semanales
                          </p>
                        </div>

                        <StatusChip
                          status={assistant.status}
                        />

                      </div>
                    )
                  )}

                </div>
              )}

            </div>

            <div className="space-y-3">

              <h3 className="font-semibold">
                Turnos registrados
              </h3>

              {selected.shifts.length === 0 ? (
                <p className="text-sm text-muted">
                  No hay turnos para esta semana.
                </p>
              ) : (
                <div className="divide-y divide-border rounded-xl border border-border px-4">

                  {selected.shifts.map((shift) => {
                    const assistant =
                      state.assistants.find(
                        (item) =>
                          item.id === shift.assistantId
                      )

                    return (
                      <div
                        key={shift.id}
                        className="flex flex-wrap items-center gap-3 py-4"
                      >

                        <CalendarDays
                          size={21}
                          className="text-muted"
                        />

                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">
                            {assistant?.name ??
                              'Sin asignar'}
                          </p>

                          <p className="mt-1 text-xs text-muted">
                            {formatDate(shift.startAt)}
                            {' · '}
                            {formatTime(shift.startAt)}
                            {' – '}
                            {formatTime(shift.endAt)}
                          </p>
                        </div>

                        <StatusChip
                          status={shift.status}
                        />

                      </div>
                    )
                  })}

                </div>
              )}

            </div>

            <p className="text-xs leading-relaxed text-muted">
              La utilización se estima dividiendo el
              tiempo real de uso de equipos entre la
              capacidad programada transcurrida,
              considerando el inventario actual.
              Puede superar el 100% si se registran
              usos fuera del horario programado.
            </p>

          </Card.Content>
        </Card>
      )}

      {/* Incidents shortcut */}

      <Card className="border border-border bg-surface shadow-none">
        <Card.Content className="gap-4 p-5">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>
              <h2 className="font-semibold">
                Supervisión de incidencias
              </h2>

              <p className="mt-1 text-sm text-muted">
                Consultá los eventos que requieren atención.
              </p>
            </div>

            <Button
              variant="outline"
              onPress={() =>
                onNavigate('incidents', { weekOffset })
              }
            >
              <AlertTriangle size={17} />
              Ver incidencias
            </Button>

          </div>

          {incidents.slice(0, 4).map(
            (incident) => (
              <div
                key={incident.id}
                className="flex items-start gap-3 rounded-lg bg-background p-3"
              >

                <AlertTriangle
                  size={19}
                  className={
                    incident.severity === 'danger'
                      ? 'shrink-0 text-danger'
                      : 'shrink-0 text-warning'
                  }
                />

                <div>
                  <p className="text-sm font-medium">
                    {incident.title}
                  </p>

                  <p className="mt-1 text-xs text-muted">
                    {incident.description}
                  </p>
                </div>

              </div>
            )
          )}

          {incidents.length === 0 && (
            <p className="text-sm text-success">
              No se detectaron incidencias.
            </p>
          )}

        </Card.Content>
      </Card>

    </section>
  )
}
