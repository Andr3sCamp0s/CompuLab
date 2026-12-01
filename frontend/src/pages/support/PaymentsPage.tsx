import { useToast } from '../../context/ToastContext'
import AppModal from '../../components/common/AppModal'
import { useState } from 'react'

import { Button, Card } from '@heroui/react'

import {
  Wallet,
  Users,
  Clock3,
  AlertTriangle,
  CalendarDays,
  Download,
  Lock,
  Unlock,
  History,
  CheckCircle2,
  Eye,
  X,
  FileSpreadsheet,
} from 'lucide-react'

import type {
  Role,
  Profile,
} from '../../domain/roles'

import { useDemo } from '../../context/useDemo'

import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'

import PaymentTable from '../../features/payments/PaymentTable'
import PaymentIncidents from '../../features/payments/PaymentIncidents'

import {
  calculateMonthlyPayment,
} from '../../services/payments/paymentCalculator'

import {
  closeMonth,
  getClosureEligibility,
} from '../../services/payments/paymentService'

import {
  getPreviousPaymentPeriod,
  getCurrentPaymentPeriod,
  isValidPaymentPeriod,
  getMonthlyClosure,
  getMonthlyClosures,
  formatPaymentPeriod,
  formatCurrency,
  formatWorkedHours,
} from '../../services/payments/paymentSelectors'

import {
  createPaymentExport,
} from '../../services/payments/paymentExporter'

import {
  formatDateTime,
  formatDate,
} from '../../utils/dates'

import { downloadFile } from '../../utils/downloadFile'

type PaymentsPageProps = {
  role: Role
  profile: Profile
}

function createPeriodKey(
  year: number,
  month: number
): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

