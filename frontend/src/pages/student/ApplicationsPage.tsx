import { useToast } from '../../context/ToastContext'
import AppModal from '../../components/common/AppModal'
import { useState } from 'react'
import { Button, Card } from '@heroui/react'

import {
  GraduationCap,
  CalendarDays,
  Clock3,
  Plus,
  Trash2,
  FileText,
  CheckCircle2,
} from 'lucide-react'

import type {
  Role,
  Profile,
} from '../../domain/roles'

import type {
  Availability,
  DayOfWeek,
} from '../../domain/assistants'

import { useDemo } from '../../context/useDemo'

import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import StatusChip from '../../components/common/StatusChip'

import {
  getOpenRecruitmentCalls,
  getStudentApplications,
  getApplicationInterview,
} from '../../services/recruitment/recruitmentSelectors'

import {
  submitApplication,
} from '../../services/recruitment/recruitmentService'

import {
  formatDate,
  formatDateTime,
} from '../../utils/dates'

type ApplicationsPageProps = {
  role: Role
  profile: Profile
}

const days: {
  value: DayOfWeek
  label: string
}[] = [
  { value: 'MONDAY', label: 'Lunes' },
  { value: 'TUESDAY', label: 'Martes' },
  { value: 'WEDNESDAY', label: 'Miércoles' },
  { value: 'THURSDAY', label: 'Jueves' },
  { value: 'FRIDAY', label: 'Viernes' },
  { value: 'SATURDAY', label: 'Sábado' },
  { value: 'SUNDAY', label: 'Domingo' },
]

const inputClassName =
  'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm'

