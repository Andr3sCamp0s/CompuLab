import type { Navigate } from '../../domain/navigation'
import { useState } from 'react'
import { Card, Button, Chip } from '@heroui/react'

import {
  Building2,
  Users,
  Monitor,
  AlertTriangle,
  CalendarClock,
  ArrowRight,
  CheckCircle2,
  DoorOpen,
  DoorClosed,
} from 'lucide-react'

import { useDemo } from '../../context/useDemo'

import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import StatusChip from '../../components/common/StatusChip'

import EquipmentChart from '../../features/dashboard/EquipmentChart'

import {
  getDashboardStats,
} from '../../features/dashboard/dashboardSelectors'

import {
  formatDateTime,
  formatDate,
  formatTime,
} from '../../utils/dates'

type SupportDashboardProps = {
  onNavigate: Navigate
}

export default function SupportDashboard({
  onNavigate,
}: SupportDashboardProps) {
  const { state } = useDemo()

  const [campusId, setCampusId] = useState('all')

  const stats = getDashboardStats(
    state,
    campusId
  )

  const chartData = stats.laboratoryStats.map(
    (laboratory) => ({
      name: laboratory.name.replace(
        'Laboratorio',
        'Lab.'
      ),
      operational: laboratory.operational,
      unavailable: laboratory.unavailable,
    })
  )

  return (
    <section className="space-y-6">

      {/* Page header */}

      <PageHeader
        eyebrow="Coordinación de soporte"
        title="Resumen general"
        description="Supervisá la operación y el estado de los laboratorios."
        actions={
          <select
            aria-label="Filtrar por campus"
            value={campusId}
            onChange={(event) =>
              setCampusId(event.target.value)
            }
            className="rounded-lg border border-border bg-surface px-4 py-2.5 text-sm text-foreground"
          >
            <option value="all">
              Todos los campus
            </option>

            {state.campuses.map((campus) => (
              <option
                key={campus.id}
                value={campus.id}
              >
                {campus.name}
              </option>
            ))}
          </select>
        }
      />

      {/* Demo date */}

      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">

        <CalendarClock
          size={17}
          aria-hidden="true"
        />

        <span className="capitalize">
          {formatDateTime(state.now)}
        </span>

        <Chip
          color="default"
          variant="soft"
          size="sm"
        >
          <Chip.Label>
            Fecha de referencia
          </Chip.Label>
        </Chip>

      </div>

      {/* Indicators */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          label="Laboratorios"
          value={stats.totalLaboratories}
          description={`${stats.openLaboratories} abiertos actualmente`}
          icon={Building2}
        />

        <StatCard
          label="Asistentes activos"
          value={stats.activeAssistants}
          description={`De ${stats.totalAssistants} asistentes registrados`}
          icon={Users}
        />

        <StatCard
          label="Equipos operativos"
          value={`${stats.operationalMachines} / ${stats.totalMachines}`}
          description={`${stats.operationalPercentage}% en servicio · ${stats.unavailableMachines} en avería`}
          icon={Monitor}
          tone="success"
        />

        <StatCard
          label="Incidencias semanales"
          value={stats.incidents.length}
          description={`${stats.unassignedShifts} sin asignar · ${stats.uncoveredShifts} no cubiertos`}
          icon={AlertTriangle}
          tone={
            stats.incidents.length > 0
              ? 'warning'
              : 'success'
          }
        />

      </div>

      {/* Schedule incidents */}

      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-4 p-5">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>
              <h2 className="font-semibold text-foreground">
                Requieren atención
              </h2>

              <p className="mt-1 text-sm text-muted">
                Incidencias de horarios de la semana actual.
              </p>
            </div>

            <Button
              variant="outline"
              size="sm"
              onPress={() =>
                onNavigate('all-schedules', { campusId })
              }
            >
              Ver horarios
              <ArrowRight size={15} />
            </Button>

          </div>

          {stats.incidents.length === 0 ? (

            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border py-10 text-center">

              <CheckCircle2
                size={28}
                className="text-success"
                aria-hidden="true"
              />

              <p className="font-medium text-foreground">
                No hay incidencias de horario
              </p>

              <p className="text-sm text-muted">
                No se encontraron turnos sin asignar o no cubiertos esta semana.
              </p>

            </div>

          ) : (

            <div className="divide-y divide-border">

              {stats.incidents.map((shift) => {
                const laboratory =
                  state.laboratories.find(
                    (item) =>
                      item.id === shift.laboratoryId
                  )

                return (
                  <div
                    key={shift.id}
                    className="flex flex-wrap items-center gap-3 py-4"
                  >

                    <div
                      className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
                        shift.status === 'NO_CUBIERTO'
                          ? 'bg-danger/10 text-danger'
                          : 'bg-warning/10 text-warning'
                      }`}
                    >

                      <AlertTriangle
                        size={20}
                        aria-hidden="true"
                      />

                    </div>

                    <div className="min-w-0 flex-1">

                      <p className="text-sm font-semibold text-foreground">
                        {laboratory?.name ??
                          'Laboratorio'}
                      </p>

                      <p className="mt-1 text-xs text-muted">
                        {formatDate(shift.startAt)}
                        {' · '}
                        {formatTime(shift.startAt)}
                        {' – '}
                        {formatTime(shift.endAt)}
                      </p>

                    </div>

                    <StatusChip status={shift.status} />

                  </div>
                )
              })}

            </div>

          )}

        </Card.Content>

      </Card>

      {/* Chart and laboratory status */}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">

        <div className="min-w-0 xl:col-span-3">
          <EquipmentChart data={chartData} />
        </div>

        <Card className="min-w-0 border border-border bg-surface shadow-none xl:col-span-2">

          <Card.Content className="gap-4 p-5">

            <div>
              <h2 className="font-semibold text-foreground">
                Estado de laboratorios
              </h2>

              <p className="mt-1 text-sm text-muted">
                Apertura y equipos operativos.
              </p>
            </div>

            <div className="divide-y divide-border">

              {stats.laboratoryStats.map(
                (laboratory) => {

                  const DoorIcon = laboratory.isOpen
                    ? DoorOpen
                    : DoorClosed

                  return (
                    <div
                      key={laboratory.id}
                      className="flex items-center gap-3 py-4"
                    >

                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-background text-muted">
                        <DoorIcon
                          size={20}
                          aria-hidden="true"
                        />
                      </div>

                      <div className="min-w-0 flex-1">

                        <p className="text-sm font-semibold text-foreground">
                          {laboratory.name}
                        </p>

                        <p className="mt-1 text-xs text-muted">
                          {laboratory.campusName}
                        </p>

                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1">

                        <Chip
                          color={
                            laboratory.isOpen
                              ? 'success'
                              : 'default'
                          }
                          variant="soft"
                          size="sm"
                        >
                          <Chip.Label>
                            {laboratory.isOpen
                              ? 'Abierto'
                              : 'Cerrado'}
                          </Chip.Label>
                        </Chip>

                        <span className="text-xs tabular-nums text-muted">
                          {laboratory.operational}/
                          {laboratory.total} equipos
                        </span>

                      </div>

                    </div>
                  )
                }
              )}

              {stats.laboratoryStats.length === 0 && (
                <p className="py-4 text-sm text-muted">
                  No hay laboratorios registrados.
                </p>
              )}

            </div>

            <Button
              variant="outline"
              onPress={() =>
                onNavigate('laboratories', { campusId })
              }
            >
              Ver laboratorios
              <ArrowRight size={16} />
            </Button>

          </Card.Content>

        </Card>

      </div>

    </section>
  )
}
