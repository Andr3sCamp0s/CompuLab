import { useState } from 'react'
import { Button, Card } from '@heroui/react'

import {
  Users,
  GraduationCap,
  CalendarClock,
  CheckCircle2,
  Plus,
  Clock3,
} from 'lucide-react'

import type {
  Role,
  Profile,
} from '../../domain/roles'

import type {
  AssistantCategory,
} from '../../domain/assistants'

import type {
  DemoState,
} from '../../domain/state'

import { useDemo } from '../../context/useDemo'

import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import StatusChip from '../../components/common/StatusChip'

import {
  getRecruitmentCalls,
  getRecruitmentStats,
  getCallApplications,
  getApplicationInterview,
  isCallOpen,
} from '../../services/recruitment/recruitmentSelectors'

import {
  createRecruitmentCall,
  closeRecruitmentCall,
  scheduleInterview,
  completeInterview,
  decideApplication,
} from '../../services/recruitment/recruitmentService'

import type {
  RecruitmentResult,
} from '../../services/recruitment/recruitmentService'

import {
  advanceDemoClock,
} from '../../services/clock/demoClockService'

import {
  formatDateTime,
  getLocalDateKey,
} from '../../utils/dates'

type RecruitmentPageProps = {
  role: Role
  profile: Profile
}

const inputClassName =
  'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm'

const dayLabels: Record<string, string> = {
  MONDAY: 'Lunes',
  TUESDAY: 'Martes',
  WEDNESDAY: 'Miércoles',
  THURSDAY: 'Jueves',
  FRIDAY: 'Viernes',
  SATURDAY: 'Sábado',
  SUNDAY: 'Domingo',
}

function localDateTime(value: string) {
  return value
    ? `${value}:00-06:00`
    : ''
}