export default function PaymentsPage({
  role,
  profile,
}: PaymentsPageProps) {
  const { state, updateState } = useDemo()
  const notify = useToast()

  // Period selection

  const [period, setPeriod] = useState(() => {
    const previous = getPreviousPaymentPeriod(
      state.now
    )

    return createPeriodKey(
      previous.year,
      previous.month
    )
  })

  const [confirmClosure, setConfirmClosure] =
    useState(false)

  const [pendingClosureId, setPendingClosureId] =
    useState<string | null>(null)

  const [error, setError] = useState('')

  const [showCSV, setShowCSV] = useState(false)
  const [section, setSection] = useState<'Resumen' | 'Asistentes' | 'Incidencias' | 'Cierre e historial'>('Resumen')

  const [year, month] =
    period.split('-').map(Number)

  const validPeriod = isValidPaymentPeriod(
    year,
    month
  )

  const now = new Date(state.now).getTime()

  const validClock = Number.isFinite(now)

  // Current period

  const currentPeriod = validClock
    ? getCurrentPaymentPeriod(state.now)
    : null

  // Retrieve an existing monthly closure.

  const closure = validPeriod
    ? getMonthlyClosure(
        state,
        year,
        month
      )
    : undefined

  const isClosed = Boolean(closure)

  // Only open periods are recalculated.

  const preview =
    !closure &&
    validPeriod &&
    validClock
      ? calculateMonthlyPayment(
          state,
          year,
          month
        )
      : null

  const lines =
    closure?.lines ??
    preview?.lines ??
    []

  const totalAmount =
    closure?.totalAmount ??
    preview?.totalAmount ??
    0

  const regularMinutes = lines.reduce(
    (total, line) =>
      total + line.regularMinutes,
    0
  )

  const surchargeMinutes = lines.reduce(
    (total, line) =>
      total + line.surchargeMinutes,
    0
  )

  const unpaidMinutes = lines.reduce(
    (total, line) =>
      total + line.unpaidMinutes,
    0
  )

  const paidMinutes =
    regularMinutes + surchargeMinutes

  const workedMinutes =
    paidMinutes + unpaidMinutes

  const incidents =
    preview?.incidents ?? []

  const weeklyExcesses =
    preview?.weeklyExcesses ?? []

  // Closure eligibility

  const eligibility = getClosureEligibility(
    state,
    role,
    year,
    month
  )

  const canClose =
    eligibility.allowed &&
    preview !== null &&
    incidents.length === 0 &&
    pendingClosureId === null

  // Closed payment history

  const closedPeriods = getMonthlyClosures(
    state
  )

  const confirmedClosure =
    pendingClosureId
      ? state.monthlyClosures.find(
          (item) =>
            item.id === pendingClosureId &&
            item.closedBy === profile.id
        )
      : undefined

  const currentClosureConfirmed =
    confirmedClosure?.year === year &&
    confirmedClosure?.month === month

  // CSV representation

  const paymentExport = closure
    ? {
        fileName: closure.exportedFileName,
        content: closure.exportedContent,
        mimeType: 'text/csv;charset=utf-8',
      }
    : preview
      ? createPaymentExport(
          year,
          month,
          preview.lines
        )
      : null

  // Reset temporary feedback when changing periods.

  function handlePeriodChange(value: string) {
    setPeriod(value)
    setConfirmClosure(false)
    setPendingClosureId(null)
    setShowCSV(false)
    setError('')
  }

  // Return to the previous month.

  function handlePreviousPeriod() {
    if (!validClock) {
      return
    }

    const previous =
      getPreviousPaymentPeriod(
        state.now
      )

    handlePeriodChange(
      createPeriodKey(
        previous.year,
        previous.month
      )
    )
  }



  // Close the selected payment period.

  function handleCloseMonth() {
    if (!canClose || !confirmClosure) {
      return
    }

    setError('')

    const closureId =
      `CLOSE-${createPeriodKey(year, month)}`

    const input = {
      actorId: profile.id,
      actorRole: role,
      closureId,
      year,
      month,
    }

    const result = closeMonth(
      state,
      input
    )

    if (!result.ok) {
      setError(result.error.message)
      return
    }

    notify("Cierre mensual registrado correctamente.")
    setPendingClosureId(closureId)

    updateState((previousState) => {
      const latestResult = closeMonth(
        previousState,
        input
      )

      return latestResult.ok
        ? latestResult.state
        : previousState
    })

    setConfirmClosure(false)
    setShowCSV(false)
  }

  // Download the selected payment file.

  function handleDownload() {
    if (!paymentExport) {
      return
    }

    const fileName = isClosed
      ? paymentExport.fileName
      : `preliminar-${paymentExport.fileName}`

    downloadFile({
      fileName,
      content: paymentExport.content,
      mimeType: paymentExport.mimeType,
    })
  }

  // Simulated access control

  if (role !== 'support-coordinator') {
    return (
      <section className="rounded-xl border border-border bg-surface p-6">

        <h1 className="font-semibold">
          Acceso restringido
        </h1>

        <p className="mt-2 text-sm text-muted">
          Solo la coordinación de soporte puede
          administrar las liquidaciones mensuales.
        </p>

      </section>
    )
  }

  return (
    <section className="space-y-6">

      {/* Page header */}

      <PageHeader
        eyebrow={profile.label}
        title="Liquidación mensual"
        description="Calculá, revisá y cerrá los pagos de los asistentes estudiantiles."
      />

      {/* Period selection */}

      <div className="grid grid-cols-1 gap-4">

        <Card className="border border-border bg-surface shadow-none">

          <Card.Content className="gap-4 p-5">

            <div className="flex items-start gap-3">

              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">

                <CalendarDays
                  size={22}
                  aria-hidden="true"
                />

              </div>

              <div>

                <h2 className="font-semibold">
                  Periodo de liquidación
                </h2>

                <p className="mt-1 text-sm text-muted">
                  Seleccioná el mes que deseás consultar.
                </p>

              </div>

            </div>

            <label className="block space-y-2">

              <span className="text-xs font-medium text-muted">
                Mes y año
              </span>

              <input
                type="month"
                value={period}
                min="1900-01"
                max={
                  currentPeriod
                    ? createPeriodKey(
                        currentPeriod.year,
                        currentPeriod.month
                      )
                    : undefined
                }
                onChange={(event) =>
                  handlePeriodChange(
                    event.target.value
                  )
                }
                className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm"
              />

            </label>

            <div className="flex flex-wrap items-center justify-between gap-3">

              <div
                className={`flex items-center gap-2 text-sm font-medium ${
                  isClosed
                    ? 'text-success'
                    : 'text-muted'
                }`}
              >

                {isClosed ? (
                  <Lock size={16} />
                ) : (
                  <Unlock size={16} />
                )}

                {isClosed
                  ? 'Periodo cerrado'
                  : 'Periodo sin cerrar'}

              </div>

              <Button
                size="sm"
                variant="outline"
                isDisabled={!validClock}
                onPress={handlePreviousPeriod}
              >
                Mes anterior
              </Button>

            </div>

          </Card.Content>

        </Card>

      </div>

      {/* Operation feedback */}

      {currentClosureConfirmed && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-success/30 bg-success/10 p-4"
        >

          <CheckCircle2
            size={23}
            className="shrink-0 text-success"
          />

          <div className="flex-1">

            <p className="font-semibold text-success">
              Liquidación cerrada correctamente
            </p>

            <p className="mt-1 text-sm">
              Los resultados quedaron registrados.
              El archivo definitivo está disponible
              para descargar.
            </p>

          </div>

          <button
            type="button"
            aria-label="Cerrar confirmación"
            onClick={() =>
              setPendingClosureId(null)
            }
          >
            <X size={18} />
          </button>

        </div>
      )}

      {pendingClosureId && !confirmedClosure && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-warning/10 p-4 text-sm text-warning"
        >

          <p>
            El cierre todavía no se refleja en el estado.
            Revisá las condiciones antes de reintentar.
          </p>

          <Button
            variant="outline"
            size="sm"
            onPress={() =>
              setPendingClosureId(null)
            }
          >
            Revisar
          </Button>

        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl bg-danger/10 p-4 text-sm text-danger"
        >

          <AlertTriangle
            size={20}
            className="shrink-0"
          />

          {error}

        </div>
      )}

      <nav aria-label="Secciones de liquidación" className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(['Resumen', 'Asistentes', 'Incidencias', 'Cierre e historial'] as const).map(item => (
          <button key={item} type="button" aria-pressed={section === item} onClick={() => setSection(item)} className={`rounded-lg px-4 py-2 text-sm font-medium ${section === item ? 'bg-accent text-white' : 'text-muted hover:bg-surface'}`}>{item}</button>
        ))}
      </nav>
      {!validPeriod ? (
        <div className="rounded-xl bg-warning/10 p-4 text-sm text-warning">
          Seleccioná un periodo de liquidación válido.
        </div>
      ) : (
        <>

          {section === 'Resumen' && (<>
          {/* Payment summary */}

          <div className="flex flex-wrap items-center justify-between gap-3">

            <h2 className="text-lg font-semibold capitalize">
              {formatPaymentPeriod(year, month)}
            </h2>

            <span
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ${
                isClosed
                  ? 'bg-success/10 text-success'
                  : 'bg-accent/10 text-accent'
              }`}
            >

              {isClosed ? (
                <Lock size={14} />
              ) : (
                <Eye size={14} />
              )}

              {isClosed
                ? 'Liquidación definitiva'
                : 'Liquidación preliminar'}

            </span>

          </div>

          {closure && (
            <div className="flex items-start gap-3 rounded-xl border border-success/30 bg-success/5 p-4">

              <Lock
                size={20}
                className="shrink-0 text-success"
              />

              <div>

                <p className="text-sm font-semibold">
                  Este periodo es inmutable
                </p>

                <p className="mt-1 text-xs text-muted">
                  Cerrado el{' '}
                  {formatDateTime(
                    closure.closedAt
                  )}.
                  Los resultados corresponden al
                  registro definitivo del cierre.
                </p>

              </div>

            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

            <StatCard
              label="Monto total"
              value={formatCurrency(totalAmount)}
              description={
                isClosed
                  ? 'Monto definitivo'
                  : 'Monto preliminar'
              }
              icon={Wallet}
              tone="success"
            />

            <StatCard
              label="Asistentes incluidos"
              value={lines.length}
              description="Con registros de liquidación"
              icon={Users}
            />

            <StatCard
              label="Horas remuneradas"
              value={formatWorkedHours(
                paidMinutes
              )}
              description="Ordinarias y con recargo"
              icon={Clock3}
            />

            <StatCard
              label="Horas no remuneradas"
              value={formatWorkedHours(
                unpaidMinutes
              )}
              description="Exceso del límite semanal"
              icon={AlertTriangle}
              tone={
                unpaidMinutes > 0
                  ? 'warning'
                  : 'neutral'
              }
            />

          </div>

          {/* Worked hours breakdown */}

          <Card className="border border-border bg-surface shadow-none">

            <Card.Content className="gap-5 p-5">

              <div>

                <h2 className="font-semibold">
                  Distribución de horas trabajadas
                </h2>

                <p className="mt-1 text-sm text-muted">
                  Total incluido en el cálculo:{' '}
                  {formatWorkedHours(
                    workedMinutes
                  )}
                </p>

              </div>

              <div
                role="img"
                aria-label={`Horas ordinarias: ${formatWorkedHours(regularMinutes)}. Horas con recargo: ${formatWorkedHours(surchargeMinutes)}. Horas no remuneradas: ${formatWorkedHours(unpaidMinutes)}.`}
                className="flex h-4 overflow-hidden rounded-full bg-border"
              >

                {workedMinutes > 0 && (
                  <>

                    <div
                      className="bg-accent"
                      style={{
                        width: `${regularMinutes / workedMinutes * 100}%`,
                      }}
                    />

                    <div
                      className="bg-success"
                      style={{
                        width: `${surchargeMinutes / workedMinutes * 100}%`,
                      }}
                    />

                    <div
                      className="bg-warning"
                      style={{
                        width: `${unpaidMinutes / workedMinutes * 100}%`,
                      }}
                    />

                  </>
                )}

              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

                <div>

                  <div className="flex items-center gap-2 text-xs text-muted">

                    <span className="size-3 rounded-sm bg-accent" />

                    Horas ordinarias

                  </div>

                  <p className="mt-2 text-lg font-semibold">
                    {formatWorkedHours(
                      regularMinutes
                    )}
                  </p>

                </div>

                <div>

                  <div className="flex items-center gap-2 text-xs text-muted">

                    <span className="size-3 rounded-sm bg-success" />

                    Horas con recargo

                  </div>

                  <p className="mt-2 text-lg font-semibold">
                    {formatWorkedHours(
                      surchargeMinutes
                    )}
                  </p>

                </div>

                <div>

                  <div className="flex items-center gap-2 text-xs text-muted">

                    <span className="size-3 rounded-sm bg-warning" />

                    Horas no remuneradas

                  </div>

                  <p className="mt-2 text-lg font-semibold">
                    {formatWorkedHours(
                      unpaidMinutes
                    )}
                  </p>

                </div>

              </div>

            </Card.Content>

          </Card>

          </>)}
          {/* Payment detail */}
          {section === 'Asistentes' && (

          <PaymentTable
            lines={lines}
            totalAmount={totalAmount}
            isClosed={isClosed}
          />

          )}
          {/* Incidents only apply to open calculations */}

          {section === 'Incidencias' && isClosed && <p className="rounded-xl border border-border bg-surface p-5 text-sm text-muted">Este periodo está cerrado. Consultá sus resultados definitivos en Asistentes.</p>}
          {section === 'Incidencias' && !isClosed && (
            <PaymentIncidents
              incidents={incidents}
              weeklyExcesses={weeklyExcesses}
            />
          )}

          {/* Closure and export */}
          {section === 'Cierre e historial' && (

          <Card className="border border-border bg-surface shadow-none">

            <Card.Content className="gap-5 p-5">

              <div>

                <h2 className="text-lg font-semibold">
                  Cierre y exportación
                </h2>

                <p className="mt-1 text-sm text-muted">
                  Revisá las condiciones del cierre y
                  generá el archivo de liquidación.
                </p>

              </div>

              {!isClosed && !eligibility.allowed && (
                <div className="flex items-start gap-3 rounded-xl bg-warning/10 p-4 text-warning">

                  <AlertTriangle
                    size={20}
                    className="shrink-0"
                  />

                  <p className="text-sm">
                    {eligibility.message}
                  </p>

                </div>
              )}

              {!isClosed &&
                eligibility.allowed &&
                incidents.length > 0 && (
                  <div className="flex items-start gap-3 rounded-xl bg-danger/10 p-4 text-danger">

                    <AlertTriangle
                      size={20}
                      className="shrink-0"
                    />

                    <p className="text-sm">
                      La fecha de cierre es válida, pero
                      existen incidencias pendientes.
                    </p>

                  </div>
                )}

              {canClose && (
                <div className="flex items-start gap-3 rounded-xl bg-success/10 p-4 text-success">

                  <CheckCircle2
                    size={20}
                    className="shrink-0"
                  />

                  <p className="text-sm">
                    La fecha es válida y no se
                    detectaron incidencias pendientes.
                    Podés solicitar el cierre definitivo.
                  </p>

                </div>
              )}

              {!isClosed && (
                <p className="text-xs leading-relaxed text-muted">
                  Los archivos preliminares son únicamente
                  para revisión. El archivo definitivo para
                  Becas se genera al cerrar el periodo.
                </p>
              )}

              {confirmClosure && !isClosed && (
        <AppModal title="Cierre mensual" onClose={() => { setConfirmClosure(false); setError('') }} size="sm">
                <div className="space-y-4 rounded-xl border border-warning/30 bg-warning/5 p-4">

                  <div className="flex items-start gap-3">

                    <Lock
                      size={22}
                      className="shrink-0 text-warning"
                    />

                    <div>

                      <h3 className="font-semibold">
                        Confirmar cierre definitivo
                      </h3>

                      <p className="mt-2 text-sm text-muted">
                        Esta operación registrará la
                        liquidación como definitiva y
                        evitará modificaciones posteriores.
                      </p>

                    </div>

                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">

                    <span className="text-sm capitalize">
                      {formatPaymentPeriod(
                        year,
                        month
                      )}
                    </span>

                    <span className="font-bold tabular-nums">
                      {formatCurrency(
                        totalAmount
                      )}
                    </span>

                  </div>

                  <div className="flex flex-wrap justify-end gap-2">

                    <Button
                      variant="outline"
                      onPress={() =>
                        setConfirmClosure(false)
                      }
                    >
                      Cancelar
                    </Button>

                    <Button
                      variant="primary"
                      isDisabled={!canClose}
                      onPress={handleCloseMonth}
                    >
                      <Lock size={16} />

                      Confirmar cierre
                    </Button>

                  </div>

                </div>
                  {error && <p role="alert" className="mt-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}
        </AppModal>
              )}

              <div className="flex flex-wrap justify-end gap-3">

                <Button
                  variant="outline"
                  isDisabled={!paymentExport}
                  onPress={() =>
                    setShowCSV(
                      (previous) => !previous
                    )
                  }
                >
                  <Eye size={17} />

                  {showCSV
                    ? 'Ocultar CSV'
                    : 'Vista previa CSV'}

                </Button>

                <Button
                  variant={isClosed
                    ? 'primary'
                    : 'outline'}
                  isDisabled={!paymentExport}
                  onPress={handleDownload}
                >
                  <Download size={17} />

                  {isClosed
                    ? 'Descargar archivo para Becas'
                    : 'Descargar CSV preliminar'}

                </Button>

                {!isClosed && !confirmClosure && (
                  <Button
                    variant="primary"
                    isDisabled={!canClose}
                    onPress={() =>
                      setConfirmClosure(true)
                    }
                  >
                    <Lock size={17} />

                    Cerrar periodo
                  </Button>
                )}

              </div>

              {showCSV && paymentExport && (
        <AppModal title="Vista previa del CSV" onClose={() => setShowCSV(false)} size="xl">
                <div className="min-w-0 space-y-3 rounded-xl border border-border bg-background p-4">

                  <div className="flex items-center gap-2 text-sm font-medium">

                    <FileSpreadsheet
                      size={18}
                      className="text-success"
                    />

                    <span className="break-all">
                      {isClosed
                        ? paymentExport.fileName
                        : `preliminar-${paymentExport.fileName}`}
                    </span>

                  </div>

                  <pre className="max-h-72 overflow-auto whitespace-pre rounded-lg border border-border bg-surface p-3 text-xs leading-relaxed">
                    {paymentExport.content}
                  </pre>

                </div>
        </AppModal>
              )}

            </Card.Content>

          </Card>
          )}

        </>
      )}

      {/* Monthly closure history */}
      {section === 'Cierre e historial' && (
      <Card className="border border-border bg-surface shadow-none">

        <Card.Content className="gap-5 p-5">

          <div>

            <h2 className="text-lg font-semibold">
              Historial de liquidaciones
            </h2>

            <p className="mt-1 text-sm text-muted">
              Consultá los periodos cerrados y sus
              resultados definitivos.
            </p>

          </div>

          {closedPeriods.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-10 text-center">

              <History
                size={34}
                className="text-muted"
              />

              <p className="text-sm text-muted">
                Todavía no existen periodos cerrados.
              </p>

            </div>
          ) : (
            <div className="divide-y divide-border">

              {closedPeriods.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center gap-4 py-4"
                >

                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-success/10 text-success">

                    <Lock size={20} />

                  </div>

                  <div className="min-w-0 flex-1">

                    <p className="font-semibold capitalize">
                      {formatPaymentPeriod(
                        item.year,
                        item.month
                      )}
                    </p>

                    <p className="mt-1 text-xs text-muted">
                      {item.lines.length} asistentes
                      {' · '}
                      Cerrado el{' '}
                      {formatDate(item.closedAt)}
                    </p>

                  </div>

                  <span className="text-sm font-semibold tabular-nums">
                    {formatCurrency(
                      item.totalAmount
                    )}
                  </span>

                  <Button
                    size="sm"
                    variant="outline"
                    onPress={() => {
                      handlePeriodChange(createPeriodKey(item.year, item.month))
                      setSection('Resumen')
                    }}
                  >
                    <Eye size={16} />

                    Consultar
                  </Button>

                </div>
              ))}

            </div>
          )}

        </Card.Content>

      </Card>
      )}

    </section>
  )
}
