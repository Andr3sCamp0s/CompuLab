import OperationalNotices from '../../components/common/OperationalNotices'
import { useState } from 'react'
import { Button, Card } from '@heroui/react'

import {
  AlertTriangle,
  CircleAlert,
  CheckCircle2,
  CalendarX,
  CalendarClock,
  MonitorX,
  Clock3,
  Bell,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  RefreshCw,
} from 'lucide-react'

import type {
  Role,
  Profile,
} from '../../domain/roles'

import { useDemo } from '../../context/useDemo'

import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'

import {
  getLaboratoryIncidents,
} from '../../services/laboratories/laboratorySelectors'

import type {
  LaboratoryIncidentType,
} from '../../services/laboratories/laboratorySelectors'

import {
  getAccessibleLaboratories,
} from '../../services/schedules/scheduleSelectors'

import {
  processDemoEvents,
} from '../../services/clock/demoClockService'

import {
  addDays,
  formatDateTime,
  formatWeekLabel,
} from '../../utils/dates'

type IncidentsPageProps = {
  role: Role
  profile: Profile
  onNavigate: (id: string) => void
}

const incidentConfig = {
  UNCOVERED_SHIFT: {
    label: 'Turnos no cubiertos',
    icon: CalendarX,
  },

  UNASSIGNED_SHIFT: {
    label: 'Turnos sin asignar',
    icon: CalendarClock,
  },

  MACHINE_FAILURE: {
    label: 'Averías de máquinas',
    icon: MonitorX,
  },

  CANCELLED_RESERVATION: {
    label: 'Reservas canceladas',
    icon: CalendarX,
  },

  WEEKLY_EXCESS: {
    label: 'Excesos semanales',
    icon: Clock3,
  },

  INCOMPLETE_ATTENDANCE: {
    label: 'Asistencias incompletas',
    icon: CircleAlert,
  },
}

type IncidentFilter =
  | 'all'
  | LaboratoryIncidentType

type SeverityFilter =
  | 'all'
  | 'danger'
  | 'warning'

const selectClassName =
  'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm'