export default function ApplicationsPage({
  role,
  profile,
}: ApplicationsPageProps) {
  const { state, updateState } = useDemo()
  const notify = useToast()

  const [selectedCallId, setSelectedCallId] =
    useState<string | null>(null)

  const [laboratoryIds, setLaboratoryIds] =
    useState<string[]>([])

  const [availability, setAvailability] =
    useState<Availability[]>([])

  const [day, setDay] =
    useState<DayOfWeek>('MONDAY')

  const [startTime, setStartTime] =
    useState('08:00')

  const [endTime, setEndTime] =
    useState('12:00')

  const [error, setError] = useState('')

  const [submittedId, setSubmittedId] =
    useState<string | null>(null)

  const calls = getOpenRecruitmentCalls(state)

  const applications = getStudentApplications(
    state,
    profile.id
  )

  const selectedCall = calls.find(
    (call) => call.id === selectedCallId
  )

  const submitted =
    submittedId !== null &&
    applications.some(
      (item) => item.id === submittedId
    )

  function openApplication(callId: string) {
    setSelectedCallId(callId)
    setLaboratoryIds([])
    setAvailability([])
    setError('')
    setSubmittedId(null)
  }

  function toggleLaboratory(id: string) {
    setLaboratoryIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    )
  }

  function addAvailability() {
    setError('')

    if (
      !startTime ||
      !endTime ||
      startTime >= endTime
    ) {
      setError(
        'La hora final debe ser posterior a la inicial.'
      )
      return
    }

    const overlaps = availability.some(
      (slot) =>
        slot.day === day &&
        slot.startTime < endTime &&
        startTime < slot.endTime
    )

    if (overlaps) {
      setError(
        'El horario se traslapa con otro bloque.'
      )
      return
    }

    setAvailability((previous) => [
      ...previous,
      { day, startTime, endTime },
    ])
  }

  function handleSubmit() {
    if (!selectedCall) {
      return
    }

    setError('')

    const input = {
      actorId: profile.id,
      actorRole: role,

      applicationId:
        `APP-${crypto.randomUUID()}`,

      callId: selectedCall.id,

      studentName: profile.name,

      preferredLaboratoryIds: laboratoryIds,

      availability,
    }

    const result = submitApplication(
      state,
      input
    )

    if (!result.ok) {
      setError(result.error.message)
      return
    }

    updateState((previousState) => {
      const latest = submitApplication(
        previousState,
        input
      )

      return latest.ok
        ? latest.state
        : previousState
    })

    notify("Postulación registrada correctamente.")
    setSubmittedId(input.applicationId)
    setSelectedCallId(null)
  }

  if (role !== 'student') {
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
        title="Convocatorias"
        description="Postulate para trabajar como asistente estudiantil en los laboratorios."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        <StatCard
          label="Convocatorias abiertas"
          value={calls.length}
          icon={GraduationCap}
          tone="primary"
        />

        <StatCard
          label="Mis postulaciones"
          value={applications.length}
          icon={FileText}
        />

        <StatCard
          label="Admisiones"
          value={
            applications.filter(
              (item) =>
                item.status === 'ADMITIDA'
            ).length
          }
          icon={CheckCircle2}
          tone="success"
        />

      </div>

      {submittedId && (
        <div
          role="status"
          className={`rounded-xl p-4 text-sm ${
            submitted
              ? 'bg-success/10 text-success'
              : 'bg-warning/10 text-warning'
          }`}
        >
          {submitted
            ? 'Tu postulación fue registrada correctamente.'
            : 'La postulación no se refleja en el estado actual. Revisá la convocatoria.'}
        </div>
      )}

      <Card className="border border-border bg-surface shadow-none">
        <Card.Content className="gap-5 p-5">

          <h2 className="text-lg font-semibold">
            Convocatorias disponibles
          </h2>

          {calls.length === 0 && (
            <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted">
              Actualmente no hay convocatorias abiertas.
            </p>
          )}

          {calls.map((call) => {
            const alreadyApplied =
              applications.some(
                (item) =>
                  item.recruitmentCallId === call.id
              )

            return (
              <div
                key={call.id}
                className="space-y-4 rounded-xl border border-border p-4"
              >

                <div className="flex items-start gap-3">

                  <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                    <GraduationCap size={25} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold">
                      {call.title}
                    </h3>

                    <p className="mt-1 text-sm text-muted">
                      Semestre {call.semester} · {call.year}
                    </p>
                  </div>

                  <StatusChip status="ABIERTA" />

                </div>

                <div className="flex items-center gap-2 text-sm text-muted">
                  <CalendarDays size={17} />

                  Cierre: {formatDateTime(call.closesAt)}
                </div>

                <Button
                  variant="primary"
                  isDisabled={alreadyApplied}
                  onPress={() =>
                    openApplication(call.id)
                  }
                >
                  {alreadyApplied
                    ? 'Ya te postulaste'
                    : 'Presentar postulación'}
                </Button>

              </div>
            )
          })}

        </Card.Content>
      </Card>

      {selectedCall && (
        <AppModal title="Nueva postulación" onClose={() => { setSelectedCallId(null); setError('') }} size="xl">
        <Card className="border border-accent/30 bg-surface shadow-none">
          <Card.Content className="gap-5 p-5">

            <div>
              <h2 className="text-lg font-semibold">
                Nueva postulación
              </h2>

              <p className="mt-1 text-sm text-muted">
                {selectedCall.title}
              </p>
            </div>

            <div className="rounded-xl bg-background p-4">
              <p className="text-xs text-muted">
                Postulante
              </p>

              <p className="mt-1 font-semibold">
                {profile.name}
              </p>

              <p className="mt-1 text-xs text-muted">
                Identificación institucional:
                {' '}{profile.id}
              </p>
            </div>

            <fieldset className="space-y-3">

              <legend className="mb-2 font-semibold">
                Laboratorios de preferencia
              </legend>

              {state.laboratories.map(
                (laboratory) => {
                  const campus =
                    state.campuses.find(
                      (item) =>
                        item.id === laboratory.campusId
                    )

                  return (
                    <label
                      key={laboratory.id}
                      className="flex items-center gap-3 rounded-lg border border-border p-3"
                    >
                      <input
                        type="checkbox"
                        checked={
                          laboratoryIds.includes(
                            laboratory.id
                          )
                        }
                        onChange={() =>
                          toggleLaboratory(
                            laboratory.id
                          )
                        }
                        className="size-4 accent-accent"
                      />

                      <div>
                        <p className="text-sm font-medium">
                          {laboratory.name}
                        </p>

                        <p className="text-xs text-muted">
                          {campus?.name}
                        </p>
                      </div>

                    </label>
                  )
                }
              )}

            </fieldset>

            <div className="space-y-4">

              <div>
                <h3 className="font-semibold">
                  Disponibilidad semanal
                </h3>

                <p className="mt-1 text-sm text-muted">
                  Agregá todos los bloques en los
                  que podrías trabajar.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

                <label className="space-y-2">
                  <span className="text-sm">
                    Día
                  </span>

                  <select
                    value={day}
                    onChange={(event) =>
                      setDay(
                        event.target.value as DayOfWeek
                      )
                    }
                    className={inputClassName}
                  >
                    {days.map((item) => (
                      <option
                        key={item.value}
                        value={item.value}
                      >
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-2">
                  <span className="text-sm">
                    Hora inicial
                  </span>

                  <input
                    type="time"
                    value={startTime}
                    onChange={(event) =>
                      setStartTime(event.target.value)
                    }
                    className={inputClassName}
                  />
                </label>

                <label className="space-y-2">
                  <span className="text-sm">
                    Hora final
                  </span>

                  <input
                    type="time"
                    value={endTime}
                    onChange={(event) =>
                      setEndTime(event.target.value)
                    }
                    className={inputClassName}
                  />
                </label>

              </div>

              <Button
                variant="outline"
                onPress={addAvailability}
              >
                <Plus size={17} />
                Agregar disponibilidad
              </Button>

              {availability.length === 0 ? (
                <p className="text-sm text-muted">
                  Todavía no agregaste horarios.
                </p>
              ) : (
                <div className="divide-y divide-border rounded-xl border border-border px-4">

                  {availability.map(
                    (slot, index) => (
                      <div
                        key={`${slot.day}-${slot.startTime}-${slot.endTime}`}
                        className="flex items-center gap-3 py-3"
                      >

                        <Clock3
                          size={18}
                          className="text-accent"
                        />

                        <div className="flex-1">
                          <p className="text-sm font-medium">
                            {
                              days.find(
                                (item) =>
                                  item.value === slot.day
                              )?.label
                            }
                          </p>

                          <p className="text-xs text-muted">
                            {slot.startTime} – {slot.endTime}
                          </p>
                        </div>

                        <button
                          type="button"
                          aria-label={`Eliminar disponibilidad ${index + 1}`}
                          onClick={() =>
                            setAvailability(
                              (previous) =>
                                previous.filter(
                                  (_, i) => i !== index
                                )
                            )
                          }
                          className="rounded-lg p-2 text-danger"
                        >
                          <Trash2 size={17} />
                        </button>

                      </div>
                    )
                  )}

                </div>
              )}

            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg bg-danger/10 p-3 text-sm text-danger"
              >
                {error}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-3">

              <Button
                variant="outline"
                onPress={() => {
                  setSelectedCallId(null)
                  setError('')
                }}
              >
                Cancelar
              </Button>

              <Button
                variant="primary"
                isDisabled={
                  laboratoryIds.length === 0 ||
                  availability.length === 0
                }
                onPress={handleSubmit}
              >
                Enviar postulación
              </Button>

            </div>

          </Card.Content>
        </Card>
        </AppModal>
      )}

      {selectedCallId && !selectedCall && (
        <p role="alert" className="rounded-xl bg-warning/10 p-4 text-sm text-warning">
          La convocatoria seleccionada ya no está
          disponible para recibir postulaciones.
        </p>
      )}

      <Card className="border border-border bg-surface shadow-none">
        <Card.Content className="gap-5 p-5">

          <h2 className="text-lg font-semibold">
            Mis postulaciones
          </h2>

          {applications.length === 0 && (
            <p className="text-sm text-muted">
              Todavía no tenés postulaciones registradas.
            </p>
          )}

          {applications.map((application) => {
            const call =
              state.recruitmentCalls.find(
                (item) =>
                  item.id === application.recruitmentCallId
              )

            const interview =
              getApplicationInterview(
                state,
                application.id
              )

            return (
              <div
                key={application.id}
                className="space-y-3 rounded-xl border border-border p-4"
              >

                <div className="flex flex-wrap items-start justify-between gap-3">

                  <div>
                    <h3 className="font-semibold">
                      {call?.title ?? 'Convocatoria'}
                    </h3>

                    <p className="mt-1 text-xs text-muted">
                      Enviada el{' '}
                      {formatDate(application.submittedAt)}
                    </p>
                  </div>

                  <StatusChip
                    status={application.status}
                  />

                </div>

                {interview &&
                  application.status ===
                    'ENTREVISTA_PROGRAMADA' && (
                    <div className="rounded-lg bg-accent/10 p-3 text-sm">

                      <p className="font-medium text-accent">
                        Entrevista programada
                      </p>

                      <p className="mt-1">
                        {formatDateTime(
                          interview.scheduledAt
                        )}
                      </p>

                    </div>
                  )}

                {application.status === 'ENTREVISTADA' && (
                  <p className="rounded-lg bg-background p-3 text-sm text-muted">
                    La entrevista fue completada.
                    Tu postulación está pendiente de resolución.
                  </p>
                )}

                {application.status === 'ADMITIDA' && (
                  <div className="space-y-2 rounded-lg bg-success/10 p-4">

                    <p className="font-semibold text-success">
                      Postulación admitida
                    </p>

                    <p className="text-sm">
                      Categoría {application.assignedCategory}
                      {' · '}
                      {application.weeklyHourLimit} horas semanales
                    </p>

                    <p className="text-xs text-muted">
                      Periodo académico:
                      {' '}
                      {call?.semester} / {call?.year}.
                      La incorporación efectiva corresponde
                      al periodo indicado.
                    </p>

                  </div>
                )}

                {application.status === 'RECHAZADA' && (
                  <p className="text-sm text-muted">
                    El proceso de selección ha finalizado
                    para esta postulación.
                  </p>
                )}

              </div>
            )
          })}

        </Card.Content>
      </Card>

    </section>
  )
}
