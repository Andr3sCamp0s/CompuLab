import { useState } from 'react'

import { Button, Card } from '@heroui/react'

import {
  Monitor,
  MonitorX,
  MonitorCheck,
  Wrench,
  AlertTriangle,
  Building2,
  Search,
  CheckCircle2,
  CalendarX,
  Clock3,
  X,
} from 'lucide-react'

import type {
  Role,
  Profile,
} from '../../domain/roles'

import type {
  MachineStatus,
} from '../../domain/laboratories'

import { useDemo } from '../../context/useDemo'

import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import StatusChip from '../../components/common/StatusChip'

import {
  getAccessibleMachineLaboratories,
  getAccessibleMachines,
  getMachineStats,
  getMachineActiveReservations,
  getMachineAffectedReservations,
  getMachineCancelledReservations,
} from '../../services/machines/machineSelectors'

import {
  canReportMachineFailure,
  canRegisterMachineRepair,
  reportMachineFailure,
  registerMachineRepair,
} from '../../services/machines/machineService'

import {
  formatDate,
  formatTime,
} from '../../utils/dates'

type MachinesPageProps = {
  role: Role
  profile: Profile
}

type MachineFilter =
  | 'all'
  | MachineStatus

type MachineOperation =
  | 'failure'
  | 'repair'

type OperationFeedback = {
  machineId: string
  expectedStatus: MachineStatus
  affectedReservationIds: string[]
}

const inputClassName =
  'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground'