export default function IncidentsPage({
  role,
  profile,
  onNavigate,
}: IncidentsPageProps) {
  const { state, updateState } = useDemo()

  const [weekOffset, setWeekOffset] =
    useState(0)

  const [typeFilter, setTypeFilter] =
    useState<IncidentFilter>('all')

  const [severityFilter, setSeverityFilter] =
    useState<SeverityFilter>('all')

  const [laboratoryId, setLaboratoryId] =
    useState('all')

  const isSupport =
    role === 'support-coordinator'

  const referenceDate = addDays(
    state.now,
    weekOffset * 7
  )

  const laboratories =
    getAccessibleLaboratories(
      state,
      role,
      profile.id
    )

  const incidents = getLaboratoryIncidents(
    state,
    role,
    profile.id,
    referenceDate
  )

  const laboratoryIncidents = incidents.filter(
    (incident) =>
      laboratoryId === 'all' ||
      incident.laboratoryId === laboratoryId
  )

  const critical = laboratoryIncidents.filter(
    (incident) =>
      incident.severity === 'danger'
  ).length

  const warnings = laboratoryIncidents.filter(
    (incident) =>
      incident.severity === 'warning'
  ).length

  const visibleIncidents =
    laboratoryIncidents.filter(
      (incident) =>
        (
          typeFilter === 'all' ||
          incident.type === typeFilter
        ) &&
        (
          severityFilter === 'all' ||
          incident.severity === severityFilter
        )
    )

  function getIncidentRoute(
    type: LaboratoryIncidentType
  ): string {
    switch (type) {
      case 'MACHINE_FAILURE':
        return isSupport
          ? 'all-machines'
          : 'lab-machines'

      case 'WEEKLY_EXCESS':
        return 'payments'

      case 'INCOMPLETE_ATTENDANCE':
        return isSupport
          ? 'payments'
          : 'lab-schedules'

      case 'CANCELLED_RESERVATION':
        return isSupport
          ? 'all-machines'
          : 'lab-machines'

      default:
        return isSupport
          ? 'all-schedules'
          : 'lab-schedules'
    }
  }

  function resetFilters() {
    setTypeFilter('all')
    setSeverityFilter('all')
    setLaboratoryId('all')
  }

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
          No tenés permisos para consultar incidencias.
        </p>
      </section>
    )
  }

  return (
    <section className="space-y-6">
      <OperationalNotices userId={profile.id} />

      <PageHeader
        eyebrow={profile.label}
        title="Incidencias"
        description="Supervisá los eventos operativos y las situaciones que requieren revisión."
        actions={
          <Button
            variant="outline"
            onPress={() =>
              updateState(processDemoEvents)
            }
          >
            <RefreshCw size={17} />
            Actualizar eventos
          </Button>
        }
      />

      {/* Summary */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        <StatCard
          label="Total de incidencias"
          value={laboratoryIncidents.length}
          icon={Bell}
        />

        <StatCard
          label="Requieren atención"
          value={critical}
          description="Averías, ausencias e inconsistencias"
          icon={CircleAlert}
          tone={
            critical > 0
              ? 'danger'
              : 'success'
          }
        />

        <StatCard
          label="Advertencias"
          value={warnings}
          description="Eventos y registros informativos"
          icon={AlertTriangle}
          tone={
            warnings > 0
              ? 'warning'
              : 'neutral'
          }
        />

      </div>

      {/* Filters */}

      <Card className="border border-border bg-surface shadow-none">
        <Card.Content className="gap-5 p-5">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>
              <h2 className="font-semibold">
                Semana de consulta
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

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

            <label className="block space-y-2">

              <span className="text-sm font-medium">
                Laboratorio
              </span>

              <select
                value={laboratoryId}
                onChange={(event) =>
                  setLaboratoryId(
                    event.target.value
                  )
                }
                className={selectClassName}
              >
                <option value="all">
                  Todos los accesibles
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

            <label className="block space-y-2">

              <span className="text-sm font-medium">
                Tipo de incidencia
              </span>

              <select
                value={typeFilter}
                onChange={(event) =>
                  setTypeFilter(
                    event.target.value as IncidentFilter
                  )
                }
                className={selectClassName}
              >

                <option value="all">
                  Todos los tipos
                </option>

                {Object.entries(
                  incidentConfig
                )
                  .filter(
                    ([type]) =>
                      isSupport ||
                      type !== 'WEEKLY_EXCESS'
                  )
                  .map(([type, config]) => (
                    <option
                      key={type}
                      value={type}
                    >
                      {config.label}
                    </option>
                  ))}

              </select>

            </label>

            <label className="block space-y-2">

              <span className="text-sm font-medium">
                Prioridad
              </span>

              <select
                value={severityFilter}
                onChange={(event) =>
                  setSeverityFilter(
                    event.target.value as SeverityFilter
                  )
                }
                className={selectClassName}
              >
                <option value="all">
                  Todas las prioridades
                </option>

                <option value="danger">
                  Requieren atención
                </option>

                <option value="warning">
                  Advertencias
                </option>
              </select>

            </label>

          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">

            <p className="text-xs text-muted">
              Las averías representan el estado actual.
              Los demás registros corresponden a la
              semana seleccionada.
            </p>

            <Button
              variant="outline"
              size="sm"
              onPress={resetFilters}
            >
              Limpiar filtros
            </Button>

          </div>

        </Card.Content>
      </Card>

      {/* Incidents list */}

      <Card className="border border-border bg-surface shadow-none">
        <Card.Content className="gap-5 p-5">

          <div>

            <h2 className="text-lg font-semibold">
              Registro de incidencias
            </h2>

            <p className="mt-1 text-sm text-muted">
              {visibleIncidents.length} registros encontrados
            </p>

          </div>

          {visibleIncidents.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-12 text-center">

              <CheckCircle2
                size={36}
                className="text-success"
              />

              <h3 className="font-medium">
                No hay incidencias para mostrar
              </h3>

              <p className="text-sm text-muted">
                No existen registros que coincidan
                con los filtros seleccionados.
              </p>

            </div>
          ) : (
            <div className="space-y-3">

              {visibleIncidents.map((incident) => {
                const config =
                  incidentConfig[incident.type]

                const IncidentIcon =
                  config.icon

                const laboratory =
                  laboratories.find(
                    (item) =>
                      item.id === incident.laboratoryId
                  )

                const isCritical =
                  incident.severity === 'danger'

                return (
                  <div
                    key={incident.id}
                    className={`space-y-4 rounded-xl border p-4 ${
                      isCritical
                        ? 'border-danger/20'
                        : 'border-warning/20'
                    }`}
                  >

                    <div className="flex items-start gap-3">

                      <div
                        className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${
                          isCritical
                            ? 'bg-danger/10 text-danger'
                            : 'bg-warning/10 text-warning'
                        }`}
                      >
                        <IncidentIcon size={23} />
                      </div>

                      <div className="min-w-0 flex-1">

                        <div className="flex flex-wrap items-center gap-2">

                          <h3 className="font-semibold">
                            {incident.title}
                          </h3>

                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                              isCritical
                                ? 'bg-danger/10 text-danger'
                                : 'bg-warning/10 text-warning'
                            }`}
                          >
                            {isCritical
                              ? 'Atención'
                              : 'Advertencia'}
                          </span>

                        </div>

                        <p className="mt-2 text-sm text-muted">
                          {incident.description}
                        </p>

                      </div>

                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">

                      <div className="space-y-1 text-xs text-muted">

                        <p>
                          {laboratory?.name ??
                            'Ámbito institucional'}
                        </p>

                        <p>
                          {incident.date
                            ? formatDateTime(
                                incident.date
                              )
                            : 'Fecha de avería no registrada'}
                        </p>

                      </div>

                      <Button
                        variant="outline"
                        size="sm"
                        onPress={() =>
                          onNavigate(
                            getIncidentRoute(
                              incident.type
                            )
                          )
                        }
                      >
                        Consultar módulo
                        <ArrowRight size={15} />
                      </Button>

                    </div>

                  </div>
                )
              })}

            </div>
          )}

          <p className="text-xs leading-relaxed text-muted">
            Las incidencias se obtienen del estado
            actual y de los registros existentes.
            Consultar un módulo no modifica ni elimina
            sus registros.
          </p>

        </Card.Content>
      </Card>

    </section>
  )
}