export default function RecruitmentPage({
  role,
  profile,
}: RecruitmentPageProps) {
  const { state, updateState } = useDemo()

  const calls = getRecruitmentCalls(state)

  const [callId, setCallId] =
    useState(calls[0]?.id ?? '')

  const [selectedApplicationId, setSelectedApplicationId] =
    useState<string | null>(null)

  const [showCreateCall, setShowCreateCall] =
    useState(false)

  const [title, setTitle] = useState('')

  const [year, setYear] = useState(
    String(
      Number(getLocalDateKey(state.now).slice(0, 4)) + 1
    )
  )

  const [semester, setSemester] =
    useState<1 | 2>(1)

  const [opensAt, setOpensAt] =
    useState('')

  const [closesAt, setClosesAt] =
    useState('')

  const [interviewDate, setInterviewDate] =
    useState('')

  const [interviewResult, setInterviewResult] =
    useState('')

  const [category, setCategory] =
    useState<AssistantCategory>('A')

  const [weeklyLimit, setWeeklyLimit] =
    useState('12')

  const [statusFilter, setStatusFilter] =
    useState('all')

  const [error, setError] = useState('')

  const [feedback, setFeedback] =
    useState<{
      message: string
      verify: (state: DemoState) => boolean
    } | null>(null)

  const selectedCall = calls.find(
    (call) => call.id === callId
  )

  const applications = getCallApplications(
    state,
    callId
  )

  const stats = getRecruitmentStats(
    state,
    callId
  )

  const visibleApplications =
    applications.filter(
      (item) =>
        statusFilter === 'all' ||
        item.status === statusFilter
    )

  const selectedApplication =
    applications.find(
      (item) =>
        item.id === selectedApplicationId
    )

  const interview = selectedApplication
    ? getApplicationInterview(
        state,
        selectedApplication.id
      )
    : undefined

  const actor = {
    actorId: profile.id,
    actorRole: role,
  }

  function execute<T>(
    operation: (
      currentState: DemoState
    ) => RecruitmentResult<T>,

    message: string,

    verify: (
      currentState: DemoState,
      record: T
    ) => boolean
  ): T | undefined {
    setError('')
    setFeedback(null)

    const result = operation(state)

    if (!result.ok) {
      setError(result.error.message)
      return undefined
    }

    updateState((previousState) => {
      const latest = operation(previousState)

      return latest.ok
        ? latest.state
        : previousState
    })

    setFeedback({
      message,

      verify: (currentState) =>
        verify(
          currentState,
          result.record
        ),
    })

    return result.record
  }

  function handleCreateCall() {
    const id = `CALL-${crypto.randomUUID()}`

    const input = {
      ...actor,

      callId: id,
      title,

      year: Number(year),
      semester,

      opensAt: localDateTime(opensAt),
      closesAt: localDateTime(closesAt),
    }

    const result = execute(
      (current) =>
        createRecruitmentCall(current, input),

      'Convocatoria registrada correctamente.',

      (current, record) =>
        current.recruitmentCalls.some(
          (item) => item.id === record.id
        )
    )

    if (result) {
      setCallId(result.id)
      setShowCreateCall(false)
      setSelectedApplicationId(null)
      setTitle('')
      setOpensAt('')
      setClosesAt('')
    }
  }

  function handleCloseCall() {
    if (!selectedCall) {
      return
    }

    const input = {
      ...actor,
      callId: selectedCall.id,
    }

    execute(
      (current) =>
        closeRecruitmentCall(current, input),

      'Convocatoria cerrada correctamente.',

      (current, record) =>
        current.recruitmentCalls.some(
          (item) =>
            item.id === record.id &&
            item.status === 'CERRADA'
        )
    )
  }

  function handleScheduleInterview() {
    if (!selectedApplication) {
      return
    }

    const input = {
      ...actor,

      interviewId:
        `INT-${crypto.randomUUID()}`,

      applicationId: selectedApplication.id,

      scheduledAt:
        localDateTime(interviewDate),
    }

    const result = execute(
      (current) =>
        scheduleInterview(current, input),

      'Entrevista programada correctamente.',

      (current, record) =>
        current.interviews.some(
          (item) => item.id === record.id
        )
    )

    if (result) {
      setInterviewDate('')
    }
  }

  function handleCompleteInterview() {
    if (!selectedApplication) {
      return
    }

    const input = {
      ...actor,

      applicationId: selectedApplication.id,

      result: interviewResult,
    }

    const result = execute(
      (current) =>
        completeInterview(current, input),

      'Resultado de entrevista registrado.',

      (current, record) =>
        current.interviews.some(
          (item) =>
            item.id === record.id &&
            item.completedAt !== null
        )
    )

    if (result) {
      setInterviewResult('')
    }
  }

  function handleDecision(admitted: boolean) {
    if (!selectedApplication) {
      return
    }

    const input = {
      ...actor,

      applicationId: selectedApplication.id,

      admitted,
      category,

      weeklyHourLimit: Number(weeklyLimit),
    }

    execute(
      (current) =>
        decideApplication(current, input),

      admitted
        ? 'Postulación admitida correctamente.'
        : 'Postulación rechazada.',

      (current, record) =>
        current.applications.some(
          (item) =>
            item.id === record.id &&
            item.status === record.status
        )
    )
  }

  function advanceToInterview() {
    if (!interview) {
      return
    }

    const target = new Date(
      interview.scheduledAt
    ).getTime()

    updateState((previousState) =>
      advanceDemoClock(
        previousState,
        (
          target -
          new Date(previousState.now).getTime()
        ) / 60000
      )
    )
  }

  function selectApplication(id: string) {
    setSelectedApplicationId(id)
    setInterviewResult('')
    setInterviewDate('')
    setCategory('A')
    setWeeklyLimit('12')
    setError('')
    setFeedback(null)
  }

  const feedbackConfirmed =
    feedback?.verify(state) ?? false

  const isFinal =
    selectedApplication?.status === 'ADMITIDA' ||
    selectedApplication?.status === 'RECHAZADA'

  if (role !== 'support-coordinator') {
    return (
      <p className="rounded-xl border border-border bg-surface p-6">
        Acceso restringido.
      </p>
    )
  }

  return (
    <section className="space-y-6">

      <PageHeader
        eyebrow={profile.label}
        title="Reclutamiento"
        description="Administrá las convocatorias y el proceso de selección de asistentes."
        actions={
          <Button
            variant="primary"
            onPress={() =>
              setShowCreateCall(
                (previous) => !previous
              )
            }
          >
            <Plus size={18} />
            Nueva convocatoria
          </Button>
        }
      />

      {feedback && (
        <p
          role="status"
          className={`rounded-xl p-4 text-sm ${
            feedbackConfirmed
              ? 'bg-success/10 text-success'
              : 'bg-warning/10 text-warning'
          }`}
        >
          {feedbackConfirmed
            ? feedback.message
            : 'La operación no se refleja en el estado actual.'}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-danger/10 p-4 text-sm text-danger"
        >
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          label="Convocatorias abiertas"
          value={stats.openCalls}
          icon={GraduationCap}
        />

        <StatCard
          label="Postulantes"
          value={stats.total}
          description="Convocatoria seleccionada"
          icon={Users}
        />

        <StatCard
          label="Entrevistas pendientes"
          value={stats.scheduled}
          icon={CalendarClock}
          tone="warning"
        />

        <StatCard
          label="Admitidos"
          value={stats.admitted}
          icon={CheckCircle2}
          tone="success"
        />

      </div>

      {showCreateCall && (
        <Card className="border border-accent/30 bg-surface shadow-none">
          <Card.Content className="gap-5 p-5">

            <h2 className="text-lg font-semibold">
              Nueva convocatoria
            </h2>

            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault()
                handleCreateCall()
              }}
            >

              <label className="block space-y-2">
                <span className="text-sm font-medium">
                  Título
                </span>

                <input
                  required
                  value={title}
                  onChange={(event) =>
                    setTitle(event.target.value)
                  }
                  placeholder="Convocatoria de asistentes"
                  className={inputClassName}
                />
              </label>

              <div className="grid grid-cols-2 gap-4">

                <label className="space-y-2">
                  <span className="text-sm">Año</span>

                  <input
                    required
                    type="number"
                    min="1900"
                    max="9999"
                    value={year}
                    onChange={(event) =>
                      setYear(event.target.value)
                    }
                    className={inputClassName}
                  />
                </label>

                <label className="space-y-2">
                  <span className="text-sm">
                    Semestre
                  </span>

                  <select
                    value={semester}
                    onChange={(event) =>
                      setSemester(
                        Number(event.target.value) as 1 | 2
                      )
                    }
                    className={inputClassName}
                  >
                    <option value={1}>
                      Primer semestre
                    </option>

                    <option value={2}>
                      Segundo semestre
                    </option>
                  </select>
                </label>

              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                <label className="space-y-2">
                  <span className="text-sm">
                    Apertura
                  </span>

                  <input
                    required
                    type="datetime-local"
                    value={opensAt}
                    onChange={(event) =>
                      setOpensAt(event.target.value)
                    }
                    className={inputClassName}
                  />
                </label>

                <label className="space-y-2">
                  <span className="text-sm">
                    Cierre
                  </span>

                  <input
                    required
                    type="datetime-local"
                    value={closesAt}
                    onChange={(event) =>
                      setClosesAt(event.target.value)
                    }
                    className={inputClassName}
                  />
                </label>

              </div>

              <p className="text-xs text-muted">
                Las fechas se interpretan en la
                zona horaria de Costa Rica.
              </p>

              <div className="flex justify-end gap-2">

                <Button
                  type="button"
                  variant="outline"
                  onPress={() =>
                    setShowCreateCall(false)
                  }
                >
                  Cancelar
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                >
                  Registrar convocatoria
                </Button>

              </div>

            </form>

          </Card.Content>
        </Card>
      )}

      {/* Recruitment call selector */}

      <Card className="border border-border bg-surface shadow-none">
        <Card.Content className="gap-4 p-5">

          <h2 className="font-semibold">
            Convocatoria seleccionada
          </h2>

          <select
            aria-label="Seleccionar convocatoria"
            value={callId}
            onChange={(event) => {
              setCallId(event.target.value)
              setSelectedApplicationId(null)
              setStatusFilter('all')
              setError('')
              setFeedback(null)
            }}
            className={inputClassName}
          >

            {calls.length === 0 && (
              <option value="">
                Sin convocatorias
              </option>
            )}

            {calls.map((call) => (
              <option
                key={call.id}
                value={call.id}
              >
                {call.title} · {call.semester}/{call.year}
              </option>
            ))}

          </select>

          {selectedCall && (
            <div className="space-y-3 rounded-xl bg-background p-4">

              <div className="flex flex-wrap items-center justify-between gap-3">

                <h3 className="font-semibold">
                  {selectedCall.title}
                </h3>

                <span className="text-sm font-medium">
                  {isCallOpen(selectedCall, state.now)
                    ? 'Abierta'
                    : selectedCall.status === 'CERRADA' ||
                        new Date(state.now).getTime() >=
                          new Date(selectedCall.closesAt).getTime()
                      ? 'Cerrada'
                      : 'Programada'}
                </span>

              </div>

              <p className="text-sm text-muted">
                Apertura:{' '}
                {formatDateTime(selectedCall.opensAt)}
              </p>

              <p className="text-sm text-muted">
                Cierre:{' '}
                {formatDateTime(selectedCall.closesAt)}
              </p>

              {selectedCall.status === 'ABIERTA' && (
                <Button
                  variant="outline"
                  size="sm"
                  onPress={handleCloseCall}
                >
                  Cerrar convocatoria
                </Button>
              )}

            </div>
          )}

        </Card.Content>
      </Card>

      {/* Applications */}

      <Card className="border border-border bg-surface shadow-none">
        <Card.Content className="gap-5 p-5">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <h2 className="text-lg font-semibold">
              Postulantes
            </h2>

            <select
              aria-label="Estado de postulación"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
              className="rounded-lg border border-border bg-surface px-3 py-2 text-sm"
            >
              <option value="all">
                Todos los estados
              </option>

              <option value="PENDIENTE">
                Pendientes
              </option>

              <option value="ENTREVISTA_PROGRAMADA">
                Entrevistas programadas
              </option>

              <option value="ENTREVISTADA">
                Entrevistados
              </option>

              <option value="ADMITIDA">
                Admitidos
              </option>

              <option value="RECHAZADA">
                Rechazados
              </option>
            </select>

          </div>

          {visibleApplications.length === 0 && (
            <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted">
              No hay postulantes que coincidan
              con los filtros seleccionados.
            </p>
          )}

          {visibleApplications.map(
            (application) => (
              <div
                key={application.id}
                className={`flex flex-wrap items-center gap-4 rounded-xl border p-4 ${
                  application.id === selectedApplicationId
                    ? 'border-accent bg-accent/5'
                    : 'border-border'
                }`}
              >

                <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
                  <Users size={22} />
                </div>

                <div className="min-w-0 flex-1">

                  <p className="font-semibold">
                    {application.studentName}
                  </p>

                  <p className="mt-1 text-xs text-muted">
                    {application.studentId}
                  </p>

                </div>

                <StatusChip
                  status={application.status}
                />

                <Button
                  size="sm"
                  variant="outline"
                  onPress={() =>
                    selectApplication(
                      application.id
                    )
                  }
                >
                  Revisar
                </Button>

              </div>
            )
          )}

        </Card.Content>
      </Card>

      {/* Selected application */}

      {selectedApplication && (
        <Card className="border border-accent/30 bg-surface shadow-none">
          <Card.Content className="gap-5 p-5">

            <div className="flex flex-wrap items-center justify-between gap-3">

              <div>
                <h2 className="text-xl font-semibold">
                  {selectedApplication.studentName}
                </h2>

                <p className="mt-1 text-sm text-muted">
                  Expediente de postulación
                </p>
              </div>

              <StatusChip
                status={selectedApplication.status}
              />

            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

              <div className="space-y-2 rounded-xl bg-background p-4">

                <h3 className="font-semibold">
                  Laboratorios de preferencia
                </h3>

                {selectedApplication.preferredLaboratoryIds.map(
                  (id) => (
                    <p
                      key={id}
                      className="text-sm text-muted"
                    >
                      {
                        state.laboratories.find(
                          (item) => item.id === id
                        )?.name ?? id
                      }
                    </p>
                  )
                )}

              </div>

              <div className="space-y-2 rounded-xl bg-background p-4">

                <h3 className="font-semibold">
                  Disponibilidad declarada
                </h3>

                {selectedApplication.availability.map(
                  (slot) => (
                    <p
                      key={`${slot.day}-${slot.startTime}-${slot.endTime}`}
                      className="text-sm text-muted"
                    >
                      {dayLabels[slot.day]}
                      {': '}
                      {slot.startTime} – {slot.endTime}
                    </p>
                  )
                )}

              </div>

            </div>

            {selectedApplication.status === 'PENDIENTE' && (
              <div className="space-y-4 rounded-xl border border-border p-4">

                <h3 className="font-semibold">
                  Programar entrevista
                </h3>

                <label className="block space-y-2">

                  <span className="text-sm">
                    Fecha y hora
                  </span>

                  <input
                    type="datetime-local"
                    value={interviewDate}
                    onChange={(event) =>
                      setInterviewDate(event.target.value)
                    }
                    className={inputClassName}
                  />

                </label>

                <Button
                  variant="primary"
                  isDisabled={!interviewDate}
                  onPress={handleScheduleInterview}
                >
                  <CalendarClock size={17} />
                  Programar entrevista
                </Button>

              </div>
            )}

            {interview && (
              <div className="space-y-3 rounded-xl border border-border p-4">

                <h3 className="font-semibold">
                  Entrevista
                </h3>

                <p className="text-sm text-muted">
                  Programada para:{' '}
                  {formatDateTime(interview.scheduledAt)}
                </p>

                {interview.completedAt && (
                  <p className="text-sm text-muted">
                    Completada el{' '}
                    {formatDateTime(interview.completedAt)}
                  </p>
                )}

                {interview.result && (
                  <div className="rounded-lg bg-background p-3">
                    <p className="text-xs font-medium">
                      Observaciones internas
                    </p>

                    <p className="mt-2 whitespace-pre-wrap text-sm">
                      {interview.result}
                    </p>
                  </div>
                )}

                {selectedApplication.status ===
                  'ENTREVISTA_PROGRAMADA' && (
                  <>

                    <div className="space-y-3 rounded-lg bg-background p-3">

                      <p className="text-xs text-muted">
                        Reloj de demostración:{' '}
                        {formatDateTime(state.now)}
                      </p>

                      <Button
                        variant="outline"
                        size="sm"
                        isDisabled={
                          new Date(state.now).getTime() >=
                          new Date(interview.scheduledAt).getTime()
                        }
                        onPress={advanceToInterview}
                      >
                        <Clock3 size={16} />
                        Avanzar a la entrevista
                      </Button>

                    </div>

                    <label className="block space-y-2">

                      <span className="text-sm font-medium">
                        Resultado de la entrevista
                      </span>

                      <textarea
                        rows={4}
                        value={interviewResult}
                        onChange={(event) =>
                          setInterviewResult(
                            event.target.value
                          )
                        }
                        placeholder="Registrá las observaciones de la evaluación..."
                        className={inputClassName}
                      />

                    </label>

                    <Button
                      variant="primary"
                      isDisabled={
                        !interviewResult.trim() ||
                        new Date(state.now).getTime() <
                          new Date(interview.scheduledAt).getTime()
                      }
                      onPress={handleCompleteInterview}
                    >
                      Registrar resultado
                    </Button>

                  </>
                )}

              </div>
            )}

            {selectedApplication.status === 'ENTREVISTADA' && (
              <div className="space-y-4 rounded-xl border border-success/30 bg-success/5 p-4">

                <h3 className="font-semibold">
                  Configuración de admisión
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                  <label className="space-y-2">
                    <span className="text-sm">
                      Categoría
                    </span>

                    <select
                      value={category}
                      onChange={(event) =>
                        setCategory(
                          event.target.value as AssistantCategory
                        )
                      }
                      className={inputClassName}
                    >
                      <option value="A">
                        Categoría A
                      </option>

                      <option value="B">
                        Categoría B
                      </option>
                    </select>
                  </label>

                  <label className="space-y-2">
                    <span className="text-sm">
                      Límite semanal de horas
                    </span>

                    <input
                      type="number"
                      min="1"
                      max="168"
                      step="1"
                      value={weeklyLimit}
                      onChange={(event) =>
                        setWeeklyLimit(event.target.value)
                      }
                      className={inputClassName}
                    />
                  </label>

                </div>

                <p className="text-xs text-muted">
                  La admisión corresponde al periodo
                  académico de esta convocatoria.
                  No modifica los asistentes activos
                  del semestre actual.
                </p>

                <Button
                  variant="primary"
                  onPress={() => handleDecision(true)}
                >
                  <CheckCircle2 size={18} />
                  Admitir postulante
                </Button>

              </div>
            )}

            {!isFinal && (
              <div className="flex justify-end border-t border-border pt-4">

                <Button
                  variant="outline"
                  onPress={() => handleDecision(false)}
                >
                  Rechazar postulación
                </Button>

              </div>
            )}

            {isFinal && (
              <div className="space-y-2 rounded-xl bg-background p-4">

                <p className="font-semibold">
                  Decisión definitiva
                </p>

                {selectedApplication.decidedAt && (
                  <p className="text-sm text-muted">
                    Resuelta el{' '}
                    {formatDateTime(
                      selectedApplication.decidedAt
                    )}
                  </p>
                )}

                {selectedApplication.status ===
                  'ADMITIDA' && (
                  <p className="text-sm">
                    Categoría{' '}
                    {selectedApplication.assignedCategory}
                    {' · '}
                    {selectedApplication.weeklyHourLimit}
                    {' horas semanales'}
                  </p>
                )}

              </div>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-lg bg-danger/10 p-3 text-sm text-danger"
              >
                {error}
              </p>
            )}

          </Card.Content>
        </Card>
      )}

    </section>
  )
}