export default function MachinesPage({
  role,
  profile,
}: MachinesPageProps) {
  const { state, updateState } = useDemo()

  const [selectedUserId, setSelectedUserId] = useState(profile.id)
  const actorId = role === 'assistant' ? selectedUserId : profile.id

  const [campusId, setCampusId] =
    useState('all')

  const [laboratoryId, setLaboratoryId] =
    useState('all')

  const [statusFilter, setStatusFilter] =
    useState<MachineFilter>('all')

  const [search, setSearch] =
    useState('')

  const [selectedMachineId, setSelectedMachineId] =
    useState<string | null>(null)

  const [pendingOperation, setPendingOperation] =
    useState<MachineOperation | null>(null)

  const [feedback, setFeedback] =
    useState<OperationFeedback | null>(null)

  const [error, setError] =
    useState('')

  const accessibleLaboratories =
    getAccessibleMachineLaboratories(
      state,
      role,
      actorId
    )

  const accessibleMachines =
    getAccessibleMachines(
      state,
      role,
      actorId
    )

  const accessibleCampuses = state.campuses.filter(
    (campus) =>
      accessibleLaboratories.some(
        (laboratory) =>
          laboratory.campusId === campus.id
      )
  )

  const campusLaboratories =
    accessibleLaboratories.filter(
      (laboratory) =>
        campusId === 'all' ||
        laboratory.campusId === campusId
    )

  const visibleLaboratories =
    campusLaboratories.filter(
      (laboratory) =>
        laboratoryId === 'all' ||
        laboratory.id === laboratoryId
    )

  const visibleLaboratoryIds = new Set(
    visibleLaboratories.map(
      (laboratory) => laboratory.id
    )
  )

  const visibleMachines = accessibleMachines.filter(
    (machine) => {
      const matchesLaboratory =
        visibleLaboratoryIds.has(
          machine.laboratoryId
        )

      const matchesStatus =
        statusFilter === 'all' ||
        machine.status === statusFilter

      const laboratory = state.laboratories.find(
        (item) =>
          item.id === machine.laboratoryId
      )

      const searchValue =
        search.trim().toLowerCase()

      const matchesSearch =
        searchValue === '' ||
        machine.identifier
          .toLowerCase()
          .includes(searchValue) ||
        machine.id
          .toLowerCase()
          .includes(searchValue) ||
        Boolean(
          laboratory?.name
            .toLowerCase()
            .includes(searchValue)
        )

      return (
        matchesLaboratory &&
        matchesStatus &&
        matchesSearch
      )
    }
  )

  const stats = getMachineStats(
    state,
    [...visibleLaboratoryIds]
  )

  const selectedMachine = accessibleMachines.find(
    (machine) =>
      machine.id === selectedMachineId
  )

  const selectedLaboratory = state.laboratories.find(
    (laboratory) =>
      laboratory.id === selectedMachine?.laboratoryId
  )

  const selectedCampus = state.campuses.find(
    (campus) =>
      campus.id === selectedLaboratory?.campusId
  )

  const activeReservations = selectedMachine
    ? getMachineActiveReservations(
        state,
        selectedMachine.id
      )
    : []

  const affectedReservations = selectedMachine
    ? getMachineAffectedReservations(
        state,
        selectedMachine.id
      )
    : []

  const cancelledReservations = selectedMachine
    ? getMachineCancelledReservations(
        state,
        selectedMachine.id
      )
    : []

  const reservationsInUse =
    activeReservations.filter(
      (reservation) =>
        reservation.status === 'EN_USO'
    )

  const machineAction = selectedMachine
    ? { actorId, actorRole: role, machineId: selectedMachine.id }
    : null

  const canReport = machineAction !== null &&
    canReportMachineFailure(state, machineAction)
  const canRepair = machineAction !== null &&
    canRegisterMachineRepair(state, machineAction)

  const feedbackConfirmed =
    feedback !== null &&
    state.machines.some(
      (machine) =>
        machine.id === feedback.machineId &&
        machine.status === feedback.expectedStatus
    ) &&
    feedback.affectedReservationIds.every(
      (id) =>
        state.reservations.some(
          (reservation) =>
            reservation.id === id &&
            reservation.status === 'CANCELADA' &&
            reservation.cancellationReason ===
              'MAQUINA_FUERA_DE_SERVICIO'
        )
    )

  function clearSelection() {
    setSelectedMachineId(null)
    setPendingOperation(null)
    setError('')
  }

  function handleCampusChange(value: string) {
    setCampusId(value)
    setLaboratoryId('all')
    clearSelection()
  }

  function handleLaboratoryChange(value: string) {
    setLaboratoryId(value)
    clearSelection()
  }

  function handleSelectMachine(machineId: string) {
    setSelectedMachineId(machineId)
    setPendingOperation(null)
    setError('')
  }

  function handleOperation() {
    if (!selectedMachine || !pendingOperation) {
      return
    }

    setError('')
    setFeedback(null)

    const input = {
      actorId,
      actorRole: role,
      machineId: selectedMachine.id,
    }

    const operation =
      pendingOperation === 'failure'
        ? reportMachineFailure
        : registerMachineRepair

    const result = operation(
      state,
      input
    )

    if (!result.ok) {
      setError(result.error.message)
      return
    }

    setFeedback({
      machineId: result.machine.id,
      expectedStatus: result.machine.status,
      affectedReservationIds:
        result.affectedReservations.map(
          (reservation) => reservation.id
        ),
    })

    updateState((previousState) => {
      const latestResult = operation(
        previousState,
        input
      )

      return latestResult.ok
        ? latestResult.state
        : previousState
    })

    setPendingOperation(null)
  }

  if (
    role !== 'assistant' &&
    role !== 'lab-coordinator' &&
    role !== 'support-coordinator'
  ) {
    return (
      <section className="rounded-xl border border-border bg-surface p-6">
        <h1 className="font-semibold">
          Acceso restringido
        </h1>

        <p className="mt-2 text-sm text-muted">
          No tenés permisos para administrar máquinas.
        </p>
      </section>
    )
  }

  return (
    <section className="space-y-6">

      <PageHeader
        eyebrow={profile.label}
        title="Gestión de máquinas"
        description="Consultá el estado de los equipos y administrá las incidencias de los laboratorios."
      />

      {role === 'assistant' && (
        <Card className="border border-border bg-surface shadow-none">
          <Card.Content className="gap-3 p-5">
            <label className="space-y-2">
              <span className="text-sm font-semibold">Asistente de demostración</span>
              <select
                value={selectedUserId}
                className={inputClassName}
                onChange={(event) => {
                  setSelectedUserId(event.target.value)
                  setCampusId('all')
                  setLaboratoryId('all')
                  setFeedback(null)
                  clearSelection()
                }}
              >
                {state.assistants.map(assistant => (
                  <option key={assistant.id} value={assistant.userId}>
                    {assistant.name}{assistant.status === 'INACTIVO' ? ' · Inactivo' : ''}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-xs text-muted">
              El reporte requiere un turno en curso y una entrada registrada.
              La identidad seleccionada es local a esta pantalla.
            </p>
          </Card.Content>
        </Card>
      )}

      {/* Operation feedback */}

      {feedback && (
        <div
          role="status"
          className={`flex items-start gap-3 rounded-xl border p-4 ${
            feedbackConfirmed
              ? 'border-success/30 bg-success/10'
              : 'border-warning/30 bg-warning/10'
          }`}
        >

          {feedbackConfirmed ? (
            <CheckCircle2
              size={23}
              className="shrink-0 text-success"
            />
          ) : (
            <AlertTriangle
              size={23}
              className="shrink-0 text-warning"
            />
          )}

          <div className="flex-1">

            <p className="font-semibold">
              {feedbackConfirmed
                ? feedback.expectedStatus ===
                  'FUERA_DE_SERVICIO'
                  ? 'Avería registrada correctamente'
                  : 'Reparación registrada correctamente'
                : 'La operación no se refleja completamente en el estado'}
            </p>

            {feedbackConfirmed && (
              <p className="mt-1 text-sm">

                {feedback.expectedStatus ===
                  'FUERA_DE_SERVICIO'
                  ? `${feedback.affectedReservationIds.length} reservas pendientes fueron canceladas.`
                  : 'El equipo está disponible para nuevas reservas.'}

              </p>
            )}

          </div>

          <button
            type="button"
            aria-label="Cerrar mensaje"
            onClick={() => setFeedback(null)}
          >
            <X size={18} />
          </button>

        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl bg-danger/10 p-4 text-sm text-danger"
        >

          <AlertTriangle size={20} />

          {error}

        </div>
      )}

      {/* Statistics */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          label="Máquinas registradas"
          value={stats.total}
          description="Laboratorios seleccionados"
          icon={Monitor}
        />

        <StatCard
          label="Operativas"
          value={stats.operational}
          description="Equipos en funcionamiento"
          icon={MonitorCheck}
          tone="success"
        />

        <StatCard
          label="Fuera de servicio"
          value={stats.unavailable}
          description="Equipos con averías"
          icon={MonitorX}
          tone={
            stats.unavailable > 0
              ? 'danger'
              : 'neutral'
          }
        />

        <StatCard
          label="Disponibilidad operativa"
          value={`${stats.operationalPercentage}%`}
          description="No equivale a disponibilidad de reserva"
          icon={CheckCircle2}
          tone="primary"
        />

      </div>

      {/* Filters */}

      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-4 p-5">

          <div>

            <h2 className="font-semibold">
              Filtrar equipos
            </h2>

            <p className="mt-1 text-sm text-muted">
              Consultá únicamente los laboratorios
              a los que tenés acceso.
            </p>

          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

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

                <option value="all">
                  Todos los campus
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

                <option value="all">
                  Todos los laboratorios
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

            <label className="block space-y-2">

              <span className="text-sm font-medium">
                Estado
              </span>

              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(
                    event.target.value as MachineFilter
                  )
                  clearSelection()
                }}
                className={inputClassName}
              >

                <option value="all">
                  Todos los estados
                </option>

                <option value="DISPONIBLE">
                  Operativas
                </option>

                <option value="FUERA_DE_SERVICIO">
                  Fuera de servicio
                </option>

              </select>

            </label>

            <label className="block space-y-2">

              <span className="text-sm font-medium">
                Buscar máquina
              </span>

              <div className="relative">

                <Search
                  size={17}
                  className="pointer-events-none absolute left-3 top-3 text-muted"
                />

                <input
                  type="search"
                  value={search}
                  placeholder="PC-01, laboratorio..."
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  className={`${inputClassName} pl-9`}
                />

              </div>

            </label>

          </div>

        </Card.Content>

      </Card>

      {/* Machine list */}

      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-5 p-5">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>

              <h2 className="text-lg font-semibold">
                Equipos registrados
              </h2>

              <p className="mt-1 text-sm text-muted">
                Seleccioná una máquina para consultar
                su estado y sus reservas.
              </p>

            </div>

            <span className="rounded-lg bg-background px-3 py-2 text-xs font-medium text-muted">
              {visibleMachines.length} equipos
            </span>

          </div>

          {visibleMachines.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-10 text-center">

              <Monitor size={34} className="text-muted" />

              <p className="text-sm text-muted">
                No hay máquinas que coincidan
                con los filtros seleccionados.
              </p>

            </div>
          ) : (
            visibleLaboratories.map(
              (laboratory) => {
                const machines = visibleMachines.filter(
                  (machine) =>
                    machine.laboratoryId ===
                    laboratory.id
                )

                if (machines.length === 0) {
                  return null
                }

                const campus = state.campuses.find(
                  (item) =>
                    item.id === laboratory.campusId
                )

                return (
                  <div
                    key={laboratory.id}
                    className="space-y-3 border-t border-border pt-5"
                  >

                    <div className="flex items-center gap-2">

                      <Building2
                        size={19}
                        className="text-accent"
                      />

                      <div>

                        <h3 className="text-sm font-semibold">
                          {laboratory.name}
                        </h3>

                        <p className="text-xs text-muted">
                          {campus?.name}
                        </p>

                      </div>

                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">

                      {machines.map((machine) => {
                        const isOperational =
                          machine.status === 'DISPONIBLE'

                        const isSelected =
                          selectedMachineId ===
                          machine.id

                        const reservations =
                          getMachineActiveReservations(
                            state,
                            machine.id
                          )

                        const MachineIcon =
                          isOperational
                            ? Monitor
                            : MonitorX

                        return (
                          <button
                            key={machine.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() =>
                              handleSelectMachine(
                                machine.id
                              )
                            }
                            className={`flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border p-3 text-center transition-colors ${
                              isSelected
                                ? 'border-accent bg-accent/10 ring-1 ring-accent'
                                : isOperational
                                  ? 'border-success/30 bg-success/5 hover:border-success'
                                  : 'border-danger/30 bg-danger/5 hover:border-danger'
                            }`}
                          >

                            <MachineIcon
                              size={29}
                              className={
                                isOperational
                                  ? 'text-success'
                                  : 'text-danger'
                              }
                            />

                            <p className="text-sm font-semibold">
                              {machine.identifier}
                            </p>

                            <p
                              className={`text-xs ${
                                isOperational
                                  ? 'text-success'
                                  : 'text-danger'
                              }`}
                            >
                              {isOperational
                                ? 'Operativa'
                                : 'Fuera de servicio'}
                            </p>

                            <p className="text-xs text-muted">
                              {reservations.length} reservas activas
                            </p>

                          </button>
                        )
                      })}

                    </div>

                  </div>
                )
              }
            )
          )}

        </Card.Content>

      </Card>

      {/* Selected machine */}

      {selectedMachine && (
        <Card className="border border-accent/30 bg-surface shadow-none">

          <Card.Content className="gap-5 p-5 sm:p-6">

            <div className="flex flex-wrap items-start gap-4">

              <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">

                <Monitor size={30} />

              </div>

              <div className="min-w-0 flex-1">

                <h2 className="text-xl font-semibold">
                  {selectedMachine.identifier}
                </h2>

                <p className="mt-1 text-sm text-muted">
                  {selectedLaboratory?.name}
                  {' · '}
                  {selectedCampus?.name}
                </p>

                <p className="mt-1 text-xs text-muted">
                  {selectedMachine.id}
                </p>

              </div>

              <StatusChip
                status={selectedMachine.status}
              />

              <button
                type="button"
                aria-label="Cerrar detalle"
                onClick={clearSelection}
              >
                <X size={19} />
              </button>

            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

              <div className="rounded-xl border border-border bg-background p-4">

                <p className="text-xs text-muted">
                  Reservas pendientes
                </p>

                <p className="mt-2 text-2xl font-semibold">
                  {affectedReservations.length}
                </p>

              </div>

              <div className="rounded-xl border border-border bg-background p-4">

                <p className="text-xs text-muted">
                  Sesiones en uso
                </p>

                <p className="mt-2 text-2xl font-semibold">
                  {reservationsInUse.length}
                </p>

              </div>

              <div className="rounded-xl border border-border bg-background p-4">

                <p className="text-xs text-muted">
                  Cancelaciones por avería
                </p>

                <p className="mt-2 text-2xl font-semibold">
                  {cancelledReservations.length}
                </p>

              </div>

            </div>

            {activeReservations.length > 0 && (
              <div className="space-y-3">

                <h3 className="text-sm font-semibold">
                  Reservas activas del equipo
                </h3>

                <div className="divide-y divide-border rounded-xl border border-border px-4">

                  {activeReservations.map(
                    (reservation) => (
                      <div
                        key={reservation.id}
                        className="flex flex-wrap items-center gap-3 py-4"
                      >

                        <Clock3
                          size={19}
                          className="text-muted"
                        />

                        <div className="min-w-0 flex-1">

                          <p className="break-all text-xs font-medium">
                            {reservation.id}
                          </p>

                          <p className="mt-1 text-xs text-muted">

                            {formatDate(
                              reservation.startAt
                            )}

                            {' · '}

                            {formatTime(
                              reservation.startAt
                            )}

                            {' – '}

                            {formatTime(
                              reservation.endAt
                            )}

                          </p>

                        </div>

                        <StatusChip
                          status={reservation.status}
                        />

                      </div>
                    )
                  )}

                </div>

              </div>
            )}

            {reservationsInUse.length > 0 && (
              <div className="flex items-start gap-3 rounded-xl bg-warning/10 p-4 text-sm text-warning">

                <AlertTriangle
                  size={20}
                  className="shrink-0"
                />

                <p>
                  Existe una sesión en uso.
                  Las averías impiden nuevas reservas,
                  pero las sesiones actuales requieren
                  atención del personal responsable.
                </p>

              </div>
            )}

            {/* Cancellation history */}

            {cancelledReservations.length > 0 && (
              <div className="space-y-3">

                <h3 className="text-sm font-semibold">
                  Reservas canceladas por averías
                </h3>

                {cancelledReservations.map(
                  (reservation) => (
                    <div
                      key={reservation.id}
                      className="flex flex-wrap items-center gap-3 rounded-xl bg-danger/5 p-3"
                    >

                      <CalendarX
                        size={19}
                        className="text-danger"
                      />

                      <div className="min-w-0 flex-1">

                        <p className="break-all text-xs font-medium">
                          {reservation.id}
                        </p>

                        <p className="mt-1 text-xs text-muted">
                          {formatDate(
                            reservation.startAt
                          )}
                          {' · '}
                          {formatTime(
                            reservation.startAt
                          )}
                        </p>

                      </div>

                      <StatusChip
                        status="CANCELADA"
                      />

                    </div>
                  )
                )}

              </div>
            )}

            {/* Machine operations */}

            {pendingOperation ? (
              <div className="space-y-4 rounded-xl border border-warning/30 bg-warning/5 p-4">

                <div className="flex items-start gap-3">

                  <AlertTriangle
                    size={22}
                    className="shrink-0 text-warning"
                  />

                  <div>

                    <h3 className="font-semibold">

                      {pendingOperation === 'failure'
                        ? 'Confirmar reporte de avería'
                        : 'Confirmar reparación'}

                    </h3>

                    <p className="mt-2 text-sm text-muted">

                      {pendingOperation === 'failure'
                        ? `La máquina quedará fuera de servicio y se cancelarán ${affectedReservations.length} reservas pendientes.`
                        : 'La máquina volverá a estar operativa. Las reservas canceladas no serán restauradas.'}

                    </p>

                  </div>

                </div>

                <div className="flex flex-wrap justify-end gap-2">

                  <Button
                    variant="outline"
                    onPress={() =>
                      setPendingOperation(null)
                    }
                  >
                    Cancelar
                  </Button>

                  <Button
                    variant="primary"
                    onPress={handleOperation}
                  >
                    Confirmar
                  </Button>

                </div>

              </div>
            ) : (
              <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">

                {selectedMachine.status ===
                  'DISPONIBLE' && canReport && (
                    <Button
                      variant="outline"
                      onPress={() =>
                        setPendingOperation(
                          'failure'
                        )
                      }
                    >
                      <AlertTriangle size={17} />
                      Reportar avería
                    </Button>
                  )}

                {selectedMachine.status === 'DISPONIBLE' && !canReport && (
                  <p className="text-sm text-muted">
                    Solo el asistente de turno con entrada registrada puede reportar averías.
                  </p>
                )}

                {selectedMachine.status ===
                  'FUERA_DE_SERVICIO' &&
                  canRepair && (
                    <Button
                      variant="primary"
                      onPress={() =>
                        setPendingOperation(
                          'repair'
                        )
                      }
                    >
                      <Wrench size={17} />
                      Registrar reparación
                    </Button>
                  )}

                {selectedMachine.status ===
                  'FUERA_DE_SERVICIO' &&
                  !canRepair && (
                    <p className="text-sm text-muted">
                      No tenés permisos para registrar esta reparación.
                    </p>
                  )}

              </div>
            )}

          </Card.Content>

        </Card>
      )}

    </section>
  )
}
