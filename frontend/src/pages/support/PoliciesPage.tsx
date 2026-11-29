import { useState } from 'react'

import { Button, Card } from '@heroui/react'

import {
  Wallet,
  Percent,
  CalendarDays,
  Clock3,
  Plus,
  History,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Settings2,
} from 'lucide-react'

import type {
  Role,
  Profile,
} from '../../domain/roles'

import type {
  AssistantCategory,
} from '../../domain/assistants'

import { useDemo } from '../../context/useDemo'

import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'

import {
  getApplicableRate,
  getApplicableSurchargePolicy,
  formatCurrency,
} from '../../services/payments/paymentSelectors'

import {
  registerRate,
  registerSurchargePolicy,
  getRateHistory,
  getSurchargeHistory,
  getConfigurationStatus,
} from '../../services/payments/policyService'

import type {
  ConfigurationStatus,
} from '../../services/payments/policyService'

import {
  addDays,
  getLocalDateKey,
  formatDate,
  formatDateTime,
} from '../../utils/dates'

type PoliciesPageProps = {
  role: Role
  profile: Profile
}

type Feedback = {
  kind: 'rate' | 'policy'
  id: string
  message: string
}

const inputClassName =
  'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm'

const tableHeaderClassName =
  'whitespace-nowrap px-4 py-3 text-left text-xs font-medium text-muted'

const tableCellClassName =
  'whitespace-nowrap px-4 py-4 text-sm'

function formatEffectiveDate(
  value: string
): string {
  const normalized =
    /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? `${value}T00:00:00-06:00`
      : value

  return formatDate(normalized)
}

function ConfigurationChip({
  status,
}: {
  status: ConfigurationStatus
}) {
  const styles = {
    VIGENTE:
      'bg-success/10 text-success',

    PROGRAMADA:
      'bg-accent/10 text-accent',

    HISTORICA:
      'bg-background text-muted',
  }

  const labels = {
    VIGENTE: 'Vigente',
    PROGRAMADA: 'Programada',
    HISTORICA: 'Histórica',
  }

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${styles[status]}`}
    >
      {labels[status]}
    </span>
  )
}

export default function PoliciesPage({
  role,
  profile,
}: PoliciesPageProps) {
  const { state, updateState } = useDemo()

  const minimumDate = getLocalDateKey(
    addDays(state.now, 1)
  )

  const currentRateA = getApplicableRate(
    state,
    'A',
    state.now
  )

  const currentRateB = getApplicableRate(
    state,
    'B',
    state.now
  )

  const currentPolicy =
    getApplicableSurchargePolicy(
      state,
      state.now
    )

  // Rate form.

  const [category, setCategory] =
    useState<AssistantCategory>('A')

  const [hourlyRate, setHourlyRate] =
    useState('')

  const [rateDate, setRateDate] =
    useState(minimumDate)

  const [rateError, setRateError] =
    useState('')

  // Surcharge policy form.

  const [percentage, setPercentage] =
    useState(
      String(currentPolicy?.percentage ?? 25)
    )

  const [nightStartTime, setNightStartTime] =
    useState(
      currentPolicy?.nightStartTime ?? '18:00'
    )

  const [appliesOnWeekends, setAppliesOnWeekends] =
    useState(
      currentPolicy?.appliesOnWeekends ?? true
    )

  const [policyDate, setPolicyDate] =
    useState(minimumDate)

  const [policyError, setPolicyError] =
    useState('')

  const [feedback, setFeedback] =
    useState<Feedback | null>(null)

  const rateHistory = getRateHistory(state)

  const surchargeHistory =
    getSurchargeHistory(state)

  const feedbackConfirmed =
    feedback !== null &&
    (
      feedback.kind === 'rate'
        ? state.rates.some(
            (rate) =>
              rate.id === feedback.id
          )
        : state.surchargePolicies.some(
            (policy) =>
              policy.id === feedback.id
          )
    )

  function handleRegisterRate() {
    setRateError('')
    setFeedback(null)

    if (!hourlyRate.trim()) {
      setRateError(
        'Ingresá una tarifa por hora.'
      )

      return
    }

    const input = {
      actorId: profile.id,
      actorRole: role,

      rateId: `RATE-${crypto.randomUUID()}`,

      category,
      hourlyRate: Number(hourlyRate),
      validFrom: rateDate,
    }

    const result = registerRate(
      state,
      input
    )

    if (!result.ok) {
      setRateError(result.error.message)
      return
    }

    updateState((previousState) => {
      const latest = registerRate(
        previousState,
        input
      )

      return latest.ok
        ? latest.state
        : previousState
    })

    setFeedback({
      kind: 'rate',
      id: result.configuration.id,
      message:
        'La nueva tarifa fue registrada correctamente.',
    })

    setHourlyRate('')
  }

  function handleRegisterPolicy() {
    setPolicyError('')
    setFeedback(null)

    if (!percentage.trim()) {
      setPolicyError(
        'Ingresá el porcentaje de recargo.'
      )

      return
    }

    const input = {
      actorId: profile.id,
      actorRole: role,

      policyId:
        `POLICY-${crypto.randomUUID()}`,

      percentage: Number(percentage),
      nightStartTime,
      appliesOnWeekends,
      validFrom: policyDate,
    }

    const result = registerSurchargePolicy(
      state,
      input
    )

    if (!result.ok) {
      setPolicyError(result.error.message)
      return
    }

    updateState((previousState) => {
      const latest =
        registerSurchargePolicy(
          previousState,
          input
        )

      return latest.ok
        ? latest.state
        : previousState
    })

    setFeedback({
      kind: 'policy',
      id: result.configuration.id,
      message:
        'La nueva política de recargo fue registrada correctamente.',
    })
  }

  if (role !== 'support-coordinator') {
    return (
      <section className="rounded-xl border border-border bg-surface p-6">

        <h1 className="font-semibold">
          Acceso restringido
        </h1>

        <p className="mt-2 text-sm text-muted">
          Solo la coordinación de soporte puede
          administrar las configuraciones económicas.
        </p>

      </section>
    )
  }

  return (
    <section className="space-y-6">

      <PageHeader
        eyebrow={profile.label}
        title="Tarifas y políticas"
        description="Administrá las tarifas de los asistentes y las condiciones de remuneración."
      />

      {/* Current configurations */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          label="Tarifa categoría A"
          value={
            currentRateA
              ? formatCurrency(
                  currentRateA.hourlyRate
                )
              : 'Sin configurar'
          }
          description="Monto vigente por hora"
          icon={Wallet}
          tone="success"
        />

        <StatCard
          label="Tarifa categoría B"
          value={
            currentRateB
              ? formatCurrency(
                  currentRateB.hourlyRate
                )
              : 'Sin configurar'
          }
          description="Monto vigente por hora"
          icon={Wallet}
          tone="success"
        />

        <StatCard
          label="Recargo vigente"
          value={
            currentPolicy
              ? `${currentPolicy.percentage}%`
              : 'Sin configurar'
          }
          description="Porcentaje adicional"
          icon={Percent}
        />

        <StatCard
          label="Inicio del recargo nocturno"
          value={
            currentPolicy?.nightStartTime ??
            'Sin configurar'
          }
          description={
            currentPolicy?.appliesOnWeekends
              ? 'Incluye fines de semana'
              : 'Sin recargo especial de fin de semana'
          }
          icon={Clock3}
        />

      </div>

      {/* Information */}

      <div className="flex items-start gap-3 rounded-xl border border-accent/20 bg-accent/5 p-4">

        <ShieldCheck
          size={24}
          className="shrink-0 text-accent"
        />

        <div>

          <p className="font-semibold">
            Configuraciones con vigencia histórica
          </p>

          <p className="mt-1 text-sm text-muted">
            Registrar una configuración no elimina
            las anteriores ni modifica los resultados
            de las liquidaciones cerradas.
          </p>

          <p className="mt-2 text-xs text-muted">
            Reloj de demostración:{' '}
            {formatDateTime(state.now)}
          </p>

        </div>

      </div>

      {/* Operation feedback */}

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
              size={21}
              className="shrink-0"
            />
          ) : (
            <AlertTriangle
              size={21}
              className="shrink-0"
            />
          )}

          <p>
            {feedbackConfirmed
              ? feedback.message
              : 'La configuración todavía no se refleja en el estado.'}
          </p>

        </div>
      )}

      {/* Registration forms */}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">

        {/* New rate */}

        <Card className="border border-border bg-surface shadow-none">

          <Card.Content className="gap-5 p-5">

            <div className="flex items-start gap-3">

              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <Wallet size={23} />
              </div>

              <div>

                <h2 className="text-lg font-semibold">
                  Registrar tarifa
                </h2>

                <p className="mt-1 text-sm text-muted">
                  Definí un nuevo monto por hora.
                </p>

              </div>

            </div>

            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault()
                handleRegisterRate()
              }}
            >

              <label className="block space-y-2">

                <span className="text-sm font-medium">
                  Categoría del asistente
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

              <label className="block space-y-2">

                <span className="text-sm font-medium">
                  Tarifa por hora (CRC)
                </span>

                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={hourlyRate}
                  placeholder="Ej. 1500"
                  onChange={(event) =>
                    setHourlyRate(
                      event.target.value
                    )
                  }
                  className={inputClassName}
                />

              </label>

              <label className="block space-y-2">

                <span className="text-sm font-medium">
                  Fecha de vigencia
                </span>

                <input
                  type="date"
                  required
                  min={minimumDate}
                  value={rateDate}
                  onChange={(event) =>
                    setRateDate(
                      event.target.value
                    )
                  }
                  className={inputClassName}
                />

              </label>

              <p className="text-xs leading-relaxed text-muted">
                La nueva tarifa se aplicará a los
                turnos que comiencen desde la fecha
                seleccionada, hasta que entre en
                vigor otra tarifa de la misma categoría.
              </p>

              {rateError && (
                <p
                  role="alert"
                  className="rounded-lg bg-danger/10 p-3 text-sm text-danger"
                >
                  {rateError}
                </p>
              )}

              <Button
                type="submit"
                variant="primary"
                className="w-full"
              >
                <Plus size={18} />
                Registrar tarifa
              </Button>

            </form>

          </Card.Content>

        </Card>

        {/* New surcharge policy */}

        <Card className="border border-border bg-surface shadow-none">

          <Card.Content className="gap-5 p-5">

            <div className="flex items-start gap-3">

              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <Settings2 size={23} />
              </div>

              <div>

                <h2 className="text-lg font-semibold">
                  Registrar política de recargo
                </h2>

                <p className="mt-1 text-sm text-muted">
                  Configurá las condiciones del pago adicional.
                </p>

              </div>

            </div>

            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault()
                handleRegisterPolicy()
              }}
            >

              <label className="block space-y-2">

                <span className="text-sm font-medium">
                  Porcentaje de recargo (%)
                </span>

                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  required
                  value={percentage}
                  onChange={(event) =>
                    setPercentage(
                      event.target.value
                    )
                  }
                  className={inputClassName}
                />

              </label>

              <label className="block space-y-2">

                <span className="text-sm font-medium">
                  Inicio del recargo nocturno
                </span>

                <input
                  type="time"
                  required
                  value={nightStartTime}
                  onChange={(event) =>
                    setNightStartTime(
                      event.target.value
                    )
                  }
                  className={inputClassName}
                />

              </label>

              <label className="flex items-start gap-3 rounded-xl border border-border bg-background p-3">

                <input
                  type="checkbox"
                  checked={appliesOnWeekends}
                  onChange={(event) =>
                    setAppliesOnWeekends(
                      event.target.checked
                    )
                  }
                  className="mt-1 size-4 accent-accent"
                />

                <div>

                  <span className="text-sm font-medium">
                    Aplicar recargo los fines de semana
                  </span>

                  <p className="mt-1 text-xs text-muted">
                    Incluye turnos que comienzan
                    los sábados o domingos.
                  </p>

                </div>

              </label>

              <label className="block space-y-2">

                <span className="text-sm font-medium">
                  Fecha de vigencia
                </span>

                <input
                  type="date"
                  required
                  min={minimumDate}
                  value={policyDate}
                  onChange={(event) =>
                    setPolicyDate(
                      event.target.value
                    )
                  }
                  className={inputClassName}
                />

              </label>

              <p className="text-xs leading-relaxed text-muted">
                Si un turno cumple simultáneamente
                las condiciones nocturnas y de fin
                de semana, el recargo se aplica
                una sola vez.
              </p>

              {policyError && (
                <p
                  role="alert"
                  className="rounded-lg bg-danger/10 p-3 text-sm text-danger"
                >
                  {policyError}
                </p>
              )}

              <Button
                type="submit"
                variant="primary"
                className="w-full"
              >
                <Plus size={18} />
                Registrar política
              </Button>

            </form>

          </Card.Content>

        </Card>

      </div>

      {/* Rate history */}

      <Card className="min-w-0 border border-border bg-surface shadow-none">

        <Card.Content className="gap-5 p-5">

          <div className="flex items-start gap-3">

            <History
              size={22}
              className="shrink-0 text-accent"
            />

            <div>

              <h2 className="text-lg font-semibold">
                Historial de tarifas
              </h2>

              <p className="mt-1 text-sm text-muted">
                Configuraciones anteriores, vigentes
                y programadas.
              </p>

            </div>

          </div>

          {rateHistory.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted">
              No hay tarifas registradas.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">

              <table className="w-full min-w-150 border-collapse">

                <thead className="border-b border-border bg-background">

                  <tr>

                    <th className={tableHeaderClassName}>
                      Categoría
                    </th>

                    <th className={tableHeaderClassName}>
                      Tarifa por hora
                    </th>

                    <th className={tableHeaderClassName}>
                      Vigente desde
                    </th>

                    <th className={tableHeaderClassName}>
                      Estado
                    </th>

                  </tr>

                </thead>

                <tbody className="divide-y divide-border">

                  {rateHistory.map((rate) => {
                    const current =
                      rate.category === 'A'
                        ? currentRateA
                        : currentRateB

                    const status =
                      getConfigurationStatus(
                        rate.validFrom,
                        state.now,
                        current?.id === rate.id
                      )

                    return (
                      <tr key={rate.id}>

                        <td className={tableCellClassName}>

                          <span className="rounded-md bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent">
                            {rate.category}
                          </span>

                        </td>

                        <td className={`${tableCellClassName} font-semibold tabular-nums`}>
                          {formatCurrency(
                            rate.hourlyRate
                          )}
                        </td>

                        <td className={tableCellClassName}>

                          <div className="flex items-center gap-2">
                            <CalendarDays
                              size={16}
                              className="text-muted"
                            />

                            {formatEffectiveDate(
                              rate.validFrom
                            )}
                          </div>

                        </td>

                        <td className={tableCellClassName}>
                          <ConfigurationChip
                            status={status}
                          />
                        </td>

                      </tr>
                    )
                  })}

                </tbody>

              </table>

            </div>
          )}

        </Card.Content>

      </Card>

      {/* Surcharge history */}

      <Card className="min-w-0 border border-border bg-surface shadow-none">

        <Card.Content className="gap-5 p-5">

          <div className="flex items-start gap-3">

            <History
              size={22}
              className="shrink-0 text-accent"
            />

            <div>

              <h2 className="text-lg font-semibold">
                Historial de políticas
              </h2>

              <p className="mt-1 text-sm text-muted">
                Condiciones de recargo registradas.
              </p>

            </div>

          </div>

          {surchargeHistory.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted">
              No hay políticas registradas.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">

              <table className="w-full min-w-162.5 border-collapse">

                <thead className="border-b border-border bg-background">

                  <tr>

                    <th className={tableHeaderClassName}>
                      Recargo
                    </th>

                    <th className={tableHeaderClassName}>
                      Inicio nocturno
                    </th>

                    <th className={tableHeaderClassName}>
                      Fines de semana
                    </th>

                    <th className={tableHeaderClassName}>
                      Vigente desde
                    </th>

                    <th className={tableHeaderClassName}>
                      Estado
                    </th>

                  </tr>

                </thead>

                <tbody className="divide-y divide-border">

                  {surchargeHistory.map((policy) => {
                    const status =
                      getConfigurationStatus(
                        policy.validFrom,
                        state.now,
                        currentPolicy?.id === policy.id
                      )

                    return (
                      <tr key={policy.id}>

                        <td className={`${tableCellClassName} font-semibold`}>
                          {policy.percentage}%
                        </td>

                        <td className={tableCellClassName}>
                          {policy.nightStartTime}
                        </td>

                        <td className={tableCellClassName}>
                          {policy.appliesOnWeekends
                            ? 'Sí'
                            : 'No'}
                        </td>

                        <td className={tableCellClassName}>
                          {formatEffectiveDate(
                            policy.validFrom
                          )}
                        </td>

                        <td className={tableCellClassName}>
                          <ConfigurationChip
                            status={status}
                          />
                        </td>

                      </tr>
                    )
                  })}

                </tbody>

              </table>

            </div>
          )}

        </Card.Content>

      </Card>

      {/* Historical integrity information */}

      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-3 p-5">

          <div className="flex items-center gap-2">

            <ShieldCheck
              size={21}
              className="text-success"
            />

            <h2 className="font-semibold">
              Integridad de las liquidaciones
            </h2>

          </div>

          <p className="text-sm leading-relaxed text-muted">
            Las configuraciones se seleccionan según
            la fecha de inicio programada de cada
            turno. Los periodos cerrados conservan
            sus resultados y su archivo original,
            independientemente de las configuraciones
            registradas posteriormente.
          </p>

          <p className="text-sm font-medium">
            Periodos cerrados protegidos:{' '}
            {state.monthlyClosures.length}
          </p>

        </Card.Content>

      </Card>

    </section>
  )
}
